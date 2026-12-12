import { apiClient } from "./api-client";
import type {
  Farmer,
  Farm,
  Pond,
  Product,
  Configuration,
  DailyRecord,
  SamplingRecord,
  StockMovement,
  QueryParams,
} from "@/shared";

export interface TenantMasterRecord {
  id: string;
  tenantId: string;
  tenantName: string;
  role: "MASTER";
  name: string;
  username: string;
  active: boolean;
  created: string;
  farmersCount: number;
}

export interface CreateTenantMasterInput {
  tenantName?: string | undefined;
  name: string;
  username: string;
  password: string;
  active?: boolean | undefined;
}

export interface UpdateTenantMasterInput {
  tenantName?: string | undefined;
  name?: string | undefined;
  password?: string | undefined;
  active?: boolean | undefined;
}

export interface CreateFarmerInput {
  name: string;
  username: string;
  password?: string;
  active?: boolean;
}

export interface UpdateFarmerInput {
  name?: string;
  password?: string;
  active?: boolean;
}

export interface CreateFarmInput {
  farmerId: string;
  name: string;
  location: string;
  owner: string;
}

export interface CreatePondInput {
  farmId: string;
  farmerId?: string;
  number: string;
  wsa: number;
  stocking: number;
  density: number;
  stockingDate?: string | null;
  waterSource?: string | null;
  waterOther?: string | null;
  salinity?: string | null;
  soil?: string | null;
  soilOther?: string | null;
  preparation?: Record<string, string | boolean> | null;
  waterPreparation?: Record<string, string | boolean> | null;
}

export interface CreateProductInput {
  name: string;
  code: string;
  unit: string;
  stock?: number;
  lowStock?: number;
  active?: boolean;
}

export interface RecordMovementInput {
  productId: string;
  farmerId?: string | null;
  quantity: number;
  date: string;
  kind: "Receive" | "Supply";
}

export interface SaveDailyRecordInput {
  pondId: string;
  farmerId?: string;
  date: string;
  quantities: Record<string, number>;
  feedCode?: string;
  feedCodeId?: string | null;
  applications?: string[];
}

export interface SaveSamplingInput {
  id?: string;
  pondId: string;
  farmerId?: string;
  date: string;
  present: number;
  weightGain: number;
  adg: number;
  sr: number;
  biomass: number;
  fcr: number;
  totalFeed?: number;
  previous?: number;
}

type PaginatedResponse<T> =
  T[] | { data: T[]; total?: number; page?: number; limit?: number };

function unwrapList<T>(res: PaginatedResponse<T>): T[] {
  return Array.isArray(res) ? res : (res?.data ?? []);
}

export const webOperationalApi = {
  // 0. Tenants & Masters (SUPER_ADMIN)
  tenants: {
    list: async () =>
      unwrapList(
        await apiClient.get<PaginatedResponse<TenantMasterRecord>>("/tenants"),
      ),
    create: (input: CreateTenantMasterInput) =>
      apiClient.post<TenantMasterRecord>("/tenants", input),
    update: (tenantId: string, input: UpdateTenantMasterInput) =>
      apiClient.patch<TenantMasterRecord>(`/tenants/${tenantId}`, input),
  },

  // 1. Farmers
  farmers: {
    list: async (params?: {
      active?: boolean | undefined;
      search?: string | undefined;
      limit?: number | undefined;
    }) =>
      unwrapList(
        await apiClient.get<PaginatedResponse<Farmer>>(
          "/farmers",
          params ? { params } : undefined,
        ),
      ),
    getById: (id: string) => apiClient.get<Farmer>(`/farmers/${id}`),
    create: (input: CreateFarmerInput) =>
      apiClient.post<Farmer>("/farmers", input),
    update: (id: string, input: UpdateFarmerInput) =>
      apiClient.put<Farmer>(`/farmers/${id}`, input),
    delete: (id: string) => apiClient.delete<void>(`/farmers/${id}`),
  },

  // 2. Farms
  farms: {
    list: async (params?: {
      farmerId?: string | undefined;
      limit?: number | undefined;
    }) =>
      unwrapList(
        await apiClient.get<PaginatedResponse<Farm>>(
          "/farms",
          params ? { params } : undefined,
        ),
      ),
    getById: (id: string) => apiClient.get<Farm>(`/farms/${id}`),
    create: (input: CreateFarmInput) => apiClient.post<Farm>("/farms", input),
    update: (id: string, input: Partial<CreateFarmInput>) =>
      apiClient.put<Farm>(`/farms/${id}`, input),
    delete: (id: string) => apiClient.delete<void>(`/farms/${id}`),
  },

  // 3. Ponds
  ponds: {
    list: async (params?: {
      farmId?: string | undefined;
      farmerId?: string | undefined;
      limit?: number | undefined;
    }) =>
      unwrapList(
        await apiClient.get<PaginatedResponse<Pond>>(
          "/ponds",
          params ? { params } : undefined,
        ),
      ),
    getById: (id: string) => apiClient.get<Pond>(`/ponds/${id}`),
    create: (input: CreatePondInput) => apiClient.post<Pond>("/ponds", input),
    update: (id: string, input: Partial<CreatePondInput>) =>
      apiClient.put<Pond>(`/ponds/${id}`, input),
    delete: (id: string) => apiClient.delete<void>(`/ponds/${id}`),
  },

  // 4. Configurations & Assignments
  configurations: {
    list: (params?: {
      type?: "FEED_CODE" | "FEEDING_TIMING" | "APPLICATION" | undefined;
      active?: boolean | undefined;
    }) =>
      apiClient.get<Configuration[]>(
        "/configurations",
        params ? { params } : undefined,
      ),
    getApplicable: (params: { pondId?: string; farmerId?: string }) =>
      apiClient.get<{
        feedCodes: Configuration[];
        feedingTimings: Configuration[];
        applications: Configuration[];
      }>("/configurations/applicable", { params }),
    create: (input: {
      type: "FEED_CODE" | "FEEDING_TIMING" | "APPLICATION";
      name: string;
      time?: string | null;
      active?: boolean;
    }) => apiClient.post<Configuration>("/configurations", input),
    update: (
      id: string,
      input: { name?: string; time?: string | null; active?: boolean },
    ) => apiClient.put<Configuration>(`/configurations/${id}`, input),
    delete: (id: string) => apiClient.delete<void>(`/configurations/${id}`),
    listAssignments: (id: string) =>
      apiClient.get<
        Array<{ id: string; farmerId: string | null; pondId: string | null }>
      >(`/configurations/${id}/assignments`),
    createAssignment: (
      id: string,
      input: { farmerId?: string | null; pondId?: string | null },
    ) => apiClient.post<void>(`/configurations/${id}/assignments`, input),
    deleteAssignment: (id: string, assignmentId: string) =>
      apiClient.delete<void>(
        `/configurations/${id}/assignments/${assignmentId}`,
      ),
  },

  // 5. Products
  products: {
    list: async (params?: {
      active?: boolean | undefined;
      limit?: number | undefined;
    }) =>
      unwrapList(
        await apiClient.get<PaginatedResponse<Product>>(
          "/products",
          params ? { params } : undefined,
        ),
      ),
    getById: (id: string) => apiClient.get<Product>(`/products/${id}`),
    create: (input: CreateProductInput) =>
      apiClient.post<Product>("/products", {
        name: input.name,
        code: input.code,
        unit: input.unit,
        initialStock: input.stock ?? 0,
        lowStock: input.lowStock ?? 100,
        active: input.active ?? true,
      }),
    update: (id: string, input: Partial<CreateProductInput>) =>
      apiClient.put<Product>(`/products/${id}`, input),
    delete: (id: string) => apiClient.delete<void>(`/products/${id}`),
  },

  // 6. Inventory
  inventory: {
    getSummary: async (params?: { categoryId?: string | undefined }) => {
      const res = await apiClient.get<
        | Array<{ product: Product; balance: number }>
        | { products: Array<Product & { calculatedStock?: number }> }
      >("/inventory/summary", { params: params as QueryParams | undefined });
      if (Array.isArray(res)) return res;
      return (res?.products ?? []).map((p) => ({
        product: p,
        balance: Number(p.calculatedStock ?? p.stock ?? 0),
      }));
    },
    listMovements: async (params?: {
      productId?: string | undefined;
      farmerId?: string | undefined;
      limit?: number | undefined;
    }) =>
      unwrapList(
        await apiClient.get<PaginatedResponse<StockMovement>>(
          "/inventory/movements",
          params ? { params } : undefined,
        ),
      ),
    recordMovement: (input: RecordMovementInput) =>
      apiClient.post<StockMovement>("/inventory/movements", input),
    updateMovement: (id: string, input: { quantity: number }) =>
      apiClient.put<StockMovement>(`/inventory/movements/${id}`, input),
  },

  // 7. Feed
  feed: {
    list: async (params?: {
      pondId?: string;
      farmerId?: string;
      date?: string;
      fromDate?: string;
      toDate?: string;
      startDate?: string;
      endDate?: string;
      limit?: number;
    }) => {
      const mappedParams = params
        ? {
            pondId: params.pondId,
            farmerId: params.farmerId,
            date: params.date,
            startDate: params.startDate ?? params.fromDate,
            endDate: params.endDate ?? params.toDate,
            limit: params.limit,
          }
        : undefined;
      return unwrapList(
        await apiClient.get<PaginatedResponse<DailyRecord>>(
          "/feed",
          mappedParams ? { params: mappedParams } : undefined,
        ),
      );
    },
    getById: (id: string) => apiClient.get<DailyRecord>(`/feed/${id}`),
    save: (input: SaveDailyRecordInput) => {
      const body = {
        pondId: input.pondId,
        ...(input.farmerId ? { farmerId: input.farmerId } : {}),
        date: input.date,
        quantities: input.quantities,
        ...(input.feedCodeId !== undefined
          ? { feedCodeId: input.feedCodeId }
          : input.feedCode !== undefined
            ? { feedCodeId: input.feedCode || null }
            : {}),
      };
      return apiClient.post<DailyRecord>("/feed", body);
    },
  },

  // 8. Tray
  tray: {
    list: async (params?: {
      pondId?: string;
      farmerId?: string;
      date?: string;
      fromDate?: string;
      toDate?: string;
      startDate?: string;
      endDate?: string;
      limit?: number;
    }) => {
      const mappedParams = params
        ? {
            pondId: params.pondId,
            farmerId: params.farmerId,
            date: params.date,
            startDate: params.startDate ?? params.fromDate,
            endDate: params.endDate ?? params.toDate,
            limit: params.limit,
          }
        : undefined;
      return unwrapList(
        await apiClient.get<PaginatedResponse<DailyRecord>>(
          "/tray",
          mappedParams ? { params: mappedParams } : undefined,
        ),
      );
    },
    getById: (id: string) => apiClient.get<DailyRecord>(`/tray/${id}`),
    save: (input: SaveDailyRecordInput) =>
      apiClient.post<DailyRecord>("/tray", {
        pondId: input.pondId,
        ...(input.farmerId ? { farmerId: input.farmerId } : {}),
        date: input.date,
        quantities: input.quantities,
      }),
  },

  // 9. Sampling
  sampling: {
    list: async (params?: {
      pondId?: string;
      farmerId?: string;
      date?: string;
      fromDate?: string;
      toDate?: string;
      startDate?: string;
      endDate?: string;
      limit?: number;
    }) => {
      const mappedParams = params
        ? {
            pondId: params.pondId,
            farmerId: params.farmerId,
            date: params.date,
            startDate: params.startDate ?? params.fromDate,
            endDate: params.endDate ?? params.toDate,
            limit: params.limit,
          }
        : undefined;
      return unwrapList(
        await apiClient.get<PaginatedResponse<SamplingRecord>>(
          "/sampling",
          mappedParams ? { params: mappedParams } : undefined,
        ),
      );
    },
    getById: (id: string) => apiClient.get<SamplingRecord>(`/sampling/${id}`),
    create: (input: SaveSamplingInput) =>
      apiClient.post<SamplingRecord>("/sampling", input),
    update: (id: string, input: Partial<SaveSamplingInput>) =>
      apiClient.put<SamplingRecord>(`/sampling/${id}`, input),
  },
};
