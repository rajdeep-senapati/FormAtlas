"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { AnatomySex } from "@/data/anatomy";
import { AnatomyViewport } from "@/components/anatomy/AnatomyViewport";

export function PersonalizedAnatomy() {
  const [loading, setLoading] = useState(true);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [lockedSex, setLockedSex] = useState<AnatomySex | null>(null);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) {
      queueMicrotask(() => setLoading(false));
      return;
    }

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) {
        setIsSignedIn(false);
        setLoading(false);
        return;
      }
      setIsSignedIn(true);
      const saved = user.user_metadata?.anatomy_sex;
      if (saved === "male" || saved === "female") {
        setLockedSex(saved);
      }
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="bento-obsidian rounded-[28px] p-6 text-xs text-text-secondary">
        Loading your personalised anatomy model...
      </div>
    );
  }

  // Signed-in user whose anatomical profile isn't set yet
  if (isSignedIn && !lockedSex) {
    return (
      <div className="bento-obsidian rounded-[28px] p-6 sm:p-8 space-y-4 max-w-xl">
        <span className="text-[11px] font-mono uppercase tracking-wider text-rose-300">
          Personalisation Required
        </span>
        <h2 className="text-xl font-semibold text-white">
          Select Your Anatomical Profile
        </h2>
        <p className="text-xs text-text-secondary leading-relaxed">
          To keep FormAtlas personalised, male accounts only view the male
          anatomy model and female accounts only view the female anatomy model.
          Complete onboarding to set your anatomical profile.
        </p>
        <Link
          href="/onboarding"
          className="bento-cta-pill inline-flex min-h-[44px] items-center rounded-full px-6 text-xs font-semibold text-white"
        >
          Go to Onboarding
        </Link>
      </div>
    );
  }

  // Signed-in user locked strictly to their own model; guests see default preview
  return <AnatomyViewport mode="explorer" lockedSex={lockedSex ?? undefined} />;
}
