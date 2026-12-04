import { Link, useNavigate } from "react-router-dom";
import { BookOpen, LogOut, Moon, Sun } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

export function Navbar() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/auth", { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 border-b border-base-300 bg-base-100/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          to="/notebooks"
          className="flex items-center gap-2 font-semibold tracking-tight text-base-content"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-content">
            <BookOpen className="h-4 w-4" />
          </span>
          <span className="text-lg">Settl</span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Switch to corporate light theme" : "Switch to forest dark theme"}
            className="btn btn-ghost btn-sm btn-square border border-base-300"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          {user && (
            <>
              <span className="badge badge-outline max-w-[9rem] truncate px-3 py-2.5 text-xs font-medium">
                @{user.username}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Log out"
                className="btn btn-outline btn-sm gap-1.5"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Log out</span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
