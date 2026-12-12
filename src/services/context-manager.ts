import { apiClient } from "./api-client";
import type {
  OperationalContextSelection,
  UpdateOperationalSelectionInput,
} from "@/shared";

class WebContextManager {
  private currentContext: OperationalContextSelection | null = null;
  private listeners: ((context: OperationalContextSelection | null) => void)[] =
    [];
  private fetchPromise: Promise<OperationalContextSelection | null> | null =
    null;

  public subscribe(
    listener: (context: OperationalContextSelection | null) => void,
  ): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      try {
        listener(this.currentContext);
      } catch (err) {
        console.error("Context listener error", err);
      }
    }
  }

  public getContext(): OperationalContextSelection | null {
    return this.currentContext;
  }

  public async fetchContext(
    farmerId?: string,
    tenantId?: string,
  ): Promise<OperationalContextSelection | null> {
    if (!this.fetchPromise) {
      this.fetchPromise = (async () => {
        try {
          const params: Record<string, string> = {};
          if (farmerId) params["farmerId"] = farmerId;
          if (tenantId) params["tenantId"] = tenantId;

          const res = await apiClient.get<OperationalContextSelection>(
            "/context/selection",
            {
              params,
            },
          );

          this.currentContext = res;
          this.notify();
          return res;
        } catch (err: unknown) {
          if ((err as { status?: number } | null)?.status === 404) {
            this.currentContext = null;
            this.notify();
            return null;
          }
          throw err;
        } finally {
          this.fetchPromise = null;
        }
      })();
    }

    return this.fetchPromise;
  }

  public async updateSelection(
    input: UpdateOperationalSelectionInput,
  ): Promise<OperationalContextSelection> {
    const res = await apiClient.put<OperationalContextSelection>(
      "/context/selection",
      input,
    );
    this.currentContext = res;
    this.notify();
    return res;
  }

  public clearContext(): void {
    this.currentContext = null;
    this.notify();
  }
}

export const webContextManager = new WebContextManager();
