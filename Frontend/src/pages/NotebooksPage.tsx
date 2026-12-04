import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, Plus, Users, X, ChevronLeft, ChevronRight } from "lucide-react";
import { notebookApi } from "../api/notebooks";
import { ApiClientError } from "../api/client";
import { Navbar } from "../components/Navbar";
import { useSocket } from "../context/SocketContext";
import type {
  NotebookRemovedEvent,
  NotebookSummary,
  NotebookUpdatedEvent,
} from "../types/api";

export function NotebooksPage() {
  const navigate = useNavigate();
  const { socket } = useSocket();
  const [notebooks, setNotebooks] = useState<NotebookSummary[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create modal state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [notebookName, setNotebookName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const loadNotebooks = useCallback(async (targetPage: number) => {
    setLoading(true);
    setError(null);
    try {
      const data = await notebookApi.myNotebooks(targetPage);
      setNotebooks(data);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to load notebooks"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotebooks(page);
  }, [loadNotebooks, page]);

  useEffect(() => {
    if (!socket) return;

    const handleNotebookUpdated = (payload: NotebookUpdatedEvent) => {
      setNotebooks((prev) => {
        const exists = prev.some((nb) => nb._id === payload.notebookId);
        if (exists) {
          return prev.map((nb) =>
            nb._id === payload.notebookId
              ? {
                  ...nb,
                  name: payload.notebook.name || nb.name,
                  participants: payload.notebook.participants,
                }
              : nb
          );
        }

        if (payload.action === "participant_added" && page === 1) {
          const added: NotebookSummary = {
            _id: payload.notebook._id,
            name: payload.notebook.name,
            participants: payload.notebook.participants,
            createdAt: payload.notebook.createdAt ?? new Date().toISOString(),
          };
          return [added, ...prev].slice(0, 10);
        }

        return prev;
      });
    };

    const handleNotebookRemoved = (payload: NotebookRemovedEvent) => {
      setNotebooks((prev) => prev.filter((nb) => nb._id !== payload.notebookId));
    };

    let hasConnectedBefore = socket.connected;
    const handleConnect = () => {
      if (hasConnectedBefore) {
        void loadNotebooks(page);
      }
      hasConnectedBefore = true;
    };

    socket.on("connect", handleConnect);
    socket.on("notebook:updated", handleNotebookUpdated);
    socket.on("notebook:removed", handleNotebookRemoved);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("notebook:updated", handleNotebookUpdated);
      socket.off("notebook:removed", handleNotebookRemoved);
    };
  }, [socket, page, loadNotebooks]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const created = await notebookApi.create(notebookName.trim());
      setNotebookName("");
      setIsCreateOpen(false);
      navigate(`/notebooks/${created._id}`, {
        state: { notebookName: created.name },
      });
    } catch (err) {
      setCreateError(
        err instanceof ApiClientError ? err.message : "Failed to create notebook"
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-base-200">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-base-content sm:text-2xl">
              My Notebooks
            </h1>
            <p className="mt-1 text-sm text-base-content/60">
              Select a shared notebook or create a new one to track expenses.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setCreateError(null);
              setIsCreateOpen(true);
            }}
            className="btn btn-primary gap-2"
          >
            <Plus className="h-4 w-4" />
            Create Notebook
          </button>
        </div>

        {error && (
          <div className="alert alert-error alert-soft mb-6 text-sm">
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="skeleton h-32 w-full rounded-box border border-base-300"
              />
            ))}
          </div>
        ) : notebooks.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-box border border-dashed border-base-300 bg-base-100 px-6 py-16 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary">
              <BookOpen className="h-6 w-6" />
            </div>
            <h2 className="text-base font-semibold text-base-content">
              No notebooks yet
            </h2>
            <p className="mt-1 max-w-sm text-sm text-base-content/60">
              Create your first notebook and invite friends to start splitting
              expenses.
            </p>
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className="btn btn-primary btn-sm mt-5 gap-2"
            >
              <Plus className="h-4 w-4" />
              Create Notebook
            </button>
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {notebooks.map((nb) => (
                <button
                  key={nb._id}
                  type="button"
                  onClick={() =>
                    navigate(`/notebooks/${nb._id}`, {
                      state: { notebookName: nb.name },
                    })
                  }
                  className="group flex flex-col justify-between rounded-box border border-base-300 bg-base-100 p-5 text-left shadow-xs transition hover:border-primary/60 hover:shadow-md"
                >
                  <div>
                    <h3 className="text-lg font-semibold text-base-content group-hover:text-primary">
                      {nb.name}
                    </h3>
                    <p className="mt-1 text-xs text-base-content/50">
                      Created {new Date(nb.createdAt).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-base-300/70 pt-3 text-xs font-medium text-base-content/70">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-base-content/50" />
                      {nb.participants.length}{" "}
                      {nb.participants.length === 1
                        ? "participant"
                        : "participants"}
                    </span>
                    <span className="text-primary opacity-0 transition group-hover:opacity-100">
                      Open →
                    </span>
                  </div>
                </button>
              ))}
            </div>

            <div className="mt-8 flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn btn-outline btn-sm gap-1"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>
              <span className="text-xs font-medium text-base-content/60">
                Page {page}
              </span>
              <button
                type="button"
                disabled={notebooks.length < 10}
                onClick={() => setPage((p) => p + 1)}
                className="btn btn-outline btn-sm gap-1"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </>
        )}
      </main>

      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-box border border-base-300 bg-base-100 p-5 shadow-xl sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-base-content">
                Create Notebook
              </h2>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="btn btn-ghost btn-sm btn-square"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {createError && (
              <div className="alert alert-error alert-soft mb-4 text-sm">
                <span>{createError}</span>
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-base-content/80">
                  Notebook Name
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={20}
                  pattern="^[a-zA-Z0-9 ]+$"
                  value={notebookName}
                  onChange={(e) => setNotebookName(e.target.value)}
                  placeholder="Trip to Goa"
                  className="input input-bordered w-full bg-base-100 text-base text-base-content sm:text-sm"
                />
                <p className="mt-1 text-xs text-base-content/60">
                  3–20 characters: letters, numbers, and spaces.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="btn btn-ghost btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="btn btn-primary btn-sm"
                >
                  {creating ? "Creating..." : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
