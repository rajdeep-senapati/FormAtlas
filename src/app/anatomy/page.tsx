import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { AnatomyViewport } from "@/components/anatomy/AnatomyViewport";

export default function AnatomyExplorerPage() {
  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-rose-400">
              Full-Screen Explorer
            </p>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-white">
              FormAtlas Anatomy
            </h1>
          </div>
          <Link
            href="/"
            className="bento-glass-nav inline-flex min-h-[44px] items-center justify-center rounded-full px-5 text-xs font-medium text-white hover:opacity-90 transition-opacity"
          >
            Back to Dashboard
          </Link>
        </div>

        <AnatomyViewport mode="explorer" />
      </div>
    </AppShell>
  );
}
