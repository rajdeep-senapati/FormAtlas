import Link from "next/link";
import type { Metadata } from "next";
import { FormAtlasLogo } from "@/components/ui/FormAtlasLogo";

export const metadata: Metadata = {
  title: "Health & Scientific Disclaimer",
  description: "Important health, nutrition estimate, and scientific guidance disclaimers.",
  alternates: { canonical: "/disclaimer" },
};

export default function DisclaimerPage() {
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
          <p className="text-[11px] font-mono uppercase tracking-wider text-rose-300">
            Health Notice · Updated December 2026
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-white">
            Health &amp; Scientific Disclaimer
          </h1>
        </div>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-white">1. Not Medical Advice</h2>
          <p>
            FormAtlas provides general fitness, exercise, and nutrition guidance
            based on published science and rule-based calculations. It is not a
            medical service and does not diagnose, treat, or prevent any health
            condition. Consult a qualified doctor or physiotherapist before
            starting a new training or diet plan, especially if you have an
            injury or medical condition.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-white">2. Estimates &amp; Metrics</h2>
          <p>
            Food prices shown in ₹ INR are estimated regional reference values,
            not live store prices. BMI and body-fat estimates are general
            screening tools and not clinical measurements. Progress photos are
            visual references only.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-white">3. Concerns &amp; Complaints</h2>
          <p>
            If you spot an issue or have a concern about any guidance shown on
            FormAtlas, email{" "}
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
          <Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
        </div>
      </footer>
    </main>
  );
}
