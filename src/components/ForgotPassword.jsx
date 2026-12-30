
import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { requestJson } from "../api";

function ForgotPassword() {
  const location = useLocation();

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState(
    location.state?.email || ""
  );

  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [countdown, setCountdown] = useState(0);

  // RESEND OTP COUNTDOWN
  useEffect(() => {
    if (countdown <= 0) return;

    const timer = setTimeout(() => {
      setCountdown((previous) => previous - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [countdown]);

  // SEND OTP
  const sendOtp = async (event) => {
    event?.preventDefault();

    if (loading || countdown > 0) return;

    setError("");
    setMessage("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setError("Please enter your email address.");
      return;
    }

    setLoading(true);

    try {
      const data = await requestJson(
        "/api/auth/forgot-password",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: normalizedEmail,
          }),
        },
        "Unable to send verification code."
      );

      setEmail(normalizedEmail);
      setOtp("");
      setResetToken("");
      setMessage(
        data.message ||
          "If your account is eligible, a code will be sent."
      );
      setCountdown(60);
      setStep(2);

    } catch (err) {
      setError(err.message || "Unable to send OTP.");
    } finally {
      setLoading(false);
    }
  };

  // VERIFY OTP
  const verifyOtp = async (event) => {
    event.preventDefault();

    if (loading) return;

    setError("");
    setMessage("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter a valid six-digit OTP.");
      return;
    }

    setLoading(true);

    try {
      const data = await requestJson(
        "/api/auth/verify-otp",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email,
            otp,
          }),
        },
        "OTP verification failed."
      );

      if (!data.resetToken) {
        throw new Error("Reset token was not received.");
      }

      setResetToken(data.resetToken);
      setOtp("");
      setStep(3);

    } catch (err) {
      setError(err.message || "Invalid or expired OTP.");
    } finally {
      setLoading(false);
    }
  };

  // RESET PASSWORD
  const resetPassword = async (event) => {
    event.preventDefault();

    if (loading) return;

    setError("");
    setMessage("");

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (new TextEncoder().encode(password).length > 72) {
      setError("Password is too long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      await requestJson(
        "/api/auth/reset-password",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email,
            resetToken,
            password,
            confirmPassword,
          }),
        },
        "Unable to reset password."
      );

      setPassword("");
      setConfirmPassword("");
      setResetToken("");
      setOtp("");
      setStep(4);

    } catch (err) {
      setError(err.message || "Password reset failed.");
    } finally {
      setLoading(false);
    }
  };

  // RESTART PASSWORD RECOVERY
  const restartRecovery = () => {
    setStep(1);
    setOtp("");
    setResetToken("");
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setError("");
    setMessage("");
  };

  return (
    <section className="auth-section">
      <div className="auth-card recovery-card">

        <p className="auth-label">
          ACCOUNT RECOVERY
        </p>

        {/* PROGRESS INDICATOR */}

        {step < 4 && (
          <div className="recovery-progress">
            {[1, 2, 3].map((number) => (
              <div
                key={number}
                className={`recovery-progress-bar ${
                  step >= number ? "active" : ""
                }`}
              />
            ))}
          </div>
        )}

        {/* STEP 1 - EMAIL */}

        {step === 1 && (
          <>
            <h2>Forgot password?</h2>

            <p className="auth-description">
              Enter your registered email address to
              receive a verification code.
            </p>

            <form onSubmit={sendOtp}>
              <label htmlFor="recovery-email">
                Email address
              </label>

              <input
                id="recovery-email"
                type="email"
                placeholder="Enter your email"
                autoComplete="email"
                value={email}
                onChange={(event) =>
                  setEmail(event.target.value)
                }
                required
              />

              {error && (
                <p role="alert" className="auth-error">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="auth-submit"
                disabled={loading || countdown > 0}
              >
                {loading
                  ? "Sending..."
                  : countdown > 0
                  ? `Try again in ${countdown}s`
                  : "Send Verification Code"}
              </button>
            </form>
          </>
        )}

        {/* STEP 2 - OTP VERIFICATION */}

        {step === 2 && (
          <>
            <h2>Verify your email</h2>

            <p className="auth-description">
              Enter the six-digit verification code
              sent to your email, if your account is eligible.
            </p>

            <p className="recovery-email">
              {email}
            </p>

            {message && (
              <p role="status" className="recovery-message">
                {message}
              </p>
            )}

            <form onSubmit={verifyOtp}>
              <label htmlFor="recovery-otp">
                Verification code
              </label>

              <input
                id="recovery-otp"
                className="recovery-otp-input"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                maxLength={6}
                value={otp}
                onChange={(event) =>
                  setOtp(
                    event.target.value
                      .replace(/\D/g, "")
                      .slice(0, 6)
                  )
                }
                required
              />

              <p className="recovery-hint">
                The verification code expires in 5 minutes.
              </p>

              {error && (
                <p role="alert" className="auth-error">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="auth-submit"
                disabled={loading || otp.length !== 6}
              >
                {loading
                  ? "Verifying..."
                  : "Verify Code"}
              </button>
            </form>

            <div className="recovery-resend">
              <span>Didn't receive the code?</span>

              <button
                type="button"
                className="recovery-text-button"
                onClick={sendOtp}
                disabled={countdown > 0 || loading}
              >
                {countdown > 0
                  ? `Resend in ${countdown}s`
                  : "Resend OTP"}
              </button>
            </div>

            <button
              type="button"
              className="recovery-text-button"
              onClick={restartRecovery}
              disabled={loading}
            >
              Change email address
            </button>
          </>
        )}

        {/* STEP 3 - RESET PASSWORD */}

        {step === 3 && (
          <>
            <h2>Create new password</h2>

            <p className="auth-description">
              Choose a strong password to secure
              your AESTRA account.
            </p>

            <form onSubmit={resetPassword}>
              <label htmlFor="new-password">
                New password
              </label>

              <input
                id="new-password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter new password"
                autoComplete="new-password"
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                minLength={8}
                required
              />

              <label htmlFor="confirm-password">
                Confirm password
              </label>

              <input
                id="confirm-password"
                type={showPassword ? "text" : "password"}
                placeholder="Confirm new password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) =>
                  setConfirmPassword(event.target.value)
                }
                minLength={8}
                required
              />

              <div className="recovery-password-toggle">
                <input
                  id="show-recovery-password"
                  type="checkbox"
                  checked={showPassword}
                  onChange={(event) =>
                    setShowPassword(event.target.checked)
                  }
                />

                <label htmlFor="show-recovery-password">
                  Show passwords
                </label>
              </div>

              <p className="recovery-hint">
                Use at least 8 characters.
              </p>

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
                {loading
                  ? "Resetting..."
                  : "Reset Password"}
              </button>
            </form>

            <button
              type="button"
              className="recovery-text-button"
              onClick={restartRecovery}
              disabled={loading}
            >
              Restart password recovery
            </button>
          </>
        )}

        {/* STEP 4 - SUCCESS */}

        {step === 4 && (
          <div className="recovery-success">
            <div className="recovery-success-icon">
              ✓
            </div>

            <h2>Password reset successful!</h2>

            <p className="auth-description">
              Your password has been updated.
              You can now sign in to your AESTRA
              account using your new password.
            </p>

            <Link
              to="/login"
              className="auth-submit recovery-login-button"
            >
              Sign In to AESTRA
            </Link>
          </div>
        )}

        {/* BACK TO LOGIN */}

        {step < 4 && (
          <p className="auth-footer">
            <Link to="/login">
              ← Back to Sign In
            </Link>
          </p>
        )}

      </div>
    </section>
  );
}

export default ForgotPassword;
