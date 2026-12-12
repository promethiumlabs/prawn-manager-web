import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/features/farm/dashboard";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard | Prawn Management" },
      {
        name: "description",
        content:
          "Dashboard for the Prawn Management prawn farm management workspace.",
      },
      { property: "og:title", content: "Dashboard | Prawn Management" },
      {
        property: "og:description",
        content:
          "Manage farms, ponds and aquaculture operations with Prawn Management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return <Dashboard />;
}
