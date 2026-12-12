import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  LogOut,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Tag,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { notebookApi } from "../api/notebooks";
import { transactionApi } from "../api/transactions";
import { ApiClientError } from "../api/client";
import { Navbar } from "../components/Navbar";
import {
  SummaryIsland,
  type SuggestedSettlement,
} from "../components/SummaryIsland";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import type {
  NotebookDetail,
  NotebookRemovedEvent,
  NotebookUpdatedEvent,
  Transaction,
} from "../types/api";

type PersonRoleFilter = "involved" | "paid" | "split";
type TxSortBy = "createdAt" | "amount";
type SortOrder = "asc" | "desc";

const TAG_MAX_LEN = 10;
const MAX_TAGS_PER_TRANSACTION = 3;
const PRESET_TAGS = [
  "food",
  "transport",
  "hotel",
  "groceries",
  "shopping",
  "tickets",
  "utilities",
  "fuel",
] as const;

function validateNewTag(
  rawTag: string,
  existingTags: string[]
): { tag: string | null; error: string | null } {
  const normalized = rawTag.trim().toLowerCase();
  if (!normalized) return { tag: null, error: null };

  if (normalized.length > TAG_MAX_LEN) {
    return {
      tag: null,
      error: `Each tag can be at most ${TAG_MAX_LEN} characters.`,
    };
  }

  if (existingTags.includes(normalized)) {
    return { tag: null, error: null };
  }

  if (existingTags.length >= MAX_TAGS_PER_TRANSACTION) {
    return {
      tag: null,
      error: `You can add at most ${MAX_TAGS_PER_TRANSACTION} tags per transaction.`,
    };
  }

  return { tag: normalized, error: null };
}

function formatSplitParticipants(
  txParticipants: string[],
  notebookParticipants: string[]
): string {
  const txSet = new Set(txParticipants);
  const currentSet = new Set(notebookParticipants);
  const allCurrentIncluded =
    notebookParticipants.length > 0 &&
    notebookParticipants.every((p) => txSet.has(p));

  if (allCurrentIncluded) {
    const formerParticipants = txParticipants.filter(
      (p) => !currentSet.has(p)
    );
    if (formerParticipants.length === 0) {
      return "All";
    }
    return `All + ${formerParticipants.map((p) => `@${p}`).join(", ")}`;
  }

  return txParticipants.map((p) => `@${p}`).join(", ");
}

function matchesPersonFilter(
  tx: Transaction,
  person: string,
  role: PersonRoleFilter
): boolean {
  if (role === "paid") return tx.paidBy === person;
  if (role === "split") return tx.participants.includes(person);
  return tx.paidBy === person || tx.participants.includes(person);
}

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
  const [txTags, setTxTags] = useState<string[]>([]);
  const [txTagInput, setTxTagInput] = useState("");
  const [isTxTagsOpen, setIsTxTagsOpen] = useState(false);
  const [txPaidBy, setTxPaidBy] = useState("");
  const [txParticipants, setTxParticipants] = useState<string[]>([]);
  const [addingTx, setAddingTx] = useState(false);
  const [addTxError, setAddTxError] = useState<string | null>(null);

  const [removingTxId, setRemovingTxId] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  // Edit Transaction modal
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [editTxAmount, setEditTxAmount] = useState("");
  const [editTxDescription, setEditTxDescription] = useState("");
  const [editTagInput, setEditTagInput] = useState("");
  const [savingEditTx, setSavingEditTx] = useState(false);
  const [savingEditTag, setSavingEditTag] = useState(false);
  const [editTxError, setEditTxError] = useState<string | null>(null);

  // Rename Notebook modal
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [renameError, setRenameError] = useState<string | null>(null);

  // Add Settlement modal
  const [isAddSettlementOpen, setIsAddSettlementOpen] = useState(false);
  const [settlementFrom, setSettlementFrom] = useState("");
  const [settlementTo, setSettlementTo] = useState("");
  const [settlementAmount, setSettlementAmount] = useState("");
  const [addingSettlement, setAddingSettlement] = useState(false);
  const [addSettlementError, setAddSettlementError] = useState<string | null>(
    null
  );

  // Confirm Suggested Settlement modal
  const [pendingSettlement, setPendingSettlement] =
    useState<SuggestedSettlement | null>(null);
  const [settlingDebt, setSettlingDebt] = useState(false);
  const [settleDebtError, setSettleDebtError] = useState<string | null>(null);

  // Transaction filters & sorting
  const [personFilter, setPersonFilter] = useState("");
  const [personRoleFilter, setPersonRoleFilter] =
    useState<PersonRoleFilter>("involved");
  const [tagFilters, setTagFilters] = useState<string[]>([]);
  const [tagSearch, setTagSearch] = useState("");
  const [isTagFilterOpen, setIsTagFilterOpen] = useState(false);
  const tagFilterDropdownRef = useRef<HTMLDivElement | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [senderLeftOnly, setSenderLeftOnly] = useState(false);
  const [sortBy, setSortBy] = useState<TxSortBy>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");

  const resetTransactionControls = useCallback(() => {
    setPersonFilter("");
    setPersonRoleFilter("involved");
    setTagFilters([]);
    setTagSearch("");
    setIsTagFilterOpen(false);
    setSearchQuery("");
    setSenderLeftOnly(false);
    setSortBy("createdAt");
    setSortOrder("desc");
  }, []);

  useEffect(() => {
    resetTransactionControls();
  }, [id, resetTransactionControls]);

  useEffect(() => {
    if (!isTagFilterOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        tagFilterDropdownRef.current &&
        !tagFilterDropdownRef.current.contains(event.target as Node)
      ) {
        setIsTagFilterOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsTagFilterOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isTagFilterOpen]);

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
      setSettlementFrom((prev) => {
        const nextFrom = payload.notebook.participants.includes(prev)
          ? prev
          : payload.notebook.participants[0] ?? "";
        setSettlementTo((prevTo) => {
          if (
            prevTo &&
            prevTo !== nextFrom &&
            payload.notebook.participants.includes(prevTo)
          ) {
            return prevTo;
          }
          return (
            payload.notebook.participants.find((p) => p !== nextFrom) ?? ""
          );
        });
        return nextFrom;
      });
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
    setTxTags([]);
    setTxTagInput("");
    setIsTxTagsOpen(false);
    setTxPaidBy(user?.username ?? notebook.participants[0] ?? "");
    setTxParticipants(notebook.participants);
    setIsAddTxOpen(true);
  };

  const openAddSettlementModal = () => {
    if (!notebook || notebook.participants.length < 2) return;
    const defaultFrom =
      (user?.username && notebook.participants.includes(user.username)
        ? user.username
        : notebook.participants[0]) ?? "";
    const defaultTo =
      notebook.participants.find((p) => p !== defaultFrom) ?? "";
    setAddSettlementError(null);
    setSettlementFrom(defaultFrom);
    setSettlementTo(defaultTo);
    setSettlementAmount("");
    setIsAddSettlementOpen(true);
  };

  const handleSettlementFromChange = (nextFrom: string) => {
    setSettlementFrom(nextFrom);
    if (nextFrom === settlementTo && notebook) {
      setSettlementTo(
        notebook.participants.find((p) => p !== nextFrom) ?? ""
      );
    }
  };

  const handleAddSettlement = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    if (!settlementFrom || !settlementTo || settlementFrom === settlementTo) {
      setAddSettlementError("Choose two different participants.");
      return;
    }

    setAddSettlementError(null);
    setAddingSettlement(true);
    try {
      const updatedNotebook = await notebookApi.addSettlement(id, {
        from: settlementFrom,
        to: settlementTo,
        amount: Number(settlementAmount),
      });
      setNotebook(updatedNotebook);
      setIsAddSettlementOpen(false);
    } catch (err) {
      setAddSettlementError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to record settlement"
      );
    } finally {
      setAddingSettlement(false);
    }
  };

  const handleConfirmSuggestedSettlement = async () => {
    if (!id || !pendingSettlement) return;
    setSettleDebtError(null);
    setSettlingDebt(true);
    try {
      const updatedNotebook = await notebookApi.addSettlement(id, {
        from: pendingSettlement.from,
        to: pendingSettlement.to,
        amount: pendingSettlement.amount,
      });
      setNotebook(updatedNotebook);
      setPendingSettlement(null);
    } catch (err) {
      setSettleDebtError(
        err instanceof ApiClientError ? err.message : "Failed to settle debt"
      );
    } finally {
      setSettlingDebt(false);
    }
  };

  const toggleTxParticipant = (username: string) => {
    setTxParticipants((prev) =>
      prev.includes(username)
        ? prev.filter((p) => p !== username)
        : [...prev, username]
    );
  };

  const toggleTxTag = (tag: string) => {
    setAddTxError(null);
    setTxTags((prev) => {
      if (prev.includes(tag)) {
        return prev.filter((t) => t !== tag);
      }
      if (prev.length >= MAX_TAGS_PER_TRANSACTION) {
        return prev;
      }
      return [...prev, tag];
    });
  };

  const handleAddCustomTag = () => {
    const { tag, error: tagError } = validateNewTag(txTagInput, txTags);
    if (tagError) {
      setAddTxError(tagError);
      return;
    }

    if (tag) {
      setTxTags((prev) => [...prev, tag]);
    }
    setTxTagInput("");
    setAddTxError(null);
  };

  const editingTx = useMemo(
    () => notebook?.transactions.find((t) => t._id === editingTxId) ?? null,
    [notebook, editingTxId]
  );

  const openEditTxModal = (tx: Transaction) => {
    setEditTxError(null);
    setEditTxAmount(String(tx.amount));
    setEditTxDescription(tx.description ?? "");
    setEditTagInput("");
    setEditingTxId(tx._id);
  };

  const handleEditAddTag = async (rawTag: string) => {
    if (!id || !editingTx || savingEditTag) return;
    const currentTags = editingTx.tags ?? [];
    const { tag, error: tagError } = validateNewTag(rawTag, currentTags);
    if (tagError) {
      setEditTxError(tagError);
      return;
    }
    if (!tag) {
      setEditTagInput("");
      setEditTxError(null);
      return;
    }

    setEditTxError(null);
    setSavingEditTag(true);
    try {
      const updatedNotebook = await transactionApi.addTag(
        id,
        editingTx._id,
        tag
      );
      setNotebook(updatedNotebook);
      setEditTagInput("");
    } catch (err) {
      setEditTxError(
        err instanceof ApiClientError ? err.message : "Failed to add tag"
      );
    } finally {
      setSavingEditTag(false);
    }
  };

  const handleEditRemoveTag = async (tag: string) => {
    if (!id || !editingTx || savingEditTag) return;
    setEditTxError(null);
    setSavingEditTag(true);
    try {
      const updatedNotebook = await transactionApi.removeTag(
        id,
        editingTx._id,
        tag
      );
      setNotebook(updatedNotebook);
    } catch (err) {
      setEditTxError(
        err instanceof ApiClientError ? err.message : "Failed to remove tag"
      );
    } finally {
      setSavingEditTag(false);
    }
  };

  const handleEditToggleTag = (tag: string) => {
    if (!editingTx) return;
    if ((editingTx.tags ?? []).includes(tag)) {
      void handleEditRemoveTag(tag);
    } else {
      void handleEditAddTag(tag);
    }
  };

  const handleSaveEditTx = async (e: FormEvent) => {
    e.preventDefault();
    if (!id || !editingTx) return;

    const parsedAmount = Number(editTxAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0.01) {
      setEditTxError("Amount must be at least 0.01.");
      return;
    }

    const trimmedDesc = editTxDescription.trim();
    const amountChanged = parsedAmount !== editingTx.amount;
    const descChanged = trimmedDesc !== (editingTx.description ?? "");

    const currentTags = editingTx.tags ?? [];
    const { tag: pendingTag, error: tagError } = validateNewTag(
      editTagInput,
      currentTags
    );
    if (tagError) {
      setEditTxError(tagError);
      return;
    }

    if (!amountChanged && !descChanged && !pendingTag) {
      setEditingTxId(null);
      return;
    }

    setEditTxError(null);
    setSavingEditTx(true);
    try {
      let latestNotebook: NotebookDetail | null = null;
      if (amountChanged) {
        latestNotebook = await transactionApi.changeAmount(
          id,
          editingTx._id,
          parsedAmount
        );
      }
      if (descChanged) {
        latestNotebook = await transactionApi.changeDescription(
          id,
          editingTx._id,
          trimmedDesc
        );
      }
      if (pendingTag) {
        latestNotebook = await transactionApi.addTag(
          id,
          editingTx._id,
          pendingTag
        );
      }
      if (latestNotebook) {
        setNotebook(latestNotebook);
      }
      setEditTagInput("");
      setEditingTxId(null);
    } catch (err) {
      setEditTxError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to update transaction"
      );
    } finally {
      setSavingEditTx(false);
    }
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

    const pendingTag = txTagInput.trim().toLowerCase();
    let finalTags = txTags;
    if (pendingTag) {
      if (pendingTag.length > TAG_MAX_LEN) {
        setAddTxError(`Each tag can be at most ${TAG_MAX_LEN} characters.`);
        return;
      }
      if (!finalTags.includes(pendingTag)) {
        if (finalTags.length >= MAX_TAGS_PER_TRANSACTION) {
          setAddTxError(
            `You can add at most ${MAX_TAGS_PER_TRANSACTION} tags per transaction.`
          );
          return;
        }
        finalTags = [...finalTags, pendingTag];
      }
    }

    setAddTxError(null);
    setAddingTx(true);
    try {
      const updatedNotebook = await notebookApi.addTransaction(id, {
        paidBy: txPaidBy,
        participants: txParticipants,
        amount: Number(txAmount),
        description: txDescription.trim() || undefined,
        tags: finalTags.length > 0 ? finalTags : undefined,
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

  const handleSelectPersonFromSummary = (username: string) => {
    setPersonFilter((prev) => (prev === username ? "" : username));
    setPersonRoleFilter("involved");
  };

  const filterablePeople = useMemo(() => {
    if (!notebook) return [];
    const seen = new Set(notebook.participants);
    const former = new Set<string>();
    for (const tx of notebook.transactions) {
      if (!seen.has(tx.paidBy)) former.add(tx.paidBy);
      for (const p of tx.participants) {
        if (!seen.has(p)) former.add(p);
      }
    }
    if (personFilter && !seen.has(personFilter)) {
      former.add(personFilter);
    }
    return [
      ...notebook.participants,
      ...[...former].sort((a, b) => a.localeCompare(b)),
    ];
  }, [notebook, personFilter]);

  const hasLeftSenderTx = useMemo(() => {
    if (!notebook) return false;
    return notebook.transactions.some(
      (tx) => !notebook.participants.includes(tx.addedBy)
    );
  }, [notebook]);

  const availableTags = useMemo(() => {
    if (!notebook) return [];
    const tags = new Set<string>();
    for (const tx of notebook.transactions) {
      for (const tag of tx.tags ?? []) {
        if (tag) tags.add(tag);
      }
    }
    for (const tag of tagFilters) {
      tags.add(tag);
    }
    return [...tags].sort((a, b) => a.localeCompare(b));
  }, [notebook, tagFilters]);

  const matchingAvailableTags = useMemo(() => {
    const q = tagSearch.trim().toLowerCase();
    if (!q) return availableTags;
    return availableTags.filter((tag) => tag.includes(q));
  }, [availableTags, tagSearch]);

  const toggleTagFilter = (tag: string) => {
    setTagFilters((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const filteredTransactions = useMemo(() => {
    if (!notebook) return [];
    const query = searchQuery.trim().toLowerCase();
    const participantsSet = new Set(notebook.participants);

    const indexed = notebook.transactions
      .map((tx, index) => ({ tx, index }))
      .filter(({ tx }) => {
        if (personFilter && !matchesPersonFilter(tx, personFilter, personRoleFilter)) {
          return false;
        }
        if (
          tagFilters.length > 0 &&
          !(tx.tags ?? []).some((tag) => tagFilters.includes(tag))
        ) {
          return false;
        }
        if (senderLeftOnly && participantsSet.has(tx.addedBy)) {
          return false;
        }
        if (query) {
          const text = (
            tx.description ||
            (tx.isSettlement ? "Settlement" : "Untitled expense")
          ).toLowerCase();
          if (!text.includes(query)) return false;
        }
        return true;
      });

    indexed.sort((a, b) => {
      if (sortBy === "amount") {
        const diff = a.tx.amount - b.tx.amount;
        if (diff !== 0) {
          return sortOrder === "asc" ? diff : -diff;
        }
      }

      const timeDiff =
        new Date(a.tx.createdAt).getTime() - new Date(b.tx.createdAt).getTime();
      if (timeDiff !== 0) {
        return sortOrder === "asc" ? timeDiff : -timeDiff;
      }

      return sortOrder === "asc" ? a.index - b.index : b.index - a.index;
    });

    return indexed.map(({ tx }) => tx);
  }, [
    notebook,
    personFilter,
    personRoleFilter,
    tagFilters,
    searchQuery,
    senderLeftOnly,
    sortBy,
    sortOrder,
  ]);

  const isFiltered = Boolean(
    personFilter ||
      tagFilters.length > 0 ||
      searchQuery.trim() ||
      senderLeftOnly
  );
  const hasActiveControls =
    isFiltered || sortBy !== "createdAt" || sortOrder !== "desc";

  const filteredTotal = useMemo(
    () =>
      filteredTransactions.reduce(
        (sum, tx) => (tx.isSettlement ? sum : sum + tx.amount),
        0
      ),
    [filteredTransactions]
  );

  const personShareInFiltered = useMemo(() => {
    if (!personFilter) return 0;
    return filteredTransactions.reduce((sum, tx) => {
      if (
        tx.isSettlement ||
        tx.participants.length === 0 ||
        !tx.participants.includes(personFilter)
      ) {
        return sum;
      }
      return sum + tx.amount / tx.participants.length;
    }, 0);
  }, [filteredTransactions, personFilter]);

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
              disabled={!notebook || notebook.participants.length < 2}
              onClick={openAddSettlementModal}
              title={
                notebook && notebook.participants.length < 2
                  ? "Need at least 2 participants to record a settlement"
                  : "Record a settlement payment"
              }
              className="btn btn-outline btn-sm gap-1.5 bg-base-100"
            >
              <ArrowLeftRight className="h-4 w-4" />
              Add Settlement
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
              selectedPerson={personFilter}
              onSelectPerson={handleSelectPersonFromSummary}
              onSettle={(settlement) => {
                setSettleDebtError(null);
                setPendingSettlement(settlement);
              }}
            />

            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-base-content/60">
                  Transaction History (
                  {isFiltered
                    ? `${filteredTransactions.length} / ${notebook.transactions.length}`
                    : notebook.transactions.length}
                  )
                </h2>
                {hasActiveControls && (
                  <button
                    type="button"
                    onClick={resetTransactionControls}
                    className="btn btn-ghost btn-xs gap-1 text-base-content/70 hover:text-base-content"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </button>
                )}
              </div>

              {notebook.transactions.length > 0 && (
                <div className="space-y-2.5 rounded-box border border-base-300 bg-base-100 p-3 shadow-xs">
                  <div className="flex flex-col gap-2 md:flex-row md:items-center">
                    <label className="input input-sm w-full bg-base-100 md:flex-1">
                      <Search className="h-3.5 w-3.5 shrink-0 text-base-content/50" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search description..."
                        aria-label="Search transaction description"
                        className="w-full text-xs text-base-content placeholder:text-base-content/45"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery("")}
                          aria-label="Clear search"
                          className="text-base-content/50 hover:text-base-content"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </label>

                    <div className="flex flex-wrap items-center gap-2 md:shrink-0">
                      <select
                        value={personFilter}
                        onChange={(e) => {
                          setPersonFilter(e.target.value);
                          setPersonRoleFilter("involved");
                        }}
                        aria-label="Filter by person"
                        className="select select-sm w-auto min-w-[9.5rem] max-w-[13rem] bg-base-100 text-xs text-base-content"
                      >
                        <option value="">All participants</option>
                        {filterablePeople.map((p) => {
                          const isCurrentUser = p === user?.username;
                          const hasLeft = !notebook.participants.includes(p);
                          const suffix = [
                            isCurrentUser ? "you" : "",
                            hasLeft ? "left" : "",
                          ]
                            .filter(Boolean)
                            .join(", ");
                          return (
                            <option key={p} value={p}>
                              @{p}
                              {suffix ? ` (${suffix})` : ""}
                            </option>
                          );
                        })}
                      </select>

                      {availableTags.length > 0 && (
                        <div ref={tagFilterDropdownRef} className="relative">
                          <button
                            type="button"
                            onClick={() => setIsTagFilterOpen((prev) => !prev)}
                            aria-expanded={isTagFilterOpen}
                            aria-haspopup="listbox"
                            aria-label="Filter by tags"
                            className={`btn btn-sm gap-1.5 text-xs font-medium ${
                              tagFilters.length > 0 || isTagFilterOpen
                                ? "btn-primary"
                                : "border border-base-content/20 bg-base-100 text-base-content hover:bg-base-200"
                            }`}
                          >
                            <Tag className="h-3.5 w-3.5" />
                            <span>
                              Tags
                              {tagFilters.length > 0
                                ? ` (${tagFilters.length})`
                                : ""}
                            </span>
                            <ChevronDown
                              className={`h-3.5 w-3.5 transition-transform ${
                                isTagFilterOpen ? "rotate-180" : ""
                              }`}
                            />
                          </button>

                          {isTagFilterOpen && (
                            <div className="absolute left-0 top-full z-30 mt-1.5 w-64 rounded-box border border-base-300 bg-base-100 p-2.5 shadow-xl sm:left-auto sm:right-0">
                              <label className="input input-xs mb-2 flex w-full items-center gap-1.5 bg-base-100">
                                <Search className="h-3 w-3 shrink-0 text-base-content/50" />
                                <input
                                  type="text"
                                  autoFocus
                                  value={tagSearch}
                                  onChange={(e) => setTagSearch(e.target.value)}
                                  placeholder="Search tags..."
                                  aria-label="Search tags"
                                  className="w-full text-xs text-base-content placeholder:text-base-content/45"
                                />
                                {tagSearch && (
                                  <button
                                    type="button"
                                    onClick={() => setTagSearch("")}
                                    aria-label="Clear tag search"
                                    className="text-base-content/50 hover:text-base-content"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                )}
                              </label>

                              {matchingAvailableTags.length === 0 ? (
                                <p className="px-1 py-2 text-center text-xs text-base-content/55">
                                  No tags match &ldquo;{tagSearch.trim()}&rdquo;
                                </p>
                              ) : (
                                <ul
                                  role="listbox"
                                  aria-multiselectable="true"
                                  className="max-h-48 space-y-0.5 overflow-y-auto pr-0.5"
                                >
                                  {matchingAvailableTags.map((tag) => {
                                    const selected = tagFilters.includes(tag);
                                    return (
                                      <li key={tag}>
                                        <button
                                          type="button"
                                          role="option"
                                          aria-selected={selected}
                                          onClick={() => toggleTagFilter(tag)}
                                          className={`flex w-full items-center gap-2 rounded-btn px-2 py-1.5 text-left text-xs transition ${
                                            selected
                                              ? "bg-primary/10 font-medium text-base-content"
                                              : "text-base-content/80 hover:bg-base-200"
                                          }`}
                                        >
                                          <input
                                            type="checkbox"
                                            checked={selected}
                                            readOnly
                                            tabIndex={-1}
                                            className="checkbox checkbox-xs checkbox-primary pointer-events-none"
                                          />
                                          <span className="truncate">#{tag}</span>
                                        </button>
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}

                              {tagFilters.length > 0 && (
                                <div className="mt-2 flex justify-end border-t border-base-300/60 pt-2">
                                  <button
                                    type="button"
                                    onClick={() => setTagFilters([])}
                                    className="btn btn-ghost btn-xs text-xs text-base-content/70 hover:text-base-content"
                                  >
                                    Clear tags
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="join">
                        <select
                          value={sortBy}
                          onChange={(e) => setSortBy(e.target.value as TxSortBy)}
                          aria-label="Sort transactions by"
                          className="select select-sm join-item w-auto bg-base-100 text-xs text-base-content"
                        >
                          <option value="createdAt">Time</option>
                          <option value="amount">Cost</option>
                        </select>

                        <button
                          type="button"
                          onClick={() =>
                            setSortOrder((prev) =>
                              prev === "desc" ? "asc" : "desc"
                            )
                          }
                          aria-label={`Sort order: ${sortOrder === "asc" ? "ascending" : "descending"}`}
                          title="Toggle ascending / descending"
                          className="btn btn-sm join-item gap-1 border border-base-content/20 bg-base-100 text-xs font-medium text-base-content hover:bg-base-200"
                        >
                          {sortOrder === "asc" ? (
                            <ArrowUp className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowDown className="h-3.5 w-3.5" />
                          )}
                          {sortBy === "createdAt"
                            ? sortOrder === "desc"
                              ? "Newest"
                              : "Oldest"
                            : sortOrder === "desc"
                              ? "Highest"
                              : "Lowest"}
                        </button>
                      </div>
                    </div>
                  </div>

                  {(user?.username ||
                    hasLeftSenderTx ||
                    senderLeftOnly ||
                    personFilter ||
                    tagFilters.length > 0) && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {user?.username && (
                        <button
                          type="button"
                          onClick={() =>
                            handleSelectPersonFromSummary(user.username)
                          }
                          aria-pressed={personFilter === user.username}
                          className={`btn btn-xs rounded-full ${
                            personFilter === user.username
                              ? "btn-primary"
                              : "border-0 bg-base-200 text-base-content/75 hover:bg-base-300"
                          }`}
                        >
                          Only me
                        </button>
                      )}

                      {(hasLeftSenderTx || senderLeftOnly) && (
                        <button
                          type="button"
                          onClick={() => setSenderLeftOnly((v) => !v)}
                          aria-pressed={senderLeftOnly}
                          className={`btn btn-xs rounded-full ${
                            senderLeftOnly
                              ? "btn-warning"
                              : "border-0 bg-base-200 text-base-content/75 hover:bg-base-300"
                          }`}
                        >
                          Sender left
                        </button>
                      )}

                      {personFilter && (
                        <>
                          <span
                            aria-hidden="true"
                            className="mx-1 h-3.5 w-px bg-base-300"
                          />
                          <span className="mr-0.5 text-xs text-base-content/55">
                            @{personFilter}:
                          </span>
                          {(
                            [
                              { value: "involved", label: "Involved" },
                              { value: "paid", label: "Paid" },
                              { value: "split", label: "Split in" },
                            ] as const
                          ).map((option) => (
                            <button
                              key={option.value}
                              type="button"
                              onClick={() => setPersonRoleFilter(option.value)}
                              className={`btn btn-xs rounded-full ${
                                personRoleFilter === option.value
                                  ? "btn-primary"
                                  : "border-0 bg-base-200 text-base-content/75 hover:bg-base-300"
                              }`}
                            >
                              {option.label}
                            </button>
                          ))}
                        </>
                      )}

                      {tagFilters.length > 0 && (
                        <>
                          <span
                            aria-hidden="true"
                            className="mx-1 h-3.5 w-px bg-base-300"
                          />
                          {tagFilters.map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => toggleTagFilter(tag)}
                              title="Remove tag filter"
                              className="btn btn-xs btn-primary gap-1 rounded-full"
                            >
                              #{tag}
                              <X className="h-3 w-3" />
                            </button>
                          ))}
                        </>
                      )}
                    </div>
                  )}

                  {isFiltered && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-base-300/60 pt-2 text-xs text-base-content/70">
                      <span>
                        Showing{" "}
                        <strong className="text-base-content">
                          {filteredTransactions.length}
                        </strong>{" "}
                        of {notebook.transactions.length}
                      </span>
                      <div className="flex flex-wrap items-center gap-3 tabular-nums">
                        <span>
                          Filtered total:{" "}
                          <strong className="text-base-content">
                            {(Math.round(filteredTotal * 100) / 100).toFixed(2)}
                          </strong>
                        </span>
                        {personFilter && (
                          <span>
                            @{personFilter}&apos;s share:{" "}
                            <strong className="text-base-content">
                              {(
                                Math.round(personShareInFiltered * 100) / 100
                              ).toFixed(2)}
                            </strong>
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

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
              ) : filteredTransactions.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-box border border-dashed border-base-300 bg-base-100 px-6 py-12 text-center">
                  <p className="text-sm font-medium text-base-content">
                    No matching transactions
                  </p>
                  <p className="mt-1 text-xs text-base-content/60">
                    Try adjusting or resetting your active filters.
                  </p>
                  <button
                    type="button"
                    onClick={resetTransactionControls}
                    className="btn btn-outline btn-sm mt-4 gap-1.5"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset filters
                  </button>
                </div>
              ) : (
                <ul className="space-y-3">
                  {filteredTransactions.map((tx) => {
                    const senderStillInNotebook = notebook.participants.includes(
                      tx.addedBy
                    );
                    const canRemove =
                      !senderStillInNotebook || tx.addedBy === user?.username;
                    const canModify = !tx.isSettlement && canRemove;

                    return (
                      <li
                        key={tx._id}
                        className="flex items-start justify-between gap-4 rounded-box border border-base-300 bg-base-100 p-4 shadow-xs"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-semibold text-base-content">
                              {tx.isSettlement
                                ? "Settlement"
                                : tx.description || "Untitled expense"}
                            </span>
                            {tx.isSettlement && (
                              <span className="badge badge-info badge-soft badge-xs shrink-0">
                                Internal
                              </span>
                            )}
                          </div>
                          {tx.isSettlement ? (
                            <p className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-base-content/85">
                              <span>@{tx.paidBy}</span>
                              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-base-content/50" />
                              <span>
                                {tx.participants.map((p) => `@${p}`).join(", ")}
                              </span>
                            </p>
                          ) : (
                            <p className="text-xs text-base-content/70">
                              Paid by{" "}
                              <span className="font-medium text-base-content">
                                @{tx.paidBy}
                              </span>{" "}
                              • Split among{" "}
                              <span className="font-medium text-base-content/90">
                                {formatSplitParticipants(
                                  tx.participants,
                                  notebook.participants
                                )}
                              </span>
                            </p>
                          )}
                          <p className="text-xs text-base-content/50">
                            Added by @{tx.addedBy}
                            {!senderStillInNotebook && (
                              <span className="badge badge-warning badge-soft badge-xs ml-1.5">
                                left
                              </span>
                            )}{" "}
                            • {new Date(tx.createdAt).toLocaleString()}
                          </p>
                          {(tx.tags ?? []).length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {(tx.tags ?? []).map((tag) => {
                                const isActiveTag = tagFilters.includes(tag);
                                return (
                                  <button
                                    key={tag}
                                    type="button"
                                    onClick={() => toggleTagFilter(tag)}
                                    className={`inline-flex cursor-pointer items-center rounded-box border px-1.5 py-0.5 text-[11px] font-medium leading-tight transition ${
                                      isActiveTag
                                        ? "badge-primary"
                                        : "border-base-300 bg-base-200 text-base-content/80 hover:bg-base-300"
                                    }`}
                                  >
                                    #{tag}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="mr-1.5 text-base font-bold tabular-nums text-base-content">
                            {tx.amount.toFixed(2)}
                          </span>
                          {canModify && (
                            <button
                              type="button"
                              onClick={() => openEditTxModal(tx)}
                              title={
                                senderStillInNotebook
                                  ? "Edit transaction"
                                  : "Sender left — any participant can edit"
                              }
                              aria-label="Edit transaction"
                              className="btn btn-ghost btn-xs btn-square text-base-content/50 hover:text-base-content"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          )}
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
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-box border border-base-300 bg-base-100 p-5 shadow-xl sm:p-6">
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
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label className="text-sm font-medium text-base-content/80">
                    Split Between
                  </label>
                  <div className="flex items-center gap-1.5">
                    {user?.username &&
                      notebook.participants.includes(user.username) && (
                        <button
                          type="button"
                          aria-pressed={txParticipants.includes(user.username)}
                          onClick={() => toggleTxParticipant(user.username)}
                          className={`btn btn-xs text-xs font-medium ${
                            txParticipants.includes(user.username)
                              ? "btn-primary"
                              : "border border-base-300 bg-base-200 text-base-content hover:bg-base-300"
                          }`}
                        >
                          Me
                        </button>
                      )}
                    <button
                      type="button"
                      disabled={
                        txParticipants.length === notebook.participants.length
                      }
                      onClick={() => setTxParticipants(notebook.participants)}
                      className="btn btn-xs border border-base-300 bg-base-200 text-xs font-medium text-base-content hover:bg-base-300 disabled:border-base-300/50 disabled:bg-base-200/40 disabled:text-base-content/30 disabled:shadow-none"
                    >
                      Select all
                    </button>
                    <button
                      type="button"
                      disabled={txParticipants.length === 0}
                      onClick={() => setTxParticipants([])}
                      className="btn btn-xs border border-base-300 bg-base-200 text-xs font-medium text-base-content hover:bg-base-300 disabled:border-base-300/50 disabled:bg-base-200/40 disabled:text-base-content/30 disabled:shadow-none"
                    >
                      Clear
                    </button>
                  </div>
                </div>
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

              <div className="rounded-box border border-base-300/80 bg-base-200/35 px-3 py-2">
                <button
                  type="button"
                  onClick={() => setIsTxTagsOpen((prev) => !prev)}
                  aria-expanded={isTxTagsOpen}
                  className="flex w-full items-center justify-between gap-2 py-0.5 text-sm font-medium text-base-content/80 transition hover:text-base-content"
                >
                  <span className="flex items-center gap-2">
                    <Tag className="h-3.5 w-3.5 text-base-content/60" />
                    <span>Tags (optional, max {MAX_TAGS_PER_TRANSACTION})</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {txTags.length > 0 && (
                      <span className="badge badge-primary badge-xs">
                        {txTags.length}/{MAX_TAGS_PER_TRANSACTION}
                      </span>
                    )}
                    <ChevronDown
                      className={`h-4 w-4 text-base-content/60 transition-transform ${
                        isTxTagsOpen ? "rotate-180" : ""
                      }`}
                    />
                  </span>
                </button>

                {!isTxTagsOpen && txTags.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {txTags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTxTag(tag)}
                        title="Click to remove tag"
                        className="btn btn-xs btn-primary gap-1 rounded-full"
                      >
                        #{tag}
                        <X className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                )}

                {isTxTagsOpen && (
                  <div className="mt-2.5 space-y-2 border-t border-base-300/60 pt-2.5">
                    {txTags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {txTags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleTxTag(tag)}
                            title="Click to remove tag"
                            className="btn btn-xs btn-primary gap-1 rounded-full"
                          >
                            #{tag}
                            <X className="h-3 w-3" />
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={TAG_MAX_LEN}
                        value={txTagInput}
                        disabled={txTags.length >= MAX_TAGS_PER_TRANSACTION}
                        onChange={(e) => setTxTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === ",") {
                            e.preventDefault();
                            handleAddCustomTag();
                          }
                        }}
                        placeholder={`Custom tag (max ${TAG_MAX_LEN} chars)`}
                        className="input input-bordered input-sm flex-1 bg-base-100 text-base text-base-content sm:text-sm"
                      />
                      <button
                        type="button"
                        disabled={
                          !txTagInput.trim() ||
                          txTags.length >= MAX_TAGS_PER_TRANSACTION
                        }
                        onClick={handleAddCustomTag}
                        className="btn btn-outline btn-sm"
                      >
                        Add
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {PRESET_TAGS.map((tag) => {
                        const selected = txTags.includes(tag);
                        const disabled =
                          !selected && txTags.length >= MAX_TAGS_PER_TRANSACTION;
                        return (
                          <button
                            key={tag}
                            type="button"
                            disabled={disabled}
                            onClick={() => toggleTxTag(tag)}
                            className={`btn btn-xs rounded-full ${
                              selected ? "btn-primary" : "btn-outline"
                            }`}
                          >
                            #{tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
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

      {/* Edit Transaction Modal */}
      {editingTx && notebook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-box border border-base-300 bg-base-100 p-5 shadow-xl sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-base-content">
                Edit Transaction
              </h2>
              <button
                type="button"
                disabled={savingEditTx || savingEditTag}
                onClick={() => setEditingTxId(null)}
                className="btn btn-ghost btn-sm btn-square"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {editTxError && (
              <div className="alert alert-error alert-soft mb-4 text-sm">
                <span>{editTxError}</span>
              </div>
            )}

            <form onSubmit={handleSaveEditTx} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-base-content/80">
                  Amount
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={editTxAmount}
                  onChange={(e) => setEditTxAmount(e.target.value)}
                  className="input input-bordered w-full bg-base-100 text-base text-base-content sm:text-sm"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-base-content/80">
                  Description
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={editTxDescription}
                  onChange={(e) => setEditTxDescription(e.target.value)}
                  placeholder="Dinner, cab, groceries..."
                  className="input input-bordered w-full bg-base-100 text-base text-base-content sm:text-sm"
                />
              </div>

              <div className="space-y-2 rounded-box border border-base-300/80 bg-base-200/35 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-sm font-medium text-base-content/80">
                    <Tag className="h-3.5 w-3.5 text-base-content/60" />
                    <span>Tags (max {MAX_TAGS_PER_TRANSACTION})</span>
                  </span>
                  <span className="text-xs text-base-content/55">
                    {(editingTx.tags ?? []).length}/{MAX_TAGS_PER_TRANSACTION}
                  </span>
                </div>

                {(editingTx.tags ?? []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {(editingTx.tags ?? []).map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        disabled={savingEditTag || savingEditTx}
                        onClick={() => void handleEditRemoveTag(tag)}
                        title="Click to remove tag"
                        className="btn btn-xs btn-primary gap-1 rounded-full"
                      >
                        #{tag}
                        <X className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={TAG_MAX_LEN}
                    value={editTagInput}
                    disabled={
                      savingEditTag ||
                      savingEditTx ||
                      (editingTx.tags ?? []).length >= MAX_TAGS_PER_TRANSACTION
                    }
                    onChange={(e) => setEditTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === ",") {
                        e.preventDefault();
                        void handleEditAddTag(editTagInput);
                      }
                    }}
                    placeholder={`Custom tag (max ${TAG_MAX_LEN} chars)`}
                    className="input input-bordered input-sm flex-1 bg-base-100 text-base text-base-content sm:text-sm"
                  />
                  <button
                    type="button"
                    disabled={
                      savingEditTag ||
                      savingEditTx ||
                      !editTagInput.trim() ||
                      (editingTx.tags ?? []).length >= MAX_TAGS_PER_TRANSACTION
                    }
                    onClick={() => void handleEditAddTag(editTagInput)}
                    className="btn btn-outline btn-sm"
                  >
                    Add
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {PRESET_TAGS.map((tag) => {
                    const selected = (editingTx.tags ?? []).includes(tag);
                    const disabled =
                      savingEditTag ||
                      savingEditTx ||
                      (!selected &&
                        (editingTx.tags ?? []).length >=
                          MAX_TAGS_PER_TRANSACTION);
                    return (
                      <button
                        key={tag}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleEditToggleTag(tag)}
                        className={`btn btn-xs rounded-full ${
                          selected ? "btn-primary" : "btn-outline"
                        }`}
                      >
                        #{tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={savingEditTx || savingEditTag}
                  onClick={() => setEditingTxId(null)}
                  className="btn btn-ghost btn-sm"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={savingEditTx || savingEditTag}
                  className="btn btn-primary btn-sm"
                >
                  {savingEditTx ? "Saving..." : "Save Changes"}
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

      {/* Add Settlement Modal */}
      {isAddSettlementOpen && notebook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-box border border-base-300 bg-base-100 p-5 shadow-xl sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-base-content">
                Add Settlement
              </h2>
              <button
                type="button"
                onClick={() => setIsAddSettlementOpen(false)}
                className="btn btn-ghost btn-sm btn-square"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {addSettlementError && (
              <div className="alert alert-error alert-soft mb-4 text-sm">
                <span>{addSettlementError}</span>
              </div>
            )}

            <form onSubmit={handleAddSettlement} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-base-content/80">
                  From (Paid by)
                </label>
                <select
                  value={settlementFrom}
                  onChange={(e) => handleSettlementFromChange(e.target.value)}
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
                  To (Received by)
                </label>
                <select
                  value={settlementTo}
                  onChange={(e) => setSettlementTo(e.target.value)}
                  className="select select-bordered w-full bg-base-100 text-base text-base-content sm:text-sm"
                >
                  {notebook.participants
                    .filter((p) => p !== settlementFrom)
                    .map((p) => (
                      <option key={p} value={p}>
                        @{p}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-base-content/80">
                  Amount
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={settlementAmount}
                  onChange={(e) => setSettlementAmount(e.target.value)}
                  placeholder="100.00"
                  className="input input-bordered w-full bg-base-100 text-base text-base-content sm:text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddSettlementOpen(false)}
                  className="btn btn-ghost btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingSettlement}
                  className="btn btn-primary btn-sm"
                >
                  {addingSettlement ? "Saving..." : "Record Settlement"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Suggested Settlement Modal */}
      {pendingSettlement && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-box border border-base-300 bg-base-100 p-5 shadow-xl sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-base-content">
                Settle Debt
              </h2>
              <button
                type="button"
                disabled={settlingDebt}
                onClick={() => setPendingSettlement(null)}
                className="btn btn-ghost btn-sm btn-square"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {settleDebtError && (
              <div className="alert alert-error alert-soft mb-4 text-sm">
                <span>{settleDebtError}</span>
              </div>
            )}

            <p className="text-sm text-base-content/80">
              Are you sure you want to settle this debt?
            </p>

            <div className="mt-4 flex items-center justify-between rounded-box border border-base-300 bg-base-200 px-3.5 py-2.5 text-sm">
              <span className="flex items-center gap-1.5 font-medium text-base-content">
                <span>@{pendingSettlement.from}</span>
                <ArrowRight className="h-4 w-4 text-base-content/50" />
                <span>@{pendingSettlement.to}</span>
              </span>
              <span className="font-bold tabular-nums text-base-content">
                {pendingSettlement.amount.toFixed(2)}
              </span>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={settlingDebt}
                onClick={() => setPendingSettlement(null)}
                className="btn btn-ghost btn-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={settlingDebt}
                onClick={handleConfirmSuggestedSettlement}
                className="btn btn-primary btn-sm"
              >
                {settlingDebt ? "Settling..." : "Yes, Settle"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
