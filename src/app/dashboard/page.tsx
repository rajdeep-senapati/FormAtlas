import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { DashboardOverview } from "@/components/dashboard/DashboardOverview";

export const metadata: Metadata = {
  title: "Overview",
  description:
    "Your personalised FormAtlas fitness dashboard with quick access to the 3D Anatomy Explorer and AI Coach.",
  robots: { index: false, follow: false },
};

export default function DashboardPage() {
  return (
    <AppShell>
      <DashboardOverview />
    </AppShell>
  );
}
