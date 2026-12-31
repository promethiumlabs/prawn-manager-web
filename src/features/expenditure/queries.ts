import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { expenditureApi } from "./api";
import type { Filters, Sort, SuggestionType } from "./types";

const scope = (tenantId: string) => ["expenditure", tenantId] as const;

export function useDebounced(value: string, delay = 220) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function useExpenses(
  tenantId: string,
  filters: Filters & Sort & { page: number; pageSize: number },
) {
  return useQuery({
    queryKey: [...scope(tenantId), "expenses", filters],
    queryFn: ({ signal }) => expenditureApi.list(filters, signal),
  });
}

export function useSummary(tenantId: string, filters: Filters) {
  return useQuery({
    queryKey: [...scope(tenantId), "summary", filters],
    queryFn: ({ signal }) => expenditureApi.summary(filters, signal),
  });
}

export function useAnalytics(tenantId: string, filters: Filters) {
  return useQuery({
    queryKey: [...scope(tenantId), "analytics", filters],
    queryFn: ({ signal }) => expenditureApi.analytics(filters, signal),
  });
}

export function useCategories(tenantId: string, q = "") {
  return useQuery({
    queryKey: [...scope(tenantId), "categories", q],
    queryFn: ({ signal }) => expenditureApi.categories(q, signal),
  });
}

export function useSuggestions(
  tenantId: string,
  kind: SuggestionType,
  q: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: [...scope(tenantId), "suggestions", kind, q],
    queryFn: ({ signal }) => expenditureApi.suggestions(kind, q, signal),
    enabled,
  });
}

function useExpenditureMutation<T, V>(
  tenantId: string,
  mutationFn: (variables: V) => Promise<T>,
) {
  const client = useQueryClient();
  return useMutation<T, Error, V>({
    mutationFn: (variables) => mutationFn(variables),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: scope(tenantId) });
    },
  });
}

export function useExpenseActions(tenantId: string) {
  return {
    save: useExpenditureMutation(
      tenantId,
      ({
        id,
        input,
      }: {
        id?: string;
        input: Parameters<typeof expenditureApi.create>[0];
      }) =>
        id ? expenditureApi.update(id, input) : expenditureApi.create(input),
    ),
    remove: useExpenditureMutation(tenantId, expenditureApi.delete),
  };
}

export function useCategoryActions(tenantId: string) {
  return {
    create: useExpenditureMutation(tenantId, expenditureApi.createCategory),
    update: useExpenditureMutation(
      tenantId,
      ({
        id,
        input,
      }: {
        id: string;
        input: Parameters<typeof expenditureApi.updateCategory>[1];
      }) => expenditureApi.updateCategory(id, input),
    ),
  };
}
