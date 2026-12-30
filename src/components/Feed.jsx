
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { API_URL as API } from "../api";

// SUPPORT LOCAL AND CLOUDINARY MEDIA
function getImageUrl(imageUrl) {
  if (!imageUrl || typeof imageUrl !== "string") {
    return undefined;
  }

  const url = imageUrl.trim();

  if (!url) {
    return undefined;
  }

  if (/^https?:\/\//i.test(url)) {
    return url;
  }

  if (url.startsWith("//")) {
    return `https:${url}`;
  }

  if (url.startsWith("data:image/")) {
    return url;
  }

  return `${API}/${url.replace(/^\/+/, "")}`;
}

// IDENTIFY VIDEO POSTS
function isVideo(image) {
  return (
    image.mediaType === "video" ||
    /\/video\/upload\//i.test(image.imageUrl || "") ||
    /\.(mp4|webm|mov|m4v|ogg)(?:[?#]|$)/i.test(
      image.imageUrl || ""
    )
  );
}

export default function Feed({ type }) {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const token = sessionStorage.getItem("aestraToken");

  useEffect(() => {
    const controller = new AbortController();

    async function loadFeed() {
      setLoading(true);
      setError("");
      setImages([]);

      if (type === "following" && !token) {
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(
          `${API}/api/feed/${type}`,
          {
            headers: token
              ? { Authorization: `Bearer ${token}` }
              : {},
            signal: controller.signal,
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to load feed"
          );
        }

        setImages(data.images || []);

      } catch (error) {
        if (!controller.signal.aborted) {
          setError(error.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadFeed();

    return () => controller.abort();
  }, [type, token]);

  if (type === "following" && !token) {
    return (
      <div className="feed-empty">
        <h2>Discover your favourite creators</h2>

        <p>
          Sign in to see images from creators you follow.
        </p>

        <Link to="/login">Sign in</Link>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="feed-empty">
        Loading images...
      </div>
    );
  }

  if (error) {
    return (
      <div className="feed-empty">
        {error}
      </div>
    );
  }

  if (images.length === 0) {
    return (
      <div className="feed-empty">
        <h2>No images yet</h2>

        <p>
          {type === "following"
            ? "Follow creators to discover their latest images."
            : "Popular creator images will appear here."}
        </p>

        <Link to="/explore">Explore images</Link>
      </div>
    );
  }

  return (
    <section className="social-feed">
      <div className="feed-heading">
        <h2>
          {type === "following"
            ? "Your Following Feed"
            : "Trending Now"}
        </h2>

        <p>
          {type === "following"
            ? "Latest images and videos from creators you follow."
            : "Discover popular posts from the AESTRA community."}
        </p>
      </div>

      <div className="feed-grid">
        {images.map((image) => (
          <article
            className="feed-card"
            key={image._id}
          >
            <Link
              to={`/image/${image._id}`}
              className="feed-image-link"
            >

              {/* VIDEO OR IMAGE */}

              {isVideo(image) ? (
                <>
                  <video
                    className="feed-video"
                    src={getImageUrl(image.imageUrl)}
                    poster={getImageUrl(image.thumbnailUrl)}
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    aria-label={image.title}
                  />

                  <span className="feed-video-badge">
                    ▶ Video
                  </span>
                </>
              ) : (
                <img
                  src={getImageUrl(image.imageUrl)}
                  alt={image.title}
                  loading="lazy"
                />
              )}

            </Link>

            <div className="feed-card-info">
              <h3>{image.title}</h3>

              {image.uploadedBy ? (
                <Link
                  className="feed-creator"
                  to={`/creator/${image.uploadedBy._id}`}
                >
                  {image.uploadedBy.name}
                </Link>
              ) : (
                <p>Unknown creator</p>
              )}

              <div className="feed-stats">
                <span>
                  ♡ {image.likes?.length || 0}
                </span>

                <span>
                  💬 {image.comments?.length || 0}
                </span>

                {type === "trending" && (
                  <span className="feed-trending-score">
                    ↗ {image.score || 0}
                  </span>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
