import { apiRequest } from "./client";
import type {
  NotebookDetail,
  NotebookSummary,
} from "../types/api";

export interface AddTransactionPayload {
  paidBy: string;
  participants: string[];
  amount: number;
  description?: string;
  tags?: string[];
}

export interface AddSettlementPayload {
  from: string;
  to: string;
  amount: number;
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
    apiRequest<NotebookDetail>(`/notebook/${notebook_id}/rename`, {
      method: "PATCH",
      body: JSON.stringify({ notebookName }),
    }),

  addParticipant: (notebook_id: string, newUsername: string) =>
    apiRequest<null>(`/notebook/${notebook_id}/add-participant`, {
      method: "POST",
      body: JSON.stringify({ newUsername }),
    }),

  leave: (notebook_id: string) =>
    apiRequest<null>(`/notebook/${notebook_id}/leave`, {
      method: "POST",
    }),

  addTransaction: (notebook_id: string, payload: AddTransactionPayload) =>
    apiRequest<NotebookDetail>(`/notebook/${notebook_id}/add-transaction`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  removeTransaction: (notebook_id: string, transaction_id: string) =>
    apiRequest<NotebookDetail>(
      `/notebook/${notebook_id}/remove-transaction/${transaction_id}`,
      {
        method: "POST",
      }
    ),

  addSettlement: (notebook_id: string, payload: AddSettlementPayload) =>
    apiRequest<NotebookDetail>(`/notebook/${notebook_id}/add-settlement`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
