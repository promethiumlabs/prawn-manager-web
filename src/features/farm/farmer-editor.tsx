import { useState } from "react";
import { Plus, Trash2, Save, Waves } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Farmer, Pond } from "@/services/types";
import {
  emptyPond,
  id,
  pondPreparation,
  waterPreparation,
  today,
} from "@/services/seed";
import { useFarm } from "./provider";
import {
  webOperationalApi,
  type CreateFarmInput,
} from "@/services/operational-api";
import { Field, Modal, StylizedDatePicker } from "./shared";
export function FarmerEditor({
  farmer,
  onClose,
}: {
  farmer?: Farmer | undefined;
  onClose: () => void;
}) {
  const { actor, update, store, isApiAuthenticated, refreshFromBackend } =
    useFarm();
  const [saving, setSaving] = useState(false);
  const activeProducts = store.products.filter(
    (p) => p.tenantId === actor?.tenantId && p.active,
  );
  const singleProduct = activeProducts[0] ?? null;
  const existingFarmIdsSet = new Set((farmer?.farms ?? []).map((f) => f.id));
  const initialSupplyMovement = farmer
    ? ([...store.movements]
        .filter(
          (m) =>
            m.tenantId === actor?.tenantId &&
            m.farmerId === farmer.id &&
            m.kind === "Supply",
        )
        .sort((a, b) => a.date.localeCompare(b.date))[0] ?? null)
    : null;
  const [initialFoodQty, setInitialFoodQty] = useState<Record<string, string>>(
    () => {
      if (farmer && farmer.farms[0] && initialSupplyMovement) {
        return { [farmer.farms[0].id]: String(initialSupplyMovement.quantity) };
      }
      return {};
    },
  );
  const [draft, setDraft] = useState<Farmer>(() =>
    farmer
      ? structuredClone(farmer)
      : {
          id: id(),
          tenantId: actor?.tenantId ?? "",
          role: "FARM_USER",
          name: "",
          username: "",
          password: "",
          active: true,
          created: today(),
          farms: [
            {
              id: id(),
              name: "",
              location: "",
              owner: "",
              ponds: [emptyPond()],
            },
          ],
        },
  );
  function pond(fi: number, pi: number, key: keyof Pond, value: unknown) {
    setDraft((d) => ({
      ...d,
      farms: d.farms.map((f, i) =>
        i === fi
          ? {
              ...f,
              ponds: f.ponds.map((p, j) =>
                j === pi ? { ...p, [key]: value } : p,
              ),
            }
          : f,
      ),
    }));
  }
  function farm(fi: number, key: string, value: string) {
    setDraft((d) => ({
      ...d,
      farms: d.farms.map((f, i) => (i === fi ? { ...f, [key]: value } : f)),
    }));
  }
  return (
    <Modal
      title={farmer ? "Edit farmer" : "Add farmer"}
      open
      onClose={onClose}
      wide
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!actor || actor.role === "FARM_USER") return;
          if (!draft.farms.length || draft.farms.some((f) => !f.ponds.length)) {
            toast.error("Add at least one farm and one pond per farm.");
            return;
          }

          // Calculate total additional warehouse feed needed across farms
          let totalInitialFeed = 0;
          let additionalFeedNeeded = 0;
          draft.farms.forEach((fm, idx) => {
            const qty = Number(initialFoodQty[fm.id] ?? 0);
            if (qty > 0) totalInitialFeed += qty;
            if (farmer && existingFarmIdsSet.has(fm.id)) {
              if (idx === 0) {
                const prevQty = initialSupplyMovement?.quantity ?? 0;
                if (qty > prevQty) additionalFeedNeeded += qty - prevQty;
              }
            } else if (qty > 0) {
              additionalFeedNeeded += qty;
            }
          });

          if (isApiAuthenticated) {
            setSaving(true);
            try {
              // Ensure Feed product & warehouse stock exist BEFORE creating/updating farmer/farm
              let resolvedProdId = singleProduct?.id;
              if (additionalFeedNeeded > 0) {
                let avail = singleProduct?.stock ?? 0;
                if (!resolvedProdId) {
                  const createdProd = await webOperationalApi.products.create({
                    name: "Feed",
                    code: "FEED-01",
                    unit: "kg",
                    stock: additionalFeedNeeded,
                    lowStock: 100,
                    active: true,
                  });
                  resolvedProdId = createdProd.id;
                  avail = additionalFeedNeeded;
                }
                if (avail < additionalFeedNeeded) {
                  await webOperationalApi.inventory.recordMovement({
                    productId: resolvedProdId,
                    farmerId: null,
                    quantity: additionalFeedNeeded - avail,
                    date: today(),
                    kind: "Receive",
                  });
                }
              }

              let targetFarmerId = draft.id;
              if (farmer) {
                await webOperationalApi.farmers.update(farmer.id, {
                  name: draft.name,
                  ...(draft.password ? { password: draft.password } : {}),
                });
                const existingFarmIds = new Set(farmer.farms.map((f) => f.id));
                for (const [fi, fm] of draft.farms.entries()) {
                  let targetFarmId = fm.id;
                  if (existingFarmIds.has(fm.id)) {
                    await webOperationalApi.farms.update(fm.id, {
                      name: fm.name,
                      location: fm.location,
                      owner: draft.name,
                    } as Partial<CreateFarmInput>);
                    if (fi === 0) {
                      const rawQty = initialFoodQty[fm.id];
                      const qty =
                        rawQty === undefined || rawQty === ""
                          ? 0
                          : Number(rawQty);
                      if (initialSupplyMovement) {
                        if (qty !== initialSupplyMovement.quantity) {
                          await webOperationalApi.inventory.updateMovement(
                            initialSupplyMovement.id,
                            {
                              quantity: qty,
                            },
                          );
                        }
                      } else if (qty > 0 && resolvedProdId) {
                        await webOperationalApi.inventory.recordMovement({
                          productId: resolvedProdId,
                          farmerId: targetFarmerId,
                          quantity: qty,
                          date: today(),
                          kind: "Supply",
                        });
                      }
                    }
                  } else {
                    const createdFarm = await webOperationalApi.farms.create({
                      farmerId: targetFarmerId,
                      name: fm.name,
                      location: fm.location,
                      owner: draft.name,
                    });
                    targetFarmId = createdFarm.id;
                    const qty = Number(initialFoodQty[fm.id] ?? 0);
                    if (qty > 0 && resolvedProdId) {
                      await webOperationalApi.inventory.recordMovement({
                        productId: resolvedProdId,
                        farmerId: targetFarmerId,
                        quantity: qty,
                        date: today(),
                        kind: "Supply",
                      });
                    }
                  }
                  const origFarm = farmer.farms.find((x) => x.id === fm.id);
                  const existingPondIds = new Set(
                    (origFarm?.ponds ?? []).map((p) => p.id),
                  );
                  for (const p of fm.ponds) {
                    const pondPayload = {
                      farmId: targetFarmId,
                      farmerId: targetFarmerId,
                      number: p.number,
                      wsa: Number(p.wsa),
                      stocking: Number(p.stocking) || 1,
                      density: Number(p.density),
                      stockingDate: p.stockingDate,
                      waterSource: p.waterSource,
                      waterOther: p.waterOther,
                      salinity: p.salinity,
                      soil: p.soil,
                      soilOther: p.soilOther,
                      preparation: p.preparation,
                      waterPreparation: p.waterPreparation,
                    };
                    if (existingPondIds.has(p.id)) {
                      await webOperationalApi.ponds.update(p.id, pondPayload);
                    } else {
                      await webOperationalApi.ponds.create(pondPayload);
                    }
                  }
                }
              } else {
                const createdFarmer = await webOperationalApi.farmers.create({
                  name: draft.name,
                  username: draft.username,
                  password: draft.password ?? "",
                  active: draft.active,
                });
                targetFarmerId = createdFarmer.id;
                for (const fm of draft.farms) {
                  const createdFarm = await webOperationalApi.farms.create({
                    farmerId: targetFarmerId,
                    name: fm.name,
                    location: fm.location,
                    owner: draft.name,
                  });
                  for (const p of fm.ponds) {
                    await webOperationalApi.ponds.create({
                      farmId: createdFarm.id,
                      farmerId: targetFarmerId,
                      number: p.number,
                      wsa: Number(p.wsa),
                      stocking: Number(p.stocking) || 1,
                      density: Number(p.density),
                      stockingDate: p.stockingDate,
                      waterSource: p.waterSource,
                      waterOther: p.waterOther,
                      salinity: p.salinity,
                      soil: p.soil,
                      soilOther: p.soilOther,
                      preparation: p.preparation,
                      waterPreparation: p.waterPreparation,
                    });
                  }
                  const qty = Number(initialFoodQty[fm.id] ?? 0);
                  if (qty > 0 && resolvedProdId) {
                    await webOperationalApi.inventory.recordMovement({
                      productId: resolvedProdId,
                      farmerId: targetFarmerId,
                      quantity: qty,
                      date: today(),
                      kind: "Supply",
                    });
                  }
                }
              }
              await refreshFromBackend();
              toast.success(farmer ? "Farmer updated" : "Farmer created");
              onClose();
            } catch (err) {
              await refreshFromBackend().catch(() => {});
              toast.error(
                err instanceof Error ? err.message : "Failed to save farmer",
              );
            } finally {
              setSaving(false);
            }
            return;
          }

          if (
            store.farmers.some(
              (x) => x.username === draft.username && x.id !== draft.id,
            ) ||
            store.accounts.some((x) => x.username === draft.username)
          ) {
            toast.error("Username is already in use.");
            return;
          }
          update((s) => {
            const prodId = singleProduct?.id ?? "";
            const nextProducts =
              prodId && totalInitialFeed > 0
                ? s.products.map((p) =>
                    p.id === prodId
                      ? { ...p, stock: p.stock - totalInitialFeed }
                      : p,
                  )
                : s.products;
            const newMovements =
              prodId && totalInitialFeed > 0
                ? [
                    {
                      id: id(),
                      tenantId: draft.tenantId,
                      productId: prodId,
                      farmerId: draft.id,
                      quantity: totalInitialFeed,
                      date: today(),
                      kind: "Supply" as const,
                    },
                  ]
                : [];
            return {
              ...s,
              farmers: [...s.farmers.filter((x) => x.id !== draft.id), draft],
              products: nextProducts,
              movements: [...s.movements, ...newMovements],
              audits: farmer
                ? [
                    ...s.audits,
                    {
                      id: id(),
                      tenantId: draft.tenantId,
                      entity: "farmer",
                      editor: actor.name,
                      timestamp: new Date().toISOString(),
                      before: farmer,
                      after: draft,
                    },
                  ]
                : s.audits,
            };
          });
          toast.success(farmer ? "Farmer updated" : "Farmer created");
          onClose();
        }}
      >
        <div className="field-grid farmer-identity-grid">
          <Field label="Farmer name">
            <input
              required
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </Field>
          <Field label="Username">
            <input
              required
              disabled={Boolean(farmer) && isApiAuthenticated}
              value={draft.username}
              onChange={(e) => setDraft({ ...draft, username: e.target.value })}
              autoComplete="off"
            />
          </Field>
          <Field label="Password">
            <input
              required={!farmer || !isApiAuthenticated}
              type="text"
              minLength={!farmer || draft.password ? 6 : undefined}
              placeholder={
                farmer && isApiAuthenticated
                  ? "Leave blank to keep existing"
                  : ""
              }
              value={draft.password}
              onChange={(e) => setDraft({ ...draft, password: e.target.value })}
              autoComplete="new-password"
            />
          </Field>
        </div>
        {draft.farms.map((f, fi) => (
          <details className="nested" open key={f.id}>
            <summary>{f.name || `Farm ${fi + 1}`}</summary>
            <div className="flex justify-end mb-2">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                title="Remove farm"
                onClick={() =>
                  setDraft({
                    ...draft,
                    farms: draft.farms.filter((x) => x.id !== f.id),
                  })
                }
              >
                <Trash2 />
              </Button>
            </div>
            <div className="field-grid">
              {(["name", "location"] as const).map((key, i) => (
                <Field key={key} label={["Farm Name", "Location"][i] ?? "Farm"}>
                  <input
                    required
                    value={f[key]}
                    onChange={(e) => farm(fi, key, e.target.value)}
                  />
                </Field>
              ))}
              {(!existingFarmIdsSet.has(f.id) || fi === 0) && (
                <Field
                  label={`Initial Feed Quantity (${singleProduct?.unit ?? "kg"})`}
                >
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="0"
                    value={initialFoodQty[f.id] ?? ""}
                    onChange={(e) =>
                      setInitialFoodQty((prev) => ({
                        ...prev,
                        [f.id]: e.target.value,
                      }))
                    }
                  />
                </Field>
              )}
            </div>
            {f.ponds.map((p, pi) => (
              <details open className="nested" key={p.id}>
                <summary>
                  <span className="inline-flex items-center gap-2">
                    <Waves size={16} />
                    {p.number || `Pond ${pi + 1}`}
                  </span>
                </summary>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title="Remove pond"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        farms: draft.farms.map((x) =>
                          x.id === f.id
                            ? {
                                ...x,
                                ponds: x.ponds.filter((y) => y.id !== p.id),
                              }
                            : x,
                        ),
                      })
                    }
                  >
                    <Trash2 />
                  </Button>
                </div>
                <div className="field-grid">
                  {(["number", "wsa", "density", "stockingDate"] as const).map(
                    (key, i) => (
                      <Field
                        label={
                          [
                            "Pond No",
                            "WSA (Ha)",
                            "Density (pcs/m²)",
                            "Date of Stocking",
                          ][i] ?? "Pond"
                        }
                        key={key}
                      >
                        {i === 3 ? (
                          <StylizedDatePicker
                            value={p.stockingDate}
                            onChange={(nextDate) =>
                              pond(fi, pi, "stockingDate", nextDate)
                            }
                            ariaLabel="Date of Stocking"
                          />
                        ) : (
                          <input
                            required
                            type={i === 0 ? "text" : "number"}
                            min={i > 0 && i < 3 ? 0 : undefined}
                            step="any"
                            value={p[key]}
                            onChange={(e) =>
                              pond(
                                fi,
                                pi,
                                key,
                                i > 0 ? Number(e.target.value) : e.target.value,
                              )
                            }
                          />
                        )}
                      </Field>
                    ),
                  )}
                </div>
                <h3 className="section-label">Water & soil details</h3>
                <div className="field-grid">
                  {[
                    {
                      key: "waterSource",
                      label: "Water Source",
                      options: ["Sea", "Creek/River", "Borewell", "Others"],
                    },
                    {
                      key: "salinity",
                      label: "Salinity",
                      options: [
                        "0–5 ppt",
                        "6–15 ppt",
                        "16–30 ppt",
                        "Greater than 30 ppt",
                      ],
                    },
                    {
                      key: "soil",
                      label: "Soil Type",
                      options: ["Muddy", "Sandy", "Clay", "Others"],
                    },
                  ].map((x) => (
                    <Field key={x.key} label={x.label}>
                      <select
                        value={String(p[x.key as keyof Pond])}
                        onChange={(e) =>
                          pond(fi, pi, x.key as keyof Pond, e.target.value)
                        }
                      >
                        {x.options.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    </Field>
                  ))}
                  {p.waterSource === "Others" && (
                    <Field label="Other water source">
                      <input
                        required
                        value={p.waterOther}
                        onChange={(e) =>
                          pond(fi, pi, "waterOther", e.target.value)
                        }
                      />
                    </Field>
                  )}
                  {p.soil === "Others" && (
                    <Field label="Other soil type">
                      <input
                        required
                        value={p.soilOther}
                        onChange={(e) =>
                          pond(fi, pi, "soilOther", e.target.value)
                        }
                      />
                    </Field>
                  )}
                </div>
                {(
                  [
                    {
                      key: "preparation",
                      title: "Pond preparation",
                      fields: pondPreparation,
                    },
                    {
                      key: "waterPreparation",
                      title: "Water preparation",
                      fields: waterPreparation,
                    },
                  ] as const
                ).map((section) => (
                  <div key={section.key}>
                    <h3 className="section-label">{section.title}</h3>
                    <div className="field-grid">
                      {section.fields.map((label) => (
                        <Field label={label} key={label}>
                          <input
                            value={
                              typeof p[section.key][label] === "string"
                                ? String(p[section.key][label])
                                : ""
                            }
                            onChange={(e) =>
                              pond(fi, pi, section.key, {
                                ...p[section.key],
                                [label]: e.target.value,
                              })
                            }
                          />
                        </Field>
                      ))}
                    </div>
                  </div>
                ))}
              </details>
            ))}
            <Button
              type="button"
              variant="outline"
              className="mt-4"
              onClick={() =>
                setDraft({
                  ...draft,
                  farms: draft.farms.map((x) =>
                    x.id === f.id
                      ? {
                          ...x,
                          ponds: [
                            ...x.ponds,
                            emptyPond(
                              `Pond ${String(x.ponds.length + 1).padStart(2, "0")}`,
                            ),
                          ],
                        }
                      : x,
                  ),
                })
              }
            >
              <Plus />
              Add Pond
            </Button>
          </details>
        ))}
        <div className="flex justify-between gap-3 mt-6">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setDraft({
                ...draft,
                farms: [
                  ...draft.farms,
                  {
                    id: id(),
                    name: "",
                    location: "",
                    owner: "",
                    ponds: [emptyPond()],
                  },
                ],
              })
            }
          >
            <Plus />
            Add Farm
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">
              <Save />
              {farmer ? "Save changes" : "Create Farmer"}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
