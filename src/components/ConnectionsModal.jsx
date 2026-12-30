import { API_URL } from "../api";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";


export default function ConnectionsModal({ userId, type, onClose }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadUsers() {
      try {
        const response = await fetch(
          `${API_URL}/api/auth/creator/${userId}/connections/${type}`,
          { signal: controller.signal }
        );

        const data = await response.json();

        if (!response.ok)
          throw new Error(data.message);

        setUsers(data.users || []);
      } catch (err) {
        if (!controller.signal.aborted)
          setError(err.message);
      } finally {
        if (!controller.signal.aborted)
          setLoading(false);
      }
    }

    loadUsers();
    return () => controller.abort();
  }, [userId, type]);

  return (
    <div className="edit-profile-overlay">
      <div
        className="edit-profile-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="connections-title"
      >
        <div className="edit-profile-header">
          <h2 id="connections-title">
            {type === "followers" ? "Followers" : "Following"}
          </h2>

          <button
            type="button"
            className="edit-profile-close"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {loading && <p>Loading users...</p>}

        {error && <p role="alert">{error}</p>}

        {!loading && !error && users.length === 0 && (
          <p>No users yet.</p>
        )}

        <div className="connections-list">
          {users.map((user) => (
            <Link
              key={user._id}
              to={`/creator/${user._id}`}
              className="connection-user"
              onClick={onClose}
            >
              <div className="connection-avatar">
                {user.avatar ? (
                  <img src={user.avatar} alt="" />
                ) : (
                  user.name.charAt(0).toUpperCase()
                )}
              </div>

              <span>{user.name}</span>

              <small>View Profile →</small>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}