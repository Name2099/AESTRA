import { API_URL, requestJson } from "../api";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import SaveToBoard from "./SaveToBoard";


// Convert creator images to gallery format
function normalizeUpload(image) {
  const id = image._id || image.id;
  const url = image.imageUrl || image.imageURL ||
    image.image || image.url ||
    (image.filename ? `/api/uploads/files/${image.filename}` : "");

  if (!id || !url) return null;

  const creator = image.uploadedBy || image.creator || image.user;

  return {
    ...image,
    id: `creator-${id}`,
    originalId: String(id),
    source: "creator",
    image: new URL(url, API_URL).href,
    mediaType: image.mediaType || "image",

thumbnailUrl: image.thumbnailUrl
  ? new URL(image.thumbnailUrl, API_URL).href
  : "",

duration: image.duration || 0,
    title: image.title || "Untitled creation",
    description: image.description || "",
    photographer: typeof creator === "string"
      ? creator : creator?.name || "AESTRA creator",
    webformatWidth: image.webformatWidth || image.width,
    webformatHeight: image.webformatHeight || image.height,
  };
}

// Identify saved images
function imageReference(item) {
  return {
    imageId: String(item.originalId || item.id),
    source: item.source === "creator" ? "aestra" : "pixabay",
  };
}

// Display image with loading and retry
function GalleryImage({ item }) {
  const [loaded, setLoaded] = useState(false);
  const [retry, setRetry] = useState(0);

  const isVideo = item.mediaType === "video";

  const source = item.image ||
    (item.source === "creator"
      ? ""
      : `${API_URL}/api/image/${item.id}`);

  const url = retry === 1
    ? `${source}${source.includes("?") ? "&" : "?"}retry=1`
    : source;

  const ratio =
    item.webformatWidth > 0 &&
    item.webformatHeight > 0
      ? `${item.webformatWidth} / ${item.webformatHeight}`
      : isVideo
        ? "16 / 9"
        : "3 / 2";

  function handleError() {
    setLoaded(false);
    setRetry(n => n + 1);
  }

  function playVideo(event) {
    event.currentTarget.play().catch(() => {});
  }

  function pauseVideo(event) {
    event.currentTarget.pause();
  }

  return (
    <div
      className="gallery-image-wrap"
      style={{ aspectRatio: ratio }}
    >
      {!source || retry > 1 ? (
        <div className="image-placeholder image-unavailable">
          {isVideo ? "Video unavailable" : "Image unavailable"}
        </div>
      ) : (
        <>
          {!loaded && (
            <div className="image-placeholder">
              {isVideo ? "Loading video..." : "Loading image..."}
            </div>
          )}

          {isVideo ? (
            <>
              
<video
  key={url}
  src={url}
  poster={item.thumbnailUrl || undefined}
  className="gallery-video"
  autoPlay
  muted
  loop
  playsInline
  preload="metadata"
  onLoadedData={() => setLoaded(true)}
  onError={handleError}
/>


              <span className="gallery-video-badge">
                ▶ VIDEO
              </span>

              {item.duration > 0 && (
                <span className="gallery-video-duration">
                  {Math.ceil(item.duration)}s
                </span>
              )}
            </>
          ) : (
            <img
              key={url}
              src={url}
              alt={item.title || "AESTRA image"}
              loading="lazy"
              onLoad={() => setLoaded(true)}
              onError={handleError}
            />
          )}
        </>
      )}
    </div>
  );
}

export default function Gallery({ searchTerm = "" }) {
  const query = searchTerm.trim();
  const token = sessionStorage.getItem("aestraToken");

  return (
    <GalleryContent
      key={`${query}:${token || "guest"}`}
      query={query}
      token={token}
    />
  );
}

function GalleryContent({ query, token }) {
  const navigate = useNavigate();

  const [photos, setPhotos] = useState([]);
  const [uploads, setUploads] = useState([]);
  const [saved, setSaved] = useState([]);

  const [page, setPage] = useState(1);
  const [retryCount, setRetryCount] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [creatorLoading, setCreatorLoading] = useState(true);

  const [selectedImage, setSelectedImage] = useState(null);
  const [downloading, setDownloading] = useState(null);

  const [error, setError] = useState("");
  const [creatorError, setCreatorError] = useState("");
  const [actionError, setActionError] = useState("");


  // Load Pixabay images — public access

useEffect(() => {
  const controller = new AbortController();

  let timedOut = false;

  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
}, 20000);
  async function loadPhotos() {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page,
        q: query,
      });

      const data = await requestJson(
        `/api/photos?${params}`,
        {
          signal: controller.signal,
        }
      );

      if (controller.signal.aborted) return;

      const images = data.photos || [];

      setPhotos(old =>
        page === 1
          ? images
          : [
              ...old,
              ...images.filter(image =>
                !old.some(item =>
                  String(item.id) === String(image.id)
                )
              ),
            ]
      );

      setHasMore(
        images.length > 0 &&
        page * 30 < data.total_results
      );

    } catch (err) {
      if (timedOut) {
        setError(
          "Pixabay is taking too long. Please try again."
        );
      } else if (!controller.signal.aborted) {
        setError(
          "Pixabay is temporarily unavailable. You can still explore AESTRA creations."
        );
      }

    } finally {
      clearTimeout(timeout);

      if (timedOut || !controller.signal.aborted) {
        setLoading(false);
      }
    }
  }

  loadPhotos();

  return () => {
    clearTimeout(timeout);
    controller.abort();
  };

}, [page, query, retryCount]);
  // Load creator uploads — public access
  useEffect(() => {
    const controller = new AbortController();

    async function loadUploads() {
      setCreatorLoading(true);
      setCreatorError("");

      try {
        const data = await requestJson("/api/uploads", {
          signal: controller.signal,
        });

        const images = Array.isArray(data) ? data : data.images || [];

        setUploads(
          images.map(normalizeUpload).filter(Boolean).filter(item =>
            `${item.title} ${item.description} ${item.photographer}`
              .toLowerCase().includes(query.toLowerCase())
          )
        );
      } catch (err) {
        if (err.name !== "AbortError") setCreatorError(err.message);
      } finally {
        if (!controller.signal.aborted) setCreatorLoading(false);
      }
    }

    loadUploads();
    window.addEventListener("aestraImagePublished", loadUploads);

    return () => {
      controller.abort();
      window.removeEventListener("aestraImagePublished", loadUploads);
    };
  }, [query]);

  // Load personal saved images — login required
  useEffect(() => {
    if (!token) return;

    const controller = new AbortController();

    async function loadSaved() {
      try {
        const data = await requestJson("/api/auth/saved", {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
          cache: "no-store",
        });

        if (!controller.signal.aborted) {
          setSaved(data.images || []);
        }
      } catch (err) {
        if (err.name !== "AbortError") setActionError(err.message);
      }
    }

    loadSaved();

    window.addEventListener("aestraSavedImagesUpdated", loadSaved);
    window.addEventListener("focus", loadSaved);

    return () => {
      controller.abort();
      window.removeEventListener("aestraSavedImagesUpdated", loadSaved);
      window.removeEventListener("focus", loadSaved);
    };
  }, [token]);

  function isSaved(item) {
    const ref = imageReference(item);

    return saved.some(image =>
      String(image.imageId) === ref.imageId &&
      image.source === ref.source
    );
  }

  // Open the moodboard selection popup
  function toggleSave(item) {
    if (!token) return navigate("/login");
    setSelectedImage(imageReference(item));
  }

  // Download image — no login required
  async function downloadImage(item) {
    setDownloading(item.id);
    setActionError("");

    try {
      const url = item.source === "creator"
        ? item.image
        : `${API_URL}/api/download/${encodeURIComponent(item.id)}`;

      const response = await fetch(url);

      if (!response.ok) throw new Error("Download failed.");

      const blob = await response.blob();

      const extensions = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/webm": "webm",
};

const extension = extensions[blob.type];

if (!extension) {
  throw new Error("Unsupported download file.");
}
      const objectUrl = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `aestra-${item.originalId || item.id}.${extension}`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setDownloading(null);
    }
  }

  const images = [...uploads, ...photos];

  return (
    <section className="gallery" id="discover">
      <div className="gallery-heading">
        <p>CURATED FOR YOUR EYES</p>
        <h2>Explore Inspiration</h2>
      </div>

      {[actionError, creatorError].filter(Boolean).map((msg, i) => (
  <p
    key={i}
    className="gallery-status gallery-error"
    role="alert"
  >
    {msg}
  </p>
))}

{error && (
  <div className="gallery-status">
    <p role="alert">{error}</p>

    <button
      type="button"
      className="load-more-btn"
      onClick={() => setRetryCount(old => old + 1)}
      disabled={loading}
    >
      Retry Photos
    </button>
  </div>
)}

      <div className="gallery-grid">
        {images.map(item => (
          <div className="gallery-card" key={item.id}>
            <Link
              to={`/image/${item.originalId || item.id}`}
              state={{ image: item }}
              className="gallery-image-link"
              aria-label={`View details for ${item.title || "image"}`}
            >
              <GalleryImage item={item} />
            </Link>

            <div className="gallery-card-info">
              {item.source === "creator" ? (
                <p>Created by {item.photographer} · AESTRA</p>
              ) : (
                <p>
                  Photo by{" "}
                  <a href={item.pageURL} target="_blank" rel="noreferrer">
                    {item.photographer}
                  </a>{" "}on Pixabay
                </p>
              )}

              <button
                type="button"
                className="gallery-download-btn"
                onClick={() => downloadImage(item)}
                disabled={downloading !== null}
                aria-label={downloading === item.id ? "Downloading" : "Download"}
                title="Download"
              >
                <span className="gallery-download-text">{downloading === item.id ? "Downloading..." : "Download"}</span>
                <span className="gallery-download-icon" aria-hidden="true">{downloading === item.id ? "…" : <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" /></svg>}</span>
              </button>

              <button
                type="button"
                className={`gallery-save-btn ${isSaved(item) ? "is-saved" : ""}`}
                onClick={() => toggleSave(item)}
                disabled={Boolean(selectedImage)}
                aria-haspopup="dialog"
                aria-label={isSaved(item) ? "Saved — manage moodboards" : "Save to moodboard"}
              >
                <span className="save-heart" aria-hidden="true">
                  {isSaved(item) ? "♥" : "♡"}
                </span>
                <span className="gallery-save-text">{isSaved(item) ? "Saved" : "Save"}</span>
              </button>
            </div>
          </div>
        ))}
      </div>

     {loading && (
  <p className="gallery-status">
    Loading Pixabay photos...
  </p>
)}

{creatorLoading && (
  <p className="gallery-status">
    Loading AESTRA creations...
  </p>
)}

      {!loading &&
  !creatorLoading &&
  !error &&
  !creatorError &&
  images.length === 0 && (
    <p className="gallery-status">
      No images found.
    </p>
)}

      {hasMore && !loading && !error && (
        <button
          className="load-more-btn"
          onClick={() => setPage(old => old + 1)}
        >
          Load More Photos
        </button>
      )}
      {selectedImage && (
        <SaveToBoard
          key={`${selectedImage.source}:${selectedImage.imageId}`}
          imageId={selectedImage.imageId}
          source={selectedImage.source}
          onClose={() => setSelectedImage(null)}
        />
      )}
    </section>
  );
}