import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { TrainingWorkspace } from "@/components/training/TrainingWorkspace";

export const metadata: Metadata = {
  title: "Training — FormAtlas",
  description:
    "View your assigned personalised workout plan, exercise form guidance, downloadable PDF schedule, and read-only AI Fitness Companion.",
};

export default function TrainingPage() {
  return (
    <AppShell>
      <TrainingWorkspace />
    </AppShell>
  );
}
