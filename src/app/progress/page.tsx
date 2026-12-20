import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { ProgressWorkspace } from "@/components/progress/ProgressWorkspace";

export const metadata: Metadata = {
  title: "Progress — FormAtlas",
  description:
    "Track your recorded body metrics, private progress photos, workout consistency, nutrition adherence, and chronological milestones.",
};

export default function ProgressPage() {
  return (
    <AppShell>
      <ProgressWorkspace />
    </AppShell>
  );
}
