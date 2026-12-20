import Link from "next/link";
import type { Metadata } from "next";
import { FormAtlasLogo } from "@/components/ui/FormAtlasLogo";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How FormAtlas protects your account, fitness data, and private progress photos.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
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
            Privacy Policy
          </h1>
        </div>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-white">1. Data We Collect</h2>
          <p>
            When you create a FormAtlas account, we save your name, email
            address, fitness goals, body metrics, workout and diet preferences,
            logged progress, and any optional progress photos you choose to upload.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-white">2. Private Progress Photos</h2>
          <p>
            Progress photos are completely optional and kept private to your
            account. They are never made public, never shared with third-party
            advertisers, and never used to train AI models. You can delete your
            photos anytime from the Progress page.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-white">3. AI Coach</h2>
          <p>
            When you chat with the AI Fitness Coach, only relevant text from
            your saved workout, nutrition, or progress summary is used to answer
            your question. Your photos are not sent to the AI chat.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-white">4. Security, Deletion &amp; Complaints</h2>
          <p>
            Account data is strictly protected so only you can access your own
            records. You may delete your photos anytime or email{" "}
            <a
              href="mailto:formatlas@zohomail.com"
              className="text-sky-300 hover:text-white underline decoration-sky-400/40 underline-offset-2"
            >
              formatlas@zohomail.com
            </a>{" "}
            for data requests, privacy questions, or complaints.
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
          <Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
          <Link href="/disclaimer" className="hover:text-white transition-colors">Health Disclaimer</Link>
        </div>
      </footer>
    </main>
  );
}
