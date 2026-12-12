import { createFileRoute } from "@tanstack/react-router";
import { Reports } from "@/features/farm/reports";
export const Route = createFileRoute("/reports")({
  head: () => ({
    meta: [
      { title: "Reports | Prawn Management" },
      {
        name: "description",
        content:
          "Reports for the Prawn Management prawn farm management workspace.",
      },
      { property: "og:title", content: "Reports | Prawn Management" },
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
  return <Reports />;
}
