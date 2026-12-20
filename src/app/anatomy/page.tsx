import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { PersonalizedAnatomy } from "@/components/anatomy/PersonalizedAnatomy";

export const metadata: Metadata = {
  title: "3D Anatomy",
  description: "Interactive personalised 3D muscular anatomy explorer.",
  robots: { index: false, follow: false },
};

export default function AnatomyExplorerPage() {
  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-rose-400">
              Personalised Explorer
            </p>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-white">
              FormAtlas Anatomy
            </h1>
          </div>
          <Link
            href="/dashboard"
            className="glass-optical-pill inline-flex min-h-[44px] items-center justify-center rounded-full px-5 text-xs font-medium text-white hover:opacity-90 transition-opacity"
          >
            Back to Dashboard
          </Link>
        </div>

        <PersonalizedAnatomy />
      </div>
    </AppShell>
  );
}
