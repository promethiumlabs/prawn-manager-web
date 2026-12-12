import { createFileRoute } from "@tanstack/react-router";
import { Farmers } from "@/features/farm/farmers";
export const Route = createFileRoute("/farmers")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { add?: boolean; q?: string | undefined } => ({
    add: search["add"] === true || search["add"] === "true",
    q: typeof search["q"] === "string" ? search["q"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Farmers | Prawn Management" },
      {
        name: "description",
        content:
          "Farmers for the Prawn Management prawn farm management workspace.",
      },
      { property: "og:title", content: "Farmers | Prawn Management" },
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
  const search = Route.useSearch();
  return (
    <Farmers
      initialAdd={search["add"] ?? false}
      initialQuery={search["q"] ?? ""}
    />
  );
}
