import { createFileRoute } from "@tanstack/react-router";
import { Inventory } from "@/features/farm/inventory";
export const Route = createFileRoute("/inventory")({
  head: () => ({
    meta: [
      { title: "Inventory | Prawn Management" },
      {
        name: "description",
        content:
          "Inventory for the Prawn Management prawn farm management workspace.",
      },
      { property: "og:title", content: "Inventory | Prawn Management" },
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
  return <Inventory />;
}
