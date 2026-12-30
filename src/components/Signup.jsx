import { requestJson } from "../api";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";

function Signup() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
  }

  // NORMAL SIGNUP
  async function handleSubmit(event) {
    event.preventDefault();

    if (loading) return;

    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (formData.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      await requestJson(
        "/api/auth/signup",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name: formData.name.trim(),
            email: formData.email.trim(),
            password: formData.password,
          }),
        },
        "Registration failed"
      );

      navigate("/login", {
        state: {
          message:
            "Account created successfully! Please sign in.",
        },
      });

    } catch (err) {
      setError(
        err.message || "Something went wrong. Try again."
      );
    } finally {
      setLoading(false);
    }
  }

  // GOOGLE SIGNUP
  async function handleGoogleSignup(response) {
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
        "Google signup failed"
      );

      // SAVE USER SESSION
      sessionStorage.setItem(
        "aestraToken",
        data.token
      );

      sessionStorage.setItem(
        "aestraUser",
        JSON.stringify(data.user)
      );

      // REDIRECT TO HOME PAGE
      navigate("/");

    } catch (err) {
      setError(
        err.message || "Unable to continue with Google."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-section" id="signup">
      <div className="auth-card">

        <p className="auth-label">
          JOIN THE COMMUNITY
        </p>

        <h2>Create your account</h2>

        <p className="auth-description">
          Join AESTRA and build your own collection of inspiration.
        </p>

        <form onSubmit={handleSubmit}>

          <label htmlFor="signup-name">
            Full name
          </label>

          <input
            id="signup-name"
            name="name"
            type="text"
            placeholder="Enter your full name"
            autoComplete="name"
            value={formData.name}
            onChange={handleChange}
            maxLength={50}
            required
          />

          <label htmlFor="signup-email">
            Email address
          </label>

          <input
            id="signup-email"
            name="email"
            type="email"
            placeholder="Enter your email"
            autoComplete="email"
            value={formData.email}
            onChange={handleChange}
            required
          />

          <label htmlFor="signup-password">
            Password
          </label>

          <input
            id="signup-password"
            name="password"
            type="password"
            placeholder="Create a password"
            autoComplete="new-password"
            minLength={8}
            value={formData.password}
            onChange={handleChange}
            required
          />

          <label htmlFor="signup-confirm">
            Confirm password
          </label>

          <input
            id="signup-confirm"
            name="confirmPassword"
            type="password"
            placeholder="Confirm your password"
            autoComplete="new-password"
            minLength={8}
            value={formData.confirmPassword}
            onChange={handleChange}
            required
          />

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="auth-submit"
            disabled={loading}
          >
            {loading
              ? "Creating Account..."
              : "Create Account"}
          </button>

        </form>

        {/* AUTHENTICATION DIVIDER */}

        <div className="auth-divider">
          <span>OR</span>
        </div>

        {/* GOOGLE SIGNUP BUTTON */}

        <div
          className={`google-auth-button ${
            loading ? "google-auth-disabled" : ""
          }`}
        >
          <GoogleLogin
            onSuccess={handleGoogleSignup}
            onError={() =>
              setError(
                "Google signup failed. Please try again."
              )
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
          Already have an account?{" "}
          <Link to="/login">Sign in</Link>
        </p>

      </div>
    </main>
  );
}

export default Signup;