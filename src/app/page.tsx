import Link from "next/link";
import { FormAtlasLogo } from "@/components/ui/FormAtlasLogo";
import { PricingSection } from "@/components/landing/PricingSection";

const PILLARS = [
  {
    eyebrow: "Smart Workout Engine",
    title: "Built Around Your Real Equipment",
    description:
      "Every exercise matches your confirmed gear, experience, schedule, and joint comfort—with clear form cues, target muscles, and demo links.",
    accent: "text-sky-300",
    glow: "from-sky-500/20 via-indigo-500/5 to-transparent",
  },
  {
    eyebrow: "Budget Meal Optimiser",
    title: "Science-Based Nutrition in ₹ INR",
    description:
      "Accurate nutrition math builds daily meals around your calorie, protein, diet preference, food likes/dislikes, and real Indian grocery budget.",
    accent: "text-emerald-300",
    glow: "from-emerald-500/20 via-cyan-500/5 to-transparent",
  },
  {
    eyebrow: "Personalised 3D Anatomy",
    title: "Know Every Muscle You Train",
    description:
      "Interactive, gender-personalised 3D muscular anatomy links every movement straight to the muscles doing the work.",
    accent: "text-rose-300",
    glow: "from-rose-500/20 via-pink-500/5 to-transparent",
  },
  {
    eyebrow: "Read-Only AI Coach",
    title: "Instant Answers, Zero Plan Drift",
    description:
      "Your personal AI Coach explains every workout and meal choice and suggests busy-day adjustments without silently rewriting your saved plan.",
    accent: "text-violet-300",
    glow: "from-violet-500/20 via-fuchsia-500/5 to-transparent",
  },
];

const STEPS = [
  {
    step: "01",
    title: "Tell Us Your Reality",
    text: "Complete a quick 3-step onboarding with your name, anatomical profile, goals, equipment, diet preference, and daily ₹ budget.",
  },
  {
    step: "02",
    title: "Get Your Blueprint",
    text: "FormAtlas deterministically computes your weekly training split and budget-friendly daily meal plan in seconds.",
  },
  {
    step: "03",
    title: "Train, Track & Ask",
    text: "Download clean PDFs, log real progress and private photos, explore your 3D anatomy, and chat with your AI Coach.",
  },
];

export default function LandingPage() {
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://getformatlas.vercel.app";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "FormAtlas",
    url: siteUrl,
    applicationCategory: "HealthApplication",
    operatingSystem: "Web",
    description:
      "FormAtlas provides personalised workout plans built around confirmed equipment, budget-optimised INR meal plans, interactive 3D muscular anatomy, and a read-only AI Fitness Coach.",
    author: {
      "@type": "Person",
      name: "Rajdeep Senapati",
      url: "https://rajdeep-senapati.vercel.app",
    },
    creator: {
      "@type": "Person",
      name: "Rajdeep Senapati",
      url: "https://rajdeep-senapati.vercel.app",
    },
    offers: [
      { "@type": "Offer", price: "0", priceCurrency: "INR", name: "Free" },
      { "@type": "Offer", price: "99", priceCurrency: "INR", name: "Pro Monthly" },
      { "@type": "Offer", price: "999", priceCurrency: "INR", name: "Pro Yearly" },
    ],
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden text-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Top Glass Navigation */}
      <header className="sticky top-3 sm:top-4 z-30 mx-auto max-w-6xl px-2.5 sm:px-6">
        <nav
          aria-label="Landing navigation"
          className="glass-optical-pill flex items-center justify-between gap-2 sm:gap-4 rounded-full px-3 sm:px-6 py-2 sm:py-2.5"
        >
          <Link href="/" className="flex items-center gap-2 shrink-0 min-w-0">
            <FormAtlasLogo size={28} />
            <span className="text-xs sm:text-base font-semibold tracking-tight text-white">
              FormAtlas
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-6 text-xs font-medium text-text-secondary">
            <a href="#science" className="hover:text-white transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-white transition-colors">
              How It Works
            </a>
            <a href="#plans" className="hover:text-white transition-colors">
              Pricing
            </a>
            <Link href="/dashboard" className="hover:text-white transition-colors">
              Dashboard
            </Link>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <Link
              href="/login"
              className="min-h-[36px] sm:min-h-[38px] inline-flex items-center justify-center rounded-full px-2.5 sm:px-3.5 text-[11px] sm:text-xs font-medium text-slate-200 hover:text-white hover:bg-white/[0.08] transition-colors whitespace-nowrap"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="bento-cta-pill glass-sheen min-h-[36px] sm:min-h-[38px] inline-flex items-center justify-center rounded-full px-3 sm:px-4 text-[11px] sm:text-xs font-semibold text-white whitespace-nowrap"
            >
              Get Started
            </Link>
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 pt-14 sm:pt-20 pb-20 space-y-24">
        {/* Hero */}
        <section className="text-center max-w-4xl mx-auto space-y-7">
          <div className="liquid-enter glass-optical-pill inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[11px] font-mono uppercase tracking-wider text-sky-200">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" />
            <span>Science-Backed Training &amp; Nutrition</span>
          </div>

          <h1 className="liquid-enter-delay-1 text-3xl sm:text-6xl font-semibold tracking-tight leading-[1.08] text-white">
            The best and{" "}
            <span className="bg-gradient-to-r from-sky-300 via-violet-300 to-rose-300 bg-clip-text text-transparent">
              scientific-based
            </span>{" "}
            workout and diet recommender.
          </h1>

          <p className="liquid-enter-delay-2 mx-auto max-w-2xl text-sm sm:text-lg text-slate-200 leading-relaxed">
            No gym? No equipment? No problem. There&apos;s always a way to get
            stronger. Personalised workouts, ₹ INR budget meal plans, 3D
            anatomy, and your AI Coach — all in one liquid-glass workspace.
          </p>

          <div className="liquid-enter-delay-2 flex flex-wrap items-center justify-center gap-3.5 pt-1">
            <Link
              href="/signup"
              className="bento-cta-pill glass-sheen inline-flex min-h-[52px] items-center gap-2.5 rounded-full px-7 text-sm font-semibold text-white"
            >
              <span>Create Free Account</span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link
              href="/dashboard"
              className="glass-optical-pill glass-sheen inline-flex min-h-[52px] items-center rounded-full px-7 text-sm font-semibold text-white hover:bg-white/[0.14] transition-colors"
            >
              Preview Dashboard
            </Link>
          </div>
        </section>

        {/* Visual Product Showcase */}
        <section
          aria-label="FormAtlas live platform preview"
          className="liquid-enter-delay-2 relative mx-auto max-w-5xl"
        >
          <div className="bento-obsidian rounded-[32px] p-4 sm:p-6 overflow-hidden">
            <div className="relative rounded-[24px] overflow-hidden border border-white/15 bg-gradient-to-br from-[#0b1022] via-[#130d24] to-[#081520] p-5 sm:p-8">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-sky-500/20"
                style={{
                  background: "radial-gradient(circle, rgba(14,165,233,0.35), transparent 70%)",
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-24 -left-12 h-64 w-64 rounded-full"
                style={{
                  background: "radial-gradient(circle, rgba(244,63,94,0.28), transparent 70%)",
                }}
              />

              <div className="relative grid gap-4 md:grid-cols-12 items-stretch">
                {/* Workout Preview Tile */}
                <div className="md:col-span-4 rounded-3xl bg-white/[0.07] border border-white/20 p-5 space-y-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono uppercase text-sky-300">Workout Plan</span>
                    <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-sky-200 font-mono">45 min</span>
                  </div>
                  <p className="text-base font-semibold text-white">Full Body Strength A</p>
                  <ul className="space-y-2 text-xs text-slate-200">
                    <li className="flex justify-between rounded-xl bg-black/25 px-3 py-2">
                      <span>Push-Up</span>
                      <span className="font-mono text-sky-200">3 × 10</span>
                    </li>
                    <li className="flex justify-between rounded-xl bg-black/25 px-3 py-2">
                      <span>Tempo Squat</span>
                      <span className="font-mono text-sky-200">3 × 12</span>
                    </li>
                    <li className="flex justify-between rounded-xl bg-black/25 px-3 py-2">
                      <span>Glute Bridge</span>
                      <span className="font-mono text-sky-200">3 × 12</span>
                    </li>
                  </ul>
                </div>

                {/* Center Sculptural Hero Image Showcase */}
                <div className="md:col-span-4 rounded-3xl overflow-hidden border border-white/25 bg-black/40 relative min-h-[220px] flex items-end">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/hero-anatomy-glass.jpg"
                    alt="FormAtlas translucent liquid-glass biomechanical figure with flowing chromatic light ribbons"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <div className="relative z-10 w-full bg-gradient-to-t from-black/80 via-black/35 to-transparent p-4 text-center">
                    <p className="text-base font-semibold text-white">Precision Engine</p>
                    <p className="text-[11px] text-slate-200 mt-0.5">
                      Workouts · Nutrition · 3D Anatomy · AI Coach
                    </p>
                  </div>
                </div>

                {/* Nutrition Budget Tile */}
                <div className="md:col-span-4 rounded-3xl bg-white/[0.07] border border-white/20 p-5 space-y-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono uppercase text-emerald-300">Daily Fuel</span>
                    <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-emerald-200 font-mono">Within Budget</span>
                  </div>
                  <p className="text-2xl font-semibold text-white tabular-nums">
                    2,250 kcal <span className="text-sm font-normal text-slate-300">· 135g P</span>
                  </p>
                  <div className="space-y-2 text-xs text-slate-200">
                    <div className="flex justify-between rounded-xl bg-black/25 px-3 py-2">
                      <span>Eggs &amp; Oats</span>
                      <span className="font-mono text-emerald-200">₹52</span>
                    </div>
                    <div className="flex justify-between rounded-xl bg-black/25 px-3 py-2">
                      <span>Chicken &amp; Rice</span>
                      <span className="font-mono text-emerald-200">₹98</span>
                    </div>
                    <div className="flex justify-between rounded-xl bg-black/25 px-3 py-2">
                      <span>Est. Daily Total</span>
                      <span className="font-mono text-white font-semibold">₹245 / day</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Pillars */}
        <section id="science" className="scroll-mt-24 space-y-8">
          <div className="text-center space-y-2 max-w-2xl mx-auto">
            <p className="text-xs font-mono uppercase tracking-widest text-sky-300">
              Built Differently
            </p>
            <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight text-white">
              Real science, not random AI templates.
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            {PILLARS.map((pillar) => (
              <div
                key={pillar.title}
                className="bento-obsidian glass-sheen rounded-[28px] p-6 sm:p-7 space-y-3 overflow-hidden"
              >
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${pillar.glow}`}
                />
                <p
                  className={`relative text-[11px] font-mono uppercase tracking-wider ${pillar.accent}`}
                >
                  {pillar.eyebrow}
                </p>
                <h3 className="relative text-lg sm:text-xl font-semibold text-white">
                  {pillar.title}
                </h3>
                <p className="relative text-xs sm:text-sm text-slate-200 leading-relaxed">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="scroll-mt-24 space-y-8">
          <div className="text-center space-y-2">
            <p className="text-xs font-mono uppercase tracking-widest text-pink-300">
              How It Works
            </p>
            <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight text-white">
              From onboarding to your personalised blueprint.
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {STEPS.map((item) => (
              <div
                key={item.step}
                className="bento-obsidian glass-sheen rounded-[28px] p-6 space-y-3"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl glass-optical-pill font-mono text-xs font-semibold text-sky-200">
                  {item.step}
                </span>
                <h3 className="text-base font-semibold text-white">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                  {item.text}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Free vs Pro Pricing (₹99/month, ₹999/year) */}
        <PricingSection />
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/10 bg-[#080b18]/35 backdrop-blur-xl">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col-reverse md:flex-row items-center justify-between gap-3 md:gap-8 text-[11px] sm:text-xs text-slate-300">
          {/* Left (Desktop) / Bottom (Mobile): Creator & Complaints */}
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-4 gap-y-1.5 text-center md:text-left">
            <span>
              Made by{" "}
              <a
                href="https://rajdeep-senapati.vercel.app"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-300 font-medium hover:text-white transition-colors"
              >
                Rajdeep Senapati
              </a>
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-white/20">
              ·
            </span>
            <span>
              Complaints:{" "}
              <a
                href="https://mail.google.com/mail/?view=cm&fs=1&to=formatlas@zohomail.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-300 hover:text-white transition-colors"
              >
                formatlas@zohomail.com
              </a>
            </span>
          </div>

          {/* Right (Desktop) / Top (Mobile): Legal Links */}
          <nav
            aria-label="Legal links"
            className="flex flex-wrap items-center justify-center md:justify-end gap-x-5 gap-y-1.5"
          >
            <Link href="/privacy" className="hover:text-white transition-colors whitespace-nowrap">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-white transition-colors whitespace-nowrap">
              Terms of Service
            </Link>
            <Link href="/disclaimer" className="hover:text-white transition-colors whitespace-nowrap">
              Health Disclaimer
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
