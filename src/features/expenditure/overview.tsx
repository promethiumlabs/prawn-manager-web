import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CalendarDays, ListChecks, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  currency,
  errorMessage,
  formatDate,
  formatPayment,
  formatPeriod,
} from "./format";
import type { Analytics, Summary } from "./types";

export function LoadError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <div className="empty text-destructive" role="alert">
      <p>{errorMessage(error)}</p>
      <Button variant="outline" size="sm" className="mt-2" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

export function SummaryCards({ summary }: { summary?: Summary | undefined }) {
  const cards =
    summary &&
    [
      { label: "Today", ...summary.today, icon: CalendarDays },
      { label: "Yesterday", ...summary.yesterday, icon: CalendarDays },
      { label: "This Week", ...summary.thisWeek, icon: CalendarDays },
      { label: "This Month", ...summary.thisMonth, icon: CalendarDays },
      {
        label: "Selected expenditure",
        period: summary.selected.period,
        total: summary.selected.total,
        icon: Wallet,
      },
      {
        label: "Selected transactions",
        ...summary.selected,
        icon: ListChecks,
        count: summary.selected.count,
      },
    ].map((card) => ({ count: undefined as number | undefined, ...card }));
  return (
    <div
      className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6"
      aria-label="Expenditure summary"
    >
      {cards
        ? cards.map(({ label, period, total, icon: Icon, count }) => (
            <div key={label} className="panel stat min-w-0">
              <div className="flex items-center justify-between gap-1">
                <p className="stat-label">{label}</p>
                <Icon
                  size={15}
                  className="shrink-0 text-primary"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-1 break-words text-lg font-semibold tabular-nums">
                {count === undefined
                  ? currency(total)
                  : count.toLocaleString("en-IN")}
              </p>
              <p className="tiny muted mt-1">{formatPeriod(period)}</p>
            </div>
          ))
        : Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-24" />
          ))}
    </div>
  );
}

export function AnalyticsPanel({
  analytics,
  comparison,
}: {
  analytics: Analytics;
  comparison: Summary["comparison"];
}) {
  const data = analytics.trend.map((point) => ({
    ...point,
    plotAmount: Number(point.total),
  }));
  const peak = new Set(
    analytics.highestCategories.map((category) => category.id),
  );

  return (
    <section className="panel mb-5" aria-label="Expenditure analytics">
      <div className="panel-heading">
        <div>
          <h2>Expenditure analytics</h2>
          <p className="tiny muted">{formatPeriod(analytics.period)}</p>
        </div>
      </div>
      {data.length === 0 ? (
        <p className="empty">No expenditure for these filters.</p>
      ) : (
        <div className="panel-body grid gap-5 xl:grid-cols-2">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold">Expenditure trend</h3>
            <p className="tiny muted">
              {
                {
                  day: "Daily totals",
                  week: "Weekly totals",
                  month: "Monthly totals",
                }[analytics.grain]
              }
            </p>
            {comparison && (
              <p className="tiny muted mt-1">
                {comparison.percentChange !== null
                  ? (Number(comparison.percentChange) > 0 ? "+" : "") +
                    comparison.percentChange +
                    "%"
                  : Number(analytics.total) > 0
                    ? "No expenditure in the preceding period"
                    : "No change"}
                {" · "}
                {formatPeriod(comparison.period)} ({currency(comparison.total)})
              </p>
            )}
            <div className="mt-3 h-[220px] min-w-0">
              <ResponsiveContainer>
                <AreaChart
                  data={data}
                  margin={{ top: 6, right: 14, left: 8, bottom: 0 }}
                >
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(date: string) => formatDate(date)}
                    tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                    minTickGap={30}
                  />
                  <YAxis
                    width={55}
                    tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                    tickFormatter={(value: number) =>
                      "₹" +
                      new Intl.NumberFormat("en-IN", {
                        notation: "compact",
                      }).format(value)
                    }
                  />
                  <Tooltip
                    labelFormatter={(date: string) => formatDate(date)}
                    content={({ active, payload }) => {
                      const point = payload?.[0]?.payload as
                        Analytics["trend"][number] | undefined;
                      return active && point ? (
                        <div className="rounded border bg-popover px-3 py-2 text-xs shadow">
                          <p>{formatDate(point.date)}</p>
                          <strong>{currency(point.total)}</strong>
                        </div>
                      ) : null;
                    }}
                  />
                  <Area
                    type="linear"
                    dataKey="plotAmount"
                    stroke="var(--primary)"
                    fill="var(--primary)"
                    fillOpacity={0.12}
                    dot={data.length === 1}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="min-w-0 space-y-4">
            <div>
              <h3 className="text-sm font-semibold">Category breakdown</h3>
              <p className="tiny muted mb-2">
                Highest expenditure categories are highlighted.
              </p>
              <ul className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {analytics.categories.map((category) => (
                  <li key={category.id}>
                    <div className="flex justify-between gap-2 text-xs">
                      <span
                        className={
                          "break-words " +
                          (peak.has(category.id) ? "font-semibold" : "")
                        }
                      >
                        {category.name}
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {currency(category.total)} · {category.percentage}%
                      </span>
                    </div>
                    <div
                      className="mt-1 h-1 overflow-hidden rounded bg-muted"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full rounded bg-primary"
                        style={{ width: category.percentage + "%" }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-1 text-sm font-semibold">
                Payment method breakdown
              </h3>
              <ul className="divide-y">
                {analytics.paymentMethods.map(({ method, total }) => (
                  <li
                    key={method ?? "unspecified"}
                    className="flex justify-between gap-2 py-1 text-xs"
                  >
                    <span>{formatPayment(method)}</span>
                    <span className="tabular-nums">{currency(total)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
