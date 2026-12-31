import { useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Autocomplete } from "./autocomplete";
import { errorMessage, todayInIndia } from "./format";
import { useCategoryActions, useExpenseActions } from "./queries";
import {
  paymentLabels,
  type CategoryRef,
  type Expense,
  type ExpenseInput,
  type PaymentMethod,
  type Suggestion,
} from "./types";

export type Editor =
  { mode: "add" } | { mode: "edit" | "duplicate"; expense: Expense };
type FormErrors = Partial<
  Record<"expenseDate" | "title" | "category" | "amount", string>
>;
type Draft = {
  expenseDate: string;
  title: string;
  amount: string;
  paymentMethod: PaymentMethod | "";
  paidTo: string;
  referenceNumber: string;
  notes: string;
};

function makeDraft(expense?: Expense, edit = false): Draft {
  return {
    expenseDate: edit && expense ? expense.expenseDate : todayInIndia(),
    title: expense?.title ?? "",
    amount: expense?.amount ?? "",
    paymentMethod: expense?.paymentMethod ?? "",
    paidTo: expense?.paidTo ?? "",
    referenceNumber: expense?.referenceNumber ?? "",
    notes: expense?.notes ?? "",
  };
}

export function ExpenseForm({
  tenantId,
  editor,
  onClose,
}: {
  tenantId: string;
  editor: Editor;
  onClose: () => void;
}) {
  const edit = editor.mode === "edit";
  const source = editor.mode === "add" ? undefined : editor.expense;
  const [draft, setDraft] = useState(() => makeDraft(source, edit));
  const [category, setCategory] = useState<CategoryRef | undefined>(
    source && (source.category.isActive || edit) ? source.category : undefined,
  );
  const [categoryText, setCategoryText] = useState(category?.name ?? "");
  const [suggestedCategory, setSuggestedCategory] = useState<CategoryRef>();
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState("");
  const locked = useRef(false);
  const { save } = useExpenseActions(tenantId);
  const { create: createCategory } = useCategoryActions(tenantId);
  const busy = save.isPending || createCategory.isPending;
  const id = useId();
  const titleInput = useRef<HTMLDivElement>(null);

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((previous) => ({ ...previous, [key]: value }));
  }

  function selectCategory(next: CategoryRef) {
    setCategory(next);
    setCategoryText(next.name);
    setFormErrors((previous) => ({ ...previous, category: "" }));
  }

  async function chooseCategory(option: Suggestion) {
    if (locked.current) return;
    if (option.id) {
      selectCategory({
        id: option.id,
        name: option.label,
        isActive: true,
        systemKey: option.systemKey ?? null,
      });
      return;
    }
    locked.current = true;
    try {
      selectCategory(await createCategory.mutateAsync(option.label));
      toast.success("Category created");
    } catch (error) {
      setFormErrors((previous) => ({
        ...previous,
        category: errorMessage(error),
      }));
      toast.error(errorMessage(error));
    } finally {
      locked.current = false;
    }
  }

  async function submit(addAnother = false) {
    if (locked.current) return;
    const errors: FormErrors = {};
    if (!draft.expenseDate) errors.expenseDate = "Choose an expense date.";
    if (!draft.title.trim()) errors.title = "Enter an expense name.";
    if (!category) errors.category = "Select or create a category.";
    if (
      !/^\d{1,12}(\.\d{1,2})?$/.test(draft.amount.trim()) ||
      !/[1-9]/.test(draft.amount)
    ) {
      errors.amount = "Enter a positive amount with up to two decimal places.";
    }
    setFormErrors(errors);
    setFormError("");
    if (Object.keys(errors).length || !category) return;

    const input: ExpenseInput = {
      ...draft,
      title: draft.title.trim(),
      amount: draft.amount.trim(),
      categoryId: category.id,
      paymentMethod: draft.paymentMethod || null,
      paidTo: draft.paidTo.trim() || null,
      referenceNumber: draft.referenceNumber.trim() || null,
      notes: draft.notes.trim() || null,
    };
    locked.current = true;
    try {
      await save.mutateAsync({
        ...(edit && source && { id: source.id }),
        input,
      });
      toast.success(edit ? "Expense updated" : "Expense added");
      if (addAnother) {
        setDraft(makeDraft());
        setCategory(undefined);
        setCategoryText("");
        setSuggestedCategory(undefined);
        requestAnimationFrame(() =>
          titleInput.current?.querySelector("input")?.focus(),
        );
      } else {
        onClose();
      }
    } catch (error) {
      setFormError(errorMessage(error));
      toast.error(errorMessage(error));
    } finally {
      locked.current = false;
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !locked.current) onClose();
      }}
    >
      <DialogContent
        className="max-h-[90dvh] max-w-xl overflow-y-auto"
        onEscapeKeyDown={(event) => {
          if (
            event.target instanceof HTMLElement &&
            event.target.getAttribute("aria-expanded") === "true"
          ) {
            event.preventDefault();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {edit
              ? "Edit Expense"
              : editor.mode === "duplicate"
                ? "Duplicate Expense"
                : "Add Expense"}
          </DialogTitle>
          <DialogDescription>
            Record an expense in your workspace.
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
          className="space-y-4"
        >
          <fieldset
            disabled={busy}
            className="grid min-w-0 gap-4 sm:grid-cols-2"
          >
            <div ref={titleInput}>
              <Autocomplete
                tenantId={tenantId}
                kind="title"
                label="Expense name"
                value={draft.title}
                error={formErrors.title}
                disabled={busy}
                onChange={(value) => {
                  set("title", value);
                  setSuggestedCategory(undefined);
                }}
                onSelect={(item) => {
                  set("title", item.label);
                  setSuggestedCategory(item.category);
                }}
              />
              {suggestedCategory && !category && !categoryText.trim() && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => selectCategory(suggestedCategory)}
                >
                  Use {suggestedCategory.name}
                </Button>
              )}
            </div>
            <div className="field">
              <Label htmlFor={id + "-date"}>Expense date</Label>
              <Input
                id={id + "-date"}
                type="date"
                value={draft.expenseDate}
                aria-invalid={Boolean(formErrors.expenseDate)}
                onChange={(event) => set("expenseDate", event.target.value)}
              />
              {formErrors.expenseDate && (
                <p className="text-xs text-destructive">
                  {formErrors.expenseDate}
                </p>
              )}
            </div>
            <Autocomplete
              tenantId={tenantId}
              kind="category"
              label="Category"
              value={categoryText}
              error={formErrors.category}
              onChange={(value) => {
                setCategoryText(value);
                setCategory(undefined);
              }}
              onSelect={(option) => void chooseCategory(option)}
              disabled={busy}
            />
            <div className="field">
              <Label htmlFor={id + "-amount"}>Amount (₹)</Label>
              <Input
                id={id + "-amount"}
                inputMode="decimal"
                maxLength={15}
                placeholder="0.00"
                value={draft.amount}
                aria-invalid={Boolean(formErrors.amount)}
                aria-describedby={
                  formErrors.amount ? id + "-amount-error" : undefined
                }
                onChange={(event) => set("amount", event.target.value)}
              />
              {formErrors.amount && (
                <p
                  id={id + "-amount-error"}
                  className="text-xs text-destructive"
                >
                  {formErrors.amount}
                </p>
              )}
            </div>
            <div className="field">
              <Label htmlFor={id + "-payment"}>Payment method</Label>
              <select
                id={id + "-payment"}
                value={draft.paymentMethod}
                onChange={(event) =>
                  set("paymentMethod", event.target.value as PaymentMethod | "")
                }
              >
                <option value="">Unspecified</option>
                {Object.entries(paymentLabels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <Autocomplete
              tenantId={tenantId}
              kind="paidTo"
              label="Paid to"
              value={draft.paidTo}
              disabled={busy}
              onChange={(value) => set("paidTo", value)}
              onSelect={(item) => set("paidTo", item.label)}
            />
            <div className="field">
              <Label htmlFor={id + "-reference"}>Reference number</Label>
              <Input
                id={id + "-reference"}
                maxLength={128}
                value={draft.referenceNumber}
                onChange={(event) => set("referenceNumber", event.target.value)}
              />
            </div>
            <div className="field sm:col-span-2">
              <Label htmlFor={id + "-notes"}>Notes</Label>
              <Textarea
                id={id + "-notes"}
                maxLength={2000}
                rows={2}
                value={draft.notes}
                onChange={(event) => set("notes", event.target.value)}
              />
            </div>
          </fieldset>
          {formError && (
            <p role="alert" className="text-sm text-destructive">
              {formError}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={busy}
            >
              Cancel
            </Button>
            {!edit && (
              <Button
                type="button"
                onClick={() => void submit(true)}
                variant="outline"
                disabled={busy}
              >
                Save &amp; Add Another
              </Button>
            )}
            <Button type="submit" disabled={busy}>
              {save.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
