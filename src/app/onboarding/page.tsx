import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";

export const metadata: Metadata = {
  title: "Onboarding — FormAtlas",
  description:
    "Complete your FormAtlas onboarding to generate your personalised workout and OR-Tools optimised nutrition plans.",
};

export default function OnboardingPage() {
  return (
    <AppShell>
      <OnboardingWizard />
    </AppShell>
  );
}
