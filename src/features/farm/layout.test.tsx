import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, it, vi } from "vitest";
import { AdminLayout } from "./layout";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => (
    <a href={to}>{children}</a>
  ),
  useRouterState: () => "/",
}));

vi.mock("./provider", () => ({
  useFarm: () => ({
    actor: { name: "Example Master", role: "MASTER", tenantId: "tenant" },
    ready: true,
    store: { products: [], farmers: [] },
    logout: vi.fn(),
  }),
}));

it("dismisses either top-bar popup on an outside click and keeps inside clicks open", () => {
  const outsideAction = vi.fn();
  render(
    <AdminLayout>
      <button onClick={outsideAction}>Page action</button>
    </AdminLayout>,
  );
  const notifications = screen.getByRole("button", { name: "Notifications" });
  const account = screen.getByRole("button", { name: "Account menu" });
  const outside = screen.getByRole("button", { name: "Page action" });

  fireEvent.click(notifications);
  fireEvent.click(screen.getByRole("heading", { name: "Notifications" }));
  expect(notifications).toHaveAttribute("aria-expanded", "true");
  fireEvent.click(outside);
  expect(screen.queryByRole("heading", { name: "Notifications" })).toBeNull();

  fireEvent.click(notifications);
  fireEvent.click(account);
  expect(notifications).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByRole("button", { name: "Sign out" })).toBeVisible();
  fireEvent.click(outside);
  expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  expect(outsideAction).toHaveBeenCalledTimes(2);
});
