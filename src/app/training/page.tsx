import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { TrainingWorkspace } from "@/components/training/TrainingWorkspace";

export const metadata: Metadata = {
  title: "Training",
  description:
    "View your assigned personalised workout plan, exercise form guidance, and downloadable PDF schedule.",
  robots: { index: false, follow: false },
};

export default function TrainingPage() {
  return (
    <AppShell>
      <TrainingWorkspace />
    </AppShell>
  );
}
