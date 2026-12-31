import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TablePagination } from "@/features/farm/shared";
import { currency, errorMessage, formatDate, formatPayment } from "./format";
import { useExpenseActions } from "./queries";
import type { Expense, ExpenseList, Sort } from "./types";

type Action = "view" | "edit" | "duplicate" | "delete";

export function ExpenseHistory({
  records,
  loading,
  sorting,
  onSort,
  onPage,
  onPageSize,
  onAction,
}: {
  records?: ExpenseList | undefined;
  loading: boolean;
  sorting: Sort;
  onSort: (sort: Sort) => void;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
  onAction: (action: Action, row: Expense) => void;
}) {
  function sortHeader(key: Sort["sort"], label: string) {
    const selected = sorting.sort === key;
    const Icon = !selected
      ? ArrowUpDown
      : sorting.direction === "asc"
        ? ArrowUp
        : ArrowDown;
    return (
      <th
        scope="col"
        aria-sort={
          selected
            ? sorting.direction === "asc"
              ? "ascending"
              : "descending"
            : undefined
        }
      >
        <button
          type="button"
          className="inline-flex items-center gap-1 font-semibold"
          onClick={() =>
            onSort({
              sort: key,
              direction:
                selected && sorting.direction === "desc" ? "asc" : "desc",
            })
          }
        >
          {label}
          <Icon size={12} aria-hidden="true" />
        </button>
      </th>
    );
  }
  if (loading)
    return (
      <p className="empty" role="status">
        Loading expenses…
      </p>
    );
  if (!records?.count)
    return <p className="empty">No expenses match these filters.</p>;
  return (
    <>
      <div
        className="table-wrap"
        role="region"
        aria-label="Expense transactions"
        tabIndex={0}
      >
        <table>
          <thead>
            <tr>
              {sortHeader("date", "Expense date")}
              <th scope="col">Expense name</th>
              <th scope="col">Category</th>
              {sortHeader("amount", "Amount")}
              <th scope="col">Payment method</th>
              <th scope="col">Paid to</th>
              <th scope="col">Reference number</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {records.data.map((row) => (
              <tr key={row.id}>
                <td className="whitespace-nowrap">
                  {formatDate(row.expenseDate)}
                </td>
                <td className="min-w-32 max-w-64 break-words">
                  <button
                    type="button"
                    className="text-left font-medium text-primary hover:underline"
                    onClick={() => onAction("view", row)}
                  >
                    {row.title}
                  </button>
                </td>
                <td>{row.category.name}</td>
                <td className="whitespace-nowrap font-medium tabular-nums">
                  {currency(row.amount)}
                </td>
                <td>{formatPayment(row.paymentMethod)}</td>
                <td>{row.paidTo || "—"}</td>
                <td>{row.referenceNumber || "—"}</td>
                <td>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={"Actions for " + row.title}
                      >
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => onAction("view", row)}>
                        View
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => onAction("edit", row)}>
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => onAction("duplicate", row)}
                      >
                        Duplicate
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="text-destructive"
                        onSelect={() => onAction("delete", row)}
                      >
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <TablePagination
        total={records.count}
        page={records.page - 1}
        pageSize={records.pageSize}
        onPageChange={(page) => onPage(page + 1)}
        onPageSizeChange={onPageSize}
        label="expenses"
      />
    </>
  );
}

export function ExpenseDetails({
  expense,
  onClose,
}: {
  expense: Expense;
  onClose: () => void;
}) {
  const fields = [
    ["Expense date", formatDate(expense.expenseDate)],
    ["Category", expense.category.name],
    ["Amount", currency(expense.amount)],
    ["Payment method", formatPayment(expense.paymentMethod)],
    ["Paid to", expense.paidTo],
    ["Reference number", expense.referenceNumber],
  ] as const;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="break-words">{expense.title}</DialogTitle>
          <DialogDescription>Expense details</DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-2 gap-4 text-sm">
          {fields.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="muted text-xs">{label}</dt>
              <dd className="break-words">{value || "—"}</dd>
            </div>
          ))}
          <div className="col-span-2 min-w-0">
            <dt className="muted text-xs">Notes</dt>
            <dd className="whitespace-pre-wrap break-words">
              {expense.notes || "—"}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteExpense({
  tenantId,
  expense,
  onClose,
}: {
  tenantId: string;
  expense: Expense;
  onClose: () => void;
}) {
  const { remove } = useExpenseActions(tenantId);
  const locked = useRef(false);
  const [error, setError] = useState("");
  async function confirm() {
    if (locked.current) return;
    locked.current = true;
    setError("");
    try {
      await remove.mutateAsync(expense.id);
      toast.success("Expense deleted");
      onClose();
    } catch (cause) {
      setError(errorMessage(cause));
      toast.error(errorMessage(cause));
    } finally {
      locked.current = false;
    }
  }
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !locked.current) onClose();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete expense?</AlertDialogTitle>
          <AlertDialogDescription>
            {expense.title} ({currency(expense.amount)}) will be removed from
            your expenditure history and totals.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending}>
            Cancel
          </AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={() => void confirm()}
            disabled={remove.isPending}
          >
            {remove.isPending ? "Deleting…" : "Delete expense"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
