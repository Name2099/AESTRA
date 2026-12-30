import { API_URL } from "../api";
import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";

const NOTIFICATIONS_PATH = "/api/notifications";

export default function Notifications() {
  const token = sessionStorage.getItem("aestraToken");

  if (!token) return null;

  return <NotificationContent key={token} token={token} />;
}

function NotificationContent({ token }) {
  const navigate = useNavigate();
  const containerRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(0);

  // API request

  const request = useCallback(async (endpoint = "", method = "GET", signal) => {
    const response = await fetch(`${API_URL}${NOTIFICATIONS_PATH}${endpoint}`, {
      method,
      signal,
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (response.status === 401) {
      const error = new Error("Please sign in again to see notifications.");
      error.status = 401;
      throw error;
    }

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Notification request failed."
      );
    }

    return data;
  }, [token]);

  // Load notifications

  const loadNotifications = useCallback(async (signal) => {
    const data = await request("", "GET", signal);

    if (signal?.aborted) return;
    setNotifications(data.notifications || []);
    setUnreadCount(data.unreadCount || 0);
    setNow(Date.now());
  }, [request]);

  // Automatically check for new notifications

  useEffect(() => {
    if (busy) return;

    const controller = new AbortController();
    let checking = false;
    let expired = false;

    async function checkNotifications() {
      if (checking || expired) return;

      checking = true;

      try {
        if (open) {
          await loadNotifications(controller.signal);
        } else {
          const data = await request(
            "/unread-count",
            "GET",
            controller.signal
          );

          if (!controller.signal.aborted) setUnreadCount(data.unreadCount || 0);
        }

        if (!controller.signal.aborted) setError("");
      } catch (error) {
        if (!controller.signal.aborted) {
          expired = error.status === 401;
          if (expired) {
            setNotifications([]);
            setUnreadCount(0);
          }
          setError(expired ? error.message : "Unable to load notifications.");
        }
      } finally {
        checking = false;
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    checkNotifications();

    const interval = setInterval(
      checkNotifications,
      15000
    );

    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [open, busy, loadNotifications, request]);

  // Close dropdown when clicking outside

  useEffect(() => {
    function handleOutsideClick(event) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape" && open) {
        setOpen(false);
        containerRef.current?.querySelector("button")?.focus();
      }
    }

    document.addEventListener(
      "mousedown",
      handleOutsideClick
    );

    document.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleOutsideClick
      );

      document.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, [open]);

  // Toggle notification dropdown

  function toggleNotifications() {
    if (!open) {
      setLoading(true);
      setError("");
    }

    setOpen(!open);
  }

  // Mark all notifications as read

  async function markAllAsRead() {
    if (busy) return;

    setBusy(true);
    setError("");

    try {
      await request("/read-all", "PATCH");
      await loadNotifications();
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  // Open individual notification

  async function openNotification(notification) {
    if (busy) return;

    setBusy(true);
    setError("");

    try {
      if (!notification.isRead) {
        await request(
          `/${notification._id}/read`,
          "PATCH"
        );
      }

      if (sessionStorage.getItem("aestraToken") !== token) return;

      setOpen(false);

      if (notification.type === "follow") {
        if (notification.sender?._id) {
          navigate(
            `/creator/${notification.sender._id}`
          );
        }
      } else if (notification.image) {
        navigate(`/image/${notification.image}`);
      }
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  // Display notification time

  function formatTime(date) {
    const seconds = Math.max(
      0,
      Math.floor(
        (now - new Date(date).getTime()) / 1000
      )
    );

    if (seconds < 60) return "Just now";

    const minutes = Math.floor(seconds / 60);

    if (minutes < 60) return `${minutes}m ago`;

    const hours = Math.floor(minutes / 60);

    if (hours < 24) return `${hours}h ago`;

    const days = Math.floor(hours / 24);

    if (days < 7) return `${days}d ago`;

    return new Date(date).toLocaleDateString();
  }

  return (
    <div
      className="notification-container"
      ref={containerRef}
    >
      {/* Notification bell */}

      <button
        type="button"
        className="notification-bell"
        onClick={toggleNotifications}
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={open}
      >
        <svg
          width="23"
          height="23"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </svg>

        {unreadCount > 0 && (
          <span className="notification-badge">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Notification dropdown */}

      {open && (
        <section
          className="notification-dropdown"
          aria-label="Notifications"
        >
          <div className="notification-header">
            <div>
              <h3>Notifications</h3>

              <p>
                {unreadCount > 0
                  ? `${unreadCount} unread`
                  : "You're all caught up"}
              </p>
            </div>

            <div className="notification-header-actions">
            {unreadCount > 0 && (
              <button
                type="button"
                className="notification-read-all"
                onClick={markAllAsRead}
                disabled={busy}
              >
                Mark all as read
              </button>
            )}
              <button type="button" className="notification-close" aria-label="Close notifications" onClick={() => {
                setOpen(false);
                containerRef.current?.querySelector("button")?.focus();
              }}>×</button>
            </div>
          </div>

          {error && (
            <p className="notification-error">
              {error}
            </p>
          )}

          <div className="notification-list">
            {loading ? (
              <div className="notification-empty">
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="notification-empty">
                <span>🔔</span>
                <h4>No notifications yet</h4>
                <p>
                  Likes, comments and new followers
                  will appear here.
                </p>
              </div>
            ) : (
              notifications.map((notification) => (
                <button
                  type="button"
                  key={notification._id}
                  className={`notification-item ${
                    !notification.isRead ? "unread" : ""
                  }`}
                  onClick={() =>
                    openNotification(notification)
                  }
                  disabled={busy}
                >
                  <div className="notification-avatar">
                    {notification.sender?.avatar ? (
                      <img
                        src={notification.sender.avatar}
                        alt=""
                      />
                    ) : (
                      <span>
                        {(
                          notification.sender?.name || "U"
                        )
                          .charAt(0)
                          .toUpperCase()}
                      </span>
                    )}

                    <span
                      className={`notification-type ${notification.type}`}
                    >
                      {notification.type === "like"
                        ? "♥"
                        : notification.type === "comment"
                        ? "💬"
                        : notification.type === "follow"
                        ? "+"
                        : "!"}
                    </span>
                  </div>

                  <div className="notification-content">
                    <p>
                      <strong>
                        {notification.sender?.name ||
                          "Unknown user"}
                      </strong>{" "}
                      {notification.message}
                    </p>

                    <small>
                      {formatTime(notification.createdAt)}
                    </small>
                  </div>

                  {!notification.isRead && (
                    <span className="notification-dot" />
                  )}
                </button>
              ))
            )}
          </div>
        </section>
      )}
    </div>
  );
}
