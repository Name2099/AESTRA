import { API_URL, requestJson } from "../api";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Moodboards from "./Moodboards";


const keyOf = image => `${image.source}:${image.imageId}`;

const getTitle = image => image.title ||
  (image.source === "pixabay"
    ? `Pixabay photo ${image.imageId}`
    : "Creator image unavailable");

// Retrieve saved image details
async function resolveImage(ref, signal) {
  const id = encodeURIComponent(ref.imageId);
  const creator = ref.source === "aestra";

  const fallback = {
    ...ref,
    id: ref.imageId,
    image: creator ? "" : `${API_URL}/api/image/${id}`,
  };

  try {
    const data = await requestJson(
      `${creator ? "/api/uploads/" : "/api/photos/"}${id}`,
      { signal }
    );

    const item = creator ? data.image : data.photo;

    if (!item) return fallback;

    return {
      ...item,
      ...fallback,
      mediaType: creator
  ? item.mediaType || "image"
  : "image",

thumbnailUrl: creator && item.thumbnailUrl
  ? new URL(item.thumbnailUrl, API_URL).href
  : "",

duration: creator ? item.duration || 0 : 0,
      image: creator
        ? new URL(item.imageUrl, API_URL).href
        : fallback.image,
      title: creator
        ? item.title
        : item.title?.split(",").slice(0, 3).map(t => t.trim()).join(" • "),
      photographer: creator
        ? item.uploadedBy?.name || "AESTRA creator"
        : item.photographer,
    };
  } catch (error) {
    if (signal.aborted) throw error;
    return fallback;
  }
}

// Image preview
function SavedImagePreview({ image }) {
  const [retry, setRetry] = useState(0);

  const isVideo = image.mediaType === "video";
  const [posterFailed, setPosterFailed] = useState(false);
  const cloudPoster = /res\.cloudinary\.com\//i.test(image.image || "") && /\/video\/upload\//.test(image.image || "")
    ? image.image.split("?")[0].replace(/\/video\/upload\//, "/video/upload/so_0,w_640,c_limit,f_jpg/").replace(/\.[^/.]+$/, ".jpg")
    : "";
  const poster = image.thumbnailUrl || cloudPoster;

  const source = image.image || "";

  const url = retry === 1 && source
    ? `${source}${source.includes("?") ? "&" : "?"}retry=1`
    : source;

  function handleError() {
    setRetry(n => n + 1);
  }

  return (
    <div className="saved-image-preview">
      {!url || retry > 1 ? (
        <div className="saved-image-placeholder">
          <span>◇</span>

          <p>
            {isVideo
              ? "Video unavailable"
              : "Image unavailable"}
          </p>
        </div>
      ) : isVideo ? (
        <>
          {poster && !posterFailed ? (
            <img src={poster} alt={getTitle(image)} loading="lazy"
              onError={() => setPosterFailed(true)} />
          ) : (
            <video key={url} src={url} muted playsInline preload="auto"
              aria-label={getTitle(image)}
              onLoadedData={event => {
                const video = event.currentTarget;
                if (video.duration > 0 && video.currentTime === 0) {
                  video.currentTime = Math.min(0.1, video.duration / 2);
                }
              }}
              onError={handleError} />
          )}

          <span className="saved-video-badge">
            ▶ VIDEO
          </span>

          {image.duration > 0 && (
            <span className="saved-video-duration">
              {Math.ceil(image.duration)}s
            </span>
          )}
        </>
      ) : (
        <img
          key={url}
          src={url}
          alt={getTitle(image)}
          loading="lazy"
          onError={handleError}
        />
      )}
    </div>
  );
}

// Main component
export default function SavedImages() {
  const token = sessionStorage.getItem("aestraToken");
  const [activeTab, setActiveTab] = useState("images");

  if (!token) {
    return <Collection key="guest" token={token} />;
  }

  return (
    <div className="collections-container">

      <div className="collections-tabs" role="group"
        aria-label="Collection type">

        <button
          type="button"
          className={activeTab === "images" ? "active" : ""}
          aria-pressed={activeTab === "images"}
          onClick={() => setActiveTab("images")}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <path d="M6 3h12v18l-6-4-6 4z" />
          </svg>

          All Saved
        </button>

        <button
          type="button"
          className={activeTab === "boards" ? "active" : ""}
          aria-pressed={activeTab === "boards"}
          onClick={() => setActiveTab("boards")}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          >
            <path d="M3 5h7l2 3h9v12H3z" />
          </svg>

          Moodboards
        </button>

      </div>

      {activeTab === "images" ? (
        <Collection key={token} token={token} />
      ) : (
        <Moodboards key={token} />
      )}

    </div>
  );
}

function Collection({ token }) {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Load personal collection
  useEffect(() => {
    if (!token) return;

    let controller;

    async function load() {
      controller?.abort();
      controller = new AbortController();

      const { signal } = controller;

      setLoading(true);
      setError("");

      try {
        const data = await requestJson("/api/auth/saved", {
          headers: { Authorization: `Bearer ${token}` },
          signal,
          cache: "no-store",
        });

        const refs = Array.isArray(data.images) ? data.images : [];
        const results = [];

        // Load six images at a time
        for (let i = 0; i < refs.length; i += 6) {
          results.push(
            ...await Promise.all(
              refs.slice(i, i + 6).map(ref => resolveImage(ref, signal))
            )
          );
        }

        if (!signal.aborted) setImages(results);
      } catch (err) {
        if (!signal.aborted) setError(err.message);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }

    load();

    window.addEventListener("aestraSavedImagesUpdated", load);
    window.addEventListener("focus", load);

    return () => {
      controller?.abort();
      window.removeEventListener("aestraSavedImagesUpdated", load);
      window.removeEventListener("focus", load);
    };
  }, [token]);

  // Remove saved image
  async function removeImage(image) {
    if (!token || busy) return;

    setBusy(true);
    setError("");

    try {
      await requestJson(
        `/api/auth/saved/${image.source}/${encodeURIComponent(image.imageId)}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (sessionStorage.getItem("aestraToken") !== token) return;

      setImages(old =>
        old.filter(item => keyOf(item) !== keyOf(image))
      );

      window.dispatchEvent(new Event("aestraSavedImagesUpdated"));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const videoCount = images.filter(item => item.mediaType === "video").length;
  const imageCount = images.length - videoCount;

  return (
    <section className="saved-collection-page">

      <div className="saved-collection-header">
        <p>YOUR CREATIVE SPACE</p>
        <h1>Saved <span>Collections.</span></h1>

        <p className="saved-collection-description">
          Your favorite inspirations, all in one place.
        </p>

        {token && !loading && !error && (
          <p className="saved-collection-count">
  {imageCount} {imageCount === 1 ? "image" : "images"}
  {" · "}
  {videoCount} {videoCount === 1 ? "video" : "videos"}
</p>
        )}
      </div>

      {error && (
        <p className="saved-collection-error" role="alert">
          {error}
        </p>
      )}

      {!token ? (
        <div className="saved-empty">
          <h2>Sign in to view your collection.</h2>
          <Link to="/login">Sign in →</Link>
        </div>
      ) : loading ? (
        <div className="saved-empty">
          <p>Loading your collection...</p>
        </div>
      ) : images.length === 0 ? (
        !error && (
          <div className="saved-empty">
            <span className="saved-empty-icon">♡</span>
            <h2>No saved creations yet.</h2>

<p>
  Explore AESTRA and save images and videos you love.
</p>

<Link to="/explore">Explore Creations →</Link>
          </div>
        )
      ) : (
        <div className="saved-collection-grid">
          {images.map(image => (
            <div className="saved-collection-card" key={keyOf(image)}>

              <Link
                to={`/image/${image.imageId}`}
                state={{
                  image: {
                    ...image,
                    source: image.source === "aestra" ? "creator" : "pixabay",
                    originalId: image.imageId,
                    imageUrl: image.image,
                    isUploaded: image.source === "aestra",
                  },
                }}
                aria-label={`View ${getTitle(image)}`}
              >
                <SavedImagePreview
                  key={`${keyOf(image)}:${image.image}`}
                  image={image}
                />
              </Link>

              <div className="saved-collection-info">
                <p className="saved-image-title">{getTitle(image)}</p>

                <p className="saved-image-photographer">
                  By {image.photographer ||
                    (image.source === "aestra"
                      ? "AESTRA creator"
                      : "Pixabay contributor")}
                </p>

                <button
                  type="button"
                  className="saved-remove-btn"
                  aria-label={`Remove ${getTitle(image)} from saved creations`}
                  title="Remove from saved creations"
                  disabled={busy}
                  onClick={() => removeImage(image)}
                >
                  <span aria-hidden="true">♥</span><span className="saved-remove-label"> Remove</span>
                </button>
              </div>

            </div>
          ))}
        </div>
      )}
    </section>
  );
}