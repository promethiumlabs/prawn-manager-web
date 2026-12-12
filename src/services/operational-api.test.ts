import { describe, it, expect, vi, beforeEach } from "vitest";
import { webOperationalApi } from "./operational-api";
import { apiClient } from "./api-client";

describe("WebOperationalApi Suite", () => {
  const mockGet = vi.spyOn(apiClient, "get");
  const mockPost = vi.spyOn(apiClient, "post");
  const mockPut = vi.spyOn(apiClient, "put");
  const mockDelete = vi.spyOn(apiClient, "delete");

  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockPut.mockReset();
    mockDelete.mockReset();
  });

  describe("Farmers Module", () => {
    it("calls GET /farmers with filter parameters", async () => {
      mockGet.mockResolvedValueOnce([{ id: "f-1", name: "Ravi Kumar" }]);
      const res = await webOperationalApi.farmers.list({ active: true });
      expect(mockGet).toHaveBeenCalledWith("/farmers", {
        params: { active: true },
      });
      expect(res).toEqual([{ id: "f-1", name: "Ravi Kumar" }]);
    });

    it("calls POST /farmers to create farmer", async () => {
      mockPost.mockResolvedValueOnce({ id: "f-2", name: "Anand" });
      const res = await webOperationalApi.farmers.create({
        name: "Anand",
        username: "anand",
      });
      expect(mockPost).toHaveBeenCalledWith("/farmers", {
        name: "Anand",
        username: "anand",
      });
      expect(res).toEqual({ id: "f-2", name: "Anand" });
    });
  });

  describe("Farms & Ponds Module", () => {
    it("calls GET /farms scoped by farmerId", async () => {
      mockGet.mockResolvedValueOnce([{ id: "farm-1", name: "Coastal Farm" }]);
      const res = await webOperationalApi.farms.list({ farmerId: "f-1" });
      expect(mockGet).toHaveBeenCalledWith("/farms", {
        params: { farmerId: "f-1" },
      });
      expect(res).toEqual([{ id: "farm-1", name: "Coastal Farm" }]);
    });

    it("calls POST /ponds with pond structure", async () => {
      mockPost.mockResolvedValueOnce({ id: "pond-1", number: "1" });
      const res = await webOperationalApi.ponds.create({
        farmId: "farm-1",
        number: "1",
        wsa: 1.2,
        stocking: 100000,
        density: 8.33,
      });
      expect(mockPost).toHaveBeenCalledWith("/ponds", {
        farmId: "farm-1",
        number: "1",
        wsa: 1.2,
        stocking: 100000,
        density: 8.33,
      });
      expect(res).toEqual({ id: "pond-1", number: "1" });
    });
  });

  describe("Inventory Module", () => {
    it("calls GET /inventory/summary and POST /inventory/movements", async () => {
      mockGet.mockResolvedValueOnce([{ product: { id: "p-1" }, balance: 150 }]);
      const summary = await webOperationalApi.inventory.getSummary();
      expect(mockGet).toHaveBeenCalledWith("/inventory/summary", {
        params: undefined,
      });
      expect(summary).toHaveLength(1);

      mockPost.mockResolvedValueOnce({ id: "mov-1", quantity: 50 });
      const mov = await webOperationalApi.inventory.recordMovement({
        productId: "p-1",
        farmerId: "f-1",
        quantity: 50,
        date: "2026-03-31",
        kind: "Receive",
      });
      expect(mockPost).toHaveBeenCalledWith("/inventory/movements", {
        productId: "p-1",
        farmerId: "f-1",
        quantity: 50,
        date: "2026-03-31",
        kind: "Receive",
      });
      expect(mov).toEqual({ id: "mov-1", quantity: 50 });
    });
  });

  describe("Feed & Tray Operational Module", () => {
    it("calls POST /feed to save daily feed record", async () => {
      mockPost.mockResolvedValueOnce({ id: "feed-1", date: "2026-03-31" });
      const res = await webOperationalApi.feed.save({
        pondId: "p-1",
        date: "2026-03-31",
        quantities: { "6:00 AM": 20, "10:00 AM": 25 },
        feedCode: "FEED-01",
      });
      expect(mockPost).toHaveBeenCalledWith("/feed", {
        pondId: "p-1",
        date: "2026-03-31",
        quantities: { "6:00 AM": 20, "10:00 AM": 25 },
        feedCodeId: "FEED-01",
      });
      expect(res).toEqual({ id: "feed-1", date: "2026-03-31" });
    });

    it("calls POST /tray to save tray leftovers", async () => {
      mockPost.mockResolvedValueOnce({ id: "tray-1", date: "2026-03-31" });
      const res = await webOperationalApi.tray.save({
        pondId: "p-1",
        date: "2026-03-31",
        quantities: { "Tray 1": 0.5 },
      });
      expect(mockPost).toHaveBeenCalledWith("/tray", {
        pondId: "p-1",
        date: "2026-03-31",
        quantities: { "Tray 1": 0.5 },
      });
      expect(res).toEqual({ id: "tray-1", date: "2026-03-31" });
    });
  });

  describe("Sampling Module", () => {
    it("calls POST /sampling to log metrics and PUT /sampling/:id to update", async () => {
      mockPost.mockResolvedValueOnce({ id: "s-1", present: 22.5 });
      const created = await webOperationalApi.sampling.create({
        pondId: "p-1",
        date: "2026-03-31",
        present: 22.5,
        weightGain: 2.1,
        adg: 0.3,
        sr: 85,
        biomass: 1912,
        fcr: 1.25,
      });
      expect(mockPost).toHaveBeenCalledWith("/sampling", {
        pondId: "p-1",
        date: "2026-03-31",
        present: 22.5,
        weightGain: 2.1,
        adg: 0.3,
        sr: 85,
        biomass: 1912,
        fcr: 1.25,
      });
      expect(created).toEqual({ id: "s-1", present: 22.5 });

      mockPut.mockResolvedValueOnce({ id: "s-1", present: 23.0 });
      const updated = await webOperationalApi.sampling.update("s-1", {
        present: 23.0,
      });
      expect(mockPut).toHaveBeenCalledWith("/sampling/s-1", { present: 23.0 });
      expect(updated).toEqual({ id: "s-1", present: 23.0 });
    });
  });
});
