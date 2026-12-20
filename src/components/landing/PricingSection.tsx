"use client";

import { useState } from "react";
import Link from "next/link";

export function PricingSection() {
  const [billing, setBilling] = useState<"monthly" | "yearly">("yearly");

  const proPrice = billing === "monthly" ? "₹99" : "₹999";
  const proPeriod = billing === "monthly" ? "/ month" : "/ year";

  return (
    <section id="plans" className="scroll-mt-24 space-y-8">
      <div className="text-center space-y-4">
        <p className="text-xs font-mono uppercase tracking-widest text-violet-300">
          Simple Membership
        </p>
        <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight text-white">
          Two plans. Transparent value.
        </h2>

        {/* Optical Specular Liquid Toggle */}
        <div className="flex justify-center pt-1">
          <div
            role="group"
            aria-label="Billing interval"
            className="glass-optical-pill relative grid grid-cols-2 rounded-full p-1 w-full max-w-[280px]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] transition-transform duration-300 ease-out"
              style={{
                transform:
                  billing === "yearly" ? "translateX(100%)" : "translateX(0%)",
              }}
            />
            <button
              type="button"
              onClick={() => setBilling("monthly")}
              aria-pressed={billing === "monthly"}
              className={`relative z-10 min-h-[38px] rounded-full px-4 text-xs font-semibold transition-colors cursor-pointer ${
                billing === "monthly"
                  ? "text-white"
                  : "text-text-secondary hover:text-white"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBilling("yearly")}
              aria-pressed={billing === "yearly"}
              className={`relative z-10 min-h-[38px] rounded-full px-4 text-xs font-semibold transition-colors cursor-pointer ${
                billing === "yearly"
                  ? "text-white"
                  : "text-text-secondary hover:text-white"
              }`}
            >
              Yearly <span className="text-emerald-300 font-mono">−16%</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2 max-w-4xl mx-auto">
        <div className="bento-obsidian glass-sheen rounded-[28px] p-7 space-y-5 flex flex-col justify-between">
          <div className="space-y-3">
            <span className="rounded-full bg-white/[0.08] border border-white/15 px-3 py-1 text-[11px] font-mono uppercase text-slate-200">
              Free
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-4xl font-semibold tracking-tight text-white tabular-nums">
                ₹0
              </span>
              <span className="text-xs text-text-secondary">forever</span>
            </div>
            <h3 className="text-xl font-semibold text-white">
              Personal Foundation
            </h3>
            <ul className="space-y-2.5 text-xs sm:text-sm text-slate-200">
              <li>• Personal account &amp; onboarding</li>
              <li>• Initial personalised workout plan + PDF</li>
              <li>• Initial budget-optimised meal plan (₹ INR) + PDF</li>
              <li>• Personalised 3D Anatomy Explorer</li>
              <li>• Private progress tracking (up to 6 photos)</li>
              <li>• Read-only AI Fitness Coach (limited chats)</li>
            </ul>
          </div>
          <Link
            href="/signup"
            className="glass-optical-pill glass-sheen min-h-[46px] inline-flex items-center justify-center rounded-full text-sm font-semibold text-white hover:bg-white/[0.14] transition-colors"
          >
            Start Free
          </Link>
        </div>

        <div className="bento-obsidian glass-sheen rounded-[28px] p-7 space-y-5 border-violet-400/50 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-violet-500/25 border border-violet-400/50 px-3 py-1 text-[11px] font-mono uppercase text-violet-100">
                Pro
              </span>
              <span className="text-[10px] font-mono text-emerald-300">
                Most Popular
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-4xl font-semibold tracking-tight text-white tabular-nums">
                {proPrice}
              </span>
              <span className="text-xs text-slate-200">{proPeriod}</span>
            </div>
            <h3 className="text-xl font-semibold text-white">
              Adaptive Progression
            </h3>
            <ul className="space-y-2.5 text-xs sm:text-sm text-slate-200">
              <li>• Everything included in Free</li>
              <li>• Unlimited workout plan regeneration</li>
              <li>• Unlimited meal plan regeneration as budgets change</li>
              <li>• Up to 30 progress photos (5× more storage)</li>
              <li>• More AI Coach chats &amp; deeper plan guidance</li>
              <li>• Full scientific rationale &amp; progression updates</li>
            </ul>
          </div>
          <Link
            href="/signup"
            className="bento-cta-pill glass-sheen min-h-[46px] inline-flex items-center justify-center rounded-full text-sm font-semibold text-white"
          >
            Choose Pro ({proPrice}{proPeriod})
          </Link>
        </div>
      </div>
    </section>
  );
}
