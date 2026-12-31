import { createFileRoute } from "@tanstack/react-router";
import { ExpenditurePage } from "@/features/expenditure/page";

export const Route = createFileRoute("/expenditure")({
  head: () => ({
    meta: [
      { title: "Expenditure Tracker | Prawn Management" },
      {
        name: "description",
        content: "Record and review expenses for your workspace.",
      },
    ],
  }),
  component: ExpenditurePage,
});
