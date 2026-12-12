import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import image from "@/assets/pond-farm.jpg";
import { useFarm } from "./provider";
import { webAuthManager } from "@/services/auth-manager";
import { Field } from "./shared";

export function Login({ roleMismatch = false }: { roleMismatch?: boolean }) {
  const { login, store } = useFarm();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError("Please enter both username and password.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const ok = await login(username, password);
      if (ok) {
        const apiUser = webAuthManager.getUser();
        const account = [...store.accounts, ...store.farmers].find(
          (x) => x.username === username,
        );
        const role = apiUser?.role ?? account?.role;
        if (role === "FARM_USER") {
          setError(
            "Farmer accounts must sign in using the Prawn Management mobile app.",
          );
          return;
        }
        navigate({
          to: role === "SUPER_ADMIN" ? "/masters" : "/",
        });
      } else {
        setError("Invalid credentials or inactive account.");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Sign in failed.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-shell">
      <div className="login-picture">
        <img src={image} alt="Coastal prawn farm" width={1536} height={512} />
        <div className="brand">
          <ShieldCheck />
          <strong>Prawn Management</strong>
        </div>
        <h1>
          Healthy ponds.
          <br />
          Stronger harvests.
        </h1>
      </div>
      <div className="login-form">
        <div className="login-form-inner">
          <p className="text-primary text-xs font-medium mb-3">
            FARM MANAGEMENT
          </p>
          <h2 className="page-title">Welcome back</h2>
          <p className="page-subtitle mb-8">Sign in to your farm workspace.</p>
          {roleMismatch && (
            <div className="mb-5">
              <p className="muted mb-3">
                Farmer accounts use the Prawn Management mobile app.
              </p>
            </div>
          )}
          <form className="record-form" onSubmit={handleLogin}>
            <Field label="Username">
              <input
                className="input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="master or superadmin"
                disabled={submitting}
                autoComplete="username"
              />
            </Field>
            <Field label="Password">
              <input
                className="input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                disabled={submitting}
                autoComplete="current-password"
              />
            </Field>
            {error && <p className="text-destructive text-sm mt-2">{error}</p>}
            <Button type="submit" className="w-full mt-4" disabled={submitting}>
              {submitting ? "Signing in..." : "Sign in to workspace"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
