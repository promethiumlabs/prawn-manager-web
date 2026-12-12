import { createFileRoute } from "@tanstack/react-router";
import { FarmerDetail } from "@/features/farm/farmer-detail";
export const Route = createFileRoute("/farmers_/$farmerId")({
  head: () => ({
    meta: [
      { title: "Farmer profile | Prawn Management" },
      {
        name: "description",
        content:
          "Farmer profile for the Prawn Management prawn farm management workspace.",
      },
      { property: "og:title", content: "Farmer profile | Prawn Management" },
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
  const { farmerId } = Route.useParams();
  return <FarmerDetail farmerId={farmerId} />;
}
