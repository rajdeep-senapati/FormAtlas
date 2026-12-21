"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { clearAllClientCache } from "@/lib/cache/clientCache";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_COMPANION_API_URL ?? "http://localhost:8000";

interface AccountInfo {
  user_id: string;
  email: string | null;
  role: string;
  entitlement: {
    tier: "free" | "pro";
    source: string | null;
    expires_at: string | null;
    can_regenerate_plans: boolean;
  };
}

export function AccountSettings() {
  const router = useRouter();
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [upgradeBilling, setUpgradeBilling] = useState<"monthly" | "yearly">("yearly");
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) {
      queueMicrotask(() =>
        setError("Supabase public env vars are not configured in .env.local.")
      );
      return;
    }

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session?.access_token) {
        setError("Sign in to view your account settings and subscription tier.");
        return;
      }
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/account/me`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setAccount((await res.json()) as AccountInfo);
      } catch {
        setError(
          `Could not verify subscription status with FastAPI at ${API_BASE_URL}.`
        );
      }
    });
  }, []);

  const handleSignOut = async () => {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    clearAllClientCache();
    router.push("/login");
    router.refresh();
  };

  const isPro = account?.entitlement.tier === "pro";
  const proPrice = upgradeBilling === "monthly" ? "₹99" : "₹999";
  const proPeriod = upgradeBilling === "monthly" ? "/ month" : "/ year";

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Upgrade to Pro Modal */}
      {showUpgradeModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="upgrade-pro-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-md p-4"
          onClick={() => setShowUpgradeModal(false)}
        >
          <div
            className="bento-obsidian w-full max-w-md rounded-[28px] p-6 sm:p-7 space-y-5 border-violet-400/45"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-flex rounded-full bg-violet-500/25 border border-violet-400/50 px-3 py-0.5 text-[10px] font-mono uppercase tracking-wider text-violet-100">
                  FormAtlas Pro
                </span>
                <h2 id="upgrade-pro-title" className="mt-2 text-xl font-semibold text-white">
                  Upgrade to Pro
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close upgrade dialog"
                onClick={() => setShowUpgradeModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.08] border border-white/15 text-sm text-white hover:bg-white/[0.14] cursor-pointer"
              >
                ×
              </button>
            </div>

            <div className="glass-optical-pill relative grid grid-cols-2 rounded-full p-1">
              <button
                type="button"
                onClick={() => setUpgradeBilling("monthly")}
                className={`min-h-[38px] rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  upgradeBilling === "monthly"
                    ? "bg-white/20 text-white"
                    : "text-text-secondary hover:text-white"
                }`}
              >
                Monthly (₹99)
              </button>
              <button
                type="button"
                onClick={() => setUpgradeBilling("yearly")}
                className={`min-h-[38px] rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  upgradeBilling === "yearly"
                    ? "bg-white/20 text-white"
                    : "text-text-secondary hover:text-white"
                }`}
              >
                Yearly (₹999) <span className="text-emerald-300 font-mono">−16%</span>
              </button>
            </div>

            <div className="glass-panel rounded-2xl p-4 space-y-2.5 text-xs text-slate-200">
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-semibold text-white tabular-nums">{proPrice}</span>
                <span className="text-text-secondary">{proPeriod}</span>
              </div>
              <ul className="space-y-1.5">
                <li>• Unlimited workout &amp; meal plan regeneration</li>
                <li>• Update plans whenever your budget or equipment changes</li>
                <li>• Up to 30 private progress photos (5× more storage)</li>
                <li>• Expanded AI Coach limits &amp; guidance</li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <a
                href={`https://mail.google.com/mail/?view=cm&fs=1&to=formatlas@zohomail.com&su=${encodeURIComponent(
                  `Upgrade to FormAtlas Pro (${upgradeBilling})`
                )}&body=${encodeURIComponent(
                  `Hi FormAtlas,\n\nI'd like to upgrade my account (${account?.email ?? "your email"}) to FormAtlas Pro (${proPrice} ${proPeriod}).\n`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="bento-cta-pill glass-sheen min-h-[46px] w-full inline-flex items-center justify-center rounded-full px-5 text-sm font-semibold text-white"
              >
                Request Pro Upgrade via Gmail ({proPrice}{proPeriod})
              </a>
              <p className="text-center text-[11px] text-text-muted flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1">
                <span>Manual activation —</span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText("formatlas@zohomail.com");
                    setCopiedEmail(true);
                    window.setTimeout(() => setCopiedEmail(false), 2000);
                  }}
                  className="text-sky-300 hover:text-white underline decoration-sky-400/40 underline-offset-2 cursor-pointer"
                >
                  {copiedEmail ? "Copied!" : "Copy formatlas@zohomail.com"}
                </button>
                <span>·</span>
                <Link href="/#plans" className="text-sky-300 hover:text-white">
                  Pricing
                </Link>
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="bento-obsidian rounded-[28px] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-wider text-sky-300">
              Account Settings
            </span>
            <h1 className="text-xl font-semibold text-white">
              Your FormAtlas Account
            </h1>
          </div>
          {account && (
            <span
              className={`rounded-full px-3 py-1 text-xs font-mono uppercase border ${
                account.entitlement.tier === "pro"
                  ? "bg-violet-500/25 border-violet-400/50 text-violet-100"
                  : "bg-white/[0.08] border-white/15 text-text-secondary"
              }`}
            >
              {account.entitlement.tier} Plan
            </span>
          )}
        </div>

        {error && (
          <p className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-xs text-amber-100">
            {error}
          </p>
        )}

        {account && (
          <dl className="grid gap-3 sm:grid-cols-2 text-xs">
            <div className="glass-panel rounded-2xl p-3.5">
              <dt className="text-[10px] font-mono uppercase text-text-muted">
                Email
              </dt>
              <dd className="mt-1 text-white font-medium truncate">
                {account.email ?? "—"}
              </dd>
            </div>
            <div className="glass-panel rounded-2xl p-3.5">
              <dt className="text-[10px] font-mono uppercase text-text-muted">
                Plan Regeneration
              </dt>
              <dd className="mt-1 text-white">
                {account.entitlement.can_regenerate_plans
                  ? "Unlocked (Pro active)"
                  : "Locked (Requires Pro plan)"}
              </dd>
            </div>
          </dl>
        )}

        <div className="grid gap-2.5 sm:grid-cols-2 pt-3 border-t border-white/10">
          <Link
            href="/onboarding"
            className="min-h-[44px] inline-flex items-center justify-center rounded-2xl bento-sky px-4 text-xs font-semibold text-white"
          >
            Complete / Review Onboarding
          </Link>
          {!isPro && (
            <button
              type="button"
              onClick={() => setShowUpgradeModal(true)}
              className="bento-cta-pill glass-sheen min-h-[44px] inline-flex items-center justify-center rounded-2xl px-4 text-xs font-semibold text-white cursor-pointer"
            >
              Upgrade to Pro
            </button>
          )}
          <Link
            href="/reset-password"
            className="min-h-[44px] inline-flex items-center justify-center rounded-2xl bg-white/[0.08] border border-white/15 px-4 text-xs font-medium text-white hover:bg-white/[0.14]"
          >
            Change Password
          </Link>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="min-h-[44px] rounded-2xl bg-rose-500/20 border border-rose-400/40 px-4 text-xs font-medium text-rose-100 hover:bg-rose-500/30 cursor-pointer"
          >
            Sign Out
          </button>
        </div>

        <p className="text-[11px] text-text-muted pt-1">
          Need help or have a complaint? Email{" "}
          <a
            href="mailto:formatlas@zohomail.com"
            className="text-sky-300 hover:text-white transition-colors"
          >
            formatlas@zohomail.com
          </a>
          .
        </p>
      </div>
    </div>
  );
}
