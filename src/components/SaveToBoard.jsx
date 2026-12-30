import { requestJson } from "../api";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";


async function request(path, token, options = {}) {
  return requestJson(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  }, "Something went wrong.");
}

export default function SaveToBoard({
  imageId,
  source,
  onClose,
  onSaved,
}) {
  const token = sessionStorage.getItem("aestraToken");

  const [boards, setBoards] = useState([]);
  const [savedImages, setSavedImages] = useState([]);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const reference = {
    imageId: String(imageId),
    source,
  };

  function containsImage(images) {
    return (images || []).some(
      (image) =>
        String(image.imageId) === String(imageId) &&
        image.source === source
    );
  }

  // LOAD MOODBOARDS AND SAVED IMAGES

  useEffect(() => {
    if (!token) return;

    const controller = new AbortController();

    async function loadBoards() {
      try {
        const [boardData, savedData] = await Promise.all([
          request("/api/moodboards", token, {
            signal: controller.signal,
          }),
          request("/api/auth/saved", token, {
            signal: controller.signal,
          }),
        ]);

        if (!controller.signal.aborted) {
          setBoards(boardData.boards || []);
          setSavedImages(savedData.savedImages || []);
        }
      } catch (err) {
        if (!controller.signal.aborted)
          setError(err.message);
      } finally {
        if (!controller.signal.aborted)
          setLoading(false);
      }
    }

    loadBoards();

    return () => controller.abort();
  }, [token]);

  // CREATE NEW MOODBOARD

  async function createBoard(event) {
    event.preventDefault();

    if (!name.trim() || busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const data = await request(
        "/api/moodboards",
        token,
        {
          method: "POST",
          body: JSON.stringify({
            name: name.trim(),
          }),
        }
      );

      setBoards((previous) => [
        data.board,
        ...previous,
      ]);

      setName("");
      setCreating(false);
      setMessage("Moodboard created!");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // SAVE OR REMOVE FROM MOODBOARD

  async function toggleBoard(board) {
    if (busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    const alreadySaved = containsImage(board.images);

    try {
      const endpoint = alreadySaved
        ? `/api/moodboards/${board._id}/images/${source}/${encodeURIComponent(imageId)}`
        : `/api/moodboards/${board._id}/images`;

      const data = await request(endpoint, token, {
        method: alreadySaved ? "DELETE" : "POST",
        ...(alreadySaved
          ? {}
          : { body: JSON.stringify(reference) }),
      });

      setBoards((previous) =>
        previous.map((item) =>
          item._id === board._id
            ? data.board
            : item
        )
      );

      setMessage(
        alreadySaved
          ? `Removed from ${board.name}`
          : `Saved to ${board.name}`
      );

      onSaved?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // SAVE TO EXISTING COLLECTION

  async function toggleSaved() {
    if (busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    const alreadySaved = containsImage(savedImages);

    try {
      const endpoint = alreadySaved
        ? `/api/auth/saved/${source}/${encodeURIComponent(imageId)}`
        : "/api/auth/saved";

      await request(endpoint, token, {
        method: alreadySaved ? "DELETE" : "POST",
        ...(alreadySaved
          ? {}
          : { body: JSON.stringify(reference) }),
      });

      setSavedImages((previous) =>
        alreadySaved
          ? previous.filter(
              (item) =>
                !(
                  String(item.imageId) === String(imageId) &&
                  item.source === source
                )
            )
          : [...previous, reference]
      );

      setMessage(
        alreadySaved
          ? "Removed from saved images."
          : "Image saved successfully!"
      );

      window.dispatchEvent(
        new Event("aestraSavedUpdated")
      );

      onSaved?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // CLOSE WITH ESCAPE KEY

  useEffect(() => {
    function handleKey(event) {
      if (event.key === "Escape" && !busy)
        onClose();
    }

    window.addEventListener("keydown", handleKey);

    return () =>
      window.removeEventListener("keydown", handleKey);
  }, [onClose, busy]);

  return (
    <div
      className="moodboard-overlay"
      onClick={() => !busy && onClose()}
    >
      <div
        className="moodboard-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="moodboard-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="moodboard-modal-header">
          <h2 id="moodboard-title">
            Save to moodboard
          </h2>

          <button
            type="button"
            className="moodboard-close"
            aria-label="Close"
            disabled={busy}
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <p className="moodboard-subtitle">
          Give your inspiration a home.
        </p>

        {!token ? (
          <p className="moodboard-login">
            <Link to="/login" onClick={onClose}>
              Sign in
            </Link>{" "}
            to save your inspiration.
          </p>
        ) : (
          <>
            {loading && <p>Loading moodboards...</p>}

            {error && (
              <p className="moodboard-error" role="alert">
                {error}
              </p>
            )}

            {message && (
              <p className="moodboard-message" role="status">
                {message}
              </p>
            )}

            {!loading && (
              <div className="moodboard-list">
                <div className="moodboard-row">
                  <div className="moodboard-icon">
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    >
                      <path d="M6 3h12v18l-6-4-6 4z" />
                    </svg>
                  </div>

                  <div className="moodboard-row-info">
                    <strong>All Saved Images</strong>
                    <small>
                      {savedImages.length} images
                    </small>
                  </div>

                  <button
                    type="button"
                    className={`moodboard-save-btn ${
                      containsImage(savedImages)
                        ? "saved"
                        : ""
                    }`}
                    disabled={busy}
                    onClick={toggleSaved}
                  >
                    {containsImage(savedImages)
                      ? "✓ Saved"
                      : "Save"}
                  </button>
                </div>

                {boards.map((board) => (
                  <div
                    className="moodboard-row"
                    key={board._id}
                  >
                    <div className="moodboard-icon">
                      <svg
                        width="22"
                        height="22"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                      >
                        <path d="M3 5h7l2 3h9v12H3z" />
                      </svg>
                    </div>

                    <div className="moodboard-row-info">
                      <strong>{board.name}</strong>
                      <small>
                        {board.images?.length || 0} images
                      </small>
                    </div>

                    <button
                      type="button"
                      className={`moodboard-save-btn ${
                        containsImage(board.images)
                          ? "saved"
                          : ""
                      }`}
                      disabled={busy}
                      onClick={() => toggleBoard(board)}
                    >
                      {containsImage(board.images)
                        ? "✓ Saved"
                        : "Save"}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {creating ? (
              <form
                className="moodboard-create-form"
                onSubmit={createBoard}
              >
                <input
                  type="text"
                  placeholder="Enter moodboard name"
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
                  Create
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setCreating(false)}
                >
                  Cancel
                </button>
              </form>
            ) : (
              <button
                type="button"
                className="moodboard-create-btn"
                disabled={busy || loading}
                onClick={() => setCreating(true)}
              >
                + Create new moodboard
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
