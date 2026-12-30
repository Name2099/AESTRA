const path = require("node:path");
const fs = require("node:fs");
const { Readable } = require("node:stream");
const express = require("express");
const cors = require("cors");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const imageRoutes = require("./routes/imageRoutes");
const moodboardRoutes = require("./routes/moodboardRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const feedRoutes = require("./routes/feedRoutes");
const adminRoutes = require("./routes/adminRoutes");
const reportRoutes = require("./routes/reportRoutes");

const app = express();
const PORT = process.env.PORT || 5000;
const API_URL = "https://pixabay.com/api/";
const CACHE_TTL = 24 * 60 * 60 * 1000;
const REQUEST_TIMEOUT = 8000;
const MAX_RETRIES = 2;
const cacheFile = path.join(__dirname, ".cache", "pixabay-cache");
const cache = new Map();

// 1. Middleware and routes
app.use(cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true
}));
app.use(express.json({ limit: "4mb" }));
app.use("/api/auth", authRoutes);
app.use("/api/uploads/files", express.static(path.join(__dirname, "uploads"), {
  dotfiles: "deny", index: false, fallthrough: false,
}));
app.use("/api/uploads", imageRoutes);
app.use("/api/moodboards", moodboardRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/feed", feedRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/reports", reportRoutes);


// 2. Cache Pixabay responses for 24 hours
try {
  const entries = JSON.parse(fs.readFileSync(cacheFile, "utf8"));
  if (Array.isArray(entries)) {
    for (const [key, entry] of entries) {
      if (entry?.expiresAt > Date.now()) cache.set(key, entry);
    }
  }
} catch (error) {
  if (error.code !== "ENOENT") console.error("Cache read failed:", error.message);
}

function getCached(key) {
  const entry = cache.get(key);
  if (entry?.expiresAt > Date.now()) return entry.value;
  cache.delete(key);
}

function setCached(key, value) {
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL });
}

function persistCache() {
  try {
    const entries = [...cache].filter(([, entry]) => entry.expiresAt > Date.now());
    fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
    fs.writeFileSync(`${cacheFile}.tmp`, JSON.stringify(entries), { mode: 0o600 });
    fs.renameSync(`${cacheFile}.tmp`, cacheFile);
  } catch (error) {
    console.error("Cache write failed:", error.message);
  }
}

// 3. Request photos and prepare frontend data
async function requestPixabay(params, key) {
  const cached = getCached(key);

  if (cached) return cached;

  let lastError;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const response = await fetch(`${API_URL}?${params}`, {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT),
        headers: {
          Accept: "application/json",
        },
      });

      if (!response.ok) {
        const error = new Error(
          `Pixabay HTTP ${response.status}`
        );

        error.status = response.status;

        throw error;
      }

      const data = await response.json();

      if (!Array.isArray(data.hits)) {
        throw new Error("Invalid Pixabay response");
      }

      setCached(key, data);

      for (const photo of data.hits) {
        if (photo.id != null) {
          setCached(`photo:${photo.id}`, photo);
        }
      }

      persistCache();

      return data;

    } catch (error) {
      lastError = error;

      console.error(
        `Pixabay attempt ${attempt} failed:`,
        error.cause?.code || error.message
      );

      // Do not retry client errors or rate limits

      if (error.status >= 400 && error.status < 500) {
        throw error;
      }

      // Wait briefly before retrying

      if (attempt < MAX_RETRIES) {
        await new Promise(resolve =>
          setTimeout(resolve, 500)
        );
      }
    }
  }

  throw lastError;
}

async function findPhotoById(id, apiKey) {
  const cached = getCached(`photo:${id}`);
  if (cached) return cached;
  const params = new URLSearchParams({ key: apiKey, id, image_type: "photo", safesearch: "true" });
  const data = await requestPixabay(params, `photo-search:${id}`);
  return data.hits[0];
}

function publicPhoto(photo) {
  const baseUrl = (
    process.env.SERVER_URL ||
    `http://localhost:${PORT}`
  ).replace(/\/+$/, "");

  return {
    id: photo.id,

    title: photo.tags || "Untitled photo",

    image: `${baseUrl}/api/image/${photo.id}`,

    photographer: photo.user || "Pixabay contributor",

    pageURL: photo.pageURL,

    webformatWidth: photo.webformatWidth,

    webformatHeight: photo.webformatHeight,
  };
}

// 4. Deliver images safely, with smaller image fallbacks
function isPixabayUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password &&
      (url.hostname === "pixabay.com" || url.hostname.endsWith(".pixabay.com"));
  } catch { return false; }
}

const extensions = {
  "image/jpeg": "jpg", "image/png": "png",
  "image/webp": "webp", "image/gif": "gif",
};

async function sendPixabayImage(res, photo, disposition) {
  const urls = new Set([photo.largeImageURL, photo.webformatURL, photo.previewURL]);
  for (const url of urls) {
    if (!isPixabayUrl(url)) continue;
    let response;
    try {
      response = await fetch(url, {
  redirect: "error",
  signal: AbortSignal.timeout(15000),
});
    } catch { continue; }
    const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (!response.ok || !Object.hasOwn(extensions, type) || !response.body) {
      await response.body?.cancel();
      continue;
    }
    res.set({
      "Content-Type": type,
      "Content-Disposition": `${disposition}; filename="aestra-photo-${photo.id}.${extensions[type]}"`,
      "Cache-Control": "private, max-age=3600",
    });
    const stream = Readable.fromWeb(response.body);
    stream.on("error", error => {
      if (res.headersSent) res.destroy(error);
      else res.status(502).json({ message: "Unable to deliver the image." });
    });
    res.on("close", () => stream.destroy());
    stream.pipe(res);
    return;
  }
  res.status(502).json({ message: "Image unavailable from Pixabay." });
}

// 5. Public APIs: no login required
function requireApiKey(req, res, next) {
  req.pixabayKey = process.env.PIXABAY_API_KEY?.trim();
  if (!req.pixabayKey) return res.status(503).json({ message: "Pixabay API key is missing." });
  next();
}

app.get("/api/health", (req, res) => {
  res.json({ message: "AESTRA backend is running!", pixabayApiKeyConfigured: Boolean(process.env.PIXABAY_API_KEY?.trim()) });
});

app.get("/api/photos", requireApiKey, async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const query = String(req.query.q || "").trim().slice(0, 100);
  const params = new URLSearchParams({ key: req.pixabayKey, image_type: "photo", per_page: "30", page: String(page), safesearch: "true" });
  if (query) params.set("q", query);
  try {
    const data = await requestPixabay(params, `search:${page}:${query.toLowerCase()}`);
    res.json({ photos: data.hits.map(publicPhoto), page, total_results: data.totalHits });
  } catch (error) {
    console.error("Photo search failed:", error.message);
    res.status(502).json({ message: "Unable to fetch photos from Pixabay." });
  }
});

// Reuse the same validation and lookup for all three photo routes
async function loadPhoto(req, res, next) {
  if (!/^\d{1,20}$/.test(req.params.id)) return res.status(400).json({ message: "Invalid photo ID." });
  try {
    req.photo = await findPhotoById(req.params.id, req.pixabayKey);
    if (!req.photo) return res.status(404).json({ message: "Photo not found." });
    next();
  } catch {
    res.status(502).json({ message: "Unable to load photo." });
  }
}

app.get("/api/photos/:id", requireApiKey, loadPhoto, (req, res) => {
  res.json({ photo: publicPhoto(req.photo) });
});

function deliverPhoto(disposition) {
  return async (req, res) => {
    try {
      await sendPixabayImage(res, req.photo, disposition);
    } catch (error) {
      if (res.headersSent) res.destroy(error);
      else res.status(502).json({ message: "Unable to deliver image." });
    }
  };
}

app.get("/api/image/:id", requireApiKey, loadPhoto, deliverPhoto("inline"));
app.get("/api/download/:id", requireApiKey, loadPhoto, deliverPhoto("attachment"));

// 6. Connect MongoDB before starting Express
async function startServer() {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`AESTRA server running on port ${PORT}`);
      console.log(`Pixabay API key configured: ${Boolean(process.env.PIXABAY_API_KEY?.trim())}`);
    });
  } catch (error) {
    console.error("Backend startup failed:", error.message);
    process.exit(1);
  }
}
startServer();
