export * from "@/shared";

import type {
  Account,
  Configuration,
  DailyRecord,
  Farmer,
  Product,
  SamplingRecord,
  StockMovement,
} from "@/shared";

export type Sampling = SamplingRecord;
export type Movement = StockMovement;

export interface Audit {
  id: string;
  tenantId: string;
  entity: string;
  editor: string;
  timestamp: string;
  before: unknown;
  after: unknown;
}

export interface Store {
  accounts: Account[];
  farmers: Farmer[];
  products: Product[];
  codes: Configuration[];
  timings: Configuration[];
  applications: Configuration[];
  feed: DailyRecord[];
  tray: DailyRecord[];
  sampling: Sampling[];
  movements: Movement[];
  audits: Audit[];
}
