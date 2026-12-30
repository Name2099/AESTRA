const multer = require("multer");
const path = require("node:path");
const fs = require("node:fs");
const crypto = require("node:crypto");

const uploadDirectory = path.join(__dirname, "../uploads");

// Supported image and video formats
const mediaExtensions = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
};

// Create upload folder automatically
fs.mkdirSync(uploadDirectory, { recursive: true });

// Store uploaded media temporarily on disk
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDirectory);
  },

  filename: (req, file, cb) => {
    const filename = `${crypto.randomUUID()}${mediaExtensions[file.mimetype]}`;

    cb(null, filename);
  },
});

// Allow supported images and videos
const fileFilter = (req, file, cb) => {
  if (!Object.hasOwn(mediaExtensions, file.mimetype)) {
    return cb(
      new Error(
        "Only JPG, PNG, WEBP, MP4 and WEBM files are allowed."
      )
    );
  }

  cb(null, true);
};

// Maximum upload size: 20 MB
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 20 * 1024 * 1024,
    files: 1,
  },
});

module.exports = upload;