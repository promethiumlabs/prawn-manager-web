import {
  currency,
  formatDate,
  formatPayment,
  formatPeriod,
  businessTimeZone,
} from "./format";
import type { Report } from "./types";

export function downloadCsv(csv: string) {
  const link = document.createElement("a");
  // Fetch's text decoder may consume the UTF-8 BOM. Restore it for spreadsheet readers.
  const blob = new Blob(["\uFEFF", csv.replace(/^\uFEFF/, "")], {
    type: "text/csv;charset=utf-8",
  });
  link.href = URL.createObjectURL(blob);
  link.download = "expenditure.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function renderReport(printWindow: Window, report: Report) {
  const doc = printWindow.document;
  doc.documentElement.lang = "en";
  doc.title = "Expenditure report";
  const addText = (parent: HTMLElement, tag: string, text: string) => {
    const element = doc.createElement(tag);
    element.textContent = text;
    parent.appendChild(element);
    return element;
  };

  addText(
    doc.head,
    "style",
    [
      "body { font: 14px system-ui, sans-serif; color: #17232a; max-width: 1000px; margin: 32px auto; padding: 0 16px; }",
      "h1 { font-size: 24px; } h2 { font-size: 17px; margin-top: 24px; }",
      "button { padding: 6px 12px; cursor: pointer; }",
      "table { width: 100%; border-collapse: collapse; table-layout: auto; }",
      "th, td { text-align: left; padding: 6px; border-bottom: 1px solid #cbd5e1; overflow-wrap: anywhere; vertical-align: top; }",
      "td { white-space: pre-wrap; } th { background: #eef2f5; }",
      "@media print { body { max-width: none; margin: 0; padding: 0; font-size: 10pt; } button { display: none; }",
      "thead { display: table-header-group; } tr { break-inside: avoid; } }",
    ].join("\n"),
  );

  const body = doc.body;
  body.replaceChildren();
  const button = addText(body, "button", "Print report");
  button.addEventListener("click", () => printWindow.print());
  addText(body, "h1", "Expenditure report");
  addText(body, "p", report.tenantName + " · " + formatPeriod(report.period));
  addText(
    body,
    "p",
    "Generated " +
      new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: businessTimeZone,
      }).format(new Date(report.generatedAt)) +
      " IST",
  );
  addText(body, "strong", "Total expenditure " + currency(report.total));

  function table(headers: string[], rows: string[][]) {
    if (!rows.length) {
      addText(body, "p", "No expenses match these filters.");
      return;
    }
    const result = doc.createElement("table");
    body.appendChild(result);
    const heading = result.createTHead().insertRow();
    for (const header of headers)
      addText(heading, "th", header).setAttribute("scope", "col");
    const data = result.createTBody();
    for (const row of rows) {
      const tr = data.insertRow();
      for (const cell of row) addText(tr, "td", cell);
    }
  }

  addText(body, "h2", "Category summary");
  table(
    ["Category", "Amount", "Share"],
    report.categories.map((category) => [
      category.name,
      currency(category.total),
      category.percentage + "%",
    ]),
  );
  addText(body, "h2", "Transactions");
  table(
    [
      "Date",
      "Expense",
      "Category",
      "Amount",
      "Payment",
      "Paid to",
      "Reference",
      "Notes",
    ],
    report.data.map((expense) => [
      formatDate(expense.expenseDate),
      expense.title,
      expense.category.name,
      currency(expense.amount),
      formatPayment(expense.paymentMethod),
      expense.paidTo ?? "",
      expense.referenceNumber ?? "",
      expense.notes ?? "",
    ]),
  );
}
