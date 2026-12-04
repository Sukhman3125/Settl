import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  LogOut,
  Pencil,
  Plus,
  Receipt,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { notebookApi } from "../api/notebooks";
import { ApiClientError } from "../api/client";
import { Navbar } from "../components/Navbar";
import { SummaryIsland } from "../components/SummaryIsland";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import type {
  NotebookDetail,
  NotebookRemovedEvent,
  NotebookUpdatedEvent,
} from "../types/api";

export function NotebookDashboardPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { socket, connected } = useSocket();

  const initialName =
    (location.state as { notebookName?: string } | null)?.notebookName ??
    "Notebook";

  const [notebook, setNotebook] = useState<NotebookDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add Participant modal
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [addingUser, setAddingUser] = useState(false);
  const [addUserError, setAddUserError] = useState<string | null>(null);

  // Add Transaction modal
  const [isAddTxOpen, setIsAddTxOpen] = useState(false);
  const [txAmount, setTxAmount] = useState("");
  const [txDescription, setTxDescription] = useState("");
  const [txPaidBy, setTxPaidBy] = useState("");
  const [txParticipants, setTxParticipants] = useState<string[]>([]);
  const [addingTx, setAddingTx] = useState(false);
  const [addTxError, setAddTxError] = useState<string | null>(null);

  const [removingTxId, setRemovingTxId] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  // Rename Notebook modal
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [renameError, setRenameError] = useState<string | null>(null);

  const loadNotebook = useCallback(async (silent = false) => {
    if (!id) return;
    if (!silent) {
      setLoading(true);
    }
    setError(null);
    try {
      const data = await notebookApi.getNotebook(id);
      setNotebook(data);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to load notebook details"
      );
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [id]);

  useEffect(() => {
    void loadNotebook();
  }, [loadNotebook]);

  useEffect(() => {
    if (!socket || !id) return;

    let hasConnectedBefore = socket.connected;

    const joinRoom = () => {
      socket.emit("notebook:join", id);
      if (hasConnectedBefore) {
        void loadNotebook(true);
      }
      hasConnectedBefore = true;
    };

    if (socket.connected) {
      socket.emit("notebook:join", id);
    }

    const handleNotebookUpdated = (payload: NotebookUpdatedEvent) => {
      if (payload.notebookId !== id) return;
      setNotebook(payload.notebook);
      setTxParticipants((prev) =>
        prev.filter((p) => payload.notebook.participants.includes(p))
      );
      setTxPaidBy((prev) =>
        payload.notebook.participants.includes(prev)
          ? prev
          : payload.notebook.participants[0] ?? ""
      );
    };

    const handleNotebookRemoved = (payload: NotebookRemovedEvent) => {
      if (payload.notebookId !== id) return;
      navigate("/notebooks", { replace: true });
    };

    socket.on("connect", joinRoom);
    socket.on("notebook:updated", handleNotebookUpdated);
    socket.on("notebook:removed", handleNotebookRemoved);

    return () => {
      socket.off("connect", joinRoom);
      socket.off("notebook:updated", handleNotebookUpdated);
      socket.off("notebook:removed", handleNotebookRemoved);
      socket.emit("notebook:leave", id);
    };
  }, [socket, id, navigate, loadNotebook]);

  const openAddTxModal = () => {
    if (!notebook) return;
    setAddTxError(null);
    setTxAmount("");
    setTxDescription("");
    setTxPaidBy(user?.username ?? notebook.participants[0] ?? "");
    setTxParticipants(notebook.participants);
    setIsAddTxOpen(true);
  };

  const toggleTxParticipant = (username: string) => {
    setTxParticipants((prev) =>
      prev.includes(username)
        ? prev.filter((p) => p !== username)
        : [...prev, username]
    );
  };

  const handleAddParticipant = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setAddUserError(null);
    setAddingUser(true);
    try {
      await notebookApi.addParticipant(id, newUsername.trim().toLowerCase());
      setNewUsername("");
      setIsAddUserOpen(false);
      await loadNotebook(true);
    } catch (err) {
      setAddUserError(
        err instanceof ApiClientError ? err.message : "Failed to add participant"
      );
    } finally {
      setAddingUser(false);
    }
  };

  const handleAddTransaction = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    if (txParticipants.length === 0) {
      setAddTxError("Select at least one participant to split with.");
      return;
    }

    setAddTxError(null);
    setAddingTx(true);
    try {
      const updatedNotebook = await notebookApi.addTransaction({
        notebook_id: id,
        paidBy: txPaidBy,
        participants: txParticipants,
        amount: Number(txAmount),
        description: txDescription.trim() || undefined,
      });
      setNotebook(updatedNotebook);
      setIsAddTxOpen(false);
    } catch (err) {
      setAddTxError(
        err instanceof ApiClientError ? err.message : "Failed to add transaction"
      );
    } finally {
      setAddingTx(false);
    }
  };

  const handleRemoveTransaction = async (transactionId: string) => {
    if (!id) return;
    setRemovingTxId(transactionId);
    try {
      const updatedNotebook = await notebookApi.removeTransaction(
        id,
        transactionId
      );
      setNotebook(updatedNotebook);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to remove transaction"
      );
    } finally {
      setRemovingTxId(null);
    }
  };

  const handleLeaveNotebook = async () => {
    if (!id) return;
    const confirmed = window.confirm(
      "Leave this notebook? If you are the last participant, it will be deleted."
    );
    if (!confirmed) return;

    setLeaving(true);
    try {
      await notebookApi.leave(id);
      navigate("/notebooks", { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to leave notebook"
      );
      setLeaving(false);
    }
  };

  const openRenameModal = () => {
    setRenameError(null);
    setRenameValue(notebook?.name ?? initialName);
    setIsRenameOpen(true);
  };

  const handleRenameNotebook = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setRenameError(null);
    setRenaming(true);
    try {
      const updated = await notebookApi.rename(id, renameValue.trim());
      setNotebook(updated);
      setIsRenameOpen(false);
    } catch (err) {
      setRenameError(
        err instanceof ApiClientError ? err.message : "Failed to rename notebook"
      );
    } finally {
      setRenaming(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/notebooks"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              aria-label="Back to notebooks"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  {notebook?.name ?? initialName}
                </h1>
                {notebook && (
                  <button
                    type="button"
                    onClick={openRenameModal}
                    title="Rename notebook"
                    aria-label="Rename notebook"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
                {connected && (
                  <span
                    title="Connected for live updates"
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Live
                  </span>
                )}
              </div>
              {notebook && (
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  <Users className="h-3.5 w-3.5" />
                  <span>{notebook.participants.map((p) => `@${p}`).join(", ")}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAddUserError(null);
                setIsAddUserOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <UserPlus className="h-4 w-4" />
              Add Participant
            </button>

            <button
              type="button"
              disabled={!notebook}
              onClick={openAddTxModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Add Transaction
            </button>

            <button
              type="button"
              disabled={leaving}
              onClick={handleLeaveNotebook}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" />
              Leave
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white lg:col-span-2" />
            <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          </div>
        ) : notebook ? (
          <div className="grid items-start gap-6 lg:grid-cols-3">
            {/* Transaction History */}
            <section className="space-y-3 lg:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                  Transaction History ({notebook.transactions.length})
                </h2>
              </div>

              {notebook.transactions.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                    <Receipt className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-medium text-slate-900">
                    No transactions recorded yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Add your first shared expense to compute balances.
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {[...notebook.transactions].reverse().map((tx) => {
                    const senderStillInNotebook = notebook.participants.includes(
                      tx.addedBy
                    );
                    const canRemove =
                      !senderStillInNotebook || tx.addedBy === user?.username;

                    return (
                      <li
                        key={tx._id}
                        className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-semibold text-slate-900">
                              {tx.description || "Untitled expense"}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">
                            Paid by{" "}
                            <span className="font-medium text-slate-900">
                              @{tx.paidBy}
                            </span>{" "}
                            • Split among{" "}
                            <span className="font-medium">
                              {tx.participants.map((p) => `@${p}`).join(", ")}
                            </span>
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Added by @{tx.addedBy}
                            {!senderStillInNotebook && (
                              <span className="ml-1 rounded bg-amber-50 px-1.5 py-0.5 text-amber-700">
                                left
                              </span>
                            )}{" "}
                            • {new Date(tx.createdAt).toLocaleString()}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-3">
                          <span className="text-base font-bold text-slate-900">
                            {tx.amount.toFixed(2)}
                          </span>
                          {canRemove && (
                            <button
                              type="button"
                              disabled={removingTxId === tx._id}
                              onClick={() => handleRemoveTransaction(tx._id)}
                              title={
                                senderStillInNotebook
                                  ? "Remove transaction"
                                  : "Sender left — any participant can remove"
                              }
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Fixed Summary Island */}
            <SummaryIsland
              participants={notebook.participants}
              settlements={notebook.settlements}
              currentUsername={user?.username}
            />
          </div>
        ) : null}
      </main>

      {/* Add Participant Modal */}
      {isAddUserOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">
                Add Participant
              </h2>
              <button
                type="button"
                onClick={() => setIsAddUserOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {addUserError && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {addUserError}
              </div>
            )}

            <form onSubmit={handleAddParticipant} className="space-y-4">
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
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="bob_99"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddUserOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingUser}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {addingUser ? "Adding..." : "Add"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Transaction Modal */}
      {isAddTxOpen && notebook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">
                Add Transaction
              </h2>
              <button
                type="button"
                onClick={() => setIsAddTxOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {addTxError && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {addTxError}
              </div>
            )}

            <form onSubmit={handleAddTransaction} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Amount
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  placeholder="250.00"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Description (optional)
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={txDescription}
                  onChange={(e) => setTxDescription(e.target.value)}
                  placeholder="Dinner, cab, groceries..."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Paid By
                </label>
                <select
                  value={txPaidBy}
                  onChange={(e) => setTxPaidBy(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                >
                  {notebook.participants.map((p) => (
                    <option key={p} value={p}>
                      @{p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Split Between
                </label>
                <div className="flex flex-wrap gap-2">
                  {notebook.participants.map((p) => {
                    const selected = txParticipants.includes(p);
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => toggleTxParticipant(p)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                          selected
                            ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        @{p}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddTxOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingTx}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {addingTx ? "Saving..." : "Save Transaction"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rename Notebook Modal */}
      {isRenameOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">
                Rename Notebook
              </h2>
              <button
                type="button"
                onClick={() => setIsRenameOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {renameError && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {renameError}
              </div>
            )}

            <form onSubmit={handleRenameNotebook} className="space-y-4">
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
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  placeholder="Trip to Goa"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
                <p className="mt-1 text-xs text-slate-500">
                  3–20 characters: letters, numbers, and spaces.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsRenameOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={renaming}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {renaming ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
