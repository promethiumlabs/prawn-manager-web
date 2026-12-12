import { createFileRoute } from "@tanstack/react-router";
import { ConfigurationPage } from "@/features/farm/configuration";

export const Route = createFileRoute("/applications")({
  head: () => ({
    meta: [
      { title: "Applications | Prawn Management" },
      {
        name: "description",
        content:
          "Applications for the Prawn Management prawn farm management workspace.",
      },
      { property: "og:title", content: "Applications | Prawn Management" },
      {
        property: "og:description",
        content:
          "Manage farms, ponds and aquaculture operations with Prawn Management.",
      },
    ],
  }),
  component: () => <ConfigurationPage kind="applications" />,
});
