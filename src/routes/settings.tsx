import { createFileRoute } from "@tanstack/react-router";
import { Settings } from "@/features/farm/settings";
export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings | Prawn Management" },
      {
        name: "description",
        content:
          "Settings for the Prawn Management prawn farm management workspace.",
      },
      { property: "og:title", content: "Settings | Prawn Management" },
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
  return <Settings />;
}
