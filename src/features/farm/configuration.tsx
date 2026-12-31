import { useState } from "react";
import {
  Plus,
  Pencil,
  Power,
  Search,
  Clock3,
  Package,
  Tags,
  ChevronRight,
  ChevronDown,
  FlaskConical,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Product, Configuration } from "@/services/types";
import { id } from "@/services/seed";
import { useFarm } from "./provider";
import { webOperationalApi } from "@/services/operational-api";
import { AdminLayout } from "./layout";
import {
  PageTop,
  Field,
  Modal,
  Status,
  Confirm,
  StylizedTimePicker,
  formatTime12h,
  TablePagination,
} from "./shared";
export function ConfigurationPage({
  kind,
}: {
  kind: "products" | "codes" | "timings" | "applications";
}) {
  const { store, actor, update, isApiAuthenticated, refreshFromBackend } =
    useFarm();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [editing, setEditing] = useState<Product | Configuration | null>(null);
  const [toggle, setToggle] = useState<Product | Configuration | null>(null);
  const title = {
    products: "Products",
    codes: "Feed Codes",
    timings: "Feeding Timings",
    applications: "Applications",
  }[kind];
  const rows = store[kind].filter(
    (x) =>
      x.tenantId === actor?.tenantId &&
      x.name.toLowerCase().includes(query.toLowerCase()),
  );
  const Icon = {
    products: Package,
    codes: Tags,
    timings: Clock3,
    applications: FlaskConical,
  }[kind];
  function add() {
    if (!actor) return;
    setEditing(
      kind === "products"
        ? {
            id: id(),
            tenantId: actor.tenantId,
            name: "",
            code: "",
            unit: "kg",
            stock: 0,
            lowStock: 100,
            active: true,
          }
        : {
            id: id(),
            tenantId: actor.tenantId,
            name: "",
            time: kind === "timings" ? "06:00" : undefined,
            active: true,
            assignments: [],
          },
    );
  }
  async function save(row: Product | Configuration) {
    if (isApiAuthenticated) {
      try {
        const exists = store[kind].some((x) => x.id === row.id);
        if (kind === "products") {
          const p = row as Product;
          if (exists) {
            await webOperationalApi.products.update(p.id, {
              name: p.name,
              code: p.code,
              unit: p.unit,
              lowStock: Number(p.lowStock),
              active: p.active,
            });
          } else {
            await webOperationalApi.products.create({
              name: p.name,
              code: p.code,
              unit: p.unit,
              stock: Number(p.stock),
              lowStock: Number(p.lowStock),
              active: p.active,
            });
          }
        } else {
          const c = row as Configuration;
          const configType =
            kind === "codes"
              ? "FEED_CODE"
              : kind === "timings"
                ? "FEEDING_TIMING"
                : "APPLICATION";
          let configId = c.id;
          if (exists) {
            await webOperationalApi.configurations.update(c.id, {
              name: c.name,
              time: c.time ?? null,
              active: c.active,
            });
          } else {
            const created = await webOperationalApi.configurations.create({
              type: configType,
              name: c.name,
              time: c.time ?? null,
              active: c.active,
            });
            configId = created.id;
          }
          // Sync assignments
          const existingAssignments =
            await webOperationalApi.configurations.listAssignments(configId);
          const desired = new Set(c.assignments ?? []);
          for (const a of existingAssignments) {
            const targetId = a.pondId ?? a.farmerId ?? "";
            if (!desired.has(targetId)) {
              await webOperationalApi.configurations.deleteAssignment(
                configId,
                a.id,
              );
            }
          }
          const existingTargetIds = new Set(
            existingAssignments.map((a) => a.pondId ?? a.farmerId ?? ""),
          );
          const farmerIdSet = new Set(store.farmers.map((f) => f.id));
          for (const targetId of desired) {
            if (!existingTargetIds.has(targetId)) {
              await webOperationalApi.configurations.createAssignment(
                configId,
                farmerIdSet.has(targetId)
                  ? { farmerId: targetId }
                  : { pondId: targetId },
              );
            }
          }
        }
        await refreshFromBackend();
        return true;
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to save configuration",
        );
        return false;
      }
    }
    update((s) => ({
      ...s,
      [kind]: [...s[kind].filter((x) => x.id !== row.id), row],
    }));
    return true;
  }
  return (
    <AdminLayout>
      <PageTop
        title={title}
        subtitle={
          kind === "products"
            ? "Manage the products in your aquaculture portfolio."
            : kind === "codes"
              ? "Manage feed codes and their farmer or pond assignments."
              : kind === "timings"
                ? "Set feeding schedules for your farmer network."
                : "Manage pond applications and their farmer or pond assignments."
        }
      >
        <Button onClick={add}>
          <Plus />
          Add{" "}
          {kind === "products"
            ? "Product"
            : kind === "codes"
              ? "Feed Code"
              : kind === "timings"
                ? "Timing"
                : "Application"}
        </Button>
      </PageTop>
      <section className="panel">
        <div className="panel-heading">
          <h2 className="flex gap-2 items-center">
            <Icon size={17} />
            {title} <span className="pill neutral">{rows.length}</span>
          </h2>
          <div className="search-field">
            <Search size={15} className="search-icon" />
            <input
              aria-label={`Search ${title}`}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
              placeholder={`Search ${title.toLowerCase()}…`}
            />
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>
                  {kind === "products"
                    ? "Product code"
                    : kind === "timings"
                      ? "Time"
                      : "Assignments"}
                </th>
                <th>{kind === "products" ? "Stock" : "Applies to"}</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const safePage = rows.length
                  ? Math.min(
                      page,
                      Math.max(0, Math.ceil(rows.length / pageSize) - 1),
                    )
                  : 0;
                return rows.slice(
                  safePage * pageSize,
                  safePage * pageSize + pageSize,
                );
              })().map((r) => (
                <tr key={r.id}>
                  <td className="font-medium">{r.name}</td>
                  <td>
                    {"code" in r
                      ? r.code
                      : kind === "timings"
                        ? formatTime12h(r.time)
                        : r.assignments.length
                          ? `${r.assignments.length} assignments`
                          : "All farmers & ponds"}
                  </td>
                  <td>
                    {"stock" in r ? (
                      <span
                        className={r.stock < r.lowStock ? "text-warning" : ""}
                      >
                        {r.stock.toLocaleString()} {r.unit}
                      </span>
                    ) : r.assignments.length ? (
                      `${r.assignments.length} selected`
                    ) : (
                      "All farmers & ponds"
                    )}
                  </td>
                  <td>
                    <Status active={r.active} />
                  </td>
                  <td>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${r.name}`}
                      onClick={() => setEditing(r)}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`${r.active ? "Deactivate" : "Activate"} ${r.name}`}
                      onClick={() => setToggle(r)}
                    >
                      <Power />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && (
            <div className="empty">No {title.toLowerCase()} found.</div>
          )}
        </div>
        <TablePagination
          total={rows.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          label={title.toLowerCase()}
        />
      </section>
      {editing && (
        <ConfigEditor
          key={editing.id}
          kind={kind}
          row={editing}
          onClose={() => setEditing(null)}
          onSave={async (r) => {
            const ok = await save(r);
            if (ok) {
              setEditing(null);
              toast.success(`${title} saved`);
            }
          }}
        />
      )}
      {toggle && (
        <Confirm
          title={`${toggle.active ? "Deactivate" : "Activate"} ${toggle.name}?`}
          onClose={() => setToggle(null)}
          onConfirm={() => save({ ...toggle, active: !toggle.active })}
        />
      )}
    </AdminLayout>
  );
}
function ConfigEditor({
  kind,
  row,
  onSave,
  onClose,
}: {
  kind: string;
  row: Product | Configuration;
  onSave: (r: Product | Configuration) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(row);
  const [expandedFarmers, setExpandedFarmers] = useState<
    Record<string, boolean>
  >({});
  const [expandedFarms, setExpandedFarms] = useState<Record<string, boolean>>(
    {},
  );
  const { store, actor } = useFarm();
  const farmers = store.farmers.filter((f) => f.tenantId === actor?.tenantId);
  return (
    <Modal
      title={
        kind === "products"
          ? "Product details"
          : kind === "codes"
            ? "Feed code details"
            : kind === "timings"
              ? "Feeding timing"
              : "Application details"
      }
      open
      onClose={onClose}
    >
      <form
        className={
          kind === "codes" || kind === "timings" || kind === "applications"
            ? "record-form w-full"
            : "record-form"
        }
        onSubmit={(e) => {
          e.preventDefault();
          onSave(draft);
        }}
      >
        <Field label="Name">
          <input
            required
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </Field>
        {"code" in draft ? (
          <>
            <div className="field-grid">
              <Field label="Product Code">
                <input
                  required
                  value={draft.code}
                  onChange={(e) => setDraft({ ...draft, code: e.target.value })}
                />
              </Field>
              <Field label="Unit">
                <input
                  required
                  value={draft.unit}
                  onChange={(e) => setDraft({ ...draft, unit: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Low stock indicator threshold">
              <input
                required
                type="number"
                min="0"
                value={draft.lowStock}
                onChange={(e) =>
                  setDraft({ ...draft, lowStock: Number(e.target.value) })
                }
              />
            </Field>
          </>
        ) : (
          <>
            {kind === "timings" && (
              <Field label="Time">
                <StylizedTimePicker
                  value={draft.time ?? "06:00"}
                  onChange={(nextTime) =>
                    setDraft({ ...draft, time: nextTime })
                  }
                />
              </Field>
            )}
            <div>
              <label>Applicable farmers / ponds</label>
              <div className="max-h-60 overflow-auto border rounded p-3 space-y-2">
                <p className="tiny muted mb-2">
                  All farmers & ponds when none are selected
                </p>
                {farmers.map((f) => {
                  const farmerPondIds = f.farms.flatMap((fm) =>
                    fm.ponds.map((p) => p.id),
                  );
                  const hasFarmerId = draft.assignments.includes(f.id);
                  const allFarmerPondsSelected =
                    farmerPondIds.length > 0 &&
                    farmerPondIds.every((pid) =>
                      draft.assignments.includes(pid),
                    );
                  const farmerChecked = hasFarmerId || allFarmerPondsSelected;

                  const farmerExpanded = Boolean(expandedFarmers[f.id]);

                  return (
                    <div key={f.id} className="space-y-1">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Toggle ${f.name} farms`}
                          onClick={() =>
                            setExpandedFarmers((prev) => ({
                              ...prev,
                              [f.id]: !prev[f.id],
                            }))
                          }
                          className="p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          {farmerExpanded ? (
                            <ChevronDown size={15} />
                          ) : (
                            <ChevronRight size={15} />
                          )}
                        </button>
                        <label className="font-medium !mb-0">
                          <input
                            type="checkbox"
                            checked={farmerChecked}
                            onChange={(e) => {
                              const next = new Set(draft.assignments);
                              if (e.target.checked) {
                                next.add(f.id);
                                for (const pid of farmerPondIds) next.add(pid);
                              } else {
                                next.delete(f.id);
                                for (const pid of farmerPondIds)
                                  next.delete(pid);
                              }
                              setDraft({
                                ...draft,
                                assignments: Array.from(next),
                              });
                            }}
                          />
                          {f.name}
                        </label>
                      </div>
                      {farmerExpanded &&
                        f.farms.map((farm) => {
                          const farmPondIds = farm.ponds.map((p) => p.id);
                          const farmChecked =
                            hasFarmerId ||
                            (farmPondIds.length > 0 &&
                              farmPondIds.every((pid) =>
                                draft.assignments.includes(pid),
                              ));
                          const farmExpanded = Boolean(expandedFarms[farm.id]);

                          return (
                            <div key={farm.id} className="ml-6 space-y-1">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  aria-label={`Toggle ${farm.name} ponds`}
                                  onClick={() =>
                                    setExpandedFarms((prev) => ({
                                      ...prev,
                                      [farm.id]: !prev[farm.id],
                                    }))
                                  }
                                  className="p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                                >
                                  {farmExpanded ? (
                                    <ChevronDown size={15} />
                                  ) : (
                                    <ChevronRight size={15} />
                                  )}
                                </button>
                                <label className="font-medium !mb-0">
                                  <input
                                    type="checkbox"
                                    checked={farmChecked}
                                    onChange={(e) => {
                                      const next = new Set(draft.assignments);
                                      if (hasFarmerId) {
                                        next.delete(f.id);
                                        for (const pid of farmerPondIds)
                                          next.add(pid);
                                      }
                                      if (e.target.checked) {
                                        for (const pid of farmPondIds)
                                          next.add(pid);
                                      } else {
                                        for (const pid of farmPondIds)
                                          next.delete(pid);
                                      }
                                      setDraft({
                                        ...draft,
                                        assignments: Array.from(next),
                                      });
                                    }}
                                  />
                                  {farm.name}
                                </label>
                              </div>
                              {farmExpanded &&
                                farm.ponds.map((p) => {
                                  const pondChecked =
                                    hasFarmerId ||
                                    draft.assignments.includes(p.id);
                                  return (
                                    <label
                                      key={p.id}
                                      className="ml-11 font-normal"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={pondChecked}
                                        onChange={(e) => {
                                          const next = new Set(
                                            draft.assignments,
                                          );
                                          if (hasFarmerId) {
                                            next.delete(f.id);
                                            for (const pid of farmerPondIds)
                                              next.add(pid);
                                          }
                                          if (e.target.checked) {
                                            next.add(p.id);
                                          } else {
                                            next.delete(p.id);
                                          }
                                          setDraft({
                                            ...draft,
                                            assignments: Array.from(next),
                                          });
                                        }}
                                      />
                                      {p.number}
                                    </label>
                                  );
                                })}
                            </div>
                          );
                        })}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
        <Button type="submit">Save changes</Button>
      </form>
    </Modal>
  );
}
