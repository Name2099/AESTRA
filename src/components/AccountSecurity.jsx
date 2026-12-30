import { useEffect, useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { requestJson } from "../api";

function AccountSecurity() {
  const [security, setSecurity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
const [confirmPassword, setConfirmPassword] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadSecurity() {
      try {
        const token = sessionStorage.getItem("aestraToken");

        if (!token) {
          throw new Error("Please sign in again.");
        }

        const data = await requestJson(
          "/api/auth/security",
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            cache: "no-store",
            signal: controller.signal,
          }
        );

        if (!controller.signal.aborted) {
          setSecurity(data);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError(error.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadSecurity();

    return () => controller.abort();
  }, []);

  async function handleSetPassword(response) {
  if (connecting || security?.hasPassword) return;

  setError("");
  setMessage("");

  if (newPassword.length < 8) {
    setError("Password must be at least 8 characters.");
    return;
  }

  if (new TextEncoder().encode(newPassword).length > 72) {
    setError("Password is too long.");
    return;
  }

  if (newPassword !== confirmPassword) {
    setError("Passwords do not match.");
    return;
  }

  if (!response.credential) {
    setError("Google verification failed.");
    return;
  }

  setConnecting(true);

  try {
    const token = sessionStorage.getItem("aestraToken");

    if (!token) {
      throw new Error("Please sign in again.");
    }

    const data = await requestJson(
      "/api/auth/set-password",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          password: newPassword,
          confirmPassword,
          credential: response.credential,
        }),
      }
    );

    if (sessionStorage.getItem("aestraToken") !== token) {
      return;
    }

    setSecurity((previous) => ({
      ...previous,
      hasPassword: data.hasPassword,
      googleConnected: data.googleConnected,
    }));

    setMessage(
      data.message || "Password created successfully!"
    );

  } catch (error) {
    setError(error.message);
  } finally {
    setNewPassword("");
    setConfirmPassword("");
    setConnecting(false);
  }
}
async function handleGoogleConnect(response) {
    if (connecting || security?.googleConnected) return;

    setError("");
    setMessage("");

    if (!password) {
      setError("Enter your current AESTRA password.");
      return;
    }

    if (!response.credential) {
      setError("Google verification failed.");
      return;
    }

    setConnecting(true);

    try {
      const token = sessionStorage.getItem("aestraToken");

      if (!token) {
        throw new Error("Please sign in again.");
      }

      const data = await requestJson(
        "/api/auth/link-google",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            credential: response.credential,
            password,
          }),
        }
      );

      if (sessionStorage.getItem("aestraToken") !== token) {
        return;
      }

      setSecurity((previous) => ({
        ...previous,
        googleConnected: data.googleConnected,
        hasPassword: data.hasPassword,
      }));

      setMessage(
        data.message || "Google account connected successfully!"
      );

    } catch (error) {
      setError(error.message);
    } finally {
      setPassword("");
      setConnecting(false);
    }
  }

  return (
    <section className="account-security">
      <div className="security-heading">
        <p>AESTRA / SETTINGS</p>
        <h2>Account &amp; Security</h2>
        <span>Manage your connected sign-in methods.</span>
      </div>

      {loading ? (
        <p>Loading account security...</p>
      ) : loadError ? (
        <p className="security-error" role="alert">
          {loadError}
        </p>
      ) : security ? (
        <>
          <div className="security-row">
            <div>
              <h3>Account email</h3>
              <p>{security.email}</p>
            </div>
          </div>

          <div className="security-row">
            <div>
              <h3>Password authentication</h3>
              <p>Sign in using your AESTRA password.</p>
            </div>

            <span
              className={
                security.hasPassword
                  ? "security-status connected"
                  : "security-status"
              }
            >
              {security.hasPassword
                ? "Enabled"
                : "Not configured"}
            </span>
          </div>

          <div className="security-row">
            <div>
              <h3>Google account</h3>
              <p>
                {security.googleConnected
                  ? "Google is connected to your account."
                  : "Connect Google for easier sign-in."}
              </p>
            </div>

            <span
              className={
                security.googleConnected
                  ? "security-status connected"
                  : "security-status"
              }
            >
              {security.googleConnected
                ? "Connected"
                : "Not connected"}
            </span>
          </div>

          {!security.hasPassword && security.googleConnected && (
  <div className="security-connect">
    <h3>Create Password</h3>

    <p>
      Create an AESTRA password to sign in using
      either your email or Google account.
    </p>

    <label htmlFor="security-new-password">
      New password
    </label>

    <input
      id="security-new-password"
      type="password"
      autoComplete="new-password"
      placeholder="Minimum 8 characters"
      value={newPassword}
      disabled={connecting}
      onChange={(event) => {
        setNewPassword(event.target.value);
        setError("");
      }}
    />

    <label htmlFor="security-confirm-password">
      Confirm password
    </label>

    <input
      id="security-confirm-password"
      type="password"
      autoComplete="new-password"
      placeholder="Re-enter your password"
      value={confirmPassword}
      disabled={connecting}
      onChange={(event) => {
        setConfirmPassword(event.target.value);
        setError("");
      }}
    />

    {confirmPassword &&
      newPassword !== confirmPassword && (
        <p className="security-error">
          Passwords do not match.
        </p>
      )}

    {newPassword.length >= 8 &&
      new TextEncoder().encode(newPassword).length <= 72 &&
      newPassword === confirmPassword &&
      !connecting && (
        <div className="security-google-button">
          <GoogleLogin
            onSuccess={handleSetPassword}
            onError={() => {
              setNewPassword("");
              setConfirmPassword("");
              setError("Google verification failed.");
            }}
            theme="outline"
            size="large"
            shape="rectangular"
            text="continue_with"
            useOneTap={false}
          />
        </div>
      )}

    {connecting && (
      <p role="status">Creating your password...</p>
    )}

    <small>
      Verify your connected Google account to
      securely create your AESTRA password.
    </small>
  </div>
)}

          {!security.googleConnected &&
            security.hasPassword && (
              <div className="security-connect">
                <h3>Connect Google Account</h3>

                <p>
                  Verify your current AESTRA password
                  and select your matching Google account.
                </p>

                <label htmlFor="security-password">
                  Current password
                </label>

                <input
                  id="security-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your AESTRA password"
                  value={password}
                  disabled={connecting}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setError("");
                  }}
                />

                {password && !connecting && (
                  <div className="security-google-button">
                    <GoogleLogin
                      onSuccess={handleGoogleConnect}
                      onError={() => {
                        setPassword("");
                        setError("Google verification failed.");
                      }}
                      theme="outline"
                      size="large"
                      shape="rectangular"
                      text="continue_with"
                      useOneTap={false}
                    />
                  </div>
                )}

                {connecting && (
                  <p role="status">
                    Connecting Google account...
                  </p>
                )}

                <small>
                  Your existing account, creations and
                  permissions will be preserved.
                </small>
              </div>
            )}

          {error && (
            <p className="security-error" role="alert">
              {error}
            </p>
          )}

          {message && (
            <p className="security-success" role="status">
              {message}
            </p>
          )}
        </>
      ) : null}
    </section>
  );
}

export default AccountSecurity;