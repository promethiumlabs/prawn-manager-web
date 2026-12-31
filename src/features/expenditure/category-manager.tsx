import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Status } from "@/features/farm/shared";
import { errorMessage } from "./format";
import { LoadError } from "./overview";
import { useCategories, useCategoryActions, useDebounced } from "./queries";
import type { Category } from "./types";

export function CategoryManager({
  tenantId,
  onClose,
}: {
  tenantId: string;
  onClose: () => void;
}) {
  const [q, setQuery] = useState("");
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<Category>();
  const [error, setError] = useState("");
  const locked = useRef(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const categories = useCategories(tenantId, useDebounced(q.trim()));
  const { create, update } = useCategoryActions(tenantId);
  const busy = create.isPending || update.isPending;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (locked.current) return;
    if (!name.trim()) {
      setError("Enter a category name.");
      return;
    }
    locked.current = true;
    setError("");
    try {
      if (editing)
        await update.mutateAsync({ id: editing.id, input: { name } });
      else await create.mutateAsync(name);
      toast.success(editing ? "Category renamed" : "Category created");
      setName("");
      setEditing(undefined);
    } catch (cause) {
      setError(errorMessage(cause));
      toast.error(errorMessage(cause));
    } finally {
      locked.current = false;
    }
  }

  async function toggle(category: Category) {
    if (locked.current) return;
    locked.current = true;
    setError("");
    try {
      await update.mutateAsync({
        id: category.id,
        input: { isActive: !category.isActive },
      });
      toast.success(
        category.isActive ? "Category deactivated" : "Category activated",
      );
    } catch (cause) {
      setError(errorMessage(cause));
      toast.error(errorMessage(cause));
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
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Manage Categories</DialogTitle>
          <DialogDescription>
            Inactive categories are kept on historical expenses.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="flex flex-wrap items-end gap-2">
          <div className="field min-w-40 flex-1">
            <Label htmlFor="expense-category-name">
              {editing ? "Rename category" : "New category"}
            </Label>
            <Input
              id="expense-category-name"
              ref={nameInput}
              maxLength={128}
              value={name}
              disabled={busy}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          {editing && (
            <Button
              variant="outline"
              type="button"
              disabled={busy}
              onClick={() => {
                setEditing(undefined);
                setName("");
                setError("");
              }}
            >
              Cancel rename
            </Button>
          )}
          <Button type="submit" disabled={busy}>
            {editing ? "Save name" : "Create category"}
          </Button>
        </form>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="field">
          <Label htmlFor="expense-category-search">Search categories</Label>
          <Input
            id="expense-category-search"
            value={q}
            maxLength={128}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        {categories.isPending && (
          <p className="empty" role="status">
            Loading categories…
          </p>
        )}
        {categories.isError && (
          <LoadError
            error={categories.error}
            onRetry={() => void categories.refetch()}
          />
        )}
        {categories.data &&
          (categories.data.data.length === 0 ? (
            <p className="empty">No categories found.</p>
          ) : (
            <div
              className="table-wrap"
              role="region"
              aria-label="Expense categories"
              tabIndex={0}
            >
              <table>
                <thead>
                  <tr>
                    <th scope="col">Category</th>
                    <th scope="col">Status</th>
                    <th scope="col">Expenses</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.data.data.map((category) => (
                    <tr key={category.id}>
                      <td>
                        {category.name}
                        {category.systemKey && (
                          <span className="muted mt-1 flex items-center gap-1 text-xs">
                            <Lock size={12} aria-hidden="true" /> System Default
                          </span>
                        )}
                      </td>
                      <td>
                        <Status active={category.isActive} />
                      </td>
                      <td>{category.expenseCount}</td>
                      <td>
                        {!category.systemKey && (
                          <div className="flex flex-wrap gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              aria-label={"Rename " + category.name}
                              onClick={() => {
                                setEditing(category);
                                setName(category.name);
                                setError("");
                                nameInput.current?.focus();
                              }}
                            >
                              Rename
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              aria-label={
                                (category.isActive
                                  ? "Deactivate "
                                  : "Activate ") + category.name
                              }
                              onClick={() => void toggle(category)}
                            >
                              {category.isActive ? "Deactivate" : "Activate"}
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </DialogContent>
    </Dialog>
  );
}
