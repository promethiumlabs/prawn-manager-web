import { createFileRoute } from "@tanstack/react-router";
import { ConfigurationPage } from "@/features/farm/configuration";
export const Route = createFileRoute("/feeding-timings")({
  head: () => ({
    meta: [
      { title: "Feeding timings | Prawn Management" },
      {
        name: "description",
        content:
          "Feeding timings for the Prawn Management prawn farm management workspace.",
      },
      { property: "og:title", content: "Feeding timings | Prawn Management" },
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
  return <ConfigurationPage kind="timings" />;
}
