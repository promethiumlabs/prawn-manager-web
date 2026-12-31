import { useState } from "react";
import { Plus, Package, ArrowUpFromLine, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { id, today } from "@/services/seed";
import { sumFeed } from "@/services/farm-service";
import { useFarm } from "./provider";
import { webOperationalApi } from "@/services/operational-api";
import { AdminLayout } from "./layout";
import {
  Field,
  Modal,
  PageTop,
  StylizedDatePicker,
  TablePagination,
} from "./shared";

export function Inventory() {
  const { store, actor, update, isApiAuthenticated, refreshFromBackend } =
    useFarm();
  const [open, setOpen] = useState(false);
  const [farmer, setFarmer] = useState("");
  const [quantity, setQuantity] = useState("");
  const [date, setDate] = useState(today);
  const [filter, setFilter] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [lowModalOpen, setLowModalOpen] = useState(false);
  const [stockPage, setStockPage] = useState(0);
  const [stockPageSize, setStockPageSize] = useState(10);
  const [histPage, setHistPage] = useState(0);
  const [histPageSize, setHistPageSize] = useState(10);

  const products = store.products.filter((p) => p.tenantId === actor?.tenantId);
  const singleProduct = products.find((p) => p.active) ?? products[0] ?? null;
  const unit = singleProduct?.unit ?? "kg";
  const lowThreshold = singleProduct?.lowStock ?? 100;
  const [lowInput, setLowInput] = useState<string>(String(lowThreshold));
  const [savingLow, setSavingLow] = useState(false);

  const farmers = store.farmers.filter((f) => f.tenantId === actor?.tenantId);
  const allFarmerStockRows = farmers.map((f) => {
    const supplied = store.movements
      .filter(
        (m) =>
          m.tenantId === actor?.tenantId &&
          m.farmerId === f.id &&
          m.kind === "Supply",
      )
      .reduce((n, m) => n + m.quantity, 0);
    const fed = store.feed
      .filter((r) => r.tenantId === actor?.tenantId && r.farmerId === f.id)
      .reduce((n, r) => n + sumFeed(r.quantities), 0);
    const remaining = supplied - fed;
    return { farmer: f, supplied, fed, remaining };
  });

  const lowStockFarmerIds = new Set(
    allFarmerStockRows
      .filter((r) => r.remaining < lowThreshold)
      .map((r) => r.farmer.id),
  );
  const lowStockFarmersCount = lowStockFarmerIds.size;

  const farmerStockRows = allFarmerStockRows.filter(
    (r) =>
      (!filter || r.farmer.id === filter) &&
      (!lowStockOnly || r.remaining < lowThreshold),
  );

  const supplyMovements = store.movements.filter(
    (m) =>
      m.tenantId === actor?.tenantId &&
      m.kind === "Supply" &&
      (!filter || m.farmerId === filter) &&
      (!lowStockOnly ||
        (m.farmerId ? lowStockFarmerIds.has(m.farmerId) : false)),
  );

  const totalSupplied = farmerStockRows.reduce((n, r) => n + r.supplied, 0);
  const totalFed = farmerStockRows.reduce((n, r) => n + r.fed, 0);
  const totalRemaining = totalSupplied - totalFed;

  async function saveLowThreshold() {
    const val = Number(lowInput);
    if (Number.isNaN(val) || val < 0) {
      toast.error("Low stock threshold must be 0 or greater.");
      return;
    }
    if (isApiAuthenticated) {
      setSavingLow(true);
      try {
        if (singleProduct) {
          await webOperationalApi.products.update(singleProduct.id, {
            lowStock: val,
          });
        } else {
          await webOperationalApi.products.create({
            name: "Feed",
            code: "FEED-01",
            unit: "kg",
            stock: 0,
            lowStock: val,
            active: true,
          });
        }
        await refreshFromBackend();
        toast.success(`Low stock alert updated (< ${val} ${unit})`);
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to update threshold",
        );
      } finally {
        setSavingLow(false);
      }
      return;
    }
    if (singleProduct) {
      update((s) => ({
        ...s,
        products: s.products.map((p) =>
          p.id === singleProduct.id ? { ...p, lowStock: val } : p,
        ),
      }));
      toast.success(`Low stock alert updated (< ${val} ${unit})`);
      setLowModalOpen(false);
    }
  }

  return (
    <AdminLayout>
      <PageTop
        title="Inventory"
        subtitle="Feed stock per farmer — restocked by Supply and reduced as daily feed is entered."
      >
        <Button
          variant="outline"
          onClick={() => {
            setLowInput(String(lowThreshold));
            setLowModalOpen(true);
          }}
        >
          <AlertTriangle size={16} />
          Low Stock Alert
        </Button>
        <Button
          onClick={() => {
            setQuantity("");
            setOpen(true);
          }}
        >
          <Plus />
          Supply Feed
        </Button>
      </PageTop>

      <div className="stats stats-3">
        <div className="panel stat">
          <div className="flex justify-between">
            <p className="stat-label">
              {singleProduct?.name ?? "Feed"} · Remaining Stock
            </p>
            <Package size={17} className="text-primary" />
          </div>
          <p className="stat-value">
            {totalRemaining.toLocaleString()}{" "}
            <span className="text-sm muted font-normal">{unit}</span>
          </p>
          <span
            className={`pill ${totalRemaining < lowThreshold ? "warning" : "positive"}`}
          >
            {totalRemaining < lowThreshold ? "Low stock" : "In stock"}
          </span>
        </div>

        <div className="panel stat">
          <div className="flex justify-between">
            <p className="stat-label">Total Supplied (Restocked)</p>
            <ArrowUpFromLine size={17} className="text-primary" />
          </div>
          <p className="stat-value">
            {totalSupplied.toLocaleString()}{" "}
            <span className="text-sm muted font-normal">{unit}</span>
          </p>
          <span className="pill neutral">
            {supplyMovements.length} supplies
          </span>
        </div>

        <div className="panel stat">
          <div className="flex justify-between">
            <p className="stat-label">Total Feed Entered</p>
            <Package size={17} className="text-primary" />
          </div>
          <p className="stat-value">
            {totalFed.toLocaleString()}{" "}
            <span className="text-sm muted font-normal">{unit}</span>
          </p>
          <span className="pill neutral">Deducted from stock</span>
        </div>
      </div>

      <div className="toolbar">
        <select
          aria-label="Farmer stock filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">All farmers</option>
          {farmers.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setLowStockOnly((v) => !v)}
          className={`pill cursor-pointer border ${
            lowStockOnly
              ? "bg-warning text-primary-foreground border-warning"
              : "warning border-amber-300"
          }`}
        >
          <AlertTriangle size={13} />
          Low stock only ({lowStockFarmersCount})
        </button>
      </div>

      <section className="panel mb-6">
        <div className="panel-heading">
          <h2>Farmer feed stock</h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Farmer</th>
                <th>Supplied ({unit})</th>
                <th>Feed Used ({unit})</th>
                <th>Remaining Stock ({unit})</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const safePage = farmerStockRows.length
                  ? Math.min(
                      stockPage,
                      Math.max(
                        0,
                        Math.ceil(farmerStockRows.length / stockPageSize) - 1,
                      ),
                    )
                  : 0;
                return farmerStockRows.slice(
                  safePage * stockPageSize,
                  safePage * stockPageSize + stockPageSize,
                );
              })().map(({ farmer: f, supplied, fed, remaining }) => (
                <tr key={f.id}>
                  <td className="font-medium">{f.name}</td>
                  <td>{supplied.toLocaleString()}</td>
                  <td>{fed.toLocaleString()}</td>
                  <td className="font-semibold">
                    {remaining.toLocaleString()}
                  </td>
                  <td>
                    <span
                      className={`pill ${remaining < lowThreshold ? "warning" : "positive"}`}
                    >
                      {remaining < lowThreshold ? "Low stock" : "In stock"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <TablePagination
          total={farmerStockRows.length}
          page={stockPage}
          pageSize={stockPageSize}
          onPageChange={setStockPage}
          onPageSizeChange={setStockPageSize}
          label="farmers"
        />
      </section>

      <section className="panel">
        <div className="panel-heading">
          <h2>Feed supply history</h2>
          <span className="pill neutral">
            {supplyMovements.length} supplies
          </span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Feed</th>
                <th>Farmer</th>
                <th>Quantity ({unit})</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const reversed = [...supplyMovements].reverse();
                const safePage = reversed.length
                  ? Math.min(
                      histPage,
                      Math.max(
                        0,
                        Math.ceil(reversed.length / histPageSize) - 1,
                      ),
                    )
                  : 0;
                return reversed.slice(
                  safePage * histPageSize,
                  safePage * histPageSize + histPageSize,
                );
              })().map((m) => (
                <tr key={m.id}>
                  <td>{m.date}</td>
                  <td>
                    <span className="pill positive">
                      <ArrowUpFromLine size={12} /> Supply
                    </span>
                  </td>
                  <td>{singleProduct?.name ?? "Feed"}</td>
                  <td>
                    {m.farmerName ||
                      farmers.find((f) => f.id === m.farmerId)?.name ||
                      "Deleted farmer (deleted)"}
                  </td>
                  <td>{m.quantity.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!supplyMovements.length && (
            <div className="empty">No feed supplies recorded yet.</div>
          )}
        </div>
        <TablePagination
          total={supplyMovements.length}
          page={histPage}
          pageSize={histPageSize}
          onPageChange={setHistPage}
          onPageSizeChange={setHistPageSize}
          label="supplies"
        />
      </section>

      {open && (
        <Modal
          title="Supply / restock feed"
          open
          onClose={() => setOpen(false)}
        >
          <form
            className="record-form w-full"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!actor) return;
              const q = Number(quantity);
              if (q <= 0) {
                toast.error("Quantity must be greater than zero.");
                return;
              }
              if (!farmer) {
                toast.error("Please select a farmer.");
                return;
              }
              if (isApiAuthenticated) {
                try {
                  let prodId = singleProduct?.id;
                  let avail = singleProduct?.stock ?? 0;
                  if (!prodId) {
                    const createdProd = await webOperationalApi.products.create(
                      {
                        name: "Feed",
                        code: "FEED-01",
                        unit: "kg",
                        stock: q,
                        lowStock: 100,
                        active: true,
                      },
                    );
                    prodId = createdProd.id;
                    avail = q;
                  }
                  if (avail < q) {
                    await webOperationalApi.inventory.recordMovement({
                      productId: prodId,
                      farmerId: null,
                      quantity: q - avail,
                      date,
                      kind: "Receive",
                    });
                  }
                  await webOperationalApi.inventory.recordMovement({
                    productId: prodId,
                    farmerId: farmer,
                    quantity: q,
                    date,
                    kind: "Supply",
                  });
                  await refreshFromBackend();
                  setOpen(false);
                  toast.success("Feed supplied");
                } catch (err) {
                  toast.error(
                    err instanceof Error
                      ? err.message
                      : "Failed to supply feed",
                  );
                }
                return;
              }

              const targetProductId = singleProduct?.id ?? "";
              if (!targetProductId) return;
              update((s) => ({
                ...s,
                movements: [
                  ...s.movements,
                  {
                    id: id(),
                    tenantId: actor.tenantId,
                    productId: targetProductId,
                    farmerId: farmer,
                    quantity: q,
                    date,
                    kind: "Supply",
                  },
                ],
              }));
              setOpen(false);
              toast.success("Feed supplied");
            }}
          >
            <Field label="Farmer">
              <select
                required
                value={farmer}
                onChange={(e) => setFarmer(e.target.value)}
              >
                <option value="">Select farmer</option>
                {farmers.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </Field>
            <div className="field-grid">
              <Field label={`Quantity (${unit})`}>
                <input
                  required
                  type="number"
                  min="0.01"
                  step="any"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </Field>
              <Field label="Date">
                <StylizedDatePicker
                  value={date}
                  onChange={setDate}
                  ariaLabel="Supply date"
                />
              </Field>
            </div>
            <Button type="submit">Supply feed</Button>
          </form>
        </Modal>
      )}
      {lowModalOpen && (
        <Modal
          title="Low stock alert"
          open
          onClose={() => setLowModalOpen(false)}
        >
          <form
            className="record-form w-full"
            onSubmit={async (e) => {
              e.preventDefault();
              await saveLowThreshold();
            }}
          >
            <Field label={`Low stock threshold — less than (${unit})`}>
              <input
                type="number"
                min="0"
                step="any"
                aria-label="Low stock less than"
                value={lowInput}
                onChange={(e) => setLowInput(e.target.value)}
                required
              />
            </Field>
            <p className="tiny muted">
              {lowStockFarmersCount > 0
                ? `${lowStockFarmersCount} farmer${lowStockFarmersCount === 1 ? "" : "s"} currently below ${lowThreshold} ${unit}.`
                : `All farmers are currently at or above ${lowThreshold} ${unit}.`}
            </p>
            <Button type="submit" disabled={savingLow}>
              {savingLow ? "Saving…" : "Save threshold"}
            </Button>
          </form>
        </Modal>
      )}
    </AdminLayout>
  );
}
