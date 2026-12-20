import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { NutritionWorkspace } from "@/components/nutrition/NutritionWorkspace";

export const metadata: Metadata = {
  title: "Nutrition — FormAtlas",
  description:
    "View your assigned personalised nutrition plan, daily meal breakdown, budget overview, food substitutions, and downloadable PDF.",
};

export default function NutritionPage() {
  return (
    <AppShell>
      <NutritionWorkspace />
    </AppShell>
  );
}
