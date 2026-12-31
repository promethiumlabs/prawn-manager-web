export const rangeLabels = {
  today: "Today",
  yesterday: "Yesterday",
  thisWeek: "This Week",
  lastWeek: "Last Week",
  thisMonth: "This Month",
  lastMonth: "Last Month",
  thisYear: "This Year",
  all: "All Time",
  custom: "Custom Date Range",
} as const;
export const paymentLabels = {
  CASH: "Cash",
  UPI: "UPI",
  BANK_TRANSFER: "Bank Transfer",
  CARD: "Card",
  CHEQUE: "Cheque",
  OTHER: "Other",
} as const;

export type PaymentMethod = keyof typeof paymentLabels;
export type Period = { from: string; to: string } | null;
export type Filters = {
  range: keyof typeof rangeLabels;
  from?: string | undefined;
  to?: string | undefined;
  q?: string | undefined;
  categoryId?: string | undefined;
  paymentMethod?: PaymentMethod | "UNSPECIFIED" | undefined;
};
export const defaultFilters: Filters = { range: "thisMonth" };
export type Sort = { sort: "date" | "amount"; direction: "asc" | "desc" };
export type SystemCategoryKey =
  | "DIRECT_EXPENSES"
  | "INDIRECT_EXPENSES"
  | "CAPITAL_EXPENSES"
  | "FINANCIAL_EXPENSES"
  | "OTHER_EXPENSES";
export type CategoryRef = {
  id: string;
  name: string;
  isActive: boolean;
  systemKey: SystemCategoryKey | null;
};
export type Category = CategoryRef & { expenseCount: number };
export type Expense = {
  id: string;
  category: CategoryRef;
  expenseDate: string;
  title: string;
  amount: string;
  paymentMethod: PaymentMethod | null;
  paidTo: string | null;
  referenceNumber: string | null;
  notes: string | null;
};
export type ExpenseInput = Omit<Expense, "id" | "category"> & {
  categoryId: string;
};
export type ExpenseList = {
  data: Expense[];
  page: number;
  pageSize: number;
  count: number;
  total: string;
};
type PeriodTotal = { period: Period; total: string };
export type Summary = {
  today: PeriodTotal;
  yesterday: PeriodTotal;
  thisWeek: PeriodTotal;
  thisMonth: PeriodTotal;
  selected: PeriodTotal & { count: number };
  comparison: (PeriodTotal & { percentChange: string | null }) | null;
};
export type CategoryTotal = {
  id: string;
  name: string;
  total: string;
  percentage: string;
};
export type Analytics = {
  period: Period;
  grain: "day" | "week" | "month";
  trend: { date: string; total: string }[];
  total: string;
  categories: CategoryTotal[];
  highestCategories: CategoryTotal[];
  paymentMethods: { method: PaymentMethod | null; total: string }[];
};
export type SuggestionType = "category" | "title" | "paidTo";
export type Suggestion = {
  id?: string;
  label: string;
  systemKey?: SystemCategoryKey | null;
  category?: CategoryRef;
};
export type Suggestions = { data: Suggestion[]; canCreate: boolean };
export type Report = PeriodTotal & {
  tenantName: string;
  generatedAt: string;
  categories: CategoryTotal[];
  data: Expense[];
};
