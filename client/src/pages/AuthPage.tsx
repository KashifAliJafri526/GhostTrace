
import { useState, type FormEvent } from "react";
import { useAuth } from "../context/AuthContext";
import "./AuthPage.css";

type AuthMode = "login" | "register";

function AuthPage() {
  const { login, register } = useAuth();

  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isRegister = mode === "register";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setError("");

    if (isRegister && name.trim().length < 2) {
      setError("Name must contain at least 2 characters.");
      return;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    try {
      setLoading(true);

      if (isRegister) {
        await register(name.trim(), email.trim(), password);
      } else {
        await login(email.trim(), password);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const switchMode = () => {
    setMode(isRegister ? "login" : "register");
    setError("");
    setPassword("");
  };

  return (
    <main className="auth-shell">
      <div className="auth-grid" />

      <header className="auth-brand">
        <a href="/" className="brand">
          <div className="brand-symbol">
            <span />
            <span />
            <span />
          </div>

          <div className="brand-copy">
            <h1>
              GHOST<span>TRACE</span>
            </h1>
            <p>APPLICATION OBSERVABILITY</p>
          </div>
        </a>

        <span className="auth-version">PLATFORM ACCESS / V1.0</span>
      </header>

      <section className="auth-content">
        <div className="auth-intro">
          <span className="auth-kicker">
            <span />
            YOUR APPLICATIONS. YOUR CONTROL.
          </span>

          <h2>
            Every error
            <br />
            leaves a <span>trace.</span>
          </h2>

          <p>
            Monitor your applications, understand recurring errors,
            and investigate problems with AI-powered insights.
          </p>

          <div className="auth-feature-list">
            <div>
              <span className="auth-feature-icon">01</span>
              <div>
                <strong>REAL-TIME MONITORING</strong>
                <small>See application events as they happen.</small>
              </div>
            </div>

            <div>
              <span className="auth-feature-icon">02</span>
              <div>
                <strong>ERROR INTELLIGENCE</strong>
                <small>Group recurring errors and track their status.</small>
              </div>
            </div>

            <div>
              <span className="auth-feature-icon">03</span>
              <div>
                <strong>AI-POWERED DEBUGGING</strong>
                <small>Investigate possible causes and practical fixes.</small>
              </div>
            </div>
          </div>
        </div>

        <div className="auth-card">
          <div className="auth-card-top">
            <div>
              <span className="auth-card-kicker">
                ACCOUNT AUTHENTICATION
              </span>

              <h3>{isRegister ? "Create your account." : "Welcome back."}</h3>

              <p>
                {isRegister
                  ? "Start monitoring your applications with GhostTrace."
                  : "Sign in to access your observability command center."}
              </p>
            </div>

            <div className="auth-card-indicator">
              <span />
              SECURE ACCESS
            </div>
          </div>

          <div className="auth-mode-switch">
            <button
              type="button"
              className={!isRegister ? "active" : ""}
              onClick={() => {
                setMode("login");
                setError("");
              }}
            >
              SIGN IN
            </button>

            <button
              type="button"
              className={isRegister ? "active" : ""}
              onClick={() => {
                setMode("register");
                setError("");
              }}
            >
              CREATE ACCOUNT
            </button>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {isRegister && (
              <div className="auth-field">
                <label htmlFor="auth-name">FULL NAME</label>

                <input
                  id="auth-name"
                  type="text"
                  placeholder="Enter your name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                  required
                />
              </div>
            )}

            <div className="auth-field">
              <label htmlFor="auth-email">EMAIL ADDRESS</label>

              <input
                id="auth-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                maxLength={254}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="auth-password">PASSWORD</label>

              <div className="auth-password-input">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete={
                    isRegister ? "new-password" : "current-password"
                  }
                  minLength={8}
                  maxLength={128}
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((previous) => !previous)}
                >
                  {showPassword ? "HIDE" : "SHOW"}
                </button>
              </div>

              <small className="auth-field-hint">
                Minimum 8 characters.
              </small>
            </div>

            {error && (
              <div className="auth-error">
                <span>!</span>
                {error}
              </div>
            )}

            <button
              type="submit"
              className="auth-submit-button"
              disabled={loading}
            >
              {loading
                ? "PLEASE WAIT..."
                : isRegister
                  ? "CREATE ACCOUNT"
                  : "SIGN IN TO GHOSTTRACE"}

              {!loading && <span>↗</span>}
            </button>
          </form>

          <div className="auth-card-footer">
            <span>
              {isRegister
                ? "Already have an account?"
                : "New to GhostTrace?"}
            </span>

            <button type="button" onClick={switchMode}>
              {isRegister ? "Sign in" : "Create an account"}
            </button>
          </div>
        </div>
      </section>

      <footer className="auth-footer">
        <span>GHOSTTRACE © 2026</span>
        <span>EVERY ERROR LEAVES A TRACE.</span>
        <span>BUILT FOR THE CURIOUS.</span>
      </footer>
    </main>
  );
}

export default AuthPage;
