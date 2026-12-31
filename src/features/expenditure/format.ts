import { paymentLabels, type PaymentMethod, type Period } from "./types";

const numberFormat = new Intl.NumberFormat("en-IN");
const dateFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
export const businessTimeZone = "Asia/Kolkata";
export const todayInIndia = () =>
  new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: businessTimeZone,
  }).format(new Date());

export function currency(value: string) {
  const [whole = "0", fraction = "00"] = value.split(".");
  return (
    "₹" + numberFormat.format(BigInt(whole)) + "." + fraction.padEnd(2, "0")
  );
}
export const formatDate = (date: string) =>
  dateFormat.format(new Date(date + "T00:00:00Z"));
export const formatPeriod = (period: Period) =>
  !period
    ? "All time"
    : period.from === period.to
      ? formatDate(period.from)
      : formatDate(period.from) + " – " + formatDate(period.to);
export const formatPayment = (method: PaymentMethod | null) =>
  method ? paymentLabels[method] : "Unspecified";
export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong. Try again.";
