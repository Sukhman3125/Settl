import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, ArrowLeft, CheckCircle2, Circle, Moon, Sun } from "lucide-react";
import { authApi } from "../api/auth";
import { ApiClientError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { GoogleSignInButton } from "../components/GoogleSignInButton";

type AuthMode = "login" | "register";

export function AuthPage() {
  const navigate = useNavigate();
  const { login, verifyOtp, googleLogin } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [mode, setMode] = useState<AuthMode>("login");
  const [step, setStep] = useState<"form" | "otp">("form");

  // Login fields
  const [emailOrUsername, setEmailOrUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Register fields
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [otp, setOtp] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const passwordChecks = [
    { label: "8–72 characters", ok: registerPassword.length >= 8 && registerPassword.length <= 72 },
    { label: "Uppercase letter", ok: /[A-Z]/.test(registerPassword) },
    { label: "Lowercase letter", ok: /[a-z]/.test(registerPassword) },
    { label: "Number", ok: /[0-9]/.test(registerPassword) },
    {
      label: "Special character",
      ok: /[!@#$%^&*(),.?":{}|<>_\-+=/\\[\];'`~]/.test(registerPassword),
    },
  ];

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setStep("form");
    setError(null);
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login({ emailOrUsername: emailOrUsername.trim(), password: loginPassword });
      navigate("/notebooks", { replace: true });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to log in");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignup = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await authApi.signup({
        username: username.trim().toLowerCase(),
        email: email.trim(),
        password: registerPassword,
      });
      setStep("otp");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to send OTP");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await verifyOtp({ email: email.trim(), otp: otp.trim() });
      navigate("/notebooks", { replace: true });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Invalid OTP");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleCredential = async (idToken: string) => {
    setError(null);
    setSubmitting(true);
    try {
      await googleLogin(idToken);
      navigate("/notebooks", { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Google sign-in failed"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-base-200 px-4 py-12">
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        title={theme === "dark" ? "Switch to corporate light theme" : "Switch to forest dark theme"}
        className="btn btn-sm btn-square fixed top-4 right-4 border border-base-300 bg-base-100 text-base-content shadow-xs"
      >
        {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      <div className="w-full max-w-md rounded-box border border-base-300 bg-base-100 p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-content">
            <BookOpen className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-base-content sm:text-2xl">
            Settl
          </h1>
          <p className="mt-1 text-sm text-base-content/60">
            Shared expense notebooks, simplified.
          </p>
        </div>

        <div className="tabs tabs-box mb-6 grid grid-cols-2 bg-base-200 p-1">
          <button
            type="button"
            onClick={() => switchMode("login")}
            className={`tab font-medium ${mode === "login" ? "tab-active" : ""}`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => switchMode("register")}
            className={`tab font-medium ${mode === "register" ? "tab-active" : ""}`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="alert alert-error alert-soft mb-4 text-sm">
            <span>{error}</span>
          </div>
        )}

        {mode === "login" ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-base-content/80">
                Email or Username
              </label>
              <input
                type="text"
                required
                value={emailOrUsername}
                onChange={(e) => setEmailOrUsername(e.target.value)}
                placeholder="alice or alice@example.com"
                className="input input-bordered w-full bg-base-100 text-base text-base-content sm:text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-base-content/80">
                Password
              </label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="input input-bordered w-full bg-base-100 text-base text-base-content sm:text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary w-full"
            >
              {submitting ? "Logging in..." : "Log In"}
            </button>
          </form>
        ) : step === "form" ? (
          <form onSubmit={handleSignup} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-base-content/80">
                Username
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={20}
                pattern="^[a-zA-Z0-9_-]+$"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="alice_99"
                className="input input-bordered w-full bg-base-100 text-base text-base-content sm:text-sm"
              />
              <p className="mt-1 text-xs text-base-content/60">
                3–20 characters: letters, numbers, underscores, hyphens.
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-base-content/80">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alice@example.com"
                className="input input-bordered w-full bg-base-100 text-base text-base-content sm:text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-base-content/80">
                Password
              </label>
              <input
                type="password"
                required
                value={registerPassword}
                onChange={(e) => setRegisterPassword(e.target.value)}
                placeholder="Create a strong password"
                className="input input-bordered w-full bg-base-100 text-base text-base-content sm:text-sm"
              />
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {passwordChecks.map((check) => (
                  <div
                    key={check.label}
                    className={`flex items-center gap-1.5 text-xs ${
                      check.ok ? "text-success" : "text-base-content/40"
                    }`}
                  >
                    {check.ok ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Circle className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{check.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary w-full"
            >
              {submitting ? "Sending OTP..." : "Continue"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setStep("form");
                setError(null);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-base-content/60 hover:text-base-content"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to details
            </button>

            <p className="text-sm text-base-content/70">
              Enter the 6-digit verification code sent to{" "}
              <span className="font-medium text-base-content">{email}</span>.
            </p>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-base-content/80">
                Verification Code
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                pattern="^\d{6}$"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className="input input-bordered w-full bg-base-100 text-center font-mono text-lg tracking-widest text-base-content"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary w-full"
            >
              {submitting ? "Verifying..." : "Verify & Create Account"}
            </button>
          </form>
        )}

        {step === "form" && (
          <GoogleSignInButton
            text={mode === "login" ? "signin_with" : "signup_with"}
            onCredential={handleGoogleCredential}
            onError={setError}
          />
        )}
      </div>
    </div>
  );
}
