import type { Account, Store, DailyRecord, Sampling } from "./types";
import { id, makeSeed } from "./seed";
import { sumFeed, doc, cumulative as sharedCumulative } from "@/shared";

export { sumFeed, doc };
export const STORAGE_KEY = "promethium-farm-v1";
export function authorized(
  actor: Account,
  tenantId: string,
  farmerId?: string,
) {
  return (
    actor.active &&
    (actor.role === "SUPER_ADMIN" ||
      (actor.tenantId === tenantId &&
        (actor.role === "MASTER" || actor.id === farmerId)))
  );
}
export function cumulative(store: Store, pondId: string, date: string) {
  return sharedCumulative(store.feed, pondId, date);
}
export function saveRecord(
  store: Store,
  actor: Account,
  kind: "feed" | "tray" | "sampling",
  input: DailyRecord | Sampling,
): Store {
  if (!authorized(actor, input.tenantId, input.farmerId))
    throw new Error("You do not have access to this pond.");
  const farmer = store.farmers.find(
    (f) => f.id === input.farmerId && f.tenantId === input.tenantId,
  );
  if (!farmer?.farms.some((f) => f.ponds.some((p) => p.id === input.pondId)))
    throw new Error("Pond does not belong to this farmer.");
  const records = store[kind] as (DailyRecord | Sampling)[];
  const existing =
    kind === "sampling"
      ? records.find((x) => x.id === input.id)
      : records.find((x) => x.pondId === input.pondId && x.date === input.date);
  const record = {
    ...input,
    id: existing?.id || input.id || id(),
    editor: actor.name,
    edited: new Date().toISOString(),
  };
  const next = {
    ...store,
    [kind]: [...records.filter((x) => x.id !== existing?.id), record],
  };
  if (existing)
    next.audits = [
      ...store.audits,
      {
        id: id(),
        tenantId: input.tenantId,
        entity: kind,
        editor: actor.name,
        timestamp: record.edited,
        before: existing,
        after: record,
      },
    ];
  return next;
}
export interface FarmApi {
  load(): Store;
  persist(store: Store): void;
  authenticate(
    store: Store,
    username: string,
    password: string,
  ): Account | undefined;
}
export const farmApi: FarmApi = {
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : makeSeed();
    } catch {
      return makeSeed();
    }
  },
  persist(store) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  },
  authenticate(store, username, password) {
    return [...store.accounts, ...store.farmers].find(
      (x) =>
        x.username === username &&
        x.password === password &&
        x.active &&
        (x.role !== "FARM_USER" ||
          store.accounts.some(
            (a) => a.role === "MASTER" && a.tenantId === x.tenantId && a.active,
          )),
    );
  },
};
