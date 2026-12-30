import { API_URL, requestJson } from "../api";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ConnectionsModal from "./ConnectionsModal";
import AccountSecurity from "./AccountSecurity";

// Shared API helper: only private requests need a token.
async function request(url, options = {}, privateRoute = true) {
  const token = sessionStorage.getItem("aestraToken");
  if (privateRoute && !token) throw new Error("Please sign in again.");
  return requestJson(url, {
    ...options,
    headers: {
      ...(privateRoute ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
  });
}
function Profile() {
  const [connections, setConnections] = useState(null);
  const [openMenu, setOpenMenu] = useState(null);
  const [securityOpen, setSecurityOpen] = useState(() => window.innerWidth > 768);
  const [user] = useState(() => {
    try {
      return JSON.parse(
        sessionStorage.getItem("aestraUser") || "null"
      );
    } catch {
      return null;
    }
  });
  const userId = user?._id || user?.id;
  const [profile, setProfile] = useState({
    name: user?.name || "AESTRA Creator", bio: "", avatar: "",
    followers: [], following: [],
  });
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function loadProfile() {
      try {
        const data = await request("/api/auth/profile", { signal: controller.signal });
        if (!controller.signal.aborted) setProfile(data.user);
      } catch (error) {
        if (!controller.signal.aborted) setProfileError(error.message);
      } finally {
        if (!controller.signal.aborted) setProfileLoading(false);
      }
    }
    loadProfile();
    return () => controller.abort();
  }, [userId]);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(profile);
  const [message, setMessage] = useState("");
  const [uploads, setUploads] = useState([]);
  const [loadingUploads, setLoadingUploads] = useState(true);
  const [uploadError, setUploadError] = useState("");
  // Image management states
  const [editingImage, setEditingImage] = useState(null);
  const [imageTitle, setImageTitle] = useState("");
  const [imageDescription, setImageDescription] = useState("");
  const [imageMessage, setImageMessage] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const initial = profile.name.charAt(0).toUpperCase();
  useEffect(() => {
    const controller = new AbortController();
    async function fetchUploads() {
      if (!userId) {
        setLoadingUploads(false);
        setUploadError("Please sign in to view your uploads.");
        return;
      }
      try {
        setLoadingUploads(true);
        setUploadError("");
        const data = await request("/api/uploads", { signal: controller.signal }, false);
        const images = Array.isArray(data.images)
          ? data.images
          : [];
        const myImages = images.filter((image) => {
          const creatorId =
            image.uploadedBy?._id ||
            image.uploadedBy?.id ||
            image.uploadedBy;
          return String(creatorId) === String(userId);
        });
        setUploads(myImages);
      } catch (error) {
        if (error.name !== "AbortError") {
          setUploadError(error.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingUploads(false);
        }
      }
    }
    fetchUploads();
    return () => controller.abort();
  }, [userId]);
  // Open image editor
  function openImageEditor(image) {
    setEditingImage(image);
    setImageTitle(image.title || "");
    setImageDescription(image.description || "");
    setImageMessage("");
    setActionMessage("");
  }
  // Update uploaded image
  async function handleImageUpdate(event) {
    event.preventDefault();
    if (busy || !editingImage) return;
    if (!imageTitle.trim()) {
      setImageMessage("Please enter a title for your creation.");
      return;
    }
    setBusy(true);
    setImageMessage("");
    try {
      const data = await request(`/api/uploads/${editingImage._id}`, {
        method: "PATCH",
        body: JSON.stringify({ title: imageTitle.trim(), description: imageDescription.trim() }),
      });
      setUploads((previous) =>
        previous.map((image) =>
          image._id === editingImage._id
            ? { ...image, ...data.image }
            : image
        )
      );
      setEditingImage(null);
      setActionMessage("creation updated successfully!");
    } catch (error) {
      setImageMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  // Delete uploaded image
  async function handleImageDelete(image) {
    if (busy) return;
    const confirmed = window.confirm(
      `Delete "${image.title}" permanently? This cannot be undone.`
    );
    if (!confirmed) return;
    setBusy(true);
    setActionMessage("");
    try {
      const data = await request(`/api/uploads/${image._id}`, { method: "DELETE" });
      setUploads((previous) =>
        previous.filter(
          (item) => item._id !== image._id
        )
      );
      setActionMessage(
  data.cleanupPending
    ? data.message || "Creation removed. Cleanup pending."
    : "Creation deleted successfully!"
);
    } catch (error) {
      setActionMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  // Profile editor
  function openEditor() {
    setDraft({ ...profile });
    setMessage("");
    setEditing(true);
  }
  function handlePhotoChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(
        file.type
      )
    ) {
      setMessage("Please select a JPG, PNG or WEBP image.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setMessage("Profile picture must be smaller than 2 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setDraft((previous) => ({
        ...previous,
        avatar: reader.result,
      }));
      setMessage("");
    };
    reader.onerror = () => {
      setMessage("Unable to read this image.");
    };
    reader.readAsDataURL(file);
  }
  async function handleSave(event) {
    event.preventDefault();
    if (profileSaving) return;
    if (!draft.name.trim()) {
      setMessage("Please enter your display name.");
      return;
    }
    setProfileSaving(true);
    setMessage("");
    try {
      const token = sessionStorage.getItem("aestraToken");
      const data = await request("/api/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({ name: draft.name.trim(), bio: (draft.bio || "").trim(), avatar: draft.avatar || "" }),
      });
      if (sessionStorage.getItem("aestraToken") !== token) return;
      setProfile(data.user);
      setUploads(previous => previous.map(image => ({ ...image, uploadedBy: { _id: userId, name: data.user.name } })));
      try {
        sessionStorage.setItem("aestraUser", JSON.stringify({ ...user, name: data.user.name }));
      } catch { /* Database update already succeeded. */ }
      window.dispatchEvent(new Event("aestraProfileUpdated"));
      setEditing(false);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setProfileSaving(false);
    }
  }
  return (
    <main className="profile-page">
      <div className="profile-cover" />
      <section className="profile-container">
        <div className="profile-top">
          <div className="profile-avatar">
            {profile.avatar ? (
              <img src={profile.avatar} alt="Profile" />
            ) : (
              initial
            )}
          </div>

          <div className="profile-desktop-actions">
          <div className="profile-actions">
            <Link to="/upload" className="navbar-upload-btn" >+ Upload Creation</Link>
            <button type="button" className="profile-edit-btn" onClick={openEditor} disabled={profileLoading || !!profileError} >Edit Profile</button>
          </div>
          </div>
        </div>
        <div className="profile-info">
          <p className="profile-eyebrow">AESTRA / CREATOR PROFILE</p>
          <h1>{profile.name}</h1>
          {profileLoading && <p>Loading profile...</p>}
          {profileError && <p role="alert">{profileError}</p>}
          <p className="profile-bio">
            {profile.bio}
          </p>
        </div>
        <div className="profile-stats">
          <div>
            <strong>
              {loadingUploads || uploadError
                ? "—"
                : uploads.length}
            </strong>
            <span>Uploads</span>
          </div>
          <button
            type="button"
            className="profile-stat-button"
            disabled={profileLoading || !!profileError || !userId}
            onClick={() => setConnections("followers")}
          >
            <strong>{profile.followers?.length || 0}</strong>
            <span>Followers</span>
          </button>
          <button
            type="button"
            className="profile-stat-button"
            disabled={profileLoading || !!profileError || !userId}
            onClick={() => setConnections("following")}
          >
            <strong>{profile.following?.length || 0}</strong>
            <span>Following</span>
          </button>
        </div>
        <div className="profile-mobile-actions">
          <div className="profile-actions">
            <Link to="/upload" className="navbar-upload-btn" >+ Upload Creation</Link>
            <button type="button" className="profile-edit-btn" onClick={openEditor} disabled={profileLoading || !!profileError} >Edit Profile</button>
          </div>
        </div>
        <details className="profile-security-panel" open={securityOpen} onToggle={(event) => setSecurityOpen(event.currentTarget.open)}>
          <summary>Account &amp; Security</summary>
          <AccountSecurity key={userId} />
        </details>
        <div className="profile-gallery">
          <h2>My Creative Portfolio</h2>
          {actionMessage && (
            <p className="profile-action-message" role="status" >
              {actionMessage}
            </p>
          )}
          {loadingUploads ? (
            <div className="profile-empty">
              <p>Loading your creations...</p>
            </div>
          ) : uploadError ? (
            <div className="profile-empty">
              <p role="alert">{uploadError}</p>
              <button type="button" className="profile-edit-btn" onClick={() => window.location.reload()}
              >Try Again</button>
            </div>
          ) : uploads.length === 0 ? (
            <div className="profile-empty">
              <p>Your creative journey begins here.</p>
              <Link to="/upload">Upload Your First Creation→</Link>
            </div>
          ) : (
            <div className="profile-upload-grid">
              {uploads.map((image) => {
                const imageUrl = new URL(
                  image.imageUrl,
                  API_URL
                ).href;
                const isVideo = image.mediaType === "video";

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

const thumbnailUrl = cloudPoster ||
  (image.thumbnailUrl
    ? new URL(image.thumbnailUrl, API_URL).href
    : "");
                return (
                  <article key={image._id} className="profile-upload-card" >
                    <Link className="profile-upload-link" to={`/image/${image._id}`} state={{ image: { ...image, id: image._id, image: imageUrl, imageUrl, photographer: image.uploadedBy?.name || profile.name, source: "upload", isUploaded: true, }, }} >
                      <div className="profile-upload-image">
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

      <span className="profile-video-badge">
        ▶ VIDEO
      </span>

      {image.duration > 0 && (
        <span className="profile-video-duration">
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
                      <div className="profile-upload-info">
                        <h3>{image.title}</h3>
                        <p>
                          {image.description ||
                            "An AESTRA creation."}
                        </p>
                        <span>Published to AESTRA</span>
                      </div>
                    </Link>
                    <div className="profile-upload-actions">
                      <button type="button" className="profile-image-edit" disabled={busy} onClick={() =>
                          openImageEditor(image)
                        }
                      >✎ Edit</button>
                      <button type="button" className="profile-image-delete" disabled={busy} onClick={() =>
                          handleImageDelete(image)
                        }
                      >Delete</button>
                    </div>
                    <div className="profile-mobile-menu">
                      <button type="button" className="profile-menu-trigger" aria-label={`Options for ${image.title}`} aria-expanded={openMenu === image._id} onClick={() => setOpenMenu(openMenu === image._id ? null : image._id)}>⋯</button>
                      {openMenu === image._id && (
                        <div className="profile-menu-popup">
                          <button type="button" disabled={busy} onClick={() => { setOpenMenu(null); openImageEditor(image); }}>Edit</button>
                          <button type="button" disabled={busy} onClick={() => { setOpenMenu(null); handleImageDelete(image); }}>Delete</button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
      {/* Edit uploaded image modal */}
      {editingImage && (
        <div className="edit-profile-overlay">
          <form className="edit-profile-modal" onSubmit={handleImageUpdate} role="dialog" aria-modal="true" aria-labelledby="edit-image-heading" >
            <div className="edit-profile-header">
              <h2 id="edit-image-heading">Edit Creation</h2>
              <button type="button" className="edit-profile-close" aria-label="Close image editor" disabled={busy} onClick={() => setEditingImage(null)}
              >×</button>
            </div>
            {editingImage.mediaType === "video" ? (
  <video
    className="edit-creation-preview"
    src={new URL(editingImage.imageUrl, API_URL).href}
    controls
    playsInline
    preload="metadata"
  />
) : (
  <img
    className="edit-creation-preview"
    src={new URL(editingImage.imageUrl, API_URL).href}
    alt={editingImage.title}
  />
)}
            <label htmlFor="edit-image-title">
  {editingImage.mediaType === "video"
    ? "Video Title"
    : "Image Title"}
</label>
            <input id="edit-image-title" type="text" value={imageTitle} maxLength={100} required disabled={busy} onChange={(event) =>
                setImageTitle(event.target.value)
              }
            />
            <label htmlFor="edit-image-description">Description</label>
            <textarea id="edit-image-description" rows={5} maxLength={1000} value={imageDescription} disabled={busy} onChange={(event) =>
                setImageDescription(event.target.value)
              }
            />
            {imageMessage && (
              <p className="edit-profile-error" role="alert" >
                {imageMessage}
              </p>
            )}
            <div className="edit-profile-buttons">
              <button type="button" className="edit-profile-cancel" disabled={busy} onClick={() => setEditingImage(null)}
              >Cancel</button>
              <button type="submit" className="edit-profile-save" disabled={busy} >
                {busy ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Existing profile editor */}
      {editing && (
        <div className="edit-profile-overlay">
          <form className="edit-profile-modal" onSubmit={handleSave} role="dialog" aria-modal="true" aria-labelledby="edit-profile-title" >
            <div className="edit-profile-header">
              <h2 id="edit-profile-title">Edit Profile</h2>
              <button type="button" className="edit-profile-close" aria-label="Close editor" disabled={profileSaving} onClick={() => setEditing(false)}
              >×</button>
            </div>
            <div className="edit-profile-photo">
              <div className="edit-profile-avatar">
                {draft.avatar ? (
                  <img src={draft.avatar} alt="Preview" />
                ) : (
                  draft.name.charAt(0).toUpperCase()
                )}
              </div>
              <label className="edit-photo-label">
                Change Photo
                <input type="file" accept="image/jpeg,image/png,image/webp" disabled={profileSaving} onChange={handlePhotoChange} />
              </label>
            </div>
            <label htmlFor="profile-name">Display Name</label>
            <input id="profile-name" type="text" disabled={profileSaving} value={draft.name} maxLength={50} required onChange={(event) =>
                setDraft({
                  ...draft,
                  name: event.target.value,
                })
              }
            />
            <label htmlFor="profile-bio">Bio</label>
            <textarea id="profile-bio" rows={4} maxLength={300} disabled={profileSaving} value={draft.bio} onChange={(event) =>
                setDraft({
                  ...draft,
                  bio: event.target.value,
                })
              }
            />
            {message && (
              <p className="edit-profile-error" role="alert" >
                {message}
              </p>
            )}
            <div className="edit-profile-buttons">
              <button type="button" className="edit-profile-cancel" disabled={profileSaving} onClick={() => setEditing(false)}
              >Cancel</button>
              <button type="submit" className="edit-profile-save" disabled={profileSaving} >
                {profileSaving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}
      {connections && (
        <ConnectionsModal
          key={`${userId}-${connections}`}
          userId={userId}
          type={connections}
          onClose={() => setConnections(null)}
        />
      )}
    </main>
  );
}
export default Profile;
