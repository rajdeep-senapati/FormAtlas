import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { CompanionWorkspace } from "@/components/companion/CompanionWorkspace";

export const metadata: Metadata = {
  title: "AI Companion — FormAtlas",
  description:
    "Read-only AI Fitness Companion grounded in your assigned workout, nutrition, and recorded progress.",
};

export default function CompanionPage() {
  return (
    <AppShell>
      <CompanionWorkspace />
    </AppShell>
  );
}
