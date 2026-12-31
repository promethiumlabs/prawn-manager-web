import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import type {
  Account,
  Configuration,
  DailyRecord,
  Farm,
  Farmer,
  OperationalContextSelection,
  Pond,
  Product,
  SamplingRecord,
  StockMovement,
  Store,
} from "@/services/types";
import { STORAGE_KEY } from "@/services/farm-service";
import { webAuthManager, type ApiUser } from "@/services/auth-manager";
import { webContextManager } from "@/services/context-manager";
import { webOperationalApi } from "@/services/operational-api";

const Context = createContext<{
  store: Store;
  actor: Account | null;
  operationalContext: OperationalContextSelection | null;
  ready: boolean;
  isApiAuthenticated: boolean;
  update: (fn: (s: Store) => Store) => void;
  login: (u: string, p: string) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshFromBackend: () => Promise<void>;
  selectOperationalContext: (
    farmId: string | null,
    pondId: string | null,
    date?: string | null,
  ) => Promise<void>;
}>({} as never);

function apiUserToAccount(user: ApiUser): Account {
  return {
    id: user.farmerId ?? user.id,
    tenantId: user.tenantId,
    name: user.name,
    username: user.username,
    password: "",
    role: user.role,
    active: user.active ?? true,
    created: new Date().toISOString().slice(0, 10),
  };
}

function createEmptyStore(): Store {
  return {
    accounts: [],
    farmers: [],
    products: [],
    codes: [],
    timings: [],
    applications: [],
    feed: [],
    tray: [],
    sampling: [],
    movements: [],
    audits: [],
  };
}

export function FarmProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [store, setStore] = useState<Store>(createEmptyStore);
  const [actor, setActor] = useState<Account | null>(null);
  const [operationalContext, setOperationalContext] =
    useState<OperationalContextSelection | null>(null);
  const [ready, setReady] = useState(false);
  const [sessionEpoch, setSessionEpoch] = useState(0);

  const isApiAuthenticated = Boolean(webAuthManager.getAccessToken());

  const refreshFromBackend = useCallback(
    async (targetUser?: ApiUser | null) => {
      const token = webAuthManager.getAccessToken();
      const activeUser = targetUser ?? webAuthManager.getUser();
      if (!token || !activeUser) return;
      const isCurrent = () => webAuthManager.getUser() === activeUser;

      if (activeUser.role === "SUPER_ADMIN") {
        try {
          const tenants = await webOperationalApi.tenants.list();
          if (!isCurrent()) return;
          setStore((prev) => ({
            ...prev,
            accounts: tenants.map((t) => ({
              id: t.id,
              tenantId: t.tenantId,
              tenantName: t.tenantName,
              role: "MASTER" as const,
              name: t.name,
              username: t.username,
              password: "",
              active: t.active,
              created: t.created,
              farmersCount: t.farmersCount,
            })),
          }));
        } catch (err) {
          console.warn("Failed to load tenants from backend", err);
        }
      }

      if (!isCurrent()) return;
      try {
        const [
          farmersRaw,
          farmsRaw,
          pondsRaw,
          configsRaw,
          productsRaw,
          movementsRaw,
          feedRaw,
          trayRaw,
          samplingRaw,
        ] = await Promise.all([
          webOperationalApi.farmers.list({ limit: 100 }),
          webOperationalApi.farms.list({ limit: 100 }),
          webOperationalApi.ponds.list({ limit: 100 }),
          webOperationalApi.configurations.list(),
          webOperationalApi.products.list({ limit: 100 }),
          webOperationalApi.inventory.listMovements({ limit: 100 }),
          webOperationalApi.feed.list({ limit: 100 }),
          webOperationalApi.tray.list({ limit: 100 }),
          webOperationalApi.sampling.list({ limit: 100 }),
        ]);
        if (!isCurrent()) return;

        const pondsByFarm = new Map<string, Pond[]>();
        for (const p of pondsRaw as Array<Pond & { farmId?: string }>) {
          const farmId = p.farmId ?? "";
          const list = pondsByFarm.get(farmId) ?? [];
          list.push({
            ...p,
            wsa: Number(p.wsa),
            stocking: Number(p.stocking),
            density: Number(p.density),
            stockingDate: String(p.stockingDate).slice(0, 10),
          });
          pondsByFarm.set(farmId, list);
        }

        const farmsByFarmer = new Map<string, Farm[]>();
        for (const fm of farmsRaw as Array<Farm & { farmerId?: string }>) {
          const farmerId = fm.farmerId ?? "";
          const list = farmsByFarmer.get(farmerId) ?? [];
          list.push({
            ...fm,
            ponds: pondsByFarm.get(fm.id) ?? fm.ponds ?? [],
          });
          farmsByFarmer.set(farmerId, list);
        }

        const farmers: Farmer[] = farmersRaw.map((f) => ({
          ...f,
          role: "FARM_USER",
          password: "",
          created: String(f.created).slice(0, 10),
          farms: farmsByFarmer.get(f.id) ?? f.farms ?? [],
        }));

        const configsWithAssignments = await Promise.all(
          (configsRaw as Array<Configuration & { type?: string }>).map(
            async (c) => {
              let assignments: string[] = [];
              try {
                const list =
                  await webOperationalApi.configurations.listAssignments(c.id);
                assignments = list
                  .map((a) => a.pondId ?? a.farmerId)
                  .filter((v): v is string => Boolean(v));
              } catch {
                assignments = c.assignments ?? [];
              }
              return { ...c, assignments };
            },
          ),
        );

        const codes: Configuration[] = configsWithAssignments.filter(
          (c: Configuration & { type?: string }) => c.type === "FEED_CODE",
        );
        const timings: Configuration[] = configsWithAssignments.filter(
          (c: Configuration & { type?: string }) => c.type === "FEEDING_TIMING",
        );
        const applications: Configuration[] = configsWithAssignments.filter(
          (c: Configuration & { type?: string }) => c.type === "APPLICATION",
        );

        const products: Product[] = productsRaw.map((p) => ({
          ...p,
          stock: Number(p.stock),
          lowStock: Number(p.lowStock),
        }));

        const movements: StockMovement[] = (
          movementsRaw as Array<
            StockMovement & { farmer?: { name?: string } | null }
          >
        ).map((m) => {
          const resolvedName = m.farmer?.name ?? m.farmerName;
          return {
            ...m,
            ...(resolvedName ? { farmerName: resolvedName } : {}),
            quantity: Number(m.quantity),
            date: String(m.date).slice(0, 10),
          };
        });

        const feed: DailyRecord[] = (
          feedRaw as Array<
            Omit<DailyRecord, "feedCode"> & {
              feedCodeId?: string | null;
              feedCode?: { id: string } | string | null;
              applications?: string[];
            }
          >
        ).map((r) => ({
          ...r,
          date: String(r.date).slice(0, 10),
          feedCode:
            typeof r.feedCode === "string"
              ? r.feedCode
              : (r.feedCodeId ?? r.feedCode?.id ?? undefined),
          applications: Array.isArray(r.applications) ? r.applications : [],
        }));

        const tray: DailyRecord[] = trayRaw.map((r) => ({
          ...r,
          date: String(r.date).slice(0, 10),
        }));

        const sampling: SamplingRecord[] = samplingRaw.map((s) => ({
          ...s,
          date: String(s.date).slice(0, 10),
          previous: Number(s.previous),
          present: Number(s.present),
          weightGain: Number(s.weightGain),
          adg: Number(s.adg),
          sr: Number(s.sr),
          biomass: Number(s.biomass),
          totalFeed: Number(s.totalFeed),
          fcr: Number(s.fcr),
        }));

        if (!isCurrent()) return;
        setStore((prev) => ({
          ...prev,
          farmers,
          products,
          codes,
          timings,
          applications,
          movements,
          feed,
          tray,
          sampling,
        }));
      } catch (err) {
        console.warn("Failed to hydrate Web store from backend API", err);
      }
    },
    [],
  );

  useEffect(() => {
    try {
      // The legacy snapshot shared one browser key across all workspaces.
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage can be unavailable in private browsing.
    }
    const unsubscribeAuth = webAuthManager.subscribe((user) => {
      queryClient.clear();
      setStore(createEmptyStore());
      setSessionEpoch((epoch) => epoch + 1);
      webContextManager.clearContext();
      setActor(user ? apiUserToAccount(user) : null);
    });
    const unsubscribeContext = webContextManager.subscribe(
      setOperationalContext,
    );
    let mounted = true;

    async function initSession() {
      const restoredUser = await webAuthManager.restoreSession();
      if (!mounted) return;
      if (restoredUser && webAuthManager.getUser() === restoredUser) {
        await refreshFromBackend(restoredUser);
        if (
          mounted &&
          restoredUser.role !== "SUPER_ADMIN" &&
          webAuthManager.getUser() === restoredUser
        ) {
          try {
            await webContextManager.fetchContext(
              restoredUser.farmerId,
              restoredUser.tenantId,
            );
          } catch (ctxErr) {
            console.warn("Failed to fetch initial operational context", ctxErr);
          }
        }
      }
      if (mounted) setReady(true);
    }

    void initSession();

    return () => {
      mounted = false;
      unsubscribeAuth();
      unsubscribeContext();
    };
  }, [queryClient, refreshFromBackend]);

  function update(fn: (s: Store) => Store) {
    const user = webAuthManager.getUser();
    if (
      actor &&
      user &&
      actor.id === (user.farmerId ?? user.id) &&
      actor.tenantId === user.tenantId
    ) {
      setStore(fn);
    }
  }

  async function login(u: string, p: string): Promise<boolean> {
    const apiUser = await webAuthManager.login(u, p);
    if (apiUser) {
      await refreshFromBackend(apiUser);

      if (webAuthManager.getUser() !== apiUser) return false;
      if (apiUser.role !== "SUPER_ADMIN") {
        try {
          await webContextManager.fetchContext(
            apiUser.farmerId,
            apiUser.tenantId,
          );
        } catch (ctxErr) {
          console.warn("Operational context fetch after login failed", ctxErr);
        }
      }

      return webAuthManager.getUser() === apiUser;
    }

    return false;
  }

  async function logout(): Promise<void> {
    await webAuthManager.logout();
  }

  async function selectOperationalContext(
    farmId: string | null,
    pondId: string | null,
    date?: string | null,
  ): Promise<void> {
    if (!actor) return;
    try {
      await webContextManager.updateSelection({
        farmId,
        pondId,
        lastDate: date ?? null,
      });
    } catch (err) {
      console.error("Failed to update operational context selection", err);
      throw err;
    }
  }

  return (
    <Context.Provider
      value={{
        store,
        actor,
        operationalContext,
        ready,
        isApiAuthenticated,
        update,
        login,
        logout,
        refreshFromBackend,
        selectOperationalContext,
      }}
    >
      <Fragment key={sessionEpoch}>{children}</Fragment>
    </Context.Provider>
  );
}

export const useFarm = () => useContext(Context);
