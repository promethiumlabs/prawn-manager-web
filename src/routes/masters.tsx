import { createFileRoute } from "@tanstack/react-router";
import { Masters } from "@/features/farm/masters";
export const Route = createFileRoute("/masters")({
  head: () => ({
    meta: [
      { title: "Master accounts | Prawn Management" },
      {
        name: "description",
        content:
          "Master accounts for the Prawn Management prawn farm management workspace.",
      },
      { property: "og:title", content: "Master accounts | Prawn Management" },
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
  return <Masters />;
}
