import { useEffect, useRef, useState, type ReactNode } from "react";
import { Calendar, ChevronLeft, ChevronRight, Clock3 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="field">
      <label>
        {label}
        {children ? (
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {children}
          </div>
        ) : null}
      </label>
    </div>
  );
}
export function Modal({
  title,
  open,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      <DialogContent className={wide ? "modal-wide" : ""}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Prawn Management · Farm management
          </DialogDescription>
        </DialogHeader>
        {children ? (
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {children}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
export function Confirm({
  title,
  body = "This will change access to this account or configuration.",
  confirmLabel = "Confirm",
  destructive = true,
  onConfirm,
  onClose,
}: {
  title: string;
  body?: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal title={title} open onClose={onClose}>
      <p className="muted">{body}</p>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant={destructive ? "destructive" : "default"}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
export function TablePagination({
  total,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  label = "records",
}: {
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  label?: string;
}) {
  const safePage =
    total === 0
      ? 0
      : Math.min(page, Math.max(0, Math.ceil(total / pageSize) - 1));
  return (
    <div className="panel-heading border-t border-b-0">
      <p className="tiny muted">
        Showing {total ? safePage * pageSize + 1 : 0}–
        {Math.min(safePage * pageSize + pageSize, total)} of {total} {label}
      </p>
      <div className="flex items-center gap-3">
        {total >= 10 && (
          <label className="flex items-center gap-2 tiny muted">
            <span>Rows per page</span>
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => {
                onPageSizeChange(Number(e.target.value));
                onPageChange(0);
              }}
              className="border rounded px-2 py-1 bg-card text-foreground"
            >
              {[10, 20, 50].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Previous page"
            disabled={safePage === 0}
            onClick={() => onPageChange(safePage - 1)}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Next page"
            disabled={(safePage + 1) * pageSize >= total}
            onClick={() => onPageChange(safePage + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  );
}

export function Status({ active }: { active: boolean }) {
  return (
    <span className={`pill ${active ? "positive" : "neutral"}`}>
      <span>●</span>
      {active ? "Active" : "Inactive"}
    </span>
  );
}
export const initials = (name: string) =>
  name
    .split(" ")
    .map((x) => x[0])
    .slice(0, 2)
    .join("");
export function PageTop({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-top">
      <div>
        <h1 className="page-title">{title}</h1>
        <p className="page-subtitle">{subtitle}</p>
      </div>
      {children ? (
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {children}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Formats a 24-hour "HH:mm" string into 12-hour "h:mm AM/PM" format.
 */
export function formatTime12h(time?: string | null): string {
  if (!time) return "—";
  const match = /^(\d{1,2}):(\d{2})/.exec(time.trim());
  if (!match) return time;
  const h24 = Number(match[1]);
  const m = match[2];
  if (Number.isNaN(h24) || h24 < 0 || h24 > 23) return time;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${m} ${period}`;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const DAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function formatDisplayDate(dateStr?: string): string {
  if (!dateStr) return "Select date";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!m) return dateStr;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function StylizedDatePicker({
  id,
  value,
  onChange,
  ariaLabel,
  placeholder = "Select date",
}: {
  id?: string;
  value: string;
  onChange: (nextDate: string) => void;
  ariaLabel?: string;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const parsed = /^(\d{4})-(\d{2})-(\d{2})$/.exec((value || "").trim());
  const now = new Date();
  const initialYear = parsed ? Number(parsed[1]) : now.getFullYear();
  const initialMonth = parsed ? Number(parsed[2]) - 1 : now.getMonth();

  const [viewYear, setViewYear] = useState(initialYear);
  const [viewMonth, setViewMonth] = useState(initialMonth);

  useEffect(() => {
    if (open && parsed) {
      setViewYear(Number(parsed[1]));
      setViewMonth(Number(parsed[2]) - 1);
    }
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: Array<number | null> = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  function selectDay(day: number) {
    const mm = String(viewMonth + 1).padStart(2, "0");
    const dd = String(day).padStart(2, "0");
    onChange(`${viewYear}-${mm}-${dd}`);
    setOpen(false);
  }

  function prevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function pickToday() {
    const t = new Date();
    const y = t.getFullYear();
    const m = String(t.getMonth() + 1).padStart(2, "0");
    const d = String(t.getDate()).padStart(2, "0");
    onChange(`${y}-${m}-${d}`);
    setOpen(false);
  }

  return (
    <div ref={rootRef} className="relative w-full">
      <button
        id={id}
        type="button"
        aria-label={ariaLabel ?? "Select date"}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="w-full min-h-[42px] px-3 py-2 rounded-[5px] border border-border bg-card text-foreground flex items-center justify-between gap-2 text-left hover:border-primary/60 cursor-pointer"
      >
        <span className={value ? "" : "muted"}>
          {value ? formatDisplayDate(value) : placeholder}
        </span>
        <Calendar size={16} className="text-muted-foreground shrink-0" />
      </button>
      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute left-0 top-[calc(100%+6px)] z-50 w-[280px] rounded-lg border border-border bg-card p-3 shadow-lg"
        >
          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={prevMonth}
              className="p-1.5 rounded hover:bg-muted cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="font-semibold text-sm">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              className="p-1.5 rounded hover:bg-muted cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center mb-1">
            {DAY_LABELS.map((dl) => (
              <span key={dl} className="text-[11px] font-medium muted py-1">
                {dl}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {cells.map((day, idx) => {
              if (!day) return <span key={`e-${idx}`} />;
              const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const isSelected = iso === value;
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => selectDay(day)}
                  className={`h-8 rounded text-xs font-medium cursor-pointer transition-colors ${
                    isSelected
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-accent text-foreground"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
          <div className="flex justify-between items-center mt-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={pickToday}
              className="text-xs font-medium text-primary hover:underline cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs muted hover:text-foreground cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function StylizedTimePicker({
  value,
  onChange,
  ariaLabel,
}: {
  value: string;
  onChange: (nextTime24h: string) => void;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const match = /^(\d{1,2}):(\d{2})/.exec((value || "06:00").trim());
  const h24 = match ? Number(match[1]) : 6;
  const minute = match ? Number(match[2]) : 0;
  const period: "AM" | "PM" = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  function commit(nextH12: number, nextMin: number, nextPeriod: "AM" | "PM") {
    let outH24 = nextH12 % 12;
    if (nextPeriod === "PM") outH24 += 12;
    onChange(
      `${String(outH24).padStart(2, "0")}:${String(nextMin).padStart(2, "0")}`,
    );
  }

  return (
    <div ref={rootRef} className="relative w-full">
      <button
        type="button"
        aria-label={ariaLabel ?? "Select time"}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="w-full min-h-[42px] px-3 py-2 rounded-[5px] border border-border bg-card text-foreground flex items-center justify-between gap-2 text-left hover:border-primary/60 cursor-pointer"
      >
        <span>{formatTime12h(value || "06:00")}</span>
        <Clock3 size={16} className="text-muted-foreground shrink-0" />
      </button>
      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute left-0 top-[calc(100%+6px)] z-50 w-[260px] rounded-lg border border-border bg-card p-3 shadow-lg space-y-3"
        >
          <div className="grid grid-cols-3 gap-2">
            <div>
              <p className="text-[11px] muted mb-1">Hour</p>
              <select
                aria-label="Hour"
                value={h12}
                onChange={(e) => commit(Number(e.target.value), minute, period)}
              >
                {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, "0")}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <p className="text-[11px] muted mb-1">Min</p>
              <select
                aria-label="Minute"
                value={minute}
                onChange={(e) => commit(h12, Number(e.target.value), period)}
              >
                {Array.from({ length: 12 }, (_, i) => i * 5).map((m) => (
                  <option key={m} value={m}>
                    {String(m).padStart(2, "0")}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <p className="text-[11px] muted mb-1">AM/PM</p>
              <select
                aria-label="AM or PM"
                value={period}
                onChange={(e) =>
                  commit(h12, minute, e.target.value as "AM" | "PM")
                }
              >
                <option value="AM">AM</option>
                <option value="PM">PM</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end">
            <Button type="button" size="sm" onClick={() => setOpen(false)}>
              Done
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
