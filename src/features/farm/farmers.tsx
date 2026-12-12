import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Plus,
  Search,
  ArrowUpRight,
  Pencil,
  Power,
  Users,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Farmer } from "@/services/types";
import { toast } from "sonner";
import { webOperationalApi } from "@/services/operational-api";
import { useFarm } from "./provider";
import { AdminLayout } from "./layout";
import { Confirm, initials, PageTop, Status, TablePagination } from "./shared";
import { FarmerEditor } from "./farmer-editor";
export function Farmers({
  initialAdd = false,
  initialQuery = "",
}: {
  initialAdd?: boolean;
  initialQuery?: string;
}) {
  const { store, actor, update, isApiAuthenticated, refreshFromBackend } =
    useFarm();
  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [editing, setEditing] = useState<Farmer | true | null>(
    initialAdd ? true : null,
  );
  const [toggle, setToggle] = useState<Farmer | null>(null);
  const [deleting, setDeleting] = useState<Farmer | null>(null);

  const filtered = store.farmers.filter(
    (f) =>
      f.tenantId === actor?.tenantId &&
      (status === "all" || f.active === (status === "active")) &&
      [
        f.name,
        f.username,
        ...f.farms.flatMap((x) => [
          x.name,
          x.location,
          ...x.ponds.map((p) => p.number),
        ]),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <AdminLayout>
      <PageTop
        title="Farmers"
        subtitle="Manage your farmer network, farms, and ponds."
      >
        <Button onClick={() => setEditing(true)}>
          <Plus />
          Add Farmer
        </Button>
      </PageTop>
      <div className="stats">
        {[
          {
            label: "Total farmers",
            value: store.farmers.filter((x) => x.tenantId === actor?.tenantId)
              .length,
          },
          {
            label: "Active accounts",
            value: store.farmers.filter(
              (x) => x.tenantId === actor?.tenantId && x.active,
            ).length,
          },
          {
            label: "Total farms",
            value: store.farmers
              .filter((x) => x.tenantId === actor?.tenantId)
              .flatMap((x) => x.farms).length,
          },
          {
            label: "Total ponds",
            value: store.farmers
              .filter((x) => x.tenantId === actor?.tenantId)
              .flatMap((x) => x.farms.flatMap((f) => f.ponds)).length,
          },
        ].map((s) => (
          <div className="panel stat" key={s.label}>
            <p className="stat-label">{s.label}</p>
            <p className="stat-value mb-0">{s.value}</p>
          </div>
        ))}
      </div>
      <section className="panel">
        <div className="panel-heading">
          <h2 className="flex items-center gap-2">
            <Users size={17} />
            All farmers <span className="pill neutral">{filtered.length}</span>
          </h2>
        </div>
        <div className="panel-body pb-0">
          <div className="toolbar">
            <div className="search-field max-w-[300px] w-full">
              <Search className="search-icon" size={16} />
              <input
                aria-label="Search farmer list"
                placeholder="Search farmers…"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
              />
            </div>
            <select
              aria-label="Filter status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(0);
              }}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Farmer</th>
                <th>Username</th>
                <th>Farms</th>
                <th>Ponds</th>
                <th>Status</th>
                <th>Created date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered
                .slice(page * pageSize, page * pageSize + pageSize)
                .map((f) => (
                  <tr key={f.id}>
                    <td>
                      <Link
                        to="/farmers/$farmerId"
                        params={{ farmerId: f.id }}
                        className="flex items-center gap-3"
                      >
                        <span className="avatar">{initials(f.name)}</span>
                        <span>
                          <strong className="font-medium">{f.name}</strong>
                          <span className="block tiny muted mt-1">
                            {f.farms[0]?.location}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="muted">{f.username}</td>
                    <td>{f.farms.length}</td>
                    <td>{f.farms.flatMap((x) => x.ponds).length}</td>
                    <td>
                      <Status active={f.active} />
                    </td>
                    <td className="muted">{f.created}</td>
                    <td>
                      <div className="flex gap-1">
                        <Button asChild variant="ghost" size="icon">
                          <Link
                            to="/farmers/$farmerId"
                            params={{ farmerId: f.id }}
                            aria-label={`View ${f.name}`}
                          >
                            <ArrowUpRight />
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit ${f.name}`}
                          onClick={() => setEditing(f)}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`${f.active ? "Deactivate" : "Activate"} ${f.name}`}
                          onClick={() => setToggle(f)}
                        >
                          <Power />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${f.name}`}
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleting(f)}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {!filtered.length && (
          <div className="empty">No farmers match your search.</div>
        )}
        <TablePagination
          total={filtered.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          label="farmers"
        />
      </section>
      {editing && (
        <FarmerEditor
          farmer={editing === true ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}{" "}
      {toggle && (
        <Confirm
          title={`${toggle.active ? "Deactivate" : "Activate"} ${toggle.name}?`}
          onClose={() => setToggle(null)}
          onConfirm={async () => {
            if (isApiAuthenticated) {
              try {
                await webOperationalApi.farmers.update(toggle.id, {
                  active: !toggle.active,
                });
                await refreshFromBackend();
                toast.success("Farmer status updated");
              } catch (err) {
                toast.error(
                  err instanceof Error
                    ? err.message
                    : "Failed to update status",
                );
              }
              return;
            }
            update((s) => ({
              ...s,
              farmers: s.farmers.map((f) =>
                f.id === toggle.id ? { ...f, active: !f.active } : f,
              ),
            }));
          }}
        />
      )}
      {deleting && (
        <Confirm
          title={`Delete ${deleting.name}?`}
          body="This permanently deletes the farmer, their farms, ponds, and operational records. Past inventory supply records will remain as deleted."
          confirmLabel="Delete farmer"
          destructive
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            if (isApiAuthenticated) {
              try {
                await webOperationalApi.farmers.delete(deleting.id);
                await refreshFromBackend();
                toast.success("Farmer deleted");
              } catch (err) {
                toast.error(
                  err instanceof Error
                    ? err.message
                    : "Failed to delete farmer",
                );
              }
              return;
            }
            update((s) => ({
              ...s,
              farmers: s.farmers.filter((f) => f.id !== deleting.id),
            }));
          }}
        />
      )}
    </AdminLayout>
  );
}
