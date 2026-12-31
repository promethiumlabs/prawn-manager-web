import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/services/api-client";
import { webAuthManager } from "@/services/auth-manager";
import { STORAGE_KEY } from "@/services/farm-service";
import { webOperationalApi } from "@/services/operational-api";
import type { Product } from "@/services/types";
import { FarmProvider, useFarm } from "./provider";

vi.mock("@/services/operational-api", () => ({
  webOperationalApi: {
    farmers: { list: vi.fn(async () => []) },
    farms: { list: vi.fn(async () => []) },
    ponds: { list: vi.fn(async () => []) },
    configurations: { list: vi.fn(async () => []) },
    products: { list: vi.fn() },
    inventory: { listMovements: vi.fn(async () => []) },
    feed: { list: vi.fn(async () => []) },
    tray: { list: vi.fn(async () => []) },
    sampling: { list: vi.fn(async () => []) },
  },
}));

function SessionProbe() {
  const { actor, store, ready, login, logout, refreshFromBackend } = useFarm();
  if (!ready) return <p>Restoring</p>;
  return (
    <>
      <p>{actor?.name ?? "Signed out"}</p>
      <p>{store.products.map((product) => product.name).join(", ")}</p>
      <button onClick={() => void login("a", "password")}>Client A</button>
      <button onClick={() => void login("b", "password")}>Client B</button>
      <button onClick={() => void refreshFromBackend()}>
        Refresh workspace
      </button>
      <button onClick={() => void logout()}>Log out</button>
    </>
  );
}

afterEach(() => {
  webAuthManager.clearSession();
  vi.restoreAllMocks();
});

describe("workspace session isolation", () => {
  it("clears cached queries and store on account switch and ignores the old workspace's late response", async () => {
    webAuthManager.clearSession();
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ products: [{ name: "Legacy Client A product" }] }),
    );
    vi.spyOn(apiClient, "get").mockResolvedValue(null);
    vi.spyOn(apiClient, "post").mockImplementation(async (path, payload) => {
      if (path === "/auth/logout") return {};
      const { username } = payload as { username: string };
      return {
        accessToken: username + "-token",
        refreshToken: username + "-refresh",
        user: {
          id: username,
          tenantId: "tenant-" + username,
          name: "Master " + username,
          role: "MASTER",
          username,
        },
      };
    });
    const product = (tenantId: string, name: string): Product =>
      ({
        id: tenantId,
        tenantId,
        name,
        code: tenantId,
        unit: "kg",
        stock: 0,
        lowStock: 0,
        active: true,
      }) as Product;
    let complete!: (products: Product[]) => void;
    const stale = new Promise<Product[]>((resolve) => {
      complete = resolve;
    });
    const products = vi.mocked(webOperationalApi.products.list);
    products
      .mockResolvedValueOnce([product("tenant-a", "Client A product")])
      .mockReturnValueOnce(stale)
      .mockResolvedValueOnce([product("tenant-b", "Client B product")]);

    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <FarmProvider>
          <SessionProbe />
        </FarmProvider>
      </QueryClientProvider>,
    );
    await screen.findByText("Signed out");
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Client A" }));
    await screen.findByText("Client A product");
    client.setQueryData(
      ["expenditure", "tenant-a", "expenses"],
      ["Client A expense"],
    );
    client.setQueryData(
      ["operations", "tenant-a", "a", "products"],
      ["Client A product"],
    );
    fireEvent.click(screen.getByRole("button", { name: "Refresh workspace" }));
    await waitFor(() => expect(products).toHaveBeenCalledTimes(2));

    fireEvent.click(screen.getByRole("button", { name: "Log out" }));
    await screen.findByText("Signed out");
    expect(client.getQueryCache().getAll()).toEqual([]);
    expect(screen.queryByText("Client A product")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Client B" }));
    await screen.findByText("Client B product");
    await act(async () =>
      complete([product("tenant-a", "Late Client A product")]),
    );
    expect(screen.queryByText("Late Client A product")).toBeNull();
    expect(screen.getByText("Client B product")).toBeVisible();
  });
});
