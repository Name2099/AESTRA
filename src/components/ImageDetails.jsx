import { API_URL, requestJson } from "../api";
import { useEffect, useState } from "react";
import {
  Link,
  useParams,
  useLocation,
  useNavigate,
} from "react-router-dom";

import SaveToBoard from "./SaveToBoard";

export default function ImageDetails() {
  const { id } = useParams();
  const { state } = useLocation();

  return (
    <ImageContent
      key={id}
      id={id}
      initialImage={state?.image}
    />
  );
}

function ImageContent({ id, initialImage }) {
  const [image, setImage] = useState(initialImage || null);
  const [loading, setLoading] = useState(true);
  const [imageError, setImageError] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const token = sessionStorage.getItem("aestraToken");

  const user = JSON.parse(
    sessionStorage.getItem("aestraUser") || "null"
  );

  const userId = user?._id || user?.id;

  const [comment, setComment] = useState("");
  const [liking, setLiking] = useState(false);
  const [commentBusy, setCommentBusy] = useState(false);
  const [socialError, setSocialError] = useState("");

  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const [reportMessage, setReportMessage] = useState("");
  const [reportError, setReportError] = useState("");

  const likes = image?.likes || [];
  const comments = image?.comments || [];
  const isVideo = image?.mediaType === "video" || /\/video\/upload\//i.test(image?.imageUrl || "") || /\.(mp4|webm|mov|m4v)(?:[?#]|$)/i.test(image?.imageUrl || "");

const mediaLabel = isVideo ? "Video" : "Image";

const thumbnailUrl = image?.thumbnailUrl
  ? new URL(image.thumbnailUrl, API_URL).href
  : "";

  const liked = likes.some(
    (like) => String(like?._id || like) === String(userId)
  );

  const isCreator =
    ["aestra", "creator", "upload"].includes(initialImage?.source) ||
    Boolean(initialImage?.uploadedBy) ||
    Boolean(initialImage?.filename) ||
    (!/^\d+$/.test(id) && /^[a-f0-9]{24}$/i.test(id));

  const imageId = encodeURIComponent(id);
  const saveSource = isCreator ? "aestra" : "pixabay";
  const [saved, setSaved] = useState([]);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveError, setSaveError] = useState("");
  const isSaved = saved.some((item) =>
    String(item.imageId) === String(id) && item.source === saveSource
  );

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    let latest = 0;
    async function loadSaved() {
      const request = ++latest;
      try {
        const data = await requestJson("/api/auth/saved", {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
          cache: "no-store",
        });
        if (!controller.signal.aborted && request === latest) {
          setSaved(data.images || []);
          setSaveError("");
        }
      } catch (err) {
        if (!controller.signal.aborted && request === latest) {
          setSaveError(err.message || "Unable to check saved status.");
        }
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
  }, [token, id, saveSource]);

  function handleSave() {
    if (!token) return navigate("/login");
    setSaveOpen(true);
  }

  const imageTags = !isCreator
  ? [...new Set(
      (image?.tags || image?.title || "")
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean)
    )]
  : [];

const mobileTitle = isCreator
  ? image?.title || (isVideo ? "Creator video" : "Creator image")
  : imageTags.length
    ? imageTags.slice(0, 2)
        .map((tag) => tag.charAt(0).toUpperCase() + tag.slice(1))
        .join(" · ")
    : "Visual Inspiration";

  // Load image details
  useEffect(() => {
    const controller = new AbortController();

    async function loadDetails() {
      try {
        const endpoint = isCreator
          ? `/api/uploads/${imageId}`
          : `/api/photos/${imageId}`;

        const data = await requestJson(endpoint, {
          signal: controller.signal,
        }, "Unable to load image details.");

        if (!controller.signal.aborted) {
          setImage(data.image || data.photo);
          setImageError(false);
        }
      } catch (err) {
        if (!controller.signal.aborted)
          setError(err.message);
      } finally {
        if (!controller.signal.aborted)
          setLoading(false);
      }
    }

    loadDetails();
    return () => controller.abort();
  }, [imageId, isCreator]);

  const creatorPath = image?.imageUrl || image?.image ||
    (image?.filename
      ? `/api/uploads/files/${encodeURIComponent(image.filename)}`
      : "");

  const imageUrl = isCreator
    ? creatorPath ? new URL(creatorPath, API_URL).href : ""
    : `${API_URL}/api/image/${imageId}`;

  const creatorName =
    image?.uploadedBy?.name ||
    image?.photographer ||
    image?.creatorName ||
    "Unknown";
  const creatorId =
    image?.uploadedBy?._id ||
    image?.uploadedBy?.id ||
    (typeof image?.uploadedBy === "string" ? image.uploadedBy : null);

  // LIKE AND UNLIKE IMAGE
  async function handleLike() {
    if (!token) {
      navigate("/login");
      return;
    }

    if (liking || loading || !isCreator) return;

    setLiking(true);
    setSocialError("");

    try {
      await requestJson(`/api/uploads/${imageId}/like`, {
        method: liked ? "DELETE" : "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }, "");

      // Reload the latest likes from the database
      const updatedData = await requestJson(`/api/uploads/${imageId}`, undefined, "");

      setImage((previous) => ({
        ...previous,
        likes: updatedData.image.likes || [],
      }));
    } catch (err) {
      setSocialError(err.message);
    } finally {
      setLiking(false);
    }
  }

  // ADD COMMENT
  async function handleComment(event) {
    event.preventDefault();

    if (!token) {
      navigate("/login");
      return;
    }

    if (
      !comment.trim() ||
      commentBusy ||
      loading ||
      !isCreator
    ) return;

    setCommentBusy(true);
    setSocialError("");

    try {
      const data = await requestJson(`/api/uploads/${imageId}/comments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          text: comment.trim(),
        }),
      }, "");

      setImage((previous) => ({
        ...previous,
        comments: data.comments,
      }));

      setComment("");
    } catch (err) {
      setSocialError(err.message);
    } finally {
      setCommentBusy(false);
    }
  }

  // DELETE COMMENT
  async function handleDeleteComment(commentId) {
    if (!token || commentBusy) return;

    if (!window.confirm("Delete this comment?")) return;

    setCommentBusy(true);
    setSocialError("");

    try {
      const data = await requestJson(`/api/uploads/${imageId}/comments/${commentId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }, "");

      setImage((previous) => ({
        ...previous,
        comments: data.comments,
      }));
    } catch (err) {
      setSocialError(err.message);
    } finally {
      setCommentBusy(false);
    }
  }

  // Report an uploaded image
  async function handleReport(event) {
    event.preventDefault();
    if (!token) { navigate("/login"); return; }
    if (!isCreator || loading || !image || reportBusy || !reason.trim()) return;
    setReportBusy(true);
    setReportError("");
    try {
      const data = await requestJson("/api/reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ imageId: id, reason: reason.trim() }),
      }, "Unable to report image.");
      setReportMessage(data.message || "Image reported successfully");
      setReason("");
      setReportOpen(false);
    } catch (err) {
      setReportError(err.message);
    } finally {
      setReportBusy(false);
    }
  }

  // Download image directly
  async function handleDownload() {
  if (downloading || !imageUrl) return;

  setDownloading(true);
  setError("");

  try {
    const url = isCreator
      ? imageUrl
      : `${API_URL}/api/download/${imageId}`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Unable to download file.");
    }

    const blob = await response.blob();

    const extensions = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "image/gif": "gif",
      "video/mp4": "mp4",
      "video/webm": "webm",
    };

    const extension = extensions[
      blob.type.split(";")[0].trim().toLowerCase()
    ];

    if (!extension) {
      throw new Error("Unsupported download file.");
    }

    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = objectUrl;

    link.download =
      `aestra-${mediaLabel.toLowerCase()}-${id}.${extension}`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 1000);

  } catch (err) {
    setError(err.message);
  } finally {
    setDownloading(false);
  }
}

  return (
    <main className="image-details-page">
      <Link to="/explore" className="image-details-back">
        ← Back to Explore
      </Link>

      <div className="image-details-layout">

        <div className="image-details-preview">
  {loading && !imageUrl ? (
    <p>Loading {mediaLabel.toLowerCase()}...</p>
  ) : imageError || !imageUrl ? (
    <p className="image-details-error">
      This {mediaLabel.toLowerCase()} could not be loaded.
    </p>
  ) : isVideo ? (
    <video
  key={imageUrl}
  src={`${imageUrl.split("#")[0]}#t=0.1`}
  poster={thumbnailUrl || undefined}
  className="image-details-video"
  controls
  playsInline
  preload="auto"
  onError={() => setImageError(true)}
/>
  ) : (
    <img
      key={imageUrl}
      src={imageUrl}
      alt={image?.title || `AESTRA image ${id}`}
      onError={() => setImageError(true)}
    />
  )}
</div>

        <div className="image-details-info">
          <div className="details-action-row">
            {isCreator && !loading && image && (<>    {/* LIKE BUTTON */}
    <div className="image-social-actions">
      <button
        type="button"
        className={`image-like-btn ${liked ? "liked" : ""}`}
        onClick={handleLike}
        disabled={liking}
        aria-pressed={liked}
      >
        <span>{liked ? "♥" : "♡"}</span>
        {likes.length} {likes.length === 1 ? "Like" : "Likes"}
      </button>

      <button type="button" className="image-comment-count" onClick={() => document.getElementById("details-comments")?.scrollIntoView({behavior: "smooth", block: "start"})} aria-label={`${comments.length} comments`}><span aria-hidden="true">💬</span> {comments.length}</button>
    </div>

</>)}
          <div className="details-download-save">
          <button
            type="button"
            className="image-details-download"
            onClick={handleDownload}
            disabled={downloading || !imageUrl || imageError}
          >
            {downloading
  ? "Downloading..."
  : `↓ Download ${mediaLabel}`}
          </button>
          <button
            type="button"
            className={`details-save-btn ${isSaved ? "is-saved" : ""}`}
            onClick={handleSave}
            disabled={loading || !image || saveOpen}
            aria-haspopup="dialog"
            aria-label={isSaved ? "Saved — manage moodboards" : "Save to moodboard"}
          >
            <span aria-hidden="true">{isSaved ? "♥" : "♡"}</span>
            {isSaved ? "Saved" : "Save"}
          </button>
          </div>
          </div>
          {saveError && <p className="image-details-error" role="alert">{saveError}</p>}
          <h1 className="details-mobile-title">
  {mobileTitle}
</h1>
          <p className="image-details-eyebrow">
            AESTRA / {isCreator ? "CREATOR" : "IMAGE"} COLLECTION
          </p>

          <h1 className="details-desktop-title">
            {isCreator ? "Creator" : "Visual"}{" "}
            <span>{isCreator ? "vision." : "inspiration."}</span>
          </h1>

          {loading && (
            <p className="image-details-description">
              Loading image details...
            </p>
          )}

          {isCreator && image?.title && (
            <h2 className="image-details-title">
              {image.title}
            </h2>
          )}

          {isCreator ? (
  <p className="image-details-description">
    {image?.description ||
      "An original creation shared on AESTRA."}
  </p>
) : (
  <div className="details-tags-section">
    <h3>Image tags</h3>

    <div className="details-tags">
      {imageTags.map((tag) => (
        <span key={tag} className="details-tag">
          {tag}
        </span>
      ))}
    </div>
  </div>
)}

          <p className="image-details-description">
  {isCreator ? "Created by" : "Photographer"}:{" "}

  {isCreator && creatorId ? (
    <Link
      to={`/creator/${creatorId}`}
      className="creator-name-link"
    >
      {creatorName}
    </Link>
  ) : (
    creatorName
  )}
</p>

          <p className="image-details-id">
  {mediaLabel} ID: {id}
</p>

{isVideo && (
  <div className="details-video-info">
    <span>VIDEO</span>

    {image?.duration > 0 && (
      <span>
        {Math.ceil(image.duration)} seconds
      </span>
    )}

    <span>
      {image?.filename?.split(".").pop()?.toUpperCase()
        || "VIDEO"}
    </span>
  </div>
)}

{isCreator && !loading && image && !error && (
  <div className="aestra-report">
    <button type="button" className="aestra-report-trigger" onClick={() => {
      if (!token) { navigate("/login"); return; }
      setReportError("");
      setReportMessage("");
      setReportOpen(true);
    }} aria-label={`Report ${mediaLabel}`}>⚑ <span>Report {mediaLabel}</span></button>
    {reportMessage && <p role="status">{reportMessage}</p>}
    {reportOpen && (
      <form className="aestra-report-form" onSubmit={handleReport}>
              <h3>Report {mediaLabel.toLowerCase()}</h3>
        <label htmlFor="report-reason">Reason for reporting</label>
        <textarea id="report-reason" value={reason} maxLength={300}
          required rows={4} disabled={reportBusy}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Describe the issue..." />
        {reportError && <p className="image-details-error" role="alert">{reportError}</p>}
        <div className="aestra-report-actions">
          <button type="button" disabled={reportBusy} onClick={() => {
            setReportOpen(false); setReason(""); setReportError("");
          }}>Cancel</button>
          <button type="submit" disabled={reportBusy || !reason.trim()}>
            {reportBusy ? "Submitting..." : "Submit Report"}
          </button>
        </div>
      </form>
    )}
  </div>
)}

{isCreator && !loading && image && (
  <section className="image-social-section">

    {/* COMMENT SECTION */}
    <div className="image-comments-section" id="details-comments">
      <h3>Comments ({comments.length})</h3>

      {token ? (
        <form
          className="image-comment-form"
          onSubmit={handleComment}
        >
          <input
            type="text"
            placeholder="Write a comment..."
            aria-label="Write a comment"
            value={comment}
            maxLength={500}
            onChange={(e) => setComment(e.target.value)}
          />

          <button
            type="submit"
            disabled={commentBusy || !comment.trim()}
          >
            {commentBusy ? "Wait..." : "Post"}
          </button>
        </form>
      ) : (
        <p className="image-comment-login">
          <Link to="/login">Sign in</Link> to leave a comment.
        </p>
      )}

      {socialError && (
        <p className="image-details-error" role="alert">
          {socialError}
        </p>
      )}

      <div className="image-comments-list">

        {comments.length === 0 && (
          <p className="image-no-comments">
            No comments yet. Be the first to comment!
          </p>
        )}

        {comments.map((item) => (
          <div
            className="image-comment-item"
            key={item._id}
          >
            <div className="image-comment-avatar">
              {item.user?.avatar ? (
                <img
                  src={item.user.avatar}
                  alt=""
                />
              ) : (
                (item.user?.name || "U")
                  .charAt(0)
                  .toUpperCase()
              )}
            </div>

            <div className="image-comment-content">
              <div className="image-comment-header">

                {item.user?._id ? (
                  <Link
                    to={`/creator/${item.user._id}`}
                    className="creator-name-link"
                  >
                    {item.user.name}
                  </Link>
                ) : (
                  <strong>Unknown user</strong>
                )}

                {item.createdAt && (
                  <small>
                    {new Date(
                      item.createdAt
                    ).toLocaleDateString()}
                  </small>
                )}
              </div>

              <p>{item.text}</p>

              {token &&
                userId &&
                String(item.user?._id) === String(userId) && (
                  <button
                    type="button"
                    className="image-comment-delete"
                    disabled={commentBusy}
                    onClick={() =>
                      handleDeleteComment(item._id)
                    }
                  >
                    Delete
                  </button>
                )}
            </div>
          </div>
        ))}
      </div>
    </div>
  </section>
)}

          {error && (
            <p className="image-details-error" role="alert">
              {error}
            </p>
          )}

          <p className="image-details-note">
            {isCreator
              ? "Original creation shared by an AESTRA creator."
              : "Images are provided through Pixabay."}
          </p>
        </div>
      </div>
      {saveOpen && (
        <SaveToBoard
          key={`${saveSource}:${id}`}
          imageId={String(id)}
          source={saveSource}
          onClose={() => {
            setSaveOpen(false);
            window.dispatchEvent(new Event("aestraSavedImagesUpdated"));
          }}
        />
      )}
    </main>
  );
}