import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { AccountSettings } from "@/components/account/AccountSettings";

export const metadata: Metadata = {
  title: "Account",
  description: "Manage your FormAtlas account, subscription status, and onboarding.",
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return (
    <AppShell>
      <AccountSettings />
    </AppShell>
  );
}
