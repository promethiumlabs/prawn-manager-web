import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StylizedDatePicker } from "@/features/farm/shared";
import {
  paymentLabels,
  rangeLabels,
  type Category,
  type Filters,
} from "./types";

export function ExpenseFilters({
  filters,
  search,
  categories,
  onChange,
  onSearch,
  onReset,
}: {
  filters: Filters;
  search: string;
  categories: Category[];
  onChange: (filters: Filters) => void;
  onSearch: (value: string) => void;
  onReset: () => void;
}) {
  const [custom, setCustom] = useState(filters.range === "custom");
  const [from, setFrom] = useState(filters.from ?? "");
  const [to, setTo] = useState(filters.to ?? "");
  const [error, setError] = useState("");
  function apply(event: FormEvent) {
    event.preventDefault();
    if (!from || !to || from > to) {
      setError("Choose a valid start and end date.");
      return;
    }
    setError("");
    onChange({ ...filters, range: "custom", from, to });
  }

  return (
    <section className="panel mb-5" aria-label="Expenditure filters">
      <div className="panel-body space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="field">
            <Label htmlFor="expense-range">Date range</Label>
            <select
              id="expense-range"
              value={custom ? "custom" : filters.range}
              onChange={(event) => {
                const range = event.target.value as Filters["range"];
                setCustom(range === "custom");
                setError("");
                if (range !== "custom")
                  onChange({
                    ...filters,
                    range,
                    from: undefined,
                    to: undefined,
                  });
              }}
            >
              {Object.entries(rangeLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <Label htmlFor="expense-search">Search expenses</Label>
            <Input
              id="expense-search"
              value={search}
              placeholder="Name, paid to or reference"
              maxLength={128}
              onChange={(event) => onSearch(event.target.value)}
            />
          </div>
          <div className="field">
            <Label htmlFor="expense-category-filter">Filter by category</Label>
            <select
              id="expense-category-filter"
              value={filters.categoryId ?? ""}
              onChange={(event) =>
                onChange({
                  ...filters,
                  categoryId: event.target.value || undefined,
                })
              }
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                  {!category.isActive && " (inactive)"}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <Label htmlFor="expense-method-filter">
              Filter by payment method
            </Label>
            <select
              id="expense-method-filter"
              value={filters.paymentMethod ?? ""}
              onChange={(event) =>
                onChange({
                  ...filters,
                  paymentMethod: (event.target.value ||
                    undefined) as Filters["paymentMethod"],
                })
              }
            >
              <option value="">All payment methods</option>
              <option value="UNSPECIFIED">Unspecified</option>
              {Object.entries(paymentLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          {custom ? (
            <form
              onSubmit={apply}
              className="flex w-full flex-wrap items-end gap-2 sm:w-auto"
            >
              <div className="field w-full sm:w-44">
                <Label htmlFor="expense-from">From</Label>
                <StylizedDatePicker
                  id="expense-from"
                  ariaLabel="From date"
                  value={from}
                  onChange={setFrom}
                />
              </div>
              <div className="field w-full sm:w-44">
                <Label htmlFor="expense-to">To</Label>
                <StylizedDatePicker
                  id="expense-to"
                  ariaLabel="To date"
                  value={to}
                  onChange={setTo}
                />
              </div>
              <Button type="submit" variant="outline">
                Apply dates
              </Button>
            </form>
          ) : (
            <span />
          )}
          <Button
            variant="ghost"
            onClick={() => {
              setCustom(false);
              setFrom("");
              setTo("");
              setError("");
              onReset();
            }}
          >
            Clear all filters
          </Button>
        </div>
        {custom && filters.range !== "custom" && (
          <p className="tiny muted">
            Showing {rangeLabels[filters.range]} until you apply the custom
            dates.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
