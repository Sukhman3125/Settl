import { apiRequest } from "./client";
import type { NotebookDetail } from "../types/api";

export const transactionApi = {
  addTag: (notebook_id: string, transaction_id: string, tag: string) =>
    apiRequest<NotebookDetail>(
      `/transaction/${notebook_id}/${transaction_id}/add-tag`,
      {
        method: "POST",
        body: JSON.stringify({ tag }),
      }
    ),

  removeTag: (notebook_id: string, transaction_id: string, tag: string) =>
    apiRequest<NotebookDetail>(
      `/transaction/${notebook_id}/${transaction_id}/remove-tag`,
      {
        method: "POST",
        body: JSON.stringify({ tag }),
      }
    ),

  changeAmount: (notebook_id: string, transaction_id: string, amount: number) =>
    apiRequest<NotebookDetail>(
      `/transaction/${notebook_id}/${transaction_id}/change-amount`,
      {
        method: "PATCH",
        body: JSON.stringify({ amount }),
      }
    ),

  changeDescription: (
    notebook_id: string,
    transaction_id: string,
    description: string
  ) =>
    apiRequest<NotebookDetail>(
      `/transaction/${notebook_id}/${transaction_id}/change-description`,
      {
        method: "PATCH",
        body: JSON.stringify({ description }),
      }
    ),
};
