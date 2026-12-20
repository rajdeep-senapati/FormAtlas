"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export default function ForgotPasswordPage() {
  const { isConfigured } = getSupabasePublicEnv();
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const supabase = createClient();
    if (!supabase) {
      setError("Supabase public env vars are not configured in .env.local.");
      return;
    }
    setLoading(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        { redirectTo: `${window.location.origin}/reset-password` }
      );
      if (resetError) {
        setError(resetError.message);
      } else {
        setNotice(
          "If an account exists for that email, a password reset link has been sent."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen text-text-primary flex items-center justify-center px-4">
      <div className="bento-obsidian w-full max-w-md rounded-[28px] p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-1">
          <h1 className="text-xl font-semibold text-white">Reset Password</h1>
          <p className="text-xs text-text-secondary">
            Enter your FormAtlas email to receive a reset link.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="min-h-[44px] w-full rounded-2xl bg-white/[0.06] border border-white/15 px-4 text-sm text-white placeholder:text-text-muted"
          />
          {error && (
            <p className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-100">
              {error}
            </p>
          )}
          {notice && (
            <p className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-100">
              {notice}
            </p>
          )}
          <button
            type="submit"
            disabled={loading || !isConfigured}
            className="bento-cta-pill min-h-[46px] w-full rounded-full text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
          >
            {loading ? "Sending..." : "Send Reset Link"}
          </button>
        </form>

        <p className="text-center text-xs text-text-secondary">
          <Link href="/login" className="text-sky-300 hover:text-sky-200">
            Back to Sign In
          </Link>
        </p>
      </div>
    </main>
  );
}
