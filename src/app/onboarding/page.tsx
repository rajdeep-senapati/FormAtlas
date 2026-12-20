import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";

export const metadata: Metadata = {
  title: "Onboarding",
  description:
    "Complete your FormAtlas onboarding to generate your personalised workout and budget-optimised nutrition plans.",
  robots: { index: false, follow: false },
};

export default function OnboardingPage() {
  return (
    <AppShell>
      <OnboardingWizard />
    </AppShell>
  );
}
