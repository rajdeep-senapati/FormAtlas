import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { CompanionWorkspace } from "@/components/companion/CompanionWorkspace";

export const metadata: Metadata = {
  title: "AI Coach",
  description:
    "Read-only AI Fitness Coach grounded in your assigned workout, nutrition, and recorded progress.",
  robots: { index: false, follow: false },
};

export default function CompanionPage() {
  return (
    <AppShell>
      <CompanionWorkspace />
    </AppShell>
  );
}
