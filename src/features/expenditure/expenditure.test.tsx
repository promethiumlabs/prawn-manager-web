import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expenditureApi } from "./api";
import { CategoryManager } from "./category-manager";
import { ExpenseForm } from "./expense-form";
import { ExpenseFilters } from "./filters";
import { DeleteExpense, ExpenseHistory } from "./history";
import { SummaryCards } from "./overview";
import { defaultFilters, type Expense, type Summary } from "./types";

vi.mock("./api", () => ({
  expenditureApi: {
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    suggestions: vi.fn(),
    categories: vi.fn(),
    updateCategory: vi.fn(),
    createCategory: vi.fn(),
  },
}));

const tenantId = "test-tenant";
const category = {
  id: "feed-id",
  name: "Feed",
  isActive: true,
  systemKey: null,
};
const expense: Expense = {
  id: "expense-id",
  category,
  expenseDate: "2026-03-01",
  title: "Feed Purchase",
  amount: "1250.10",
  paymentMethod: "UPI",
  paidTo: "Sri Balaji Traders",
  referenceNumber: "REF-001",
  notes: "Test notes",
};

function show(component: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{component}</QueryClientProvider>,
  );
}

function form(mode: "add" | "edit" | "duplicate" = "add", onClose = vi.fn()) {
  return show(
    <ExpenseForm
      tenantId={tenantId}
      editor={mode === "add" ? { mode } : { mode, expense }}
      onClose={onClose}
    />,
  );
}

function field(name: string) {
  return screen.getByRole("combobox", { name });
}

async function chooseFeed() {
  const input = field("Category");
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: "Fee" } });
  await screen.findByRole("option", { name: "Feed" });
  fireEvent.keyDown(input, { key: "ArrowDown" });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(input).toHaveValue("Feed");
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(expenditureApi.suggestions).mockImplementation(async (kind) => ({
    data:
      kind === "category"
        ? [{ id: category.id, label: category.name }]
        : kind === "title"
          ? [{ label: expense.title }]
          : [{ label: expense.paidTo! }],
    canCreate: false,
  }));
  vi.mocked(expenditureApi.create).mockResolvedValue(expense);
  vi.mocked(expenditureApi.update).mockResolvedValue(expense);
  vi.mocked(expenditureApi.createCategory).mockResolvedValue({
    ...category,
    expenseCount: 0,
  });
});

describe("expense entry", () => {
  it("validates required fields and amount before calling the API", () => {
    form();
    fireEvent.change(screen.getByLabelText("Amount (₹)"), {
      target: { value: "0" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Enter an expense name.")).toBeVisible();
    expect(screen.getByText("Select or create a category.")).toBeVisible();
    expect(screen.getByText(/Enter a positive amount/)).toBeVisible();
    expect(expenditureApi.create).not.toHaveBeenCalled();
  });

  it("supports keyboard suggestions and saves, clearing fields for another expense", async () => {
    form();
    const title = field("Expense name");
    fireEvent.focus(title);
    fireEvent.change(title, { target: { value: "Fee" } });
    await screen.findByRole("option", { name: "Feed Purchase" });
    fireEvent.keyDown(title, { key: "ArrowDown" });
    fireEvent.keyDown(title, { key: "Enter" });
    expect(title).toHaveValue("Feed Purchase");
    expect(screen.getByLabelText("Amount (₹)")).toHaveValue("");
    await chooseFeed();
    const payee = field("Paid to");
    fireEvent.focus(payee);
    fireEvent.change(payee, { target: { value: "Sri" } });
    await screen.findByRole("option", { name: "Sri Balaji Traders" });
    fireEvent.keyDown(payee, { key: "Escape" });
    expect(payee).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("dialog")).toBeVisible();
    fireEvent.change(screen.getByLabelText("Amount (₹)"), {
      target: { value: "10.20" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save & Add Another" }));
    await waitFor(() => expect(title).toHaveValue(""));
    expect(expenditureApi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Feed Purchase",
        categoryId: category.id,
        amount: "10.20",
        paidTo: "Sri",
      }),
    );
  });

  it("creates and selects a category from within the form", async () => {
    vi.mocked(expenditureApi.suggestions).mockResolvedValue({
      data: [],
      canCreate: true,
    });
    vi.mocked(expenditureApi.createCategory).mockResolvedValue({
      ...category,
      name: "Custom",
      expenseCount: 0,
    });
    form();
    fireEvent.focus(field("Category"));
    fireEvent.change(field("Category"), { target: { value: "Custom" } });
    fireEvent.click(
      await screen.findByRole("option", { name: '+ Create "Custom"' }),
    );
    await waitFor(() =>
      expect(expenditureApi.createCategory).toHaveBeenCalledWith("Custom"),
    );
    expect(field("Category")).toHaveAttribute("aria-expanded", "false");
    expect(field("Category")).toHaveValue("Custom");
    expect(screen.getByRole("dialog")).toBeVisible();
  });

  it("offers a previous title's category without overwriting a selected category or amount", async () => {
    const suggested = {
      id: "direct-id",
      name: "Direct Expenses",
      isActive: true,
      systemKey: "DIRECT_EXPENSES",
    } as const;
    vi.mocked(expenditureApi.suggestions).mockImplementation(async (kind) => ({
      data:
        kind === "title"
          ? [{ label: expense.title, category: suggested }]
          : [{ id: category.id, label: category.name }],
      canCreate: false,
    }));
    form();
    fireEvent.change(field("Expense name"), { target: { value: "Fee" } });
    fireEvent.click(await screen.findByRole("option", { name: expense.title }));
    expect(
      await screen.findByRole("button", { name: "Use Direct Expenses" }),
    ).toBeVisible();
    expect(field("Category")).toHaveValue("");
    fireEvent.click(
      screen.getByRole("button", { name: "Use Direct Expenses" }),
    );
    expect(field("Category")).toHaveValue("Direct Expenses");
    await chooseFeed();
    fireEvent.change(screen.getByLabelText("Amount (₹)"), {
      target: { value: "15.20" },
    });
    fireEvent.change(field("Expense name"), { target: { value: "Fee" } });
    fireEvent.click(await screen.findByRole("option", { name: expense.title }));
    expect(
      screen.queryByRole("button", { name: "Use Direct Expenses" }),
    ).toBeNull();
    expect(field("Category")).toHaveValue("Feed");
    expect(screen.getByLabelText("Amount (₹)")).toHaveValue("15.20");
  });

  it("populates an edit, keeps entered values on API error and retries", async () => {
    const onClose = vi.fn();
    vi.mocked(expenditureApi.update).mockRejectedValueOnce(
      new Error("Workspace is unavailable"),
    );
    form("edit", onClose);
    expect(field("Expense name")).toHaveValue(expense.title);
    expect(field("Category")).toHaveValue("Feed");
    fireEvent.change(screen.getByLabelText("Amount (₹)"), {
      target: { value: "45.25" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Workspace is unavailable",
    );
    expect(screen.getByLabelText("Amount (₹)")).toHaveValue("45.25");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(expenditureApi.update).toHaveBeenCalledWith(
      expense.id,
      expect.objectContaining({ amount: "45.25" }),
    );
  });

  it("opens a duplicate for review without saving it", () => {
    form("duplicate");
    expect(field("Expense name")).toHaveValue(expense.title);
    expect(screen.getByLabelText("Expense date")).not.toHaveValue(
      expense.expenseDate,
    );
    expect(expenditureApi.create).not.toHaveBeenCalled();
  });
});

describe("expenditure dashboard controls", () => {
  it("shows a system label and management actions exclusively for custom categories", async () => {
    vi.mocked(expenditureApi.categories).mockResolvedValue({
      data: [
        {
          id: "direct",
          name: "Direct Expenses",
          isActive: true,
          systemKey: "DIRECT_EXPENSES",
          expenseCount: 0,
        },
        { ...category, expenseCount: 1 },
      ],
    });
    show(<CategoryManager tenantId={tenantId} onClose={vi.fn()} />);
    const systemRow = await screen.findByRole("row", {
      name: /Direct Expenses/,
    });
    expect(within(systemRow).getByText("System Default")).toBeVisible();
    expect(within(systemRow).queryByRole("button")).toBeNull();
    expect(screen.getByRole("button", { name: "Rename Feed" })).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Deactivate Feed" }),
    ).toBeVisible();
  });
  it("waits for explicit delete confirmation", async () => {
    vi.mocked(expenditureApi.delete).mockResolvedValue(null);
    const onClose = vi.fn();
    show(
      <DeleteExpense tenantId={tenantId} expense={expense} onClose={onClose} />,
    );
    expect(screen.getByRole("alertdialog")).toBeVisible();
    expect(expenditureApi.delete).not.toHaveBeenCalled();
    fireEvent.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: "Delete expense",
      }),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(expenditureApi.delete).toHaveBeenCalledWith(expense.id);
  });

  it("applies selected filters and validates custom dates before applying", () => {
    const onChange = vi.fn();
    const onReset = vi.fn();
    show(
      <ExpenseFilters
        filters={defaultFilters}
        search=""
        categories={[{ ...category, expenseCount: 1 }]}
        onChange={onChange}
        onSearch={vi.fn()}
        onReset={onReset}
      />,
    );
    fireEvent.change(screen.getByLabelText("Filter by category"), {
      target: { value: category.id },
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ categoryId: category.id }),
    );
    fireEvent.change(screen.getByLabelText("Filter by payment method"), {
      target: { value: "UPI" },
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ paymentMethod: "UPI" }),
    );
    fireEvent.change(screen.getByLabelText("Date range"), {
      target: { value: "custom" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply dates" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Choose a valid start and end date.",
    );
    const now = new Date();
    const month =
      now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
    fireEvent.click(screen.getByRole("button", { name: "From date" }));
    fireEvent.click(screen.getByRole("button", { name: "1" }));
    fireEvent.click(screen.getByRole("button", { name: "To date" }));
    fireEvent.click(screen.getByRole("button", { name: "7" }));
    fireEvent.click(screen.getByRole("button", { name: "Apply dates" }));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        range: "custom",
        from: month + "-01",
        to: month + "-07",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Clear all filters" }));
    expect(onReset).toHaveBeenCalledOnce();
  });

  it("renders loading and empty states and exact INR summary values", () => {
    const props = {
      sorting: { sort: "date", direction: "desc" } as const,
      onSort: vi.fn(),
      onPage: vi.fn(),
      onPageSize: vi.fn(),
      onAction: vi.fn(),
    };
    const { rerender } = show(<ExpenseHistory {...props} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading expenses");
    rerender(<ExpenseHistory {...props} loading={false} />);
    expect(screen.getByText("No expenses match these filters.")).toBeVisible();
    const zero = { period: null, total: "0.00" };
    const summary: Summary = {
      today: zero,
      yesterday: zero,
      thisWeek: zero,
      thisMonth: zero,
      selected: { ...zero, total: "1234567.10", count: 42 },
      comparison: null,
    };
    rerender(<SummaryCards summary={summary} />);
    expect(screen.getByText("₹12,34,567.10")).toBeVisible();
    expect(screen.getByText("42")).toBeVisible();
  });
});
