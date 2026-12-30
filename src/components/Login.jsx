
import { requestJson } from "../api";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // SAVE LOGIN SESSION
  const completeLogin = (data) => {
    sessionStorage.setItem("aestraToken", data.token);

    sessionStorage.setItem(
      "aestraUser",
      JSON.stringify(data.user)
    );

    navigate("/");
  };

  // NORMAL LOGIN
  const handleLogin = async (event) => {
    event.preventDefault();

    if (loading) return;

    setError("");
    setLoading(true);

    try {
      const data = await requestJson(
        "/api/auth/login",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ email, password }),
        },
        "Login failed"
      );

      completeLogin(data);

    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  // GOOGLE LOGIN
  const handleGoogleLogin = async (response) => {
    if (loading) return;

    setError("");

    if (!response.credential) {
      setError("Google authentication failed.");
      return;
    }

    setLoading(true);

    try {
      const data = await requestJson(
        "/api/auth/google",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            credential: response.credential,
          }),
        },
        "Google sign-in failed"
      );

      completeLogin(data);

    } catch (err) {
      setError(
        err.message || "Unable to sign in with Google."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="login" className="auth-section">
      <div className="auth-card">
        <p className="auth-label">WELCOME BACK</p>

        <h2>Sign in to AESTRA</h2>

        <p className="auth-description">
          Access your saved inspirations and collections.
        </p>

        <form onSubmit={handleLogin}>
          <label htmlFor="login-email">
            Email address
          </label>

          <input
            id="login-email"
            type="email"
            placeholder="Enter your email"
            autoComplete="email"
            value={email}
            onChange={(event) =>
              setEmail(event.target.value)
            }
            required
          />

          <label htmlFor="login-password">
            Password
          </label>

          <input
            id="login-password"
            type="password"
            placeholder="Enter your password"
            autoComplete="current-password"
            value={password}
            onChange={(event) =>
              setPassword(event.target.value)
            }
            required
          />

          {/* FORGOT PASSWORD LINK */}

          <div className="forgot-password-row">
            <Link
              to="/forgot-password"
              state={{ email }}
              className="forgot-password-link"
            >
              Forgot Password?
            </Link>
          </div>

          {error && (
            <p role="alert" className="auth-error">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="auth-submit"
            disabled={loading}
          >
            {loading ? "Signing In..." : "Sign In"}
          </button>
        </form>

        {/* AUTHENTICATION DIVIDER */}

        <div className="auth-divider">
          <span>OR</span>
        </div>

        {/* GOOGLE SIGN-IN BUTTON */}

        <div
          className={`google-auth-button ${
            loading ? "google-auth-disabled" : ""
          }`}
        >
          <GoogleLogin
            onSuccess={handleGoogleLogin}
            onError={() =>
              setError("Google sign-in failed. Please try again.")
            }
            theme="outline"
            size="large"
            shape="rectangular"
            text="continue_with"
            logo_alignment="left"
            useOneTap={false}
          />
        </div>

        <p className="auth-footer">
          New to AESTRA?{" "}
          <Link to="/signup">Create an account</Link>
        </p>
      </div>
    </section>
  );
}

export default Login;
