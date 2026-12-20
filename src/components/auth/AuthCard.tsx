"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { FormAtlasLogo } from "@/components/ui/FormAtlasLogo";

interface AuthCardProps {
  mode: "login" | "signup";
}

function getSafeNextPath(raw: string | null): string {
  if (raw && raw.startsWith("/") && !raw.startsWith("//")) {
    return raw;
  }
  return "/dashboard";
}

export function checkPasswordStrength(password: string) {
  return {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasSpecial: /[^A-Za-z0-9]/.test(password),
  };
}

export function AuthCard({ mode }: AuthCardProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get("next"));
  const { isConfigured } = getSupabasePublicEnv();

  const [checkingSession, setCheckingSession] = useState(true);
  const [activeUserLabel, setActiveUserLabel] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    searchParams.get("error") === "auth_callback_failed"
      ? "Email confirmation link expired or failed. Please try signing in again."
      : null
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const strength = checkPasswordStrength(password);
  const isStrongPassword =
    strength.minLength && strength.hasUpper && strength.hasSpecial;

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) {
      queueMicrotask(() => setCheckingSession(false));
      return;
    }

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        const metaName =
          typeof user.user_metadata?.full_name === "string"
            ? user.user_metadata.full_name.trim()
            : "";
        setActiveUserLabel(metaName || user.email || "Member");
      }
      setCheckingSession(false);
    });
  }, []);

  const handleSignOut = async () => {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setActiveUserLabel(null);
    router.refresh();
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!isConfigured) {
      setError(
        "Authentication is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local."
      );
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Enter a valid email address.");
      return;
    }

    if (mode === "signup" && !isStrongPassword) {
      setError(
        "Password must be at least 8 characters and include an uppercase letter and a special character."
      );
      return;
    }

    setLoading(true);
    try {
      if (mode === "login") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (signInError) {
          setError(signInError.message);
          return;
        }
        router.push(nextPath);
        router.refresh();
      } else {
        const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
          nextPath
        )}`;
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo,
            data: {
              full_name: fullName.trim() || undefined,
            },
          },
        });
        if (signUpError) {
          setError(signUpError.message);
          return;
        }
        // Supabase returns identities: [] when the email is already registered (email enumeration protection)
        if (
          data.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          setError(
            "An account with this email already exists. Please sign in with your existing password instead."
          );
          return;
        }
        if (data.session) {
          router.push("/onboarding");
          router.refresh();
        } else {
          setNotice(
            "Account created. Check your email to confirm your FormAtlas account, then sign in."
          );
          setPassword("");
        }
      }
    } catch {
      setError("Unable to complete authentication. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (checkingSession) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4">
        <div className="bento-obsidian rounded-[28px] px-8 py-6 text-xs text-text-secondary">
          Checking session...
        </div>
      </div>
    );
  }

  if (activeUserLabel) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4 py-10">
        <div className="bento-obsidian liquid-enter w-full max-w-md rounded-[28px] p-6 sm:p-8 space-y-5 text-center">
          <div className="flex justify-center">
            <FormAtlasLogo size={42} />
          </div>
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-3 py-0.5 text-[11px] font-mono text-emerald-200">
              Already Signed In
            </span>
            <h1 className="text-xl font-semibold text-white">
              Welcome back, {activeUserLabel}
            </h1>
            <p className="text-xs text-text-secondary">
              Your FormAtlas account is already signed in on this browser.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 pt-2">
            <Link
              href="/dashboard"
              className="bento-cta-pill min-h-[46px] inline-flex items-center justify-center rounded-full text-sm font-semibold text-white"
            >
              Go to Dashboard
            </Link>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="glass-optical-pill min-h-[44px] rounded-full text-xs font-medium text-text-secondary hover:text-white cursor-pointer"
            >
              Sign Out &amp; Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-10">
      <div className="bento-obsidian liquid-enter w-full max-w-md rounded-[28px] p-6 sm:p-8 space-y-6">
        <div className="space-y-2 text-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2.5"
          >
            <FormAtlasLogo size={38} />
            <span className="text-base font-semibold tracking-tight text-white">
              FormAtlas
            </span>
          </Link>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-white pt-1">
            {mode === "login" ? "Sign in to FormAtlas" : "Create your account"}
          </h1>
          <p className="text-xs text-text-secondary">
            {mode === "login"
              ? "Access your personalised plans and AI Fitness Companion."
              : "Register with FormAtlas to save your plans and use the Companion."}
          </p>
        </div>

        {!isConfigured && (
          <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3.5 text-xs text-amber-100 space-y-1">
            <p className="font-semibold">Supabase Configuration Required</p>
            <p className="text-text-secondary">
              Add <span className="font-mono text-white">NEXT_PUBLIC_SUPABASE_URL</span>{" "}
              and{" "}
              <span className="font-mono text-white">
                NEXT_PUBLIC_SUPABASE_ANON_KEY
              </span>{" "}
              to <span className="font-mono text-white">.env.local</span>, then
              restart <span className="font-mono text-white">npm run dev</span>.
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" && (
            <div className="space-y-1.5">
              <label
                htmlFor="auth-fullname"
                className="block text-xs font-medium text-text-secondary"
              >
                Full Name
              </label>
              <input
                id="auth-fullname"
                type="text"
                autoComplete="name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="min-h-[44px] w-full rounded-2xl bg-white/[0.06] border border-white/15 px-4 text-sm text-white placeholder:text-text-muted focus:outline-none focus:border-sky-400/60"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="auth-email"
              className="block text-xs font-medium text-text-secondary"
            >
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="min-h-[44px] w-full rounded-2xl bg-white/[0.06] border border-white/15 px-4 text-sm text-white placeholder:text-text-muted focus:outline-none focus:border-sky-400/60"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="auth-password"
              className="block text-xs font-medium text-text-secondary"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                mode === "login" ? "Enter your password" : "Create a strong password"
              }
              className="min-h-[44px] w-full rounded-2xl bg-white/[0.06] border border-white/15 px-4 text-sm text-white placeholder:text-text-muted focus:outline-none focus:border-sky-400/60"
            />

            {mode === "signup" && (
              <ul className="pt-1 space-y-1 text-[11px]">
                <li
                  className={
                    strength.minLength ? "text-emerald-300" : "text-text-muted"
                  }
                >
                  {strength.minLength ? "✓" : "○"} At least 8 characters
                </li>
                <li
                  className={
                    strength.hasUpper ? "text-emerald-300" : "text-text-muted"
                  }
                >
                  {strength.hasUpper ? "✓" : "○"} At least 1 uppercase letter (A–Z)
                </li>
                <li
                  className={
                    strength.hasSpecial ? "text-emerald-300" : "text-text-muted"
                  }
                >
                  {strength.hasSpecial ? "✓" : "○"} At least 1 special character (!@#$%...)
                </li>
              </ul>
            )}
          </div>

          {error && (
            <p className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-100">
              {error}
            </p>
          )}

          {notice && (
            <p className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-100">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !isConfigured || (mode === "signup" && !isStrongPassword)}
            className="bento-cta-pill glass-sheen min-h-[46px] w-full rounded-full text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
          >
            {loading
              ? mode === "login"
                ? "Signing in..."
                : "Creating account..."
              : mode === "login"
                ? "Sign In"
                : "Create Account"}
          </button>
        </form>

        <div className="space-y-2 text-center text-xs text-text-secondary">
          {mode === "login" ? (
            <>
              <p>
                <Link
                  href="/forgot-password"
                  className="text-text-muted hover:text-white transition-colors"
                >
                  Forgot password?
                </Link>
              </p>
              <p>
                New to FormAtlas?{" "}
                <Link
                  href={`/signup${nextPath !== "/dashboard" ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
                  className="font-medium text-sky-300 hover:text-sky-200"
                >
                  Create an account
                </Link>
              </p>
            </>
          ) : (
            <p>
              Already have an account?{" "}
              <Link
                href={`/login${nextPath !== "/dashboard" ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
                className="font-medium text-sky-300 hover:text-sky-200"
              >
                Sign in
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
