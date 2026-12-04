import { apiRequest } from "./client";
import type {
  NotebookDetail,
  NotebookSummary,
} from "../types/api";

export interface AddTransactionPayload {
  notebook_id: string;
  paidBy: string;
  participants: string[];
  amount: number;
  description?: string;
}

export const notebookApi = {
  myNotebooks: (page = 1) =>
    apiRequest<NotebookSummary[]>(`/notebook/my-notebooks?page=${page}`, {
      method: "GET",
    }),

  getNotebook: (notebook_id: string) =>
    apiRequest<NotebookDetail>(`/notebook/${notebook_id}`, {
      method: "GET",
    }),

  create: (notebookName: string) =>
    apiRequest<NotebookSummary>("/notebook/create", {
      method: "POST",
      body: JSON.stringify({ notebookName }),
    }),

  rename: (notebook_id: string, notebookName: string) =>
    apiRequest<NotebookDetail>("/notebook/rename", {
      method: "PATCH",
      body: JSON.stringify({ notebook_id, notebookName }),
    }),

  addParticipant: (notebook_id: string, newUsername: string) =>
    apiRequest<null>("/notebook/add-participant", {
      method: "POST",
      body: JSON.stringify({ notebook_id, newUsername }),
    }),

  leave: (notebook_id: string) =>
    apiRequest<null>("/notebook/leave", {
      method: "POST",
      body: JSON.stringify({ notebook_id }),
    }),

  addTransaction: (payload: AddTransactionPayload) =>
    apiRequest<NotebookDetail>("/notebook/add-transaction", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  removeTransaction: (notebook_id: string, transaction_id: string) =>
    apiRequest<NotebookDetail>("/notebook/remove-transaction", {
      method: "POST",
      body: JSON.stringify({ notebook_id, transaction_id }),
    }),
};
