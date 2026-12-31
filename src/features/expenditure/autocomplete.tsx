import { useId, useState, type KeyboardEvent } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDebounced, useSuggestions } from "./queries";
import type { Suggestion, SuggestionType } from "./types";

type Props = {
  tenantId: string;
  kind: SuggestionType;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSelect: (suggestion: Suggestion) => void;
  disabled?: boolean;
  error?: string | undefined;
};

export function Autocomplete({
  tenantId,
  kind,
  label,
  value,
  onChange,
  onSelect,
  disabled,
  error,
}: Props) {
  const id = useId();
  const listId = id + "-suggestions";
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [active, setActive] = useState(-1);
  const query = useDebounced(search.trim());
  const visible = open && !disabled;
  const result = useSuggestions(tenantId, kind, query, visible);
  const ready = query === search.trim();
  const options = ready ? [...(result.data?.data ?? [])] : [];
  if (
    ready &&
    kind === "category" &&
    result.data?.canCreate &&
    !options.some(
      (option) =>
        option.label.toLowerCase() === query.replace(/\s+/g, " ").toLowerCase(),
    )
  ) {
    options.push({ label: query });
  }

  function pick(option: Suggestion) {
    onSelect(option);
    setOpen(false);
    setActive(-1);
  }

  function keyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape" && visible) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      if (options.length) {
        const next =
          event.key === "ArrowDown"
            ? (active + 1) % options.length
            : active <= 0
              ? options.length - 1
              : active - 1;
        setActive(next);
        document
          .getElementById(listId + "-" + next)
          ?.scrollIntoView?.({ block: "nearest" });
      }
    }
    if (event.key === "Enter" && visible && options[active]) {
      event.preventDefault();
      pick(options[active]);
    }
  }

  return (
    <div className="field min-w-0">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={visible}
          aria-controls={visible ? listId : undefined}
          aria-activedescendant={
            visible && options[active] ? listId + "-" + active : undefined
          }
          aria-invalid={Boolean(error)}
          aria-describedby={error ? id + "-error" : undefined}
          value={value}
          maxLength={128}
          autoComplete="off"
          disabled={disabled}
          onFocus={() => {
            setSearch(kind === "category" ? "" : value);
            setActive(-1);
            setOpen(true);
          }}
          onClick={() => {
            if (!open) {
              setSearch(kind === "category" ? "" : value);
              setActive(-1);
              setOpen(true);
            }
          }}
          onChange={(event) => {
            setSearch(event.target.value);
            setActive(-1);
            setOpen(true);
            onChange(event.target.value);
          }}
          onBlur={() => setOpen(false)}
          onKeyDown={keyDown}
        />
        {visible && (
          <div className="absolute z-20 mt-1 w-full rounded-md border bg-popover text-popover-foreground shadow-md">
            <ul
              id={listId}
              role="listbox"
              aria-label={label + " suggestions"}
              className="m-0 max-h-44 list-none overflow-y-auto p-1"
            >
              {options.map((option, index) => (
                <li
                  key={option.id ?? option.label}
                  id={listId + "-" + index}
                  role="option"
                  aria-selected={index === active}
                  className={
                    "cursor-pointer break-words rounded px-2 py-2 text-sm hover:bg-accent " +
                    (index === active ? "bg-accent" : "")
                  }
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => pick(option)}
                >
                  {kind === "category" && !option.id
                    ? '+ Create "' + option.label + '"'
                    : option.label}
                </li>
              ))}
            </ul>
            {options.length === 0 && (
              <p role="status" className="muted px-3 pb-2 text-xs">
                {!ready || result.isFetching
                  ? "Searching…"
                  : result.isError
                    ? "Suggestions failed to load."
                    : "No matching suggestions."}
              </p>
            )}
          </div>
        )}
      </div>
      {error && (
        <p id={id + "-error"} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
