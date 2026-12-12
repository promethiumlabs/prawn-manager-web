import { describe, it, expect } from "vitest";
import { makeSeed } from "./seed";
import {
  authorized,
  cumulative,
  doc,
  saveRecord,
  sumFeed,
  farmApi,
} from "./farm-service";
function required<T>(value: T | undefined): T {
  if (value === undefined) throw new Error("Missing seed fixture");
  return value;
}
describe("Aquaculture business rules", () => {
  it("blocks farmer login when the parent master is inactive", () => {
    const s = makeSeed();
    s.accounts = s.accounts.map((a) =>
      a.role === "MASTER" ? { ...a, active: false } : a,
    );
    expect(farmApi.authenticate(s, "ravi", "farmer123")).toBeUndefined();
  });
  it("sums every configured timing quantity", () =>
    expect(sumFeed({ morning: 12, midday: 18, late: 7 })).toBe(37));
  it("calculates DOC from stocking and record date", () =>
    expect(doc("2026-09-01", "2026-09-11")).toBe(10));
  it("prevents cross-tenant master access", () => {
    const s = makeSeed();
    expect(
      authorized(required(s.accounts[0]), "other-tenant", "farmer-0"),
    ).toBe(false);
  });
  it("prevents another farmer accessing assigned records", () => {
    const s = makeSeed();
    expect(authorized(required(s.farmers[0]), "tenant-1", "farmer-1")).toBe(
      false,
    );
  });
  it("keeps feed unique by pond and date and audits an edit", () => {
    const s = makeSeed();
    const r = required(s.feed[0]);
    const n = saveRecord(s, required(s.accounts[0]), "feed", {
      ...r,
      id: "different",
      quantities: { t1: 10 },
    });
    expect(
      n.feed.filter((x) => x.pondId === r.pondId && x.date === r.date),
    ).toHaveLength(1);
    expect(required(n.audits[0]).before).toEqual(r);
    expect(required(n.audits[0]).editor).toBe("Jeffrin Rijo");
  });
  it("recalculates cumulative feed from saved historical updates", () => {
    let s = makeSeed();
    const r = required(s.feed[0]);
    s = saveRecord(s, required(s.accounts[0]), "feed", {
      ...r,
      date: "2026-10-01",
      id: "historical",
      quantities: { t1: 7 },
    });
    s = saveRecord(s, required(s.accounts[0]), "feed", {
      ...r,
      date: "2026-10-02",
      id: "later",
      quantities: { t1: 3 },
    });
    s = saveRecord(s, required(s.accounts[0]), "feed", {
      ...r,
      date: "2026-10-01",
      quantities: { t1: 12 },
    });
    expect(cumulative(s, r.pondId, "2026-10-02")).toBe(15);
  });
  it("keeps tray unique by pond/date", () => {
    const s = makeSeed();
    const r = required(s.tray[0]);
    const n = saveRecord(s, required(s.farmers[0]), "tray", {
      ...r,
      id: "another",
      quantities: { t1: 2 },
    });
    expect(
      n.tray.filter((x) => x.pondId === r.pondId && x.date === r.date),
    ).toHaveLength(1);
  });
  it("allows multiple sampling entries on the same date", () => {
    const s = makeSeed();
    const r = required(s.sampling[0]);
    const n = saveRecord(s, required(s.farmers[0]), "sampling", {
      ...r,
      id: "new-entry",
    });
    expect(
      n.sampling.filter((x) => x.pondId === r.pondId && x.date === r.date),
    ).toHaveLength(2);
  });
  it("preserves editable sampling values without invented formulas", () => {
    const s = makeSeed();
    const r = {
      ...required(s.sampling[0]),
      weightGain: 9,
      adg: 4,
      sr: 72,
      biomass: 900,
      fcr: 2.3,
    };
    const n = saveRecord(s, required(s.farmers[0]), "sampling", r);
    expect(n.sampling.find((x) => x.id === r.id)).toMatchObject({
      weightGain: 9,
      adg: 4,
      sr: 72,
      biomass: 900,
      fcr: 2.3,
    });
  });
  it("does not deduct inventory when feed is created or edited", () => {
    const s = makeSeed();
    const n = saveRecord(s, required(s.accounts[0]), "feed", {
      ...required(s.feed[0]),
      quantities: { t1: 99 },
    });
    expect(n.products).toEqual(s.products);
  });
  it("rejects a pond outside the farmer hierarchy", () => {
    const s = makeSeed();
    expect(() =>
      saveRecord(s, required(s.accounts[0]), "feed", {
        ...required(s.feed[0]),
        pondId: required(s.feed[1]).pondId,
      }),
    ).toThrow("Pond does not belong");
  });
});
