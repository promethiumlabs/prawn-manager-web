import { describe, it, expect, vi, beforeEach } from "vitest";
import { webContextManager } from "./context-manager";
import { apiClient } from "./api-client";
import { ApiError } from "@/shared";

describe("WebContextManager Suite", () => {
  const mockGet = vi.spyOn(apiClient, "get");
  const mockPut = vi.spyOn(apiClient, "put");

  beforeEach(() => {
    mockGet.mockReset();
    mockPut.mockReset();
    webContextManager.clearContext();
  });

  it("fetches operational context successfully", async () => {
    mockGet.mockResolvedValueOnce({
      farmerId: "f-1",
      farmId: "farm-1",
      pondId: "pond-1",
      lastDate: "2026-03-31",
      updatedAt: "2026-03-31T08:00:00.000Z",
      availableFarms: [{ id: "farm-1", name: "Coastal Farm" }],
      availablePonds: [{ id: "pond-1", number: "P-01" }],
    });

    const ctx = await webContextManager.fetchContext("f-1", "t-1");

    expect(mockGet).toHaveBeenCalledWith("/context/selection", {
      params: { farmerId: "f-1", tenantId: "t-1" },
    });
    expect(ctx?.farmId).toBe("farm-1");
    expect(ctx?.pondId).toBe("pond-1");
    expect(webContextManager.getContext()?.pondId).toBe("pond-1");
  });

  it("handles 404 response when no operational context is available", async () => {
    mockGet.mockRejectedValueOnce(
      new ApiError({
        kind: "NOT_FOUND",
        status: 404,
        message: "No active farmer context available",
      }),
    );

    const ctx = await webContextManager.fetchContext();

    expect(ctx).toBeNull();
    expect(webContextManager.getContext()).toBeNull();
  });

  it("updates selection on the backend and updates local context state", async () => {
    mockPut.mockResolvedValueOnce({
      farmerId: "f-1",
      farmId: "farm-2",
      pondId: "pond-2",
      lastDate: "2026-04-01",
      updatedAt: "2026-04-01T09:00:00.000Z",
      availableFarms: [],
      availablePonds: [],
    });

    const updated = await webContextManager.updateSelection({
      farmId: "farm-2",
      pondId: "pond-2",
      lastDate: "2026-04-01",
    });

    expect(mockPut).toHaveBeenCalledWith("/context/selection", {
      farmId: "farm-2",
      pondId: "pond-2",
      lastDate: "2026-04-01",
    });
    expect(updated.farmId).toBe("farm-2");
    expect(webContextManager.getContext()?.farmId).toBe("farm-2");
  });

  it("notifies subscribers when context updates or clears", () => {
    const listener = vi.fn();
    const unsubscribe = webContextManager.subscribe(listener);

    webContextManager.clearContext();
    expect(listener).toHaveBeenCalledWith(null);

    unsubscribe();
  });

  it("does not reuse or publish the previous tenant's pending context after clearing", async () => {
    let complete!: (value: unknown) => void;
    mockGet.mockReturnValueOnce(
      new Promise((resolve) => {
        complete = resolve;
      }),
    );
    const oldContext = webContextManager.fetchContext("f-a", "tenant-a");
    webContextManager.clearContext();
    mockGet.mockResolvedValueOnce({ farmerId: "f-b", farmId: "farm-b" });
    await expect(
      webContextManager.fetchContext("f-b", "tenant-b"),
    ).resolves.toMatchObject({ farmId: "farm-b" });
    complete({ farmerId: "f-a", farmId: "farm-a" });
    await expect(oldContext).resolves.toBeNull();
    expect(webContextManager.getContext()?.farmId).toBe("farm-b");
  });
});
