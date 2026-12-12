import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Users,
  MapPin,
  Waves,
  Wheat,
  ArrowUpRight,
  Plus,
  ArrowRight,
  ClipboardList,
  FlaskConical,
  Clock3,
  CalendarDays,
  Download,
  Package,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { Button } from "@/components/ui/button";
import { useFarm } from "./provider";
import { AdminLayout } from "./layout";
import { PageTop, initials, Status, TablePagination } from "./shared";
import { sumFeed } from "@/services/farm-service";
import image from "@/assets/pond-farm.jpg";
export function Dashboard() {
  const { store, actor } = useFarm();
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const farmers = store.farmers.filter((f) => f.tenantId === actor?.tenantId);
  const farms = farmers.flatMap((f) => f.farms);
  const ponds = farms.flatMap((f) => f.ponds);
  const products = store.products.filter((p) => p.tenantId === actor?.tenantId);
  const feed = store.feed.filter((f) => f.tenantId === actor?.tenantId);
  const tray = store.tray.filter((f) => f.tenantId === actor?.tenantId);
  const sampling = store.sampling.filter((f) => f.tenantId === actor?.tenantId);
  const data = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 6 + i);
    const date = d.toISOString().slice(0, 10);
    return {
      day: d.toLocaleDateString("en", { weekday: "short" }),
      feed: feed
        .filter((x) => x.date === date)
        .reduce((n, x) => n + sumFeed(x.quantities), 0),
    };
  });
  const exportSummary = () => {
    const blob = new Blob(
      [
        `Farmers,Farms,Ponds,Feed kg\n${farmers.length},${farms.length},${ponds.length},${feed.reduce((n, x) => n + sumFeed(x.quantities), 0)}`,
      ],
      { type: "text/csv" },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "farm-overview.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <AdminLayout>
      <PageTop
        title="Dashboard"
        subtitle="A clear view of your farms, farmers, and daily operations."
      >
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportSummary}>
            <Download />
            Export
          </Button>
          <Button asChild>
            <Link to="/farmers" search={{ add: true }}>
              <Plus />
              Add Farmer
            </Link>
          </Button>
        </div>
      </PageTop>
      <div className="cover">
        <img
          src={image}
          alt="Aerial view of coastal prawn ponds"
          width={1536}
          height={512}
        />
        <div className="cover-content">
          <div className="text-[10px] uppercase tracking-widest opacity-80">
            YOUR FARMING WORKSPACE
          </div>
          <h2>
            Good morning, {actor?.name.split(" ")[0]}{" "}
            <span className="text-base">☀</span>
          </h2>
          <p>Every pond, every farmer, every detail. All in one place.</p>
          <div className="flex items-center gap-2 text-[10px] mt-4 opacity-80">
            <CalendarDays size={12} />
            {new Date().toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </div>
        </div>
      </div>
      <div className="stats">
        {[
          {
            label: "Total Farmers",
            value: farmers.length,
            icon: Users,
            note: `${farmers.filter((f) => f.active).length} active accounts`,
            positive: true,
          },
          {
            label: "Total Farms",
            value: farms.length,
            icon: MapPin,
            note: "Across your farmer network",
            positive: false,
          },
          {
            label: "Total Ponds",
            value: ponds.length,
            icon: Waves,
            note: "Stocked & under management",
            positive: false,
          },
          {
            label: "Feed Used Today",
            value:
              feed
                .filter((x) => x.date === new Date().toISOString().slice(0, 10))
                .reduce((n, x) => n + sumFeed(x.quantities), 0)
                .toLocaleString() + " kg",
            icon: Wheat,
            note: `${feed.length} daily feed records`,
            positive: true,
          },
        ].map((s) => (
          <div key={s.label} className="panel stat">
            <div className="flex justify-between items-center">
              <p className="stat-label">{s.label}</p>
              <span className="stat-icon">
                <s.icon size={18} />
              </span>
            </div>
            <p className="stat-value">{s.value}</p>
            <p
              className={`text-[10px] flex gap-1 items-center ${s.positive ? "text-success" : "muted"}`}
            >
              {s.positive && <ArrowUpRight size={12} />} {s.note}
            </p>
          </div>
        ))}
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Feed consumption</h2>
              <p className="tiny muted mt-1.5">
                Daily feed usage across all your ponds
              </p>
            </div>
            <span className="pill neutral">
              <Clock3 size={11} />
              Last 7 days
            </span>
          </div>
          <div className="px-5 pt-5">
            <div className="flex justify-between mb-4">
              <p className="text-xl font-semibold">
                {feed
                  .reduce((n, x) => n + sumFeed(x.quantities), 0)
                  .toLocaleString()}{" "}
                <span className="text-xs font-normal muted">kg total</span>
              </p>
              <span className="chart-legend items-center">
                <span className="text-primary">●</span>Feed used (kg)
              </span>
            </div>
            <div className="h-[213px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={data}
                  margin={{ top: 10, right: 10, left: -27, bottom: 0 }}
                >
                  <CartesianGrid
                    stroke="var(--border)"
                    vertical={false}
                    strokeDasharray="3 4"
                  />
                  <XAxis
                    dataKey="day"
                    tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                    dy={8}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--card)",
                      borderColor: "var(--border)",
                      borderRadius: 6,
                      fontSize: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="feed"
                    stroke="var(--primary)"
                    strokeWidth={2.5}
                    fill="var(--accent)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <h2>Today’s activity</h2>
            <span className="pill positive">Live overview</span>
          </div>
          <div className="px-6 py-2">
            {[
              {
                label: "Feed entries",
                value: feed.length,
                icon: Wheat,
                color: "text-primary",
              },
              {
                label: "Tray observations",
                value: tray.length,
                icon: ClipboardList,
                color: "text-success",
              },
              {
                label: "Sampling records",
                value: sampling.length,
                icon: FlaskConical,
                color: "text-warning",
              },
            ].map((x) => (
              <div
                key={x.label}
                className="flex justify-between items-center py-5 border-b last:border-0"
              >
                <div className="flex items-center gap-3">
                  <span className={`stat-icon ${x.color}`}>
                    <x.icon size={17} />
                  </span>
                  <span className="text-xs">{x.label}</span>
                </div>
                <span className="font-semibold text-xl">
                  {x.value}
                  <span className="text-[10px] muted font-normal block text-right mt-1">
                    records
                  </span>
                </span>
              </div>
            ))}
          </div>
          <div className="border-t px-6 py-3">
            <Link
              to="/reports"
              className="text-primary text-[11px] flex justify-between"
            >
              View all records
              <ArrowRight size={14} />
            </Link>
          </div>
        </section>
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Farmer overview</h2>
              <p className="tiny muted mt-1.5">
                Your growing network of aquaculture farmers
              </p>
            </div>
            <Link
              to="/farmers"
              className="text-primary text-[11px] flex gap-1 items-center"
            >
              View all
              <ArrowRight size={13} />
            </Link>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Farmer</th>
                  <th>Farms / Ponds</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const safePage = farmers.length
                    ? Math.min(
                        page,
                        Math.max(0, Math.ceil(farmers.length / pageSize) - 1),
                      )
                    : 0;
                  return farmers.slice(
                    safePage * pageSize,
                    safePage * pageSize + pageSize,
                  );
                })().map((f) => (
                  <tr key={f.id}>
                    <td>
                      <Link
                        to="/farmers/$farmerId"
                        params={{ farmerId: f.id }}
                        className="flex items-center gap-3"
                      >
                        <span className="flex gap-3 items-center">
                          <span className="avatar">{initials(f.name)}</span>
                          <span>
                            <strong className="block font-medium">
                              {f.name}
                            </strong>
                            <span className="block tiny muted mt-1">
                              {f.farms[0]?.location}
                            </span>
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td>
                      {f.farms.length} farms{" "}
                      <span className="muted mx-1">/</span>{" "}
                      {f.farms.flatMap((x) => x.ponds).length} ponds
                    </td>
                    <td>
                      <Status active={f.active} />
                    </td>
                    <td>
                      <Button asChild variant="ghost" size="icon">
                        <Link
                          to="/farmers/$farmerId"
                          params={{ farmerId: f.id }}
                          aria-label={`View ${f.name}`}
                        >
                          <ArrowUpRight />
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!farmers.length && <div className="empty">No farmers yet.</div>}
          </div>
          <TablePagination
            total={farmers.length}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            label="farmers"
          />
        </section>
        <section className="panel">
          <div className="panel-heading">
            <h2>Stock overview</h2>
            <Link to="/inventory" className="text-primary tiny">
              View inventory
            </Link>
          </div>
          <div className="px-6 py-1">
            {products.slice(0, 3).map((p) => (
              <div key={p.id} className="stock-row">
                <div className="flex justify-between items-start gap-3">
                  <div>
                    <p className="text-xs font-medium">{p.name}</p>
                    <p className="tiny muted mt-1">{p.code}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold">
                      {p.stock.toLocaleString()}{" "}
                      <span className="font-normal muted">{p.unit}</span>
                    </p>
                    {p.stock < p.lowStock && (
                      <span className="text-warning text-[9px]">Low stock</span>
                    )}
                  </div>
                </div>
                <div className="stock-bar">
                  <progress max={3000} value={p.stock} />
                </div>
              </div>
            ))}
          </div>
          <div className="px-6 py-3 border-t text-[10px] text-warning flex items-center gap-2">
            <Package size={13} />
            {products.filter((p) => p.stock < p.lowStock).length} products need
            restocking
          </div>
        </section>
      </div>
      <section className="panel">
        <div className="panel-heading">
          <h2>Recent farmer activity</h2>
          <Link to="/reports" className="text-primary tiny">
            View all activity →
          </Link>
        </div>
        <div className="grid md:grid-cols-3 px-6 gap-7">
          {feed.slice(0, 3).map((r) => {
            const f = farmers.find((x) => x.id === r.farmerId);
            return (
              <div key={r.id} className="activity-item">
                <span className="stat-icon">
                  <Wheat size={16} />
                </span>
                <div>
                  <p>
                    <strong className="font-medium">{f?.name}</strong> added a
                    feed record
                  </p>
                  <p className="muted tiny">
                    {sumFeed(r.quantities)} kg · {f?.farms[0]?.name}
                  </p>
                  <p className="muted text-[9px] mt-1">{r.date}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </AdminLayout>
  );
}
