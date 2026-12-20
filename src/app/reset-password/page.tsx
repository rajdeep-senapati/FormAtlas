"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const hasMinLen = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const isStrong = hasMinLen && hasUpper && hasSpecial;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!isStrong) {
      setError(
        "Password must be at least 8 characters and include an uppercase letter and a special character."
      );
      return;
    }
    const supabase = createClient();
    if (!supabase) {
      setError("Supabase public env vars are not configured in .env.local.");
      return;
    }
    setLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });
      if (updateError) {
        setError(updateError.message);
      } else {
        setNotice("Password updated successfully.");
        setTimeout(() => router.push("/account"), 1200);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen text-text-primary flex items-center justify-center px-4">
      <div className="bento-obsidian w-full max-w-md rounded-[28px] p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-1">
          <h1 className="text-xl font-semibold text-white">
            Set a New Password
          </h1>
          <p className="text-xs text-text-secondary">
            Choose a strong password for your FormAtlas account.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Strong password (8+ chars, A-Z, symbol)"
            className="min-h-[44px] w-full rounded-2xl bg-white/[0.06] border border-white/15 px-4 text-sm text-white placeholder:text-text-muted"
          />
          <ul className="space-y-1 text-[11px]">
            <li className={hasMinLen ? "text-emerald-300" : "text-text-muted"}>
              {hasMinLen ? "✓" : "○"} At least 8 characters
            </li>
            <li className={hasUpper ? "text-emerald-300" : "text-text-muted"}>
              {hasUpper ? "✓" : "○"} At least 1 uppercase letter (A–Z)
            </li>
            <li className={hasSpecial ? "text-emerald-300" : "text-text-muted"}>
              {hasSpecial ? "✓" : "○"} At least 1 special character (!@#$%...)
            </li>
          </ul>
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
            disabled={loading || !isStrong}
            className="bento-cta-pill min-h-[46px] w-full rounded-full text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
          >
            {loading ? "Updating..." : "Update Password"}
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
