import { useEffect, useRef } from "react";
import { useTheme } from "../context/ThemeContext";

interface GoogleCredentialResponse {
  credential: string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
  }) => void;
  renderButton: (
    element: HTMLElement,
    options: Record<string, string | number>
  ) => void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleAccountsId } };
  }
}

const GOOGLE_SCRIPT_SRC = "https://accounts.google.com/gsi/client";
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as
  | string
  | undefined;

let scriptPromise: Promise<void> | null = null;

function loadGoogleScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = GOOGLE_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        scriptPromise = null;
        reject(new Error("Failed to load Google sign-in"));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

interface Props {
  text: "signin_with" | "signup_with" | "continue_with";
  onCredential: (idToken: string) => void;
  onError: (message: string) => void;
}

export function GoogleSignInButton({ text, onCredential, onError }: Props) {
  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  onCredentialRef.current = onCredential;
  onErrorRef.current = onError;

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let cancelled = false;

    loadGoogleScript()
      .then(() => {
        const container = containerRef.current;
        const gid = window.google?.accounts?.id;
        if (cancelled || !container || !gid) return;
        gid.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response) => onCredentialRef.current(response.credential),
        });
        container.innerHTML = "";
        gid.renderButton(container, {
          type: "standard",
          theme: theme === "dark" ? "filled_black" : "outline",
          size: "large",
          shape: "rectangular",
          text,
          width: container.offsetWidth || 336,
        });
      })
      .catch((err: Error) => {
        if (!cancelled) onErrorRef.current(err.message);
      });

    return () => {
      cancelled = true;
    };
  }, [text, theme]);

  if (!GOOGLE_CLIENT_ID) return null;

  return (
    <div>
      <div className="divider my-5 text-xs font-medium uppercase tracking-wider text-base-content/50">
        or
      </div>
      <div
        ref={containerRef}
        style={{ colorScheme: "light" }}
        className="flex min-h-[44px] w-full justify-center"
      />
    </div>
  );
}
