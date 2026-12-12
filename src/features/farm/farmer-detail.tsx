import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Pencil, MapPin, Waves, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFarm } from "./provider";
import { AdminLayout } from "./layout";
import { PageTop, Status, Modal } from "./shared";
import { FarmerEditor } from "./farmer-editor";
import {
  DailyEditor,
  RecordHistory,
  SamplingEditor,
  type RecordKind,
} from "./record-editor";
import { today } from "@/services/seed";
export function FarmerDetail({ farmerId }: { farmerId: string }) {
  const { store, actor } = useFarm();
  const farmer = store.farmers.find(
    (x) => x.id === farmerId && x.tenantId === actor?.tenantId,
  );
  const [farmId, setFarmId] = useState("");
  const [pondId, setPondId] = useState("");
  const [kind, setKind] = useState<RecordKind>("feed");
  const [date, setDate] = useState(today);
  const [editing, setEditing] = useState(false);
  const [sampling, setSampling] = useState(false);
  const [details, setDetails] = useState(false);
  const farm = farmer?.farms.find((x) => x.id === farmId) ?? farmer?.farms[0];
  const pond = farm?.ponds.find((x) => x.id === pondId) ?? farm?.ponds[0];
  return (
    <AdminLayout>
      <Link to="/farmers" className="tiny muted flex gap-2 items-center mb-5">
        <ArrowLeft size={13} />
        Back to farmers
      </Link>
      {farmer && farm && pond ? (
        <>
          <PageTop
            title={farmer.name}
            subtitle={`@${farmer.username} · Farmer since ${farmer.created}`}
          >
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil />
              Edit Farmer
            </Button>
          </PageTop>
          <div className="flex gap-3 mb-6 items-center">
            <Status active={farmer.active} />
            <span className="tiny muted">
              {farmer.farms.length} farms ·{" "}
              {farmer.farms.flatMap((f) => f.ponds).length} ponds
            </span>
          </div>
          <div className="toolbar">
            <select
              aria-label="Select farm"
              value={farm.id}
              onChange={(e) => {
                setFarmId(e.target.value);
                setPondId("");
              }}
            >
              {farmer.farms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Select pond"
              value={pond.id}
              onChange={(e) => setPondId(e.target.value)}
            >
              {farm.ponds.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.number}
                </option>
              ))}
            </select>
            <Button variant="outline" onClick={() => setDetails(true)}>
              <Waves />
              Pond information
            </Button>
          </div>
          <div className="flex gap-2 items-center tiny muted mb-5">
            <MapPin size={13} />
            {farm.location} · Owner: {farm.owner}
          </div>
          <div className="tabs">
            {(["feed", "tray", "sampling"] as const).map((k) => (
              <Button
                key={k}
                variant={kind === k ? "secondary" : "ghost"}
                className="mb-2"
                onClick={() => setKind(k)}
              >
                {k === "feed"
                  ? "Feed Details"
                  : k === "tray"
                    ? "Tray Left Over"
                    : "Sampling Details"}
              </Button>
            ))}
          </div>
          <div className="dashboard-grid">
            <section className="panel">
              <div className="panel-heading">
                <h2>
                  {pond.number} ·{" "}
                  {kind === "feed"
                    ? "Feed Details"
                    : kind === "tray"
                      ? "Tray Left Over"
                      : "Sampling Details"}
                </h2>
                {kind === "sampling" && (
                  <Button onClick={() => setSampling(true)}>
                    <Plus />
                    Add Sampling
                  </Button>
                )}
              </div>
              <div className="panel-body">
                {kind === "sampling" ? (
                  <RecordHistory farmer={farmer} pond={pond} kind={kind} />
                ) : (
                  <DailyEditor
                    farmer={farmer}
                    pond={pond}
                    kind={kind}
                    date={date}
                    setDate={setDate}
                  />
                )}
              </div>
            </section>
            <section className="panel">
              <div className="panel-heading">
                <h2>
                  {kind === "sampling" ? "Audit history" : "Recent records"}
                </h2>
              </div>
              <div className="panel-body">
                {kind !== "sampling" ? (
                  <RecordHistory farmer={farmer} pond={pond} kind={kind} />
                ) : (
                  store.audits
                    .filter(
                      (a) =>
                        a.tenantId === actor?.tenantId &&
                        (a.before as { pondId?: string })?.pondId === pond.id,
                    )
                    .map((a) => (
                      <div key={a.id} className="py-3 border-b">
                        <p className="text-xs">
                          {a.editor} updated {a.entity}
                        </p>
                        <p className="tiny muted mt-2">
                          {new Date(a.timestamp).toLocaleString()}
                        </p>
                        <details className="tiny mt-2">
                          <summary>Previous & updated values</summary>
                          <pre className="whitespace-pre-wrap break-all mt-2">
                            {JSON.stringify(
                              { before: a.before, after: a.after },
                              null,
                              2,
                            )}
                          </pre>
                        </details>
                      </div>
                    ))
                )}
              </div>
            </section>
          </div>
          {editing && (
            <FarmerEditor farmer={farmer} onClose={() => setEditing(false)} />
          )}{" "}
          {sampling && (
            <SamplingEditor
              farmer={farmer}
              pond={pond}
              onClose={() => setSampling(false)}
            />
          )}{" "}
          {details && (
            <Modal
              title={`${farm.name} · ${pond.number}`}
              open
              onClose={() => setDetails(false)}
              wide
            >
              <div className="field-grid">
                {[
                  ["WSA (Ha)", pond.wsa],
                  ["Density (pcs/m²)", pond.density],
                  ["Date of Stocking", pond.stockingDate],
                  [
                    "Water Source",
                    pond.waterSource === "Others"
                      ? pond.waterOther
                      : pond.waterSource,
                  ],
                  ["Salinity", pond.salinity],
                  [
                    "Soil Type",
                    pond.soil === "Others" ? pond.soilOther : pond.soil,
                  ],
                ].map(([k, v]) => (
                  <div key={k}>
                    <p className="tiny muted">{k}</p>
                    <p className="text-sm mt-1">{v}</p>
                  </div>
                ))}
              </div>
              {[
                { title: "Pond preparation", values: pond.preparation },
                { title: "Water preparation", values: pond.waterPreparation },
              ].map((s) => (
                <div key={s.title}>
                  <h3 className="section-label">{s.title}</h3>
                  <div className="field-grid">
                    {Object.entries(s.values).map(([k, v]) => (
                      <div key={k}>
                        <p className="tiny muted">{k}</p>
                        <p className="text-sm mt-1">{v || "—"}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              <Button
                variant="outline"
                onClick={() => {
                  setDetails(false);
                  setEditing(true);
                }}
              >
                <Pencil />
                Edit pond information
              </Button>
            </Modal>
          )}
        </>
      ) : (
        <div className="empty">Farmer not found in your workspace.</div>
      )}
    </AdminLayout>
  );
}
