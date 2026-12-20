import Link from "next/link";
import type { Metadata } from "next";
import { FormAtlasLogo } from "@/components/ui/FormAtlasLogo";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms governing use of the FormAtlas platform.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <main className="min-h-screen text-text-primary px-4 py-10 sm:py-14 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link href="/" className="glass-optical-pill inline-flex items-center gap-2.5 rounded-full px-4 py-2">
          <FormAtlasLogo size={26} />
          <span className="text-sm font-semibold text-white">FormAtlas</span>
        </Link>
        <Link href="/" className="text-xs text-sky-300 hover:text-white transition-colors">
          ← Back to Home
        </Link>
      </div>

      <article className="bento-obsidian rounded-[28px] p-6 sm:p-8 space-y-5 text-xs sm:text-sm text-text-secondary leading-relaxed">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-sky-300">
            Legal · Updated December 2026
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-white">
            Terms of Service
          </h1>
        </div>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-white">1. Accounts &amp; Access</h2>
          <p>
            You are responsible for safeguarding your FormAtlas login credentials
            and ensuring the details you enter during onboarding are accurate.
            Accounts are personal and non-transferable.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-white">2. Free &amp; Pro Plans</h2>
          <p>
            Free accounts include onboarding, initial personalised workout and
            nutrition plans, 3D anatomy, progress tracking, and quota-limited AI
            Coach access. Regenerating saved plans anytime is available on
            FormAtlas Pro.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-white">3. Read-Only AI Coach</h2>
          <p>
            The AI Fitness Coach provides educational explanations and temporary
            suggestions only. It cannot permanently overwrite your saved plans,
            onboarding details, or account status.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-white">4. Complaints &amp; Support</h2>
          <p>
            For questions, billing inquiries, or complaints, contact{" "}
            <a
              href="mailto:formatlas@zohomail.com"
              className="text-sky-300 hover:text-white underline decoration-sky-400/40 underline-offset-2"
            >
              formatlas@zohomail.com
            </a>
            .
          </p>
        </section>
      </article>

      <footer className="flex flex-wrap items-center justify-between gap-3 px-2 text-xs text-text-muted">
        <span>
          Made by{" "}
          <a
            href="https://rajdeep-senapati.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-300 hover:text-white transition-colors"
          >
            Rajdeep Senapati
          </a>
        </span>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
          <Link href="/disclaimer" className="hover:text-white transition-colors">Health Disclaimer</Link>
        </div>
      </footer>
    </main>
  );
}
