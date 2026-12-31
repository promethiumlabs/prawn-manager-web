import { apiClient } from "@/services/api-client";
import type {
  Analytics,
  Category,
  Expense,
  ExpenseInput,
  ExpenseList,
  Filters,
  Report,
  Sort,
  SuggestionType,
  Suggestions,
  Summary,
} from "./types";

const base = "/expenditure";
export const expenditureApi = {
  list: (
    query: Filters & Sort & { page: number; pageSize: number },
    signal?: AbortSignal,
  ) =>
    apiClient.get<ExpenseList>(base + "/expenses", { params: query, signal }),
  create: (input: ExpenseInput) =>
    apiClient.post<Expense>(base + "/expenses", input),
  update: (id: string, input: ExpenseInput) =>
    apiClient.patch<Expense>(base + "/expenses/" + id, input),
  delete: (id: string) => apiClient.delete(base + "/expenses/" + id),
  categories: (q: string, signal?: AbortSignal) =>
    apiClient.get<{ data: Category[] }>(base + "/categories", {
      params: { q },
      signal,
    }),
  createCategory: (name: string) =>
    apiClient.post<Category>(base + "/categories", { name }),
  updateCategory: (id: string, input: { name?: string; isActive?: boolean }) =>
    apiClient.patch<Category>(base + "/categories/" + id, input),
  summary: (query: Filters, signal?: AbortSignal) =>
    apiClient.get<Summary>(base + "/summary", { params: query, signal }),
  analytics: (query: Filters, signal?: AbortSignal) =>
    apiClient.get<Analytics>(base + "/analytics", { params: query, signal }),
  suggestions: (kind: SuggestionType, q: string, signal?: AbortSignal) =>
    apiClient.get<Suggestions>(base + "/suggestions", {
      params: { kind, q },
      signal,
    }),
  csv: (query: Filters & Sort) =>
    apiClient.get<string>(base + "/export", {
      params: query,
      headers: { Accept: "text/csv" },
    }),
  report: (query: Filters & Sort) =>
    apiClient.get<Report>(base + "/export", {
      params: { ...query, format: "report" },
    }),
};
