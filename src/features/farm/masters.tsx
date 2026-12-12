import { useState } from "react";
import { Plus, Pencil, Power } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Account } from "@/services/types";
import { id, today } from "@/services/seed";
import { useFarm } from "./provider";
import { webOperationalApi } from "@/services/operational-api";
import { AdminLayout } from "./layout";
import {
  Field,
  PageTop,
  Modal,
  Status,
  Confirm,
  TablePagination,
} from "./shared";
export function Masters() {
  const { store, actor, update, isApiAuthenticated, refreshFromBackend } =
    useFarm();
  const [draft, setDraft] = useState<
    (Account & { tenantName?: string }) | null
  >(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toggle, setToggle] = useState<Account | null>(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const masters = store.accounts.filter((a) => a.role === "MASTER");
  return (
    <AdminLayout>
      {actor?.role !== "SUPER_ADMIN" ? (
        <div className="empty">Platform administrator access required.</div>
      ) : (
        <>
          <PageTop
            title="Master Accounts"
            subtitle="Manage independent businesses across the platform."
          >
            <Button
              onClick={() => {
                setIsNew(true);
                setDraft({
                  id: id(),
                  tenantId: id(),
                  tenantName: "",
                  role: "MASTER",
                  name: "",
                  username: "",
                  password: "",
                  active: true,
                  created: today(),
                });
              }}
            >
              <Plus />
              Add Master
            </Button>
          </PageTop>
          <div className="stats">
            <div className="panel stat">
              <p className="stat-label">Master businesses</p>
              <p className="stat-value">
                {store.accounts.filter((a) => a.role === "MASTER").length}
              </p>
            </div>
            <div className="panel stat">
              <p className="stat-label">Platform farmers</p>
              <p className="stat-value">{store.farmers.length}</p>
            </div>
          </div>
          <section className="panel">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Master</th>
                    <th>Username</th>
                    <th>Farmers</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    const safePage = masters.length
                      ? Math.min(
                          page,
                          Math.max(0, Math.ceil(masters.length / pageSize) - 1),
                        )
                      : 0;
                    return masters.slice(
                      safePage * pageSize,
                      safePage * pageSize + pageSize,
                    );
                  })().map((a) => (
                    <tr key={a.id}>
                      <td>{a.name}</td>
                      <td>{a.username}</td>
                      <td>
                        {
                          store.farmers.filter((f) => f.tenantId === a.tenantId)
                            .length
                        }
                      </td>
                      <td>
                        <Status active={a.active} />
                      </td>
                      <td>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit ${a.name}`}
                          onClick={() => {
                            setIsNew(false);
                            setDraft({ ...a, password: "" });
                          }}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Deactivate ${a.name}`}
                          onClick={() => setToggle(a)}
                        >
                          <Power />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TablePagination
              total={masters.length}
              page={page}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              label="masters"
            />
          </section>
          {draft && (
            <Modal title="Master account" open onClose={() => setDraft(null)}>
              <form
                className="record-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (isApiAuthenticated) {
                    setSaving(true);
                    try {
                      if (isNew) {
                        await webOperationalApi.tenants.create({
                          tenantName:
                            draft.tenantName || `${draft.name} Aquaculture`,
                          name: draft.name,
                          username: draft.username,
                          password: draft.password ?? "",
                          active: draft.active,
                        });
                      } else {
                        await webOperationalApi.tenants.update(draft.tenantId, {
                          ...(draft.tenantName
                            ? { tenantName: draft.tenantName }
                            : {}),
                          name: draft.name,
                          ...(draft.password
                            ? { password: draft.password }
                            : {}),
                        });
                      }
                      await refreshFromBackend();
                      setDraft(null);
                      toast.success("Master saved");
                    } catch (err) {
                      toast.error(
                        err instanceof Error
                          ? err.message
                          : "Failed to save master",
                      );
                    } finally {
                      setSaving(false);
                    }
                    return;
                  }

                  if (
                    [...store.accounts, ...store.farmers].some(
                      (a) => a.username === draft.username && a.id !== draft.id,
                    )
                  ) {
                    toast.error("Username already exists");
                    return;
                  }
                  update((s) => ({
                    ...s,
                    accounts: [
                      ...s.accounts.filter((a) => a.id !== draft.id),
                      draft,
                    ],
                  }));
                  setDraft(null);
                  toast.success("Master saved");
                }}
              >
                <Field label="Business / Tenant name">
                  <input
                    value={draft.tenantName ?? ""}
                    placeholder="e.g. Bluewater Aquaculture"
                    onChange={(e) =>
                      setDraft({ ...draft, tenantName: e.target.value })
                    }
                  />
                </Field>
                {(["name", "username", "password"] as const).map((k) => (
                  <Field
                    label={
                      k === "name"
                        ? "Master name"
                        : k === "username"
                          ? "Username"
                          : "Password"
                    }
                    key={k}
                  >
                    <input
                      required={k !== "password" || isNew}
                      disabled={
                        k === "username" && !isNew && isApiAuthenticated
                      }
                      minLength={
                        k === "password" && (isNew || draft.password)
                          ? 6
                          : undefined
                      }
                      type={k === "password" ? "password" : "text"}
                      placeholder={
                        k === "password" && !isNew
                          ? "Leave blank to keep existing"
                          : ""
                      }
                      value={draft[k]}
                      onChange={(e) =>
                        setDraft({ ...draft, [k]: e.target.value })
                      }
                    />
                  </Field>
                ))}
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Master"}
                </Button>
              </form>
            </Modal>
          )}
          {toggle && (
            <Confirm
              title={`${toggle.active ? "Deactivate" : "Activate"} ${toggle.name}?`}
              onClose={() => setToggle(null)}
              onConfirm={async () => {
                if (isApiAuthenticated) {
                  try {
                    await webOperationalApi.tenants.update(toggle.tenantId, {
                      active: !toggle.active,
                    });
                    await refreshFromBackend();
                    toast.success("Master status updated");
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
                  accounts: s.accounts.map((a) =>
                    a.id === toggle.id ? { ...a, active: !a.active } : a,
                  ),
                }));
              }}
            />
          )}
        </>
      )}
    </AdminLayout>
  );
}
