import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Save, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useFarm } from "./provider";
import { AdminLayout } from "./layout";
import { Field, PageTop } from "./shared";
export function Settings() {
  const { actor, update } = useFarm();
  const [name, setName] = useState(actor?.name ?? "");
  const [password, setPassword] = useState("");
  return (
    <AdminLayout>
      <PageTop
        title="Settings"
        subtitle="Your account and workspace preferences."
      />
      <section className="panel max-w-2xl">
        <div className="panel-heading">
          <h2>Account details</h2>
        </div>
        <form
          className="panel-body record-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!actor) return;
            update((s) => ({
              ...s,
              accounts: s.accounts.map((a) =>
                a.id === actor.id
                  ? {
                      ...a,
                      name: name || a.name,
                      ...(password ? { password } : {}),
                    }
                  : a,
              ),
            }));
            toast.success(
              "Account updated. Changes apply at your next sign in.",
            );
          }}
        >
          <Field label="Full name">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="Username">
            <input readOnly value={actor?.username ?? ""} />
          </Field>
          <Field label="New password">
            <input
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              placeholder="Leave blank to keep current password"
            />
          </Field>
          <Button type="submit" className="w-fit">
            <Save />
            Save changes
          </Button>
        </form>
      </section>
      {actor?.role === "SUPER_ADMIN" && (
        <section className="panel max-w-2xl mt-6">
          <div className="panel-heading">
            <h2>Workspace access</h2>
          </div>
          <div className="panel-body flex flex-wrap gap-3">
            <Button asChild variant="outline">
              <Link to="/masters">
                <ShieldCheck />
                Platform accounts
              </Link>
            </Button>
          </div>
        </section>
      )}
    </AdminLayout>
  );
}
