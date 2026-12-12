import { useState } from "react";
import { Save, Plus, Pencil, History } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { DailyRecord, Farmer, Pond, Sampling } from "@/services/types";
import { cumulative, doc, saveRecord, sumFeed } from "@/services/farm-service";
import { id, today } from "@/services/seed";
import { useFarm } from "./provider";
import { webOperationalApi } from "@/services/operational-api";
import { Field, Modal, StylizedDatePicker, formatTime12h } from "./shared";
export type RecordKind = "feed" | "tray" | "sampling";
export const samplingFields = [
  ["previous", "Previous"],
  ["present", "Present"],
  ["weightGain", "Weight Gain (grams)"],
  ["adg", "ADG (grams)"],
  ["sr", "Est. SR (1%)"],
  ["biomass", "Est. Biomass (Kgs)"],
  ["totalFeed", "Est. Total Feed Used (Kgs)"],
  ["fcr", "FCR"],
] as const;
export function DailyEditor({
  kind,
  farmer,
  pond,
  date,
  setDate,
}: {
  kind: "feed" | "tray";
  farmer: Farmer;
  pond: Pond;
  date: string;
  setDate: (d: string) => void;
}) {
  const { store, actor, update } = useFarm();
  const existing = store[kind].find(
    (x) => x.pondId === pond.id && x.date === date,
  );
  return (
    <DailyFields
      key={`${kind}-${pond.id}-${date}-${existing?.edited ?? "new"}`}
      kind={kind}
      farmer={farmer}
      pond={pond}
      date={date}
      setDate={setDate}
      existing={existing}
    />
  );
}
function DailyFields({
  kind,
  farmer,
  pond,
  date,
  setDate,
  existing,
}: {
  kind: "feed" | "tray";
  farmer: Farmer;
  pond: Pond;
  date: string;
  setDate: (d: string) => void;
  existing?: DailyRecord | undefined;
}) {
  const { store, actor, update, isApiAuthenticated, refreshFromBackend } =
    useFarm();
  const [quantities, setQuantities] = useState<Record<string, number>>(
    existing?.quantities ?? {},
  );
  const [code, setCode] = useState(existing?.feedCode ?? "");
  const timings = store.timings.filter(
    (x) =>
      x.tenantId === farmer.tenantId &&
      (x.active || Object.hasOwn(quantities, x.id)) &&
      (!x.assignments.length ||
        x.assignments.includes(farmer.id) ||
        x.assignments.includes(pond.id)),
  );
  const codes = store.codes.filter(
    (x) =>
      x.tenantId === farmer.tenantId &&
      (x.active || x.id === code) &&
      (!x.assignments.length ||
        x.assignments.includes(farmer.id) ||
        x.assignments.includes(pond.id)),
  );
  const total = sumFeed(quantities);
  const accu =
    cumulative(store, pond.id, date) -
    (existing ? sumFeed(existing.quantities) : 0) +
    total;
  return (
    <form
      className="record-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!actor) return;
        if (isApiAuthenticated) {
          try {
            if (kind === "feed") {
              await webOperationalApi.feed.save({
                pondId: pond.id,
                farmerId: farmer.id,
                date,
                quantities,
                feedCodeId: code || null,
              });
            } else {
              await webOperationalApi.tray.save({
                pondId: pond.id,
                farmerId: farmer.id,
                date,
                quantities,
              });
            }
            await refreshFromBackend();
            toast.success(existing ? "Record updated" : "Record saved");
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Unable to save");
          }
          return;
        }
        try {
          update((s) =>
            saveRecord(s, actor, kind, {
              id: existing?.id ?? id(),
              tenantId: farmer.tenantId,
              farmerId: farmer.id,
              pondId: pond.id,
              date,
              quantities,
              feedCode: kind === "feed" ? code : undefined,
              editor: actor.name,
              edited: "",
            }),
          );
          toast.success(existing ? "Record updated" : "Record saved");
        } catch (e) {
          toast.error(e instanceof Error ? e.message : "Unable to save");
        }
      }}
    >
      <div className="field-grid">
        <Field label="Date">
          <StylizedDatePicker
            value={date}
            onChange={setDate}
            ariaLabel="Record date"
          />
        </Field>
        {kind === "feed" && (
          <Field label="DOC">
            <input value={doc(pond.stockingDate, date)} readOnly />
          </Field>
        )}
      </div>
      {kind === "feed" && (
        <Field label="Feed Code">
          <select
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
          >
            <option value="">Select feed code</option>
            {codes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      <div>
        <h3 className="section-label mt-0">
          {kind === "feed" ? "Feed Quantity (Kgs)" : "Tray leftover quantities"}
        </h3>
        <div className="field-grid">
          {timings.map((t) => (
            <Field key={t.id} label={`${t.name} · ${formatTime12h(t.time)}`}>
              <input
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                value={quantities[t.id] ?? ""}
                placeholder="0.00"
                onChange={(e) =>
                  setQuantities({
                    ...quantities,
                    [t.id]: Number(e.target.value),
                  })
                }
              />
            </Field>
          ))}
        </div>
        {!timings.length && (
          <p className="empty">No feeding timings assigned to this pond.</p>
        )}
      </div>
      {kind === "feed" && (
        <div className="field-grid">
          <Field label="Total Feed Used (Kgs)">
            <input readOnly value={total.toFixed(2)} />
          </Field>
          <Field label="Accu. Feed (Kgs)">
            <input readOnly value={accu.toFixed(2)} />
          </Field>
        </div>
      )}
      <Button type="submit" className="h-11" disabled={!timings.length}>
        <Save />
        {existing ? "Update" : "Save"} {kind === "feed" ? "Feed" : "Tray"}{" "}
        Record
      </Button>
      {existing && (
        <p className="tiny muted text-center">
          Last updated by {existing.editor} ·{" "}
          {new Date(existing.edited).toLocaleString()}
        </p>
      )}
    </form>
  );
}
export function SamplingEditor({
  farmer,
  pond,
  onClose,
  entry,
}: {
  farmer: Farmer;
  pond: Pond;
  onClose: () => void;
  entry?: Sampling;
}) {
  const { actor, update, isApiAuthenticated, refreshFromBackend } = useFarm();
  const [draft, setDraft] = useState<Sampling>(
    entry ?? {
      id: id(),
      tenantId: farmer.tenantId,
      farmerId: farmer.id,
      pondId: pond.id,
      date: today(),
      previous: 0,
      present: 0,
      weightGain: 0,
      adg: 0,
      sr: 0,
      biomass: 0,
      totalFeed: 0,
      fcr: 0,
      editor: "",
      edited: "",
    },
  );
  return (
    <Modal
      title={entry ? "Edit sampling" : "Add sampling"}
      open
      onClose={onClose}
    >
      <form
        className="record-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!actor) return;
          if (isApiAuthenticated) {
            try {
              const payload = {
                pondId: pond.id,
                farmerId: farmer.id,
                date: draft.date,
                previous: Number(draft.previous),
                present: Number(draft.present),
                weightGain: Number(draft.weightGain),
                adg: Number(draft.adg),
                sr: Number(draft.sr),
                biomass: Number(draft.biomass),
                totalFeed: Number(draft.totalFeed),
                fcr: Number(draft.fcr),
              };
              if (entry) {
                await webOperationalApi.sampling.update(entry.id, payload);
              } else {
                await webOperationalApi.sampling.create(payload);
              }
              await refreshFromBackend();
              toast.success("Sampling saved");
              onClose();
            } catch (err) {
              toast.error(
                err instanceof Error ? err.message : "Unable to save",
              );
            }
            return;
          }
          try {
            update((s) => saveRecord(s, actor, "sampling", draft));
            toast.success("Sampling saved");
            onClose();
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Unable to save");
          }
        }}
      >
        <div className="field-grid">
          <Field label="Date">
            <StylizedDatePicker
              value={draft.date}
              onChange={(nextDate) => setDraft({ ...draft, date: nextDate })}
              ariaLabel="Sampling date"
            />
          </Field>
          <Field label="DOC">
            <input readOnly value={doc(pond.stockingDate, draft.date)} />
          </Field>
        </div>
        <div>
          <h3 className="section-label mt-0">ABW (grams)</h3>
          <div className="field-grid">
            {samplingFields.slice(0, 2).map(([key, label]) => (
              <Field key={key} label={label}>
                <input
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  required
                  value={draft[key]}
                  onChange={(e) =>
                    setDraft({ ...draft, [key]: Number(e.target.value) })
                  }
                />
              </Field>
            ))}
          </div>
        </div>
        <div className="field-grid">
          {samplingFields.slice(2).map(([key, label]) => (
            <Field key={key} label={label}>
              <input
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                required
                value={draft[key]}
                onChange={(e) =>
                  setDraft({ ...draft, [key]: Number(e.target.value) })
                }
              />
            </Field>
          ))}
        </div>
        <Button type="submit" className="h-11">
          <Save />
          Save Sampling
        </Button>
      </form>
    </Modal>
  );
}
export function RecordHistory({
  farmer,
  pond,
  kind,
}: {
  farmer: Farmer;
  pond: Pond;
  kind: RecordKind;
}) {
  const { store } = useFarm();
  const [edit, setEdit] = useState<Sampling | null>(null);
  const [view, setView] = useState<DailyRecord | Sampling | null>(null);
  const records = store[kind]
    .filter((x) => x.pondId === pond.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className="mt-7">
      <h3 className="section-label flex items-center gap-2">
        <History size={15} />
        Record history
      </h3>
      {records.map((r) => (
        <div
          key={r.id}
          className="flex items-center justify-between py-4 border-t"
        >
          <div>
            <p className="text-sm font-medium">{r.date}</p>
            <p className="tiny muted mt-1">
              {"present" in r
                ? `${r.present} g ABW · ${r.biomass} kg biomass`
                : `${sumFeed(r.quantities).toFixed(2)} ${kind === "feed" ? "kg feed" : "leftover"}`}
            </p>
          </div>
          <div className="flex">
            <Button variant="ghost" size="sm" onClick={() => setView(r)}>
              View
            </Button>
            {kind === "sampling" && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Edit sampling"
                onClick={() => setEdit(r as Sampling)}
              >
                <Pencil />
              </Button>
            )}
          </div>
        </div>
      ))}
      {!records.length && (
        <p className="empty">No records for this pond yet.</p>
      )}
      {edit && (
        <SamplingEditor
          farmer={farmer}
          pond={pond}
          entry={edit}
          onClose={() => setEdit(null)}
        />
      )}{" "}
      {view && (
        <Modal title="Record details" open onClose={() => setView(null)}>
          <p className="text-sm font-medium">
            {view.date} · {pond.number}
          </p>
          {"present" in view
            ? samplingFields.map(([k, l]) => (
                <p
                  className="flex justify-between border-t py-2 text-xs"
                  key={k}
                >
                  {l}
                  <strong>{view[k]}</strong>
                </p>
              ))
            : Object.entries(view.quantities).map(([k, v]) => (
                <p
                  className="flex justify-between border-t py-2 text-xs"
                  key={k}
                >
                  {store.timings.find((t) => t.id === k)?.name}
                  <strong>{v}</strong>
                </p>
              ))}
          <p className="tiny muted">Edited by {view.editor}</p>
        </Modal>
      )}
    </div>
  );
}
