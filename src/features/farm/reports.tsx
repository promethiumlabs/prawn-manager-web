import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sumFeed, cumulative } from "@/services/farm-service";
import { useFarm } from "./provider";
import { AdminLayout } from "./layout";
import { PageTop, StylizedDatePicker, TablePagination } from "./shared";
export function Reports() {
  const { store, actor } = useFarm();
  const [farmerId, setFarmerId] = useState("");
  const [pondId, setPondId] = useState("");
  const [kind, setKind] = useState<"feed" | "tray" | "sampling">("feed");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const farmers = store.farmers.filter((f) => f.tenantId === actor?.tenantId);
  const ponds = farmers
    .filter((f) => !farmerId || f.id === farmerId)
    .flatMap((f) =>
      f.farms.flatMap((farm) =>
        farm.ponds.map((p) => ({
          ...p,
          label: `${f.name} · ${farm.name} · ${p.number}`,
        })),
      ),
    );
  const rows = store[kind]
    .filter(
      (r) =>
        r.tenantId === actor?.tenantId &&
        (!farmerId || r.farmerId === farmerId) &&
        (!pondId || r.pondId === pondId) &&
        (!from || r.date >= from) &&
        (!to || r.date <= to),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  function download() {
    const escape = (s: string) => `"${s.replaceAll('"', '""')}"`;
    const csv = [
      "Date,Farmer,Pond,Value",
      ...rows.map((r) =>
        [
          r.date,
          escape(farmers.find((f) => f.id === r.farmerId)?.name ?? ""),
          escape(ponds.find((p) => p.id === r.pondId)?.label ?? ""),
          "quantities" in r ? sumFeed(r.quantities) : r.present,
        ].join(","),
      ),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${kind}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <AdminLayout>
      <PageTop
        title="Reports"
        subtitle="Explore customer-wise and pond-wise operational records."
      >
        <Button variant="outline" onClick={download}>
          <Download />
          Export CSV
        </Button>
      </PageTop>
      <div className="toolbar">
        <select
          aria-label="Report type"
          value={kind}
          onChange={(e) => setKind(e.target.value as typeof kind)}
        >
          <option value="feed">Feed Details</option>
          <option value="tray">Tray Left Over</option>
          <option value="sampling">Sampling Details</option>
        </select>
        <select
          aria-label="Report farmer"
          value={farmerId}
          onChange={(e) => {
            setFarmerId(e.target.value);
            setPondId("");
          }}
        >
          <option value="">All farmers</option>
          {farmers.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Report pond"
          value={pondId}
          onChange={(e) => setPondId(e.target.value)}
        >
          <option value="">All ponds</option>
          {ponds.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <div className="w-44">
          <StylizedDatePicker
            ariaLabel="From date"
            value={from}
            onChange={setFrom}
            placeholder="From date"
          />
        </div>
        <div className="w-44">
          <StylizedDatePicker
            ariaLabel="Through date"
            value={to}
            onChange={setTo}
            placeholder="Through date"
          />
        </div>
      </div>
      <section className="panel">
        <div className="panel-heading">
          <h2>
            {kind === "feed"
              ? "Feed records"
              : kind === "tray"
                ? "Tray observations"
                : "Sampling entries"}
          </h2>
          <span className="pill neutral">{rows.length} records</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Farmer</th>
                <th>Pond</th>
                {kind === "sampling" ? (
                  <>
                    <th>ABW previous / present</th>
                    <th>Weight gain</th>
                    <th>ADG</th>
                    <th>SR</th>
                    <th>Biomass</th>
                    <th>Total feed</th>
                    <th>FCR</th>
                  </>
                ) : (
                  <>
                    {store.timings
                      .filter((t) => t.tenantId === actor?.tenantId)
                      .map((t) => (
                        <th key={t.id}>{t.name}</th>
                      ))}
                    <th>Total</th>
                    {kind === "feed" && <th>Accu. Feed</th>}
                  </>
                )}
                <th>Last editor</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const safePage = rows.length
                  ? Math.min(
                      page,
                      Math.max(0, Math.ceil(rows.length / pageSize) - 1),
                    )
                  : 0;
                return rows.slice(
                  safePage * pageSize,
                  safePage * pageSize + pageSize,
                );
              })().map((r) => (
                <tr key={r.id}>
                  <td>{r.date}</td>
                  <td>{farmers.find((f) => f.id === r.farmerId)?.name}</td>
                  <td>{ponds.find((p) => p.id === r.pondId)?.label}</td>
                  {"quantities" in r ? (
                    <>
                      {store.timings
                        .filter((t) => t.tenantId === actor?.tenantId)
                        .map((t) => (
                          <td key={t.id}>{r.quantities[t.id] ?? 0}</td>
                        ))}
                      <td>{sumFeed(r.quantities).toFixed(2)}</td>
                      {kind === "feed" && (
                        <td>
                          {cumulative(store, r.pondId, r.date).toFixed(2)}
                        </td>
                      )}
                    </>
                  ) : (
                    <>
                      <td>
                        {r.previous} / {r.present} g
                      </td>
                      <td>{r.weightGain}</td>
                      <td>{r.adg}</td>
                      <td>{r.sr}</td>
                      <td>{r.biomass}</td>
                      <td>{r.totalFeed}</td>
                      <td>{r.fcr}</td>
                    </>
                  )}
                  <td>{r.editor}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && (
            <div className="empty">No records match these filters.</div>
          )}
        </div>
        <TablePagination
          total={rows.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          label="records"
        />
      </section>
    </AdminLayout>
  );
}
