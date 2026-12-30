import { API_URL } from "../api";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_VIDEO_SIZE = 20 * 1024 * 1024;
const MAX_VIDEO_DURATION = 30;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/webm",
];

function UploadStudio() {
  const [selection, setSelection] = useState(null);

  const file = selection?.file;
  const preview = selection?.preview;
  const isVideo = file?.type.startsWith("video/");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [showSubmission, setShowSubmission] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishedImage, setPublishedImage] = useState(null);
  const [videoDuration, setVideoDuration] = useState(null);

  const fileInputRef = useRef(null);

  useEffect(() => {
    if (preview) {
      return () => URL.revokeObjectURL(preview);
    }
  }, [preview]);

  function validateFile(selected) {
    if (!selected || publishing || publishedImage) return;

    if (!ALLOWED_TYPES.includes(selected.type)) {
      setError("Choose a JPG, PNG, WEBP, MP4 or WEBM file.");
      return;
    }

    const video = selected.type.startsWith("video/");

    const maxSize = video
      ? MAX_VIDEO_SIZE
      : MAX_IMAGE_SIZE;

    if (selected.size > maxSize) {
      setError(
        video
          ? "Video size must be 20 MB or less."
          : "Image size must be 10 MB or less."
      );
      return;
    }

    setSelection({
      file: selected,
      preview: URL.createObjectURL(selected),
    });

    setVideoDuration(null);
    setError("");
    setShowSubmission(false);
    setPublishedImage(null);
  }

  function handleVideoMetadata(event) {
    const duration = event.currentTarget.duration;

    if (
      !Number.isFinite(duration) ||
      duration <= 0 ||
      duration > MAX_VIDEO_DURATION
    ) {
      setVideoDuration(null);
      setError("Please choose a video of 30 seconds or less.");
      setShowSubmission(false);
      return;
    }

    setVideoDuration(duration);
    setError("");
  }

  function handleFileChange(event) {
    validateFile(event.target.files?.[0]);
    event.target.value = "";
  }

  function handleDrop(event) {
    event.preventDefault();
    setDragging(false);
    validateFile(event.dataTransfer.files?.[0]);
  }

  function handleSubmit(event) {
    event.preventDefault();

    if (!file) {
      setError("Please select an image or video first.");
      return;
    }

    if (!title.trim()) {
      setError("Please enter a title for your creation.");
      return;
    }

    if (isVideo && videoDuration === null) {
      setError("Select a valid video of 30 seconds or less.");
      return;
    }

    setError("");
    setPublishedImage(null);
    setShowSubmission(true);
  }

  function removeImage() {
    if (publishing) return;

    setSelection(null);
    setVideoDuration(null);
    setShowSubmission(false);
    setPublishedImage(null);
    setError("");
  }

  async function handlePublish() {
    if (
      !file ||
      !title.trim() ||
      publishing ||
      publishedImage ||
      (isVideo && videoDuration === null)
    ) {
      return;
    }

    const token = sessionStorage.getItem("aestraToken");

    if (!token) {
      setError("Please sign in again before publishing.");
      return;
    }

    const formData = new FormData();

    formData.append("image", file);
    formData.append("title", title.trim());
    formData.append("description", description.trim());

    setPublishing(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/api/uploads`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to publish your creation."
        );
      }

      setPublishedImage(data.image);

      window.dispatchEvent(
        new Event("aestraImagePublished")
      );
    } catch (publishError) {
      setError(
        publishError.message ||
          "Something went wrong while publishing."
      );
    } finally {
      setPublishing(false);
    }
  }

  return (
    <main className="upload-studio-page">
      <div className="upload-studio-heading">
        <p>AESTRA / CREATOR STUDIO</p>

        <h1>
          Share your <span>vision.</span>
        </h1>

        <p>Every great creation deserves to be discovered.</p>
      </div>

      <form
        className="upload-studio-layout"
        onSubmit={handleSubmit}
      >
        <div
          className={`upload-studio-preview ${
            dragging ? "is-dragging" : ""
          }`}
          onDragOver={(event) => {
            event.preventDefault();

            if (!publishing && !publishedImage) {
              setDragging(true);
            }
          }}
          onDragLeave={(event) => {
            event.preventDefault();

            if (
              !event.currentTarget.contains(event.relatedTarget)
            ) {
              setDragging(false);
            }
          }}
          onDrop={handleDrop}
        >
          {preview ? (
            <div className="upload-selected-image">
              {isVideo ? (
                <video
                  key={preview}
                  src={preview}
                  controls
                  muted
                  playsInline
                  preload="metadata"
                  onLoadedMetadata={handleVideoMetadata}
                  onError={() => {
                    setVideoDuration(null);
                    setShowSubmission(false);
                    setError("Unable to play this video.");
                  }}
                />
              ) : (
                <img
                  src={preview}
                  alt="Selected upload preview"
                />
              )}

              {!publishedImage && (
                <div className="upload-image-actions">
                  <button
                    type="button"
                    disabled={publishing}
                    onClick={() =>
                      fileInputRef.current?.click()
                    }
                  >
                    Change File
                  </button>

                  <button
                    type="button"
                    disabled={publishing}
                    onClick={removeImage}
                  >
                    Remove
                  </button>
                </div>
              )}

              <p className="upload-image-filename">
                {file?.name}
              </p>

              <div className="upload-media-info">
                <span>
                  {isVideo ? "VIDEO" : "IMAGE"}
                </span>

                <span>
                  {(file.size / (1024 * 1024)).toFixed(2)} MB
                </span>

                {isVideo && videoDuration !== null && (
                  <span>
                    {videoDuration.toFixed(1)} seconds
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="upload-studio-dropzone">
              <span className="upload-studio-plus" aria-hidden="true">
                <span className="upload-desktop-copy">+</span>
                <svg className="upload-mobile-copy" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M7 17H5a4 4 0 0 1-.5-8A7 7 0 0 1 18 8a4.5 4.5 0 0 1 1 9h-2M12 21V12m-4 4 4-4 4 4" />
                </svg>
              </span>

              <strong><span className="upload-desktop-copy">Drop your image or video here</span><span className="upload-mobile-copy">Add image or video</span></strong>

              <p className="upload-desktop-copy">or</p>

              <button
                type="button"
                className="upload-choose-button"
                onClick={() =>
                  fileInputRef.current?.click()
                }
              >
                Browse Files
              </button>

              <small>JPG, PNG, WEBP, MP4 or WEBM</small>
              <small>Images: Maximum 10 MB</small>
              <small>Videos: Maximum 20 MB / 30 seconds</small>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.mp4,.webm"
            onChange={handleFileChange}
            className="upload-hidden-input"
            aria-label="Choose an image or video"
            disabled={publishing || Boolean(publishedImage)}
          />
        </div>

        <div className="upload-studio-fields">
          <label htmlFor="upload-title">
            {file ? (isVideo ? "Video Title" : "Image Title") : "Title"}
          </label>

          <input
            id="upload-title"
            type="text"
            placeholder="Give your creation a title"
            value={title}
            disabled={publishing || Boolean(publishedImage)}
            onChange={(event) => {
              setTitle(event.target.value);
              setShowSubmission(false);
              setPublishedImage(null);
            }}
            maxLength={100}
            required
          />

          <label htmlFor="upload-description">
            Description
          </label>

          <textarea
            id="upload-description"
            placeholder="Tell the story behind your creation..."
            value={description}
            disabled={publishing || Boolean(publishedImage)}
            onChange={(event) => {
              setDescription(event.target.value);
              setShowSubmission(false);
              setPublishedImage(null);
            }}
            rows={6}
            maxLength={1000}
          />

          <p className="upload-character-count">
            {description.length}/1000 characters
          </p>

          {error && (
            <p className="upload-studio-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="upload-studio-publish"
            disabled={
              publishing ||
              Boolean(publishedImage) ||
              (isVideo && videoDuration === null)
            }
          >
            {publishedImage
              ? "Published Successfully ✓"
              : "Preview Submission ↗"}
          </button>

          <p className="upload-studio-note">
            Review your creation before publishing it to AESTRA.
          </p>

          <Link
            to="/profile"
            className="upload-studio-back"
          >
            ← Back to Profile
          </Link>
        </div>
      </form>

      {showSubmission && preview && (
        <section className="upload-submission-preview">
          <div className="upload-submission-header">
            <p>AESTRA / PREVIEW</p>

            <h2>
              Your creative <span>vision.</span>
            </h2>
          </div>

          <div className="upload-submission-card">
            {isVideo ? (
              <video
                src={preview}
                controls
                muted
                playsInline
                preload="metadata"
              />
            ) : (
              <img src={preview} alt={title.trim()} />
            )}

            <div className="upload-submission-details">
              <h3>{title.trim()}</h3>

              <p>
                {description.trim() ||
                  "No description added."}
              </p>

              <span>
                {publishedImage
                  ? "PUBLISHED TO AESTRA"
                  : "READY TO PUBLISH"}
              </span>
            </div>
          </div>

          {error && (
            <p
              className="upload-studio-error"
              role="alert"
            >
              {error}
            </p>
          )}

          {publishedImage ? (
            <div className="upload-publish-success" role="status">
              <h3>
                {isVideo ? "Video" : "Image"} published successfully! ✓
              </h3>

              <p>
                Your creation has been saved to AESTRA.
              </p>

              <Link to="/profile">
                Back to Profile →
              </Link>
            </div>
          ) : (
            <button
              type="button"
              className="upload-final-publish"
              disabled={publishing}
              onClick={handlePublish}
            >
              {publishing
                ? "Publishing your creation..."
                : "Publish to AESTRA ↗"}
            </button>
          )}
        </section>
      )}
    </main>
  );
}

export default UploadStudio;