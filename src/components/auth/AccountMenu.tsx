"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  clearAllClientCache,
  fetchWithCache,
  getCachedEntry,
} from "@/lib/cache/clientCache";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_COMPANION_API_URL ?? "http://localhost:8000";

interface AccountMeResponse {
  entitlement?: { tier?: string };
}

export function AccountMenu() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [tier, setTier] = useState<"free" | "pro">("free");
  const [tierResolved, setTierResolved] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) {
      queueMicrotask(() => setLoaded(true));
      return;
    }

    const extractName = (
      user: { email?: string; user_metadata?: Record<string, unknown> } | null
    ) => {
      if (!user) return null;
      const metaName =
        typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name.trim()
          : "";
      if (metaName) return metaName;
      return user.email ?? null;
    };

    const loadTier = async (userId: string, accessToken: string) => {
      const cached = userId
        ? getCachedEntry<AccountMeResponse>(userId, "account:me")
        : null;
      if (cached) {
        const cachedTier = cached.data.entitlement?.tier === "pro" ? "pro" : "free";
        setTier(cachedTier);
        setTierResolved(true);
        document.documentElement.dataset.tier = cachedTier;
        if (!cached.isStale) return;
      }

      try {
        const data = await fetchWithCache(
          userId || "anon",
          "account:me",
          async () => {
            const res = await fetch(`${API_BASE_URL}/api/v1/account/me`, {
              headers: { Authorization: `Bearer ${accessToken}` },
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return (await res.json()) as AccountMeResponse;
          }
        );
        const resolvedTier = data.entitlement?.tier === "pro" ? "pro" : "free";
        setTier(resolvedTier);
        setTierResolved(true);
        document.documentElement.dataset.tier = resolvedTier;
      } catch {
        // Keep current/cached tier silently on transient error
        if (!cached) {
          setTierResolved(true);
        }
      }
    };

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      const user = session?.user ?? null;
      setDisplayName(extractName(user));
      if (session?.access_token && user) {
        await loadTier(user.id, session.access_token);
      } else {
        setTier("free");
        setTierResolved(true);
      }
      setLoaded(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user ?? null;
      setDisplayName(extractName(user));
      if (session?.access_token && user) {
        void loadTier(user.id, session.access_token);
      } else {
        clearAllClientCache();
        setTier("free");
        setTierResolved(true);
      }
      setLoaded(true);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!tierResolved) return;
    document.documentElement.dataset.tier = tier;
  }, [tier, tierResolved]);

  const handleSignOut = async () => {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    clearAllClientCache();
    setDisplayName(null);
    setTier("free");
    setTierResolved(true);
    document.documentElement.dataset.tier = "free";
    router.push("/login");
    router.refresh();
  };

  if (!loaded || !displayName) {
    return (
      <Link
        href="/login"
        className="flex items-center gap-2.5 rounded-2xl bg-white/5 border border-white/10 p-2.5 hover:bg-white/10 transition-colors"
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-full bento-sky text-xs font-semibold text-white shrink-0">
          FA
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium text-white truncate">Sign In</p>
          <p className="text-[11px] text-text-muted truncate">
            FormAtlas Account
          </p>
        </div>
      </Link>
    );
  }

  const initials = displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const isPro = tier === "pro";

  return (
    <div
      className={`space-y-2 rounded-2xl p-2.5 border transition-colors ${
        isPro
          ? "bg-violet-500/[0.08] border-violet-400/35"
          : "bg-white/5 border-white/10"
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white shrink-0 ${
            isPro
              ? "bento-violet ring-1 ring-violet-300/60"
              : "bento-sky"
          }`}
        >
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="text-xs font-medium text-white truncate">
              {displayName}
            </p>
            {isPro && (
              <span className="rounded-full bg-violet-500/30 border border-violet-300/50 px-1.5 py-0.5 text-[9px] font-mono font-semibold text-violet-100 leading-none shrink-0">
                PRO
              </span>
            )}
          </div>
          <p
            className={`text-[11px] truncate ${
              isPro ? "text-violet-200/90" : "text-emerald-300/90"
            }`}
          >
            {isPro ? "Pro Member" : "Free Plan"}
          </p>
        </div>
      </div>
      <div className="flex gap-1.5">
        <Link
          href="/account"
          className="flex-1 min-h-[34px] inline-flex items-center justify-center rounded-xl bg-white/[0.06] border border-white/10 text-[11px] font-medium text-text-secondary hover:text-white hover:bg-white/[0.12] transition-colors"
        >
          Account
        </Link>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="flex-1 min-h-[34px] rounded-xl bg-white/[0.06] border border-white/10 text-[11px] font-medium text-text-secondary hover:text-white hover:bg-white/[0.12] transition-colors cursor-pointer"
        >
          Sign Out
        </button>
      </div>
    </div>
  );
}
