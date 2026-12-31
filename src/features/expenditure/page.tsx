import { useRef, useState } from "react";
import { Download, Plus, Printer, Tags } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AdminLayout } from "@/features/farm/layout";
import { useFarm } from "@/features/farm/provider";
import { PageTop } from "@/features/farm/shared";
import { expenditureApi } from "./api";
import { CategoryManager } from "./category-manager";
import { downloadCsv, renderReport } from "./export";
import { ExpenseForm, type Editor } from "./expense-form";
import { ExpenseFilters } from "./filters";
import { currency, errorMessage, formatPeriod } from "./format";
import { DeleteExpense, ExpenseDetails, ExpenseHistory } from "./history";
import { AnalyticsPanel, LoadError, SummaryCards } from "./overview";
import {
  useAnalytics,
  useCategories,
  useDebounced,
  useExpenses,
  useSummary,
} from "./queries";
import {
  defaultFilters,
  rangeLabels,
  type Expense,
  type Filters,
  type Sort,
} from "./types";

type DialogState =
  | Editor
  | { mode: "view" | "delete"; expense: Expense }
  | { mode: "categories" };
const defaultSort: Sort = { sort: "date", direction: "desc" };

export function ExpenditurePage() {
  const { actor } = useFarm();
  return (
    <AdminLayout>
      {actor?.role === "MASTER" && (
        <ExpenditureWorkspace
          key={actor.tenantId + ":" + actor.id}
          tenantId={actor.tenantId}
        />
      )}
      {actor?.role === "SUPER_ADMIN" && (
        <p className="empty">
          Expenditure Tracker is available in client workspaces.
        </p>
      )}
    </AdminLayout>
  );
}

export function ExpenditureWorkspace({ tenantId }: { tenantId: string }) {
  const [filters, setFilters] = useState(defaultFilters);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [sort, setSort] = useState(defaultSort);
  const [dialog, setDialog] = useState<DialogState>();
  const [exporting, setExporting] = useState(false);
  const exportLock = useRef(false);
  const q = useDebounced(search.trim());
  const active = { ...filters, q };
  const summary = useSummary(tenantId, active);
  const analytics = useAnalytics(tenantId, active);
  const expenses = useExpenses(tenantId, {
    ...active,
    ...sort,
    page,
    pageSize,
  });
  const categories = useCategories(tenantId);
  const selectedPeriod = summary.data
    ? formatPeriod(summary.data.selected.period)
    : rangeLabels[filters.range];

  function close() {
    setDialog(undefined);
  }

  function filter(next: Filters) {
    setFilters(next);
    setPage(1);
  }

  function reset() {
    filter({ range: "all" });
    setSearch("");
    setSort(defaultSort);
  }

  async function runExport(format: "csv" | "report") {
    if (exportLock.current) return;
    // Open during the click so browsers allow the report tab.
    const printWindow =
      format === "report" ? window.open("about:blank", "_blank") : null;
    if (format === "report" && !printWindow) {
      toast.error("Allow pop-ups for this site to open the report.");
      return;
    }
    if (printWindow) {
      printWindow.opener = null;
      printWindow.document.title = "Expenditure report";
      printWindow.document.body.textContent = "Loading expenditure report…";
    }
    exportLock.current = true;
    setExporting(true);
    try {
      if (printWindow)
        renderReport(
          printWindow,
          await expenditureApi.report({ ...active, ...sort }),
        );
      else downloadCsv(await expenditureApi.csv({ ...active, ...sort }));
    } catch (error) {
      printWindow?.close();
      toast.error(errorMessage(error));
    } finally {
      exportLock.current = false;
      setExporting(false);
    }
  }

  return (
    <>
      <PageTop
        title="Expenditure Tracker"
        subtitle="Record expenses and review spending across your workspace."
      >
        <Button
          variant="outline"
          onClick={() => setDialog({ mode: "categories" })}
        >
          <Tags />
          Manage Categories
        </Button>
        <Button onClick={() => setDialog({ mode: "add" })}>
          <Plus />
          Add Expense
        </Button>
      </PageTop>
      <ExpenseFilters
        filters={filters}
        search={search}
        categories={categories.data?.data ?? []}
        onChange={filter}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        onReset={reset}
      />
      {categories.isError && (
        <LoadError
          error={categories.error}
          onRetry={() => void categories.refetch()}
        />
      )}
      {summary.isError ? (
        <LoadError
          error={summary.error}
          onRetry={() => void summary.refetch()}
        />
      ) : (
        <SummaryCards summary={summary.data} />
      )}
      <section className="panel mb-5" aria-label="Expense history">
        <div className="panel-heading flex-wrap gap-3">
          <div>
            <h2>Expense history</h2>
            <p className="tiny muted">
              {selectedPeriod}
              {expenses.data &&
                " · Filtered total " + currency(expenses.data.total)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={exporting || q !== search.trim()}
              onClick={() => void runExport("csv")}
            >
              <Download />
              Export CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={exporting || q !== search.trim()}
              onClick={() => void runExport("report")}
            >
              <Printer />
              Print report
            </Button>
          </div>
        </div>
        {expenses.isError ? (
          <LoadError
            error={expenses.error}
            onRetry={() => void expenses.refetch()}
          />
        ) : (
          <ExpenseHistory
            records={expenses.data}
            loading={expenses.isPending}
            sorting={sort}
            onSort={(next) => {
              setSort(next);
              setPage(1);
            }}
            onPage={setPage}
            onPageSize={setPageSize}
            onAction={(mode, expense) => setDialog({ mode, expense })}
          />
        )}
      </section>
      {analytics.isError && (
        <LoadError
          error={analytics.error}
          onRetry={() => void analytics.refetch()}
        />
      )}
      {analytics.isPending && (
        <p className="panel empty" role="status">
          Loading expenditure analytics…
        </p>
      )}
      {analytics.data && (
        <AnalyticsPanel
          analytics={analytics.data}
          comparison={summary.data?.comparison ?? null}
        />
      )}
      {dialog?.mode === "categories" && (
        <CategoryManager tenantId={tenantId} onClose={close} />
      )}
      {dialog?.mode === "view" && (
        <ExpenseDetails expense={dialog.expense} onClose={close} />
      )}
      {dialog?.mode === "delete" && (
        <DeleteExpense
          tenantId={tenantId}
          expense={dialog.expense}
          onClose={close}
        />
      )}
      {(dialog?.mode === "add" ||
        dialog?.mode === "edit" ||
        dialog?.mode === "duplicate") && (
        <ExpenseForm tenantId={tenantId} editor={dialog} onClose={close} />
      )}
    </>
  );
}
