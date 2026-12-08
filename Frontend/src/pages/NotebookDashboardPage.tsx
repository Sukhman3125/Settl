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
  const { socket } = useSocket();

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
    const confirmed = window.confirm(
      "Delete this transaction? Balances will be recalculated."
    );
    if (!confirmed) return;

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
    <div className="min-h-screen bg-base-200">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/notebooks"
              className="btn btn-ghost btn-sm btn-square border border-base-300 bg-base-100"
              aria-label="Back to notebooks"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-bold tracking-tight text-base-content sm:text-2xl">
                  {notebook?.name ?? initialName}
                </h1>
                {notebook && (
                  <button
                    type="button"
                    onClick={openRenameModal}
                    title="Rename notebook"
                    aria-label="Rename notebook"
                    className="btn btn-ghost btn-xs btn-square text-base-content/60 hover:text-base-content"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {notebook && (
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-base-content/60">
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
              className="btn btn-outline btn-sm gap-1.5 bg-base-100"
            >
              <UserPlus className="h-4 w-4" />
              Add Participant
            </button>

            <button
              type="button"
              disabled={!notebook}
              onClick={openAddTxModal}
              className="btn btn-primary btn-sm gap-1.5"
            >
              <Plus className="h-4 w-4" />
              Add Transaction
            </button>

            <button
              type="button"
              disabled={leaving}
              onClick={handleLeaveNotebook}
              className="btn btn-outline btn-error btn-sm gap-1.5 bg-base-100"
            >
              <LogOut className="h-4 w-4" />
              Leave
            </button>
          </div>
        </div>

        {error && (
          <div className="alert alert-error alert-soft mb-6 text-sm">
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="space-y-6">
            <div className="skeleton h-24 w-full rounded-box border border-base-300" />
            <div className="skeleton h-64 w-full rounded-box border border-base-300" />
          </div>
        ) : notebook ? (
          <div className="space-y-6">
            <SummaryIsland
              participants={notebook.participants}
              transactions={notebook.transactions}
              settlements={notebook.settlements}
              currentUsername={user?.username}
            />

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-base-content/60">
                  Transaction History ({notebook.transactions.length})
                </h2>
              </div>

              {notebook.transactions.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-box border border-dashed border-base-300 bg-base-100 px-6 py-14 text-center">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-base-200 text-base-content/60">
                    <Receipt className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-medium text-base-content">
                    No transactions recorded yet
                  </p>
                  <p className="mt-1 text-xs text-base-content/60">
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
                        className="flex items-start justify-between gap-4 rounded-box border border-base-300 bg-base-100 p-4 shadow-xs"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-semibold text-base-content">
                              {tx.description || "Untitled expense"}
                            </span>
                          </div>
                          <p className="text-xs text-base-content/70">
                            Paid by{" "}
                            <span className="font-medium text-base-content">
                              @{tx.paidBy}
                            </span>{" "}
                            • Split among{" "}
                            <span className="font-medium text-base-content/90">
                              {tx.participants.map((p) => `@${p}`).join(", ")}
                            </span>
                          </p>
                          <p className="text-xs text-base-content/50">
                            Added by @{tx.addedBy}
                            {!senderStillInNotebook && (
                              <span className="badge badge-warning badge-soft badge-xs ml-1.5">
                                left
                              </span>
                            )}{" "}
                            • {new Date(tx.createdAt).toLocaleString()}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-3">
                          <span className="text-base font-bold tabular-nums text-base-content">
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
                              className="btn btn-ghost btn-xs btn-square text-base-content/50 hover:text-error"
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

          </div>
        ) : null}
      </main>

      {/* Add Participant Modal */}
      {isAddUserOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-box border border-base-300 bg-base-100 p-5 shadow-xl sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-base-content">
                Add Participant
              </h2>
              <button
                type="button"
                onClick={() => setIsAddUserOpen(false)}
                className="btn btn-ghost btn-sm btn-square"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {addUserError && (
              <div className="alert alert-error alert-soft mb-4 text-sm">
                <span>{addUserError}</span>
              </div>
            )}

            <form onSubmit={handleAddParticipant} className="space-y-4">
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
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="bob_99"
                  className="input input-bordered w-full bg-base-100 text-base text-base-content sm:text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddUserOpen(false)}
                  className="btn btn-ghost btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingUser}
                  className="btn btn-primary btn-sm"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-box border border-base-300 bg-base-100 p-5 shadow-xl sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-base-content">
                Add Transaction
              </h2>
              <button
                type="button"
                onClick={() => setIsAddTxOpen(false)}
                className="btn btn-ghost btn-sm btn-square"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {addTxError && (
              <div className="alert alert-error alert-soft mb-4 text-sm">
                <span>{addTxError}</span>
              </div>
            )}

            <form onSubmit={handleAddTransaction} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-base-content/80">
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
                  className="input input-bordered w-full bg-base-100 text-base text-base-content sm:text-sm"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-base-content/80">
                  Description (optional)
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={txDescription}
                  onChange={(e) => setTxDescription(e.target.value)}
                  placeholder="Dinner, cab, groceries..."
                  className="input input-bordered w-full bg-base-100 text-base text-base-content sm:text-sm"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-base-content/80">
                  Paid By
                </label>
                <select
                  value={txPaidBy}
                  onChange={(e) => setTxPaidBy(e.target.value)}
                  className="select select-bordered w-full bg-base-100 text-base text-base-content sm:text-sm"
                >
                  {notebook.participants.map((p) => (
                    <option key={p} value={p}>
                      @{p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-base-content/80">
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
                        className={`btn btn-xs rounded-full ${selected ? "btn-primary" : "btn-outline"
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
                  className="btn btn-ghost btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingTx}
                  className="btn btn-primary btn-sm"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-box border border-base-300 bg-base-100 p-5 shadow-xl sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-base-content">
                Rename Notebook
              </h2>
              <button
                type="button"
                onClick={() => setIsRenameOpen(false)}
                className="btn btn-ghost btn-sm btn-square"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {renameError && (
              <div className="alert alert-error alert-soft mb-4 text-sm">
                <span>{renameError}</span>
              </div>
            )}

            <form onSubmit={handleRenameNotebook} className="space-y-4">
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
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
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
                  onClick={() => setIsRenameOpen(false)}
                  className="btn btn-ghost btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={renaming}
                  className="btn btn-primary btn-sm"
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
