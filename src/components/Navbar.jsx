
import { API_URL } from "../api";
import { useEffect, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";
import Notifications from "./Notifications";

function getUser() {
  try {
    return sessionStorage.getItem("aestraToken")
      ? JSON.parse(sessionStorage.getItem("aestraUser"))
      : null;
  } catch {
    return null;
  }
}

// NAVIGATION ICONS

function NavIcon({ name, size = 22 }) {
  const icons = {
    home: (
      <>
        <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
        <path d="M9 21v-8h6v8" />
      </>
    ),

    explore: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="m16 8-2.5 5.5L8 16l2.5-5.5L16 8z" />
      </>
    ),

    upload: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <path d="M12 7v10M7 12h10" />
      </>
    ),

    saved: (
      <path d="M6 4h12v17l-6-4-6 4z" />
    ),

    profile: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
      </>
    ),

    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 5 5" />
      </>
    ),

    menu: (
      <path d="M4 6h16M4 12h16M4 18h16" />
    ),

    close: (
      <path d="m6 6 12 12M18 6 6 18" />
    ),

    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2" />
        <path d="m4.93 4.93 1.42 1.42M17.65 17.65l1.42 1.42" />
        <path d="m4.93 19.07 1.42-1.42M17.65 6.35l1.42-1.42" />
      </>
    ),

    moon: (
      <path d="M20.9 13.35A9 9 0 0 1 10.65 3.1 9 9 0 1 0 20.9 13.35Z" />
    ),

    admin: (
      <>
        <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),

    logout: (
      <>
        <path d="M10 17l5-5-5-5M15 12H3" />
        <path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5" />
      </>
    ),

    moodboards: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[name]}
    </svg>
  );
}

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();

  const user = getUser();
  const token = sessionStorage.getItem("aestraToken");
  const isLoggedIn = Boolean(user && token);

  const [profile, setProfile] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] =
    useState(false);

  // DARK AND LIGHT THEME

  const [theme, setTheme] = useState(() => {
    return localStorage.getItem("aestraTheme") === "light"
      ? "light"
      : "dark";
  });

  useEffect(() => {
    document.documentElement.setAttribute(
      "data-theme",
      theme
    );

    localStorage.setItem("aestraTheme", theme);
  }, [theme]);

  function toggleTheme() {
    setTheme((previous) =>
      previous === "dark" ? "light" : "dark"
    );
  }

  const themeLabel =
    theme === "dark"
      ? "Switch to light mode"
      : "Switch to dark mode";

  // CLOSE MOBILE MENU ON NAVIGATION

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.hash]);

  // CLOSE MOBILE MENU WITH ESCAPE

  useEffect(() => {
    if (!mobileMenuOpen) return;

    function handleEscape(event) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, [mobileMenuOpen]);

  // LOAD USER PROFILE

  useEffect(() => {
    if (!token) return;

    let controller;

    async function loadProfile() {
      controller?.abort();
      controller = new AbortController();

      const { signal } = controller;

      try {
        const response = await fetch(
          `${API_URL}/api/auth/profile`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal,
            cache: "no-store",
          }
        );

        if (!response.ok) {
          throw new Error("Profile unavailable");
        }

        const data = await response.json();

        if (
          !signal.aborted &&
          sessionStorage.getItem("aestraToken") === token
        ) {
          setProfile({ token, user: data.user });
        }
      } catch {
        if (!signal.aborted) setProfile(null);
      }
    }

    loadProfile();

    window.addEventListener(
      "aestraProfileUpdated",
      loadProfile
    );

    return () => {
      controller?.abort();

      window.removeEventListener(
        "aestraProfileUpdated",
        loadProfile
      );
    };
  }, [token]);

  // SMOOTH SCROLLING

  function scrollToSection(id) {
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  useEffect(() => {
    const id = location.hash.slice(1);

    if (!id) return;

    const frame = requestAnimationFrame(() =>
      scrollToSection(id)
    );

    return () => cancelAnimationFrame(frame);
  }, [location.pathname, location.hash]);

  // SEARCH

  function handleSearch() {
    setMobileMenuOpen(false);

    if (location.pathname === "/") {
      scrollToSection("search");
    } else {
      sessionStorage.setItem(
        "aestraScrollTarget",
        "search"
      );

      navigate("/");
    }
  }

  // LOGOUT

  function handleLogout() {
    sessionStorage.removeItem("aestraToken");
    sessionStorage.removeItem("aestraUser");

    setProfile(null);
    setMobileMenuOpen(false);

    navigate("/");
  }

  const currentProfile =
    profile?.token === token ? profile.user : null;

  const displayName =
    currentProfile?.name ||
    user?.name ||
    "AESTRA Creator";

  const initial = displayName.charAt(0).toUpperCase();

  const isAdmin = currentProfile?.role === "admin";

  const mobileLinks = [
    {
      name: "Home",
      icon: "home",
      path: "/",
    },
    {
      name: "Explore",
      icon: "explore",
      path: "/explore",
    },
    {
      name: "Upload",
      icon: "upload",
      path: "/upload",
      protected: true,
    },
    {
      name: "Saved",
      icon: "saved",
      path: "/collections",
      protected: true,
    },
    {
      name: "Profile",
      icon: "profile",
      path: "/profile",
      protected: true,
    },
  ];

  return (
    <>
      {/* MAIN NAVBAR */}

      <nav className="navbar">

        <Link
          to="/"
          className="logo"
          onClick={() => setMobileMenuOpen(false)}
        >
          AESTRA<span>.</span>
        </Link>

        {/* DESKTOP NAVIGATION */}

        <div className="nav-links">
          <Link to="/#discover">Discover</Link>
          <Link to="/explore">Explore</Link>

          {isLoggedIn && (
            <Link to="/collections">Collections</Link>
          )}
        </div>

        <div className="nav-actions">

          {/* SEARCH */}

          <button
            type="button"
            className="search-link"
            onClick={handleSearch}
            aria-label="Search"
          >
            <span className="aestra-desktop-search">
              Search
            </span>

            <span className="aestra-mobile-search">
              <NavIcon name="search" />
            </span>
          </button>

          {/* THEME */}

          <button
            type="button"
            className="nav-theme-toggle"
            onClick={toggleTheme}
            title={themeLabel}
            aria-label={themeLabel}
          >
            <NavIcon
              name={theme === "dark" ? "sun" : "moon"}
              size={21}
            />
          </button>

          {isLoggedIn ? (
            <>
              {/* DESKTOP ADMIN DASHBOARD */}

              {isAdmin && (
                <Link
                  to="/admin"
                  className="nav-admin-icon"
                  title="Admin Dashboard"
                  aria-label="Admin Dashboard"
                >
                  <NavIcon name="admin" size={21} />
                </Link>
              )}

              {/* NOTIFICATIONS */}

              <Notifications />

              {/* DESKTOP PROFILE */}

              <Link
                to="/profile"
                className="navbar-profile-link"
                aria-label={`Open profile for ${displayName}`}
              >
                <div className="navbar-avatar">
                  {currentProfile?.avatar ? (
                    <img
                      src={currentProfile.avatar}
                      alt=""
                    />
                  ) : (
                    initial
                  )}
                </div>

                <span className="navbar-profile-name">
                  {displayName}
                </span>
              </Link>

              {/* DESKTOP LOGOUT */}

              <button
                type="button"
                className="nav-logout-btn"
                onClick={handleLogout}
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="login-link">
                Sign in
              </Link>

              <Link to="/signup" className="join-btn">
                Join AESTRA
              </Link>
            </>
          )}

          {/* MOBILE MENU BUTTON */}

          <button
            type="button"
            className="aestra-mobile-menu-toggle"
            aria-label={
              mobileMenuOpen
                ? "Close menu"
                : "Open menu"
            }
            aria-expanded={mobileMenuOpen}
            aria-controls="aestra-mobile-menu"
            onClick={() =>
              setMobileMenuOpen((previous) => !previous)
            }
          >
            <NavIcon
              name={mobileMenuOpen ? "close" : "menu"}
              size={24}
            />
          </button>

        </div>
      </nav>

      {/* MOBILE MENU */}

      {mobileMenuOpen && (
        <>
          <button
            type="button"
            className="aestra-mobile-menu-overlay"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
          />

          <aside
            id="aestra-mobile-menu"
            className="aestra-mobile-menu"
            aria-label="Mobile navigation menu"
          >

            {isLoggedIn ? (
              <>
                <div className="aestra-menu-user">
                  <div className="aestra-menu-avatar">
                    {currentProfile?.avatar ? (
                      <img
                        src={currentProfile.avatar}
                        alt=""
                      />
                    ) : (
                      initial
                    )}
                  </div>

                  <div>
                    <strong>{displayName}</strong>
                    <p>AESTRA Creator</p>
                  </div>
                </div>

                <Link
                  to="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <NavIcon name="profile" />
                  My Profile
                </Link>

                <Link
                  to="/collections"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <NavIcon name="saved" />
                  Collections
                </Link>

                <Link
                  to="/moodboards"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <NavIcon name="moodboards" />
                  Moodboards
                </Link>

                <Link
                  to="/upload"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <NavIcon name="upload" />
                  Upload Studio
                </Link>

                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() =>
                      setMobileMenuOpen(false)
                    }
                  >
                    <NavIcon name="admin" />
                    Admin Dashboard
                  </Link>
                )}

                <button
                  type="button"
                  className="aestra-menu-logout"
                  onClick={handleLogout}
                >
                  <NavIcon name="logout" />
                  Logout
                </button>
              </>
            ) : (
              <>
                <div className="aestra-menu-user">
                  <strong>Welcome to AESTRA</strong>
                </div>

                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <NavIcon name="profile" />
                  Sign In
                </Link>

                <Link
                  to="/signup"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <NavIcon name="upload" />
                  Create an Account
                </Link>
              </>
            )}

          </aside>
        </>
      )}

      {/* FIXED MOBILE BOTTOM NAVIGATION */}

      <nav
        className="aestra-mobile-bottom-nav"
        aria-label="Mobile main navigation"
      >
        {mobileLinks.map((item) => {
          const destination =
            item.protected && !isLoggedIn
              ? "/login"
              : item.path;

          const active =
            location.pathname === item.path;

          return (
            <Link
              key={item.name}
              to={destination}
              className={active ? "active" : ""}
              aria-current={active ? "page" : undefined}
              onClick={() => setMobileMenuOpen(false)}
            >
              <NavIcon name={item.icon} />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
