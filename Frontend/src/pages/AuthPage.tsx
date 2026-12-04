import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, ArrowLeft, CheckCircle2, Circle } from "lucide-react";
import { authApi } from "../api/auth";
import { ApiClientError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { GoogleSignInButton } from "../components/GoogleSignInButton";

type AuthMode = "login" | "register";

export function AuthPage() {
  const navigate = useNavigate();
  const { login, verifyOtp, googleLogin } = useAuth();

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
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <BookOpen className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl text-slate-900">Settl</h1>
          <p className="mt-1 text-sm text-slate-500">
            Shared expense notebooks, simplified.
          </p>
        </div>

        <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => switchMode("login")}
            className={`rounded-lg py-2 text-sm font-medium transition ${
              mode === "login"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => switchMode("register")}
            className={`rounded-lg py-2 text-sm font-medium transition ${
              mode === "register"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        {mode === "login" ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Email or Username
              </label>
              <input
                type="text"
                required
                value={emailOrUsername}
                onChange={(e) => setEmailOrUsername(e.target.value)}
                placeholder="alice or alice@example.com"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-base sm:text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Password
              </label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-base sm:text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {submitting ? "Logging in..." : "Log In"}
            </button>
          </form>
        ) : step === "form" ? (
          <form onSubmit={handleSignup} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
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
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-base sm:text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
              <p className="mt-1 text-xs text-slate-500">
                3–20 characters: letters, numbers, underscores, hyphens.
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alice@example.com"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-base sm:text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Password
              </label>
              <input
                type="password"
                required
                value={registerPassword}
                onChange={(e) => setRegisterPassword(e.target.value)}
                placeholder="Create a strong password"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-base sm:text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {passwordChecks.map((check) => (
                  <div
                    key={check.label}
                    className={`flex items-center gap-1.5 text-xs ${
                      check.ok ? "text-emerald-600" : "text-slate-400"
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
              className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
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
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to details
            </button>

            <p className="text-sm text-slate-600">
              Enter the 6-digit verification code sent to{" "}
              <span className="font-medium text-slate-900">{email}</span>.
            </p>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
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
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-center font-mono text-lg tracking-widest text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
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
