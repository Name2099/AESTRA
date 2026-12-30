
import { API_URL } from "../api";
import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import ConnectionsModal from "./ConnectionsModal";

function getVideoThumbnail(image, imageUrl) {
  if (image.thumbnailUrl) {
    return new URL(image.thumbnailUrl, API_URL).href;
  }

  if (
    imageUrl.includes("res.cloudinary.com/") &&
    imageUrl.includes("/video/upload/")
  ) {
    const url = new URL(imageUrl);

    url.pathname = url.pathname
      .replace(
        "/video/upload/",
        "/video/upload/so_1,w_600,c_limit/"
      )
      .replace(/\.[^/.]+$/, ".jpg");

    return url.href;
  }

  return "";
}

export default function CreatorProfile() {
  const { id } = useParams();

  return <CreatorContent key={id} id={id} />;
}

function CreatorContent({ id }) {
  const [connections, setConnections] = useState(null);
  const navigate = useNavigate();
  const token = sessionStorage.getItem("aestraToken");

  const [creator, setCreator] = useState(null);
  const [images, setImages] = useState([]);
  const [following, setFollowing] = useState(false);
  const [ownProfile, setOwnProfile] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [authReady, setAuthReady] = useState(!token);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadCreator() {
      try {
        const response = await fetch(
          `${API_URL}/api/auth/creator/${id}`,
          { signal: controller.signal }
        );

        const data = await response.json();

        if (!response.ok)
          throw new Error(data.message);

        setCreator(data.user);
        setImages(data.images || []);
      } catch (err) {
        if (!controller.signal.aborted)
          setError(err.message);
      } finally {
        if (!controller.signal.aborted)
          setLoading(false);
      }
    }

    async function checkFollowing() {
      if (!token) return;

      try {
        const response = await fetch(
          `${API_URL}/api/auth/profile`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
          }
        );

        if (!response.ok)
          throw new Error("Unable to verify your account.");

        const data = await response.json();

        setOwnProfile(String(data.user._id) === id);

        setFollowing(
          (data.user.following || []).some(
            (userId) => String(userId) === id
          )
        );

        setAuthReady(true);
      } catch (err) {
        if (!controller.signal.aborted)
          setError(err.message);
      }
    }

    loadCreator();
    checkFollowing();

    return () => controller.abort();
  }, [id, token]);

  async function handleFollow() {
    if (!token) {
      navigate("/login");
      return;
    }

    if (busy || ownProfile || !authReady) return;

    setBusy(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/api/auth/follow/${id}`,
        {
          method: following ? "DELETE" : "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok)
        throw new Error(data.message);

      setFollowing(data.following);

      setCreator((previous) => ({
        ...previous,
        followers: data.followers,
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading)
    return (
      <main className="creator-page">
        Loading profile...
      </main>
    );

  if (!creator)
    return (
      <main className="creator-page">
        {error || "Creator not found."}
      </main>
    );

  return (
    <main className="creator-page">
      <Link to="/explore" className="image-details-back">
        ← Back to Explore
      </Link>

      <div className="creator-header">
        <div className="creator-avatar">
          {creator.avatar ? (
            <img src={creator.avatar} alt={creator.name} />
          ) : (
            creator.name.charAt(0).toUpperCase()
          )}
        </div>

        <div className="creator-info">
          <p className="creator-eyebrow">
            AESTRA / CREATOR
          </p>

          <h1>{creator.name}</h1>

          <p>{creator.bio || "AESTRA Creative Artist"}</p>

          <div className="creator-stats">
            <span className="creator-stat">
              <b>{images.length}</b>
              <span>Uploads</span>
            </span>

            <button
              type="button"
              className="profile-stat-button creator-stat"
              onClick={() => setConnections("followers")}
            >
              <b>{creator.followers}</b>
              <span>Followers</span>
            </button>

            <button
              type="button"
              className="profile-stat-button creator-stat"
              onClick={() => setConnections("following")}
            >
              <b>{creator.following}</b>
              <span>Following</span>
            </button>
          </div>
        </div>

        {ownProfile ? (
          <Link to="/profile" className="creator-follow-btn">
            My Profile
          </Link>
        ) : (
          <button
            type="button"
            className="creator-follow-btn"
            onClick={handleFollow}
            disabled={busy || !authReady}
          >
            {busy
              ? "Please wait..."
              : following
              ? "Unfollow"
              : "+ Follow"}
          </button>
        )}
      </div>

      {error && <p role="alert">{error}</p>}

      <h2 className="creator-gallery-title">
        Creative Portfolio
      </h2>

      {images.length === 0 && (
        <p>No creations published yet.</p>
      )}

      <div className="creator-gallery">
        {images.map((image) => {
          const isVideo = image.mediaType === "video";

          const imageUrl = new URL(
            image.imageUrl,
            API_URL
          ).href;

          const cloudPoster =
  /res\.cloudinary\.com\//i.test(imageUrl) &&
  imageUrl.includes("/video/upload/")
    ? imageUrl
        .split("?")[0]
        .replace(
          "/video/upload/",
          "/video/upload/so_1,w_640,c_limit,f_jpg/"
        )
        .replace(/\.[^/.]+$/, ".jpg")
    : "";

const thumbnailUrl =
  cloudPoster ||
  (image.thumbnailUrl
    ? new URL(image.thumbnailUrl, API_URL).href
    : "");

          return (
            <Link
              key={image._id}
              to={`/image/${image._id}`}
              className="creator-image-card"
              state={{
                image: {
                  ...image,
                  id: image._id,
                  image: imageUrl,
                  source: "creator",
                  photographer: creator.name,
                },
              }}
            >
              <div className="creator-media-preview">
  {isVideo ? (
    <>
      {thumbnailUrl ? (
        <img
          src={thumbnailUrl}
          alt={image.title || "Video preview"}
          loading="lazy"
          onError={(event) => {
            if (image.thumbnailUrl) {
              const fallback = new URL(
                image.thumbnailUrl,
                API_URL
              ).href;

              if (event.currentTarget.src !== fallback) {
                event.currentTarget.src = fallback;
              }
            }
          }}
        />
      ) : (
        <video
          src={`${imageUrl}#t=0.1`}
          muted
          playsInline
          preload="metadata"
        />
      )}

      <span className="creator-video-badge">
        ▶ VIDEO
      </span>

      {image.duration > 0 && (
        <span className="creator-video-duration">
          {Math.ceil(image.duration)}s
        </span>
      )}
    </>
  ) : (
    <img
      src={imageUrl}
      alt={image.title}
      loading="lazy"
    />
  )}
</div>

              <h3>{image.title}</h3>
            </Link>
          );
        })}
      </div>

      {connections && (
        <ConnectionsModal
          key={`${id}-${connections}`}
          userId={id}
          type={connections}
          onClose={() => setConnections(null)}
        />
      )}
    </main>
  );
}
