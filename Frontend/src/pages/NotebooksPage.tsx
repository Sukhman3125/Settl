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
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl text-slate-900">
              My Notebooks
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Select a shared notebook or create a new one to track expenses.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setCreateError(null);
              setIsCreateOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Create Notebook
          </button>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : notebooks.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <BookOpen className="h-6 w-6" />
            </div>
            <h2 className="text-base font-semibold text-slate-900">
              No notebooks yet
            </h2>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              Create your first notebook and invite friends to start splitting
              expenses.
            </p>
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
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
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:border-emerald-300 hover:shadow-md"
                >
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900 group-hover:text-emerald-700">
                      {nb.name}
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      Created {new Date(nb.createdAt).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-medium text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      {nb.participants.length}{" "}
                      {nb.participants.length === 1
                        ? "participant"
                        : "participants"}
                    </span>
                    <span className="text-emerald-600 opacity-0 transition group-hover:opacity-100">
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
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>
              <span className="text-xs font-medium text-slate-500">
                Page {page}
              </span>
              <button
                type="button"
                disabled={notebooks.length < 10}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </>
        )}
      </main>

      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">
                Create Notebook
              </h2>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {createError && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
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
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-base sm:text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
                <p className="mt-1 text-xs text-slate-500">
                  3–20 characters: letters, numbers, and spaces.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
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
