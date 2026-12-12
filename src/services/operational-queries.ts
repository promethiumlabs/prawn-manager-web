import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  webOperationalApi,
  type RecordMovementInput,
  type SaveDailyRecordInput,
  type SaveSamplingInput,
} from "./operational-api";
import { useFarm } from "@/features/farm/provider";

export const queryKeys = {
  farmers: ["farmers"] as const,
  farmer: (id: string) => ["farmers", id] as const,
  farms: (farmerId?: string) => ["farms", { farmerId }] as const,
  ponds: (farmId?: string, farmerId?: string) =>
    ["ponds", { farmId, farmerId }] as const,
  products: ["products"] as const,
  inventorySummary: ["inventory", "summary"] as const,
  inventoryMovements: (productId?: string, farmerId?: string) =>
    ["inventory", "movements", { productId, farmerId }] as const,
  configurations: ["configurations"] as const,
  applicableConfigs: (pondId: string, farmerId: string) =>
    ["configurations", "applicable", { pondId, farmerId }] as const,
  feed: (pondId?: string, date?: string) => ["feed", { pondId, date }] as const,
  tray: (pondId?: string, date?: string) => ["tray", { pondId, date }] as const,
  sampling: (pondId?: string) => ["sampling", { pondId }] as const,
};

export function useFarmersQuery(options?: { active?: boolean }) {
  const { actor } = useFarm();
  return useQuery({
    queryKey: [...queryKeys.farmers, options?.active],
    queryFn: () => webOperationalApi.farmers.list(options),
    enabled: Boolean(actor),
  });
}

export function useFarmsQuery(farmerId?: string) {
  const { actor } = useFarm();
  return useQuery({
    queryKey: queryKeys.farms(farmerId),
    queryFn: () =>
      webOperationalApi.farms.list(farmerId ? { farmerId } : undefined),
    enabled: Boolean(actor),
  });
}

export function usePondsQuery(farmId?: string, farmerId?: string) {
  const { actor } = useFarm();
  return useQuery({
    queryKey: queryKeys.ponds(farmId, farmerId),
    queryFn: () =>
      webOperationalApi.ponds.list({
        ...(farmId ? { farmId } : {}),
        ...(farmerId ? { farmerId } : {}),
      }),
    enabled: Boolean(actor),
  });
}

export function useProductsQuery(options?: { active?: boolean }) {
  const { actor } = useFarm();
  return useQuery({
    queryKey: [...queryKeys.products, options?.active],
    queryFn: () => webOperationalApi.products.list(options),
    enabled: Boolean(actor),
  });
}

export function useInventorySummaryQuery() {
  const { actor } = useFarm();
  return useQuery({
    queryKey: queryKeys.inventorySummary,
    queryFn: () => webOperationalApi.inventory.getSummary(),
    enabled: Boolean(actor),
  });
}

export function useFeedRecordsQuery(pondId?: string, date?: string) {
  const { actor } = useFarm();
  return useQuery({
    queryKey: queryKeys.feed(pondId, date),
    queryFn: () =>
      webOperationalApi.feed.list({
        ...(pondId ? { pondId } : {}),
        ...(date ? { date } : {}),
      }),
    enabled: Boolean(actor && pondId),
  });
}

export function useTrayRecordsQuery(pondId?: string, date?: string) {
  const { actor } = useFarm();
  return useQuery({
    queryKey: queryKeys.tray(pondId, date),
    queryFn: () =>
      webOperationalApi.tray.list({
        ...(pondId ? { pondId } : {}),
        ...(date ? { date } : {}),
      }),
    enabled: Boolean(actor && pondId),
  });
}

export function useSamplingRecordsQuery(pondId?: string) {
  const { actor } = useFarm();
  return useQuery({
    queryKey: queryKeys.sampling(pondId),
    queryFn: () =>
      webOperationalApi.sampling.list(pondId ? { pondId } : undefined),
    enabled: Boolean(actor && pondId),
  });
}

// Mutations
export function useSaveFeedMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveDailyRecordInput) =>
      webOperationalApi.feed.save(input),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.feed(variables.pondId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.inventorySummary });
    },
  });
}

export function useSaveTrayMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveDailyRecordInput) =>
      webOperationalApi.tray.save(input),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.tray(variables.pondId),
      });
    },
  });
}

export function useSaveSamplingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveSamplingInput) =>
      input.id
        ? webOperationalApi.sampling.update(input.id, input)
        : webOperationalApi.sampling.create(input),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.sampling(variables.pondId),
      });
    },
  });
}

export function useRecordMovementMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: RecordMovementInput) =>
      webOperationalApi.inventory.recordMovement(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.inventorySummary });
      queryClient.invalidateQueries({ queryKey: ["inventory", "movements"] });
    },
  });
}
