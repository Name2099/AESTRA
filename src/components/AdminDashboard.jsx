import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { API_URL } from "../api";
function AdminMediaPreview({ image }) {
  const [failed, setFailed] = useState(false);

  const isVideo = image?.mediaType === "video";

  const url = image?.imageUrl
    ? new URL(image.imageUrl, API_URL).href
    : "";

  const thumbnailUrl = image?.thumbnailUrl
    ? new URL(image.thumbnailUrl, API_URL).href
    : "";

  if (!url || failed) {
    return (
      <div className="admin-media-placeholder">
        Creation unavailable
      </div>
    );
  }

  return (
    <div className="admin-media-preview">
      {isVideo ? (
        <>
          <video
            src={url}
            poster={thumbnailUrl || undefined}
            muted
            loop
            playsInline
            preload="metadata"
            onMouseEnter={(event) => {
              event.currentTarget.play().catch(() => {});
            }}
            onMouseLeave={(event) => {
              event.currentTarget.pause();
            }}
            onError={() => setFailed(true)}
          />

          <span className="admin-video-badge">
            ▶ VIDEO
          </span>

          {image.duration > 0 && (
            <span className="admin-video-duration">
              {Math.ceil(image.duration)}s
            </span>
          )}
        </>
      ) : (
        <img
          src={url}
          alt={image.title || "Uploaded creation"}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

export default function AdminDashboard() {
  const token = sessionStorage.getItem("aestraToken");

  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [images, setImages] = useState([]);
  const [reports, setReports] = useState([]);
const [reportFilter, setReportFilter] = useState("pending");
  const [tab, setTab] = useState("overview");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    if (!token) return;

    const controller = new AbortController();

    async function request(endpoint) {
      const response = await fetch(
        `${API_URL}/api/admin/${endpoint}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Request failed.");
      }

      return data;
    }

    async function loadDashboard() {
      try {
        const [statsData, usersData, imagesData, reportsData] =
          await Promise.all([
            request("stats"),
            request("users"),
            request("images"),
            request("reports"),
          ]);

        setStats(statsData);
        setUsers(usersData.users);
        setImages(imagesData.images);
        setReports(reportsData.reports);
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

    loadDashboard();

    return () => controller.abort();
  }, [token]);

  // SUSPEND OR REACTIVATE USER
  async function updateUserStatus(user) {
    if (user.role === "admin" || busy) return;

    const isSuspended = !user.isSuspended;

    const confirmed = window.confirm(
      `${isSuspended ? "Suspend" : "Reactivate"} ${user.name}?`
    );

    if (!confirmed) return;

    setBusy(user._id);
    setActionError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_URL}/api/admin/users/${user._id}/status`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ isSuspended }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Update failed.");
      }

      setUsers((previous) =>
        previous.map((item) =>
          item._id === user._id
            ? { ...item, isSuspended }
            : item
        )
      );

      setMessage(
        isSuspended
          ? "User suspended successfully."
          : "User reactivated successfully."
      );
    } catch (error) {
      setActionError(error.message);
    } finally {
      setBusy(null);
    }
  }

  // Review a report or remove its image
  async function reviewReport(report, remove) {
  if (busy || report.status !== "pending") return;

  const imageId = report.image?._id;

  if (remove && !imageId) return;

  const mediaLabel =
    report.image?.mediaType === "video"
      ? "video"
      : "image";

  const confirmed = window.confirm(
    remove
      ? `Permanently remove this ${mediaLabel}?`
      : "Reject this report?"
  );

  if (!confirmed) return;

  setBusy(report._id);
  setMessage("");
  setActionError("");

  try {
    const endpoint = remove
      ? `/api/uploads/${imageId}`
      : `/api/admin/reports/${report._id}/reject`;

    const response = await fetch(
      `${API_URL}${endpoint}`,
      {
        method: remove ? "DELETE" : "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Action failed."
      );
    }

    // Update the interface immediately
    if (remove) {
      setImages((previous) =>
        previous.filter(
          (image) => image._id !== imageId
        )
      );

      setReports((previous) =>
        previous.map((item) =>
          item.image?._id === imageId
            ? {
                ...item,
                image: null,
                status:
                  item.status === "pending"
                    ? "resolved"
                    : item.status,
              }
            : item
        )
      );
    } else {
      setReports((previous) =>
        previous.map((item) =>
          item._id === report._id
            ? { ...item, status: "rejected" }
            : item
        )
      );
    }

    setMessage(
      data.message ||
        (remove
          ? "Creation removed successfully."
          : "Report rejected successfully.")
    );

    // Synchronize with the database
    try {
      const results = await Promise.all(
        ["reports", "stats", "images"].map(
          async (endpoint) => {
            const response = await fetch(
              `${API_URL}/api/admin/${endpoint}`,
              {
                cache: "no-store",
                headers: {
                  Authorization: `Bearer ${token}`,
                },
              }
            );

            const data = await response.json();

            if (!response.ok) {
              throw new Error("Refresh failed.");
            }

            return data;
          }
        )
      );

      setReports(results[0].reports);
      setStats(results[1]);
      setImages(results[2].images);
    } catch {
      setActionError(
        "Action completed, but dashboard synchronization failed."
      );
    }
  } catch (error) {
    setActionError(error.message);
  } finally {
    setBusy(null);
  }
}

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (loading) {
    return (
      <div className="admin-status">
        Loading dashboard...
      </div>
    );
  }

  if (error) {
    return (
      <div className="admin-status">
        <h2>Dashboard unavailable</h2>
        <p>{error}</p>
        <Link to="/">Back to home</Link>
      </div>
    );
  }

  const suspendedUsers = users.filter(
    (user) => user.isSuspended
  ).length;

  const activeUsers = users.length - suspendedUsers;

  const filteredUsers = users.filter((user) => {
    const query = search.trim().toLowerCase();

    const matchesSearch =
      user.name.toLowerCase().includes(query) ||
      user.email.toLowerCase().includes(query);

    const matchesFilter =
      filter === "all" ||
      (filter === "active" && !user.isSuspended) ||
      (filter === "suspended" && user.isSuspended);

    return matchesSearch && matchesFilter;
  });

  const cards = [
    ["Total Users", stats.totalUsers],
   ["Uploaded Creations", stats.totalImages],
["Uploaded Images", stats.totalPhotos],
["Uploaded Videos", stats.totalVideos],
    ["Moodboards", stats.totalMoodboards],
    ["Total Likes", stats.totalLikes],
    ["Total Comments", stats.totalComments],
    ["Suspended Users", suspendedUsers],
    ["Pending Reports", reports.filter(report => report.status === "pending").length],
  ];

  return (
    <main className="admin-dashboard">
      <header className="admin-header">
        <div>
          <p className="admin-eyebrow">
            AESTRA ADMIN CONSOLE
          </p>

          <h1>
            {tab === "overview"
              ? "Dashboard Overview"
              : tab === "users"
              ? "User Management"
              : tab === "reports"
  ? "Content Reports"
  : "Creation Management"}
          </h1>

          <p>Monitor your creative community.</p>
        </div>

        <Link to="/" className="admin-back">
          Back to AESTRA
        </Link>
      </header>

      <div className="admin-tabs">
        {["overview", "users", "images", "reports"].map((item) => (
          <button
            type="button"
            key={item}
            className={tab === item ? "active" : ""}
            onClick={() => { setTab(item); setMessage(""); setActionError(""); }}
          >
            {item === "images" ? "creations" : item}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}

      {tab === "overview" && (
        <div className="admin-stats">
          {cards.map(([label, value]) => (
            <div className="admin-stat-card" key={label}>
              <p>{label}</p>
              <h2>{value}</h2>
            </div>
          ))}
        </div>
      )}

      {/* USER MANAGEMENT */}

      {tab === "users" && (
        <section className="admin-panel">
          <div className="admin-user-summary">
            <div className="admin-stat-card">
              <p>Total Users</p>
              <h2>{users.length}</h2>
            </div>

            <div className="admin-stat-card">
              <p>Active Users</p>
              <h2>{activeUsers}</h2>
            </div>

            <div className="admin-stat-card">
              <p>Suspended Users</p>
              <h2>{suspendedUsers}</h2>
            </div>
          </div>

          <div className="admin-user-toolbar">
            <input
              type="search"
              placeholder="Search by name or email..."
              aria-label="Search users"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              aria-label="Filter users by status"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">All Users</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>

          {message && (
            <p className="admin-success" role="status">
              {message}
            </p>
          )}

          {actionError && (
            <p className="admin-error" role="alert">
              {actionError}
            </p>
          )}

          <h2>Registered Users ({filteredUsers.length})</h2>

          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredUsers.map((user) => (
                  <tr key={user._id}>
                    <td>{user.name}</td>

                    <td>{user.email}</td>

                    <td>
                      <span
                        className={`admin-role ${
                          user.role === "admin"
                            ? "is-admin"
                            : ""
                        }`}
                      >
                        {user.role || "user"}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`admin-user-status ${
                          user.isSuspended
                            ? "suspended"
                            : "active"
                        }`}
                      >
                        {user.isSuspended
                          ? "Suspended"
                          : "Active"}
                      </span>
                    </td>

                    <td>
                      {new Date(
                        user.createdAt
                      ).toLocaleDateString()}
                    </td>

                    <td>
                      {user.role === "admin" ? (
                        <span className="admin-protected">
                          Protected
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={busy !== null}
                          className={`admin-action-btn ${
                            user.isSuspended
                              ? "reactivate"
                              : "suspend"
                          }`}
                          onClick={() =>
                            updateUserStatus(user)
                          }
                        >
                          {busy === user._id
                            ? "Updating..."
                            : user.isSuspended
                            ? "Reactivate"
                            : "Suspend"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}

                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={6}>No users found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* IMAGE MANAGEMENT */}

      {tab === "images" && (
        <section className="admin-panel">
              <h2>Uploaded Creations ({images.length})</h2>

          <div className="admin-image-grid">
            {images.map((image) => (
              <Link
                to={`/image/${image._id}`}
                className="admin-image-card"
                key={image._id}
              >
                <AdminMediaPreview image={image} />

                <div>
                  <h3>{image.title}</h3>

                  <p>
                    By {image.uploadedBy?.name || "Unknown"}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
      {tab === "reports" && (
        <section className="admin-panel">
          <h2>
  Content Reports (
  {
    reports.filter(
      (report) =>
        reportFilter === "all" ||
        report.status === reportFilter
    ).length
  }
  )
</h2>
          <div className="admin-user-toolbar">
            <select aria-label="Filter reports" value={reportFilter} onChange={e => setReportFilter(e.target.value)}>
              <option value="all">All Reports</option>
              <option value="pending">Pending</option>
              <option value="resolved">Resolved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
          {message && <p className="admin-success" role="status">{message}</p>}
          {actionError && <p className="admin-error" role="alert">{actionError}</p>}
          <div className="admin-report-grid">
            {reports.filter(report => reportFilter === "all" || report.status === reportFilter).map(report => (
              <article className="admin-report-card" key={report._id}>
                {report.image?.imageUrl && (
                  <Link to={`/image/${report.image._id}`}>
                    <AdminMediaPreview image={report.image} />
                  </Link>
                )}
                <h3>
                      {report.image?.title || "Creation no longer available"}
                </h3>
                <p>Status: <strong>{report.status}</strong></p>
                <p>Reported by: {report.reportedBy?.name || "Unknown user"}</p>
                <p>Reason: {report.reason}</p>
                <p>{new Date(report.createdAt).toLocaleDateString()}</p>
                {report.status === "pending" && (
                  <div className="admin-report-actions">
                    <button type="button" className="admin-action-btn suspend" disabled={busy !== null || !report.image?._id} onClick={() => reviewReport(report, true)}>Remove Creation</button>
                    <button type="button" className="admin-action-btn reactivate" disabled={busy !== null} onClick={() => reviewReport(report, false)}>Reject Report</button>
                  </div>
                )}
              </article>
            ))}
            {!reports.some(report => reportFilter === "all" || report.status === reportFilter) && <p>No reports found.</p>}
          </div>
        </section>
      )}
    </main>
  );
}