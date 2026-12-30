import { API_URL, requestJson } from "../api";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";


// API request
async function request(path, options = {}) {
  const token = sessionStorage.getItem("aestraToken");

  return requestJson(path, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });
}

// Display saved image
function BoardImage({ image, cover = false }) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const [mediaType, setMediaType] = useState("image");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadImage() {
      try {
        if (image.source === "pixabay") {
          setUrl(
            `${API_URL}/api/image/${image.imageId}`
          );
          return;
        }

        const data = await request(
          `/api/uploads/${image.imageId}`,
          { signal: controller.signal }
        );

        const photo = data.image || data;

        const path =
          photo.imageUrl ||
          photo.image ||
          (photo.filename
            ? `/api/uploads/files/${photo.filename}`
            : "");

        if (!path) {
          throw new Error("Creation unavailable.");
        }

        if (!controller.signal.aborted) {
          setUrl(new URL(path, API_URL).href);

          setMediaType(photo.mediaType === "video" || /\/video\/upload\/|\.(mp4|webm|mov|m4v)(?:[?#]|$)/i.test(path) ? "video" : "image");

          setThumbnailUrl(
            photo.thumbnailUrl
              ? new URL(
                  photo.thumbnailUrl,
                  API_URL
                ).href
              : ""
          );

          setDuration(photo.duration || 0);
        }
      } catch {
        if (!controller.signal.aborted) {
          setFailed(true);
        }
      }
    }

    loadImage();

    return () => controller.abort();
  }, [image.imageId, image.source]);

  if (failed) {
    return (
      <div className="board-placeholder">
        Creation unavailable
      </div>
    );
  }

  if (!url) {
    return (
      <div className="board-placeholder">
        Loading...
      </div>
    );
  }

  if (mediaType === "video") {
    return (
      <div className="board-video-preview">
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt="Video thumbnail"
            loading="lazy"
            onError={() => setThumbnailUrl("")}
          />
        ) : (
          <video
            src={`${url.split("#")[0]}#t=0.1`}
            poster={thumbnailUrl || undefined}
            muted
            loop
            playsInline
            preload="metadata"
            onMouseEnter={(event) => {
              if (!cover) {
                event.currentTarget.play().catch(() => {});
              }
            }}
            onMouseLeave={(event) => {
              event.currentTarget.pause();
            }}
            onError={() => setFailed(true)}
          />
        )}

        <span className="board-video-badge">
          {cover ? "▶" : "▶ VIDEO"}
        </span>

        {!cover && duration > 0 && (
          <span className="board-video-duration">
            {Math.ceil(duration)}s
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={url}
      alt="Moodboard inspiration"
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

// Moodboard cover collage
function BoardCover({ board }) {
  const images = board.images.slice(0, 4);

  return (
    <div className={`board-cover cover-${images.length}`}>
      {images.length === 0 ? (
        <div className="board-empty-cover">
          <svg
            width="40"
            height="40"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
          >
            <path d="M3 5h7l2 3h9v12H3z" />
          </svg>
          <span>Empty moodboard</span>
        </div>
      ) : (
        images.map((image) => (
          <BoardImage
  key={`${image.source}-${image.imageId}`}
  image={image}
  cover={true}
/>
        ))
      )}
    </div>
  );
}

export default function Moodboards() {
  const token = sessionStorage.getItem("aestraToken");

  return token ? (
    <MoodboardsContent key={token} />
  ) : (
    <section className="moodboards-page">
      <h1>My Moodboards</h1>
      <p>Please sign in to view your moodboards.</p>
      <Link to="/login">Sign in</Link>
    </section>
  );
}

function MoodboardsContent() {
  const [boards, setBoards] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [menuId, setMenuId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const selectedBoard = boards.find(
    (board) => board._id === selectedId
  );

  // Load personal moodboards
  useEffect(() => {
    const controller = new AbortController();

    async function loadBoards() {
      try {
        const data = await request("/api/moodboards", {
          signal: controller.signal,
        });

        if (!controller.signal.aborted) {
          setBoards(data.boards || []);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadBoards();

    return () => controller.abort();
  }, []);

  // Open create form
  function openCreate() {
    setName("");
    setEditingId(null);
    setShowForm(true);
    setError("");
  }

  // Open rename form
  function openRename(board) {
    setMenuId(null);
    setName(board.name);
    setEditingId(board._id);
    setShowForm(true);
    setError("");
  }

  // Create or rename moodboard
  async function saveBoard(event) {
    event.preventDefault();

    if (!name.trim() || busy) return;

    setBusy(true);
    setError("");

    try {
      const path = editingId
        ? `/api/moodboards/${editingId}`
        : "/api/moodboards";

      const data = await request(path, {
        method: editingId ? "PATCH" : "POST",
        body: JSON.stringify({
          name: name.trim(),
        }),
      });

      setBoards((old) =>
        editingId
          ? old.map((board) =>
              board._id === editingId
                ? data.board
                : board
            )
          : [data.board, ...old]
      );

      setShowForm(false);
      setName("");
      setEditingId(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // Delete moodboard
  async function deleteBoard(board) {
    if (busy) return;

    const confirmed = window.confirm(
      `Delete "${board.name}"? This cannot be undone.`
    );

    setMenuId(null);
    if (!confirmed) return;

    setBusy(true);
    setError("");

    try {
      await request(`/api/moodboards/${board._id}`, {
        method: "DELETE",
      });

      setBoards((old) =>
        old.filter((item) => item._id !== board._id)
      );

      if (selectedId === board._id) {
        setSelectedId(null);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // Remove image from moodboard
  async function removeImage(board, image) {
    if (busy) return;

    setBusy(true);
    setError("");

    try {
      const data = await request(
        `/api/moodboards/${board._id}/images/${image.source}/${encodeURIComponent(image.imageId)}`,
        { method: "DELETE" }
      );

      setBoards((old) =>
        old.map((item) =>
          item._id === board._id
            ? data.board
            : item
        )
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="moodboards-page">
      <div className="moodboards-heading">
        <p>YOUR PERSONAL INSPIRATION</p>

        <h1>
          {selectedBoard
            ? selectedBoard.name
            : "My Moodboards"}
        </h1>

        <span>
          {selectedBoard
            ? `${selectedBoard.images.length} saved Creations`
            : "A personal space for everything that inspires you."}
        </span>
      </div>

      {error && (
        <p className="moodboard-error" role="alert">
          {error}
        </p>
      )}

      {loading && <p>Loading your moodboards...</p>}

      {!loading && !selectedBoard && (
        <div className="moodboards-grid">
          {boards.map((board) => (
            <article
              className="moodboard-card"
              key={board._id}
            >
              <button
                type="button"
                className="board-open-btn"
                onClick={() => setSelectedId(board._id)}
                aria-label={`Open ${board.name}`}
              >
                <BoardCover board={board} />
              </button>

              <div className="board-card-info">
                <div className="board-title-row">
                  <h3>{board.name}</h3>
                  <button type="button" className="board-menu-toggle"
                    aria-label={`Options for ${board.name}`}
                    aria-expanded={menuId === board._id}
                    onClick={() => setMenuId(menuId === board._id ? null : board._id)}>
                    ⋯
                  </button>
                </div>

                <p>{board.images.length} saved Creations</p>

                <div className={`board-card-actions ${menuId === board._id ? "is-open" : ""}`}>
                  <button
                    onClick={() => openRename(board)}
                    disabled={busy}
                  >
                    Rename
                  </button>

                  <button
                    onClick={() => deleteBoard(board)}
                    disabled={busy}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </article>
          ))}

          <button
            className="create-board-card"
            onClick={openCreate}
            disabled={busy}
          >
            <span>+</span>
            <strong>Create moodboard</strong>
            <small>Start a new collection</small>
          </button>
        </div>
      )}

      {selectedBoard && (
        <>
          <div className="board-detail-actions">
            <button
              onClick={() => setSelectedId(null)}
            >
              ← All Moodboards
            </button>

            <button
              onClick={() => openRename(selectedBoard)}
              disabled={busy}
            >
              Rename
            </button>

            <button
              onClick={() => deleteBoard(selectedBoard)}
              disabled={busy}
            >
              Delete board
            </button>
          </div>

          {selectedBoard.images.length === 0 ? (
            <div className="board-empty-state">
              <h2>Your moodboard is empty</h2>
              <p>
  Explore AESTRA and save images and videos
  that inspire you.
</p>

<Link to="/explore">Explore creations</Link>
            </div>
          ) : (
            <div className="board-images-grid">
              {selectedBoard.images.map((image) => (
                <article
                  className="board-image-card"
                  key={`${image.source}-${image.imageId}`}
                >
                  <Link to={`/image/${image.imageId}`}>
                    <BoardImage image={image} />
                  </Link>

                  <button
                    type="button"
                    className="board-remove-btn"
                    aria-label="Remove from board"
                    title="Remove from board"
                    disabled={busy}
                    onClick={() => removeImage(selectedBoard, image)}
                  >
                    <span className="board-remove-text">Remove from board</span>
                    <span className="board-remove-icon" aria-hidden="true">×</span>
                  </button>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {showForm && (
        <div
          className="moodboard-overlay"
          onClick={() => !busy && setShowForm(false)}
        >
          <div
            className="moodboard-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="board-form-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="moodboard-modal-header">
              <h2 id="board-form-title">
                {editingId
                  ? "Rename moodboard"
                  : "Create moodboard"}
              </h2>

              <button
                className="moodboard-close"
                aria-label="Close"
                disabled={busy}
                onClick={() => setShowForm(false)}
              >
                ×
              </button>
            </div>

            <p className="moodboard-subtitle">
              Organize your creative inspiration.
            </p>

            {error && (
              <p className="moodboard-error" role="alert">
                {error}
              </p>
            )}

            <form
              className="moodboard-create-form"
              onSubmit={saveBoard}
            >
              <input
                type="text"
                placeholder="Moodboard name"
                aria-label="Moodboard name"
                value={name}
                maxLength={50}
                onChange={(event) =>
                  setName(event.target.value)
                }
                autoFocus
                required
              />

              <button
                type="submit"
                disabled={busy || !name.trim()}
              >
                {busy
                  ? "Saving..."
                  : editingId
                  ? "Save changes"
                  : "Create moodboard"}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
