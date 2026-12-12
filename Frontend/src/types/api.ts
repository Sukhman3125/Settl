export interface ApiResponse<T> {
  statusCode: number;
  data: T;
  message: string;
  success: boolean;
}

export interface User {
  _id: string;
  username: string;
  email: string;
  avatar?: string;
}

export interface Transaction {
  _id: string;
  addedBy: string; // username or user id
  paidBy: string; // username
  participants: string[]; // usernames
  amount: number;
  description: string;
  isSettlement?: boolean;
  tags?: string[];
  createdAt: string;
}

export interface SettlementEntry {
  to: string; // username
  amount: number;
}

// Map of debtor username -> list of { to: creditor username, amount }
export type SettlementsMap = Record<string, SettlementEntry[]>;

export interface NotebookSummary {
  _id: string;
  name: string;
  participants: string[];
  createdAt: string;
}

export interface NotebookDetail {
  _id: string;
  name: string;
  participants: string[]; // current participant usernames
  transactions: Transaction[];
  settlements: SettlementsMap;
  createdAt?: string;
}

export type NotebookSocketAction =
  | "transaction_added"
  | "transaction_removed"
  | "transaction_updated"
  | "participant_added"
  | "participant_left"
  | "notebook_renamed";

export interface NotebookUpdatedEvent {
  action: NotebookSocketAction;
  notebookId: string;
  notebook: NotebookDetail;
  actorId: string | null;
}

export interface NotebookRemovedEvent {
  action: "participant_left" | "notebook_deleted";
  notebookId: string;
  actorId: string;
}
