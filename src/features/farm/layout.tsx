import { useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Shrimp,
  LayoutDashboard,
  Users,
  Tags,
  Clock3,
  Warehouse,
  ChartNoAxesCombined,
  Settings,
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  ShieldCheck,
  FlaskConical,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFarm } from "./provider";
import { initials } from "./shared";
import { Login } from "./login";
export const navigation = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/farmers", label: "Farmers", icon: Users },
  { to: "/feed-codes", label: "Feed Codes", icon: Tags },
  { to: "/feeding-timings", label: "Feeding Timings", icon: Clock3 },
  { to: "/applications", label: "Applications", icon: FlaskConical },
  { to: "/inventory", label: "Inventory", icon: Warehouse },
  { to: "/reports", label: "Reports", icon: ChartNoAxesCombined },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;
export function Brand() {
  return (
    <div className="brand">
      <Shrimp size={31} />
      <div>
        <strong>
          Prawn<span className="font-normal"> Management</span>
        </strong>
        <small>AQUACULTURE MANAGEMENT</small>
      </div>
    </div>
  );
}
export function AdminLayout({ children }: { children: ReactNode }) {
  const { actor, ready, store, logout } = useFarm();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [menu, setMenu] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const [profile, setProfile] = useState(false);
  if (!ready) return <div className="empty">Loading your workspace…</div>;
  if (!actor) return <Login />;
  if (actor.role === "FARM_USER") return <Login roleMismatch />;
  const low = store.products.filter(
    (x) => x.tenantId === actor.tenantId && x.stock < x.lowStock,
  );
  return (
    <div>
      <aside className={`admin-sidebar ${menu ? "open" : ""}`}>
        <Brand />
        <div className="nav-label">WORKSPACE</div>
        <nav>
          {navigation.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className={`admin-nav ${pathname === n.to || (n.to === "/farmers" && pathname.startsWith("/farmers/")) ? "active" : ""}`}
              onClick={() => setMenu(false)}
            >
              <n.icon size={17} />
              {n.label}
              {n.to === "/farmers" && (
                <span className="ml-auto text-[10px] opacity-70">
                  {
                    store.farmers.filter((x) => x.tenantId === actor.tenantId)
                      .length
                  }
                </span>
              )}
            </Link>
          ))}
          {actor.role === "SUPER_ADMIN" && (
            <Link
              to="/masters"
              className={`admin-nav ${pathname === "/masters" ? "active" : ""}`}
            >
              <ShieldCheck size={17} />
              Master Accounts
            </Link>
          )}
        </nav>
        <div className="admin-sidebar-footer">
          <p className="tiny opacity-60 mb-3">YOUR WORKSPACE</p>
          <div className="flex gap-3 items-center">
            <div className="avatar">PM</div>
            <div>
              <p className="text-xs font-medium text-cover-foreground">
                Prawn Management
              </p>
              <p className="text-[10px] mt-1 opacity-60">
                {actor.role === "SUPER_ADMIN"
                  ? "Platform administrator"
                  : "Master account"}
              </p>
            </div>
          </div>
        </div>
      </aside>
      <div className="admin-main">
        <header className="topbar">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              className="mobile-menu"
              aria-label="Open menu"
              onClick={() => setMenu(!menu)}
            >
              <Menu />
            </Button>
          </div>
          <div className="topbar-right">
            <Button
              size="icon"
              variant="ghost"
              aria-label="Notifications"
              onClick={() => setNotifications(!notifications)}
            >
              <Bell />
            </Button>
            <div className="h-7 border-l" />
            <Button
              variant="ghost"
              onClick={() => setProfile(!profile)}
              className="px-0 gap-3"
            >
              <span className="avatar">{initials(actor.name)}</span>
              <span className="text-left topbar-profile">
                <span className="block text-xs font-semibold">
                  {actor.name}
                </span>
                <span className="block text-[10px] muted mt-1">
                  {actor.role === "MASTER" ? "Master Admin" : "Super Admin"}
                </span>
              </span>
              <ChevronDown size={13} />
            </Button>
          </div>
          {notifications && (
            <div className="panel notification-list">
              <h3 className="font-semibold mb-4">Notifications</h3>
              {low.map((p) => (
                <p key={p.id} className="text-xs py-3 border-t">
                  {p.name} is running low · {p.stock} {p.unit}
                </p>
              ))}
              {!low.length && (
                <p className="muted text-xs">You’re all caught up.</p>
              )}
            </div>
          )}
          {profile && (
            <div className="panel notification-list">
              <Button
                variant="ghost"
                className="w-full justify-start"
                onClick={logout}
              >
                <LogOut />
                Sign out
              </Button>
            </div>
          )}
        </header>
        <main className="admin-content scroll-fade">{children}</main>
        <footer className="flex justify-between px-9 pb-6 text-[10px] muted">
          <span>© 2026 Prawn Management</span>
          <span>Growing together. Sustainably.</span>
        </footer>
      </div>
    </div>
  );
}
