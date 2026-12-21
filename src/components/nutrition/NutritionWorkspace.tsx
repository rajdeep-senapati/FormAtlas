"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { fetchWithRetry } from "@/lib/api/fetchWithRetry";
import { fetchWithCache, getCachedEntry } from "@/lib/cache/clientCache";
import { DEFAULT_DEMO_NUTRITION_PLAN, FOOD_DATABASE } from "@/data/foods";
import {
  computeNutritionPlan,
  getValidSubstitutions,
} from "@/lib/nutrition/nutritionMath";
import { PrintableNutritionDocument } from "@/components/nutrition/PrintableNutritionDocument";
import type {
  DietaryPreference,
  DietaryRestriction,
  NutritionEntitlementState,
  NutritionPlanProfile,
} from "@/types/nutrition";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_COMPANION_API_URL ?? "http://localhost:8000";

const DEMO_NUTRITION_ENTITLEMENT: NutritionEntitlementState = {
  tier: "free",
  canRegeneratePlan: false,
  isBackendEnforced: false,
  statusNote:
    "Want a fresh meal plan anytime? Upgrade to FormAtlas Pro (₹99/mo or ₹999/yr).",
};

export function NutritionWorkspace() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [wakingServer, setWakingServer] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [userPlan, setUserPlan] = useState<NutritionPlanProfile | null>(null);
  const [entitlement, setEntitlement] = useState<NutritionEntitlementState>(
    DEMO_NUTRITION_ENTITLEMENT
  );

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) {
      queueMicrotask(() => setAuthLoading(false));
      return;
    }
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session?.access_token) {
        setIsAuthenticated(false);
        setAuthLoading(false);
        return;
      }
      const userId = session.user?.id ?? "";
      setIsAuthenticated(true);

      const applyNutritionData = (data: Record<string, unknown>) => {
        if (data.entitlement && typeof data.entitlement === "object") {
          const ent = data.entitlement as {
            tier: "free" | "pro";
            can_regenerate_plans?: boolean;
          };
          const isPro = ent.tier === "pro";
          setEntitlement({
            tier: ent.tier,
            canRegeneratePlan: Boolean(ent.can_regenerate_plans ?? isPro),
            isBackendEnforced: true,
            statusNote: isPro
              ? "Pro subscription active — meal plan regeneration is unlocked."
              : "Want a fresh meal plan anytime? Upgrade to FormAtlas Pro (₹99/mo or ₹999/yr).",
          });
        }
        const np = data.nutrition_plan as
          | {
              plan_name: string;
              created_at?: string;
              dietary_preference?: string;
              restrictions?: string[];
              daily_calorie_target: number;
              daily_protein_target: number;
              daily_budget_inr: number;
              meals?: {
                name: string;
                timing: string;
                items: { food_id: string; grams: number }[];
              }[];
            }
          | undefined;
        if (np) {
          const meals = np.meals ?? [];
          setUserPlan({
            isSampleDemo: false,
            planName: np.plan_name,
            planStatus: "active",
            planDateIso: String(np.created_at ?? "2026-12-19").slice(0, 10),
            dietaryPreference:
              (np.dietary_preference as DietaryPreference) || "omnivore",
            restrictions: (np.restrictions ?? []) as DietaryRestriction[],
            locationLabel: "India (Estimated Avg)",
            dailyCalorieTargetKcal: np.daily_calorie_target,
            dailyProteinTargetG: Number(np.daily_protein_target),
            dailyBudgetInr: Number(np.daily_budget_inr),
            meals: meals.map((m, idx) => ({
              id: `meal-${idx}`,
              name: m.name,
              timing: m.timing,
              items: m.items
                .filter((it) => FOOD_DATABASE.some((f) => f.id === it.food_id))
                .map((it) => ({
                  foodId: it.food_id,
                  grams: it.grams,
                  portionLabel: `${it.grams}g`,
                })),
            })),
          });
        }
      };

      const cached = userId
        ? getCachedEntry<Record<string, unknown>>(userId, "plans:current")
        : null;
      if (cached) {
        applyNutritionData(cached.data);
        setAuthLoading(false);
        if (!cached.isStale) return;
      }

      try {
        const data = await fetchWithCache(
          userId || "anon",
          "plans:current",
          async () => {
            const res = await fetchWithRetry(
              `${API_BASE_URL}/api/v1/plans/current`,
              { headers: { Authorization: `Bearer ${session.access_token}` } },
              { onSlowRequest: () => setWakingServer(true) }
            );
            if (!res.ok) {
              throw new Error(
                `Unable to load your nutrition plan right now (HTTP ${res.status}).`
              );
            }
            return (await res.json()) as Record<string, unknown>;
          }
        );
        setLoadError(null);
        applyNutritionData(data);
      } catch (err) {
        if (!cached) {
          setLoadError(
            err instanceof Error
              ? err.message
              : "Unable to reach the server to load your nutrition plan."
          );
        }
      } finally {
        setWakingServer(false);
        setAuthLoading(false);
      }
    });
  }, []);

  const plan = isAuthenticated ? userPlan : DEFAULT_DEMO_NUTRITION_PLAN;

  const computed = useMemo(
    () => (plan ? computeNutritionPlan(plan) : null),
    [plan]
  );

  const substitutionRows = useMemo(() => {
    if (!plan || !computed) return [];
    const seen = new Set<string>();
    const shownAsAlternative = new Set<string>();
    const rows: {
      foodId: string;
      foodName: string;
      caloriesPer100g: number;
      proteinPer100g: number;
      pricePer100gInr: number;
      alternatives: ReturnType<typeof getValidSubstitutions>;
    }[] = [];

    for (const meal of computed.meals) {
      for (const item of meal.items) {
        if (item.food.category === "produce") continue;
        if (seen.has(item.food.id) || shownAsAlternative.has(item.food.id)) {
          continue;
        }
        seen.add(item.food.id);
        const alternatives = getValidSubstitutions(
          item.food,
          plan.dietaryPreference,
          plan.restrictions
        );
        if (alternatives.length > 0) {
          alternatives.forEach((alt) => shownAsAlternative.add(alt.id));
          rows.push({
            foodId: item.food.id,
            foodName: item.food.name,
            caloriesPer100g: item.food.caloriesPer100g,
            proteinPer100g: item.food.proteinPer100g,
            pricePer100gInr: item.food.pricePer100gInr,
            alternatives,
          });
        }
      }
    }
    return rows;
  }, [computed, plan]);

  if (authLoading) {
    return (
      <div className="bento-obsidian rounded-[28px] p-6 text-xs text-text-secondary space-y-1.5">
        <p>Loading your nutrition plan...</p>
        {wakingServer && (
          <p className="text-[11px] font-mono text-sky-300">
            Waking up server, please wait...
          </p>
        )}
      </div>
    );
  }

  if (isAuthenticated && loadError) {
    return (
      <div className="bento-obsidian rounded-[28px] p-6 sm:p-8 space-y-4 max-w-xl">
        <span className="text-[11px] font-mono uppercase tracking-wider text-rose-300">
          Could Not Load Plan
        </span>
        <h1 className="text-xl font-semibold text-white">
          Unable to load your nutrition plan
        </h1>
        <p className="text-xs text-slate-200 leading-relaxed">{loadError}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="bento-cta-pill inline-flex min-h-[44px] items-center rounded-full px-6 text-xs font-semibold text-white cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  if (isAuthenticated && (!plan || !computed)) {
      return (
      <div className="bento-obsidian rounded-[28px] p-6 sm:p-8 space-y-4 max-w-xl">
        <span className="text-[11px] font-mono uppercase tracking-wider text-sky-300">
          No Assigned Nutrition Plan
        </span>
        <h1 className="text-xl font-semibold text-white">
          Complete Onboarding to Generate Your Plan
        </h1>
        <p className="text-xs text-slate-200 leading-relaxed">
          You are signed in, but no personalised meal plan has been created for
          your account yet. Answer a few quick questions to get your tailored
          daily plan.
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

  if (!plan || !computed) return null;

  const handleDownloadPdf = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  const caloriePct = Math.min(
    100,
    Math.round((computed.totalCaloriesKcal / plan.dailyCalorieTargetKcal) * 100)
  );
  const proteinPct = Math.min(
    100,
    Math.round((computed.totalProteinG / plan.dailyProteinTargetG) * 100)
  );

  return (
    <>
      <div className="no-print space-y-6">
        {/* Page Header & PDF Download */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono uppercase tracking-wider text-sky-300">
                Your Nutrition Plan
              </span>
              <span className="rounded-full bg-white/[0.10] border border-white/20 px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
                {isAuthenticated ? "Personalised For You" : "Sample Preview"}
              </span>
            </div>
            <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              {plan.planName}
            </h1>
          </div>

          <button
            type="button"
            onClick={handleDownloadPdf}
            className="bento-cta-pill glass-sheen inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 text-xs sm:text-sm font-semibold text-white cursor-pointer shrink-0"
          >
            <span>Download Meal Plan (PDF)</span>
          </button>
        </div>

        {/* A. Current Nutrition Plan & C. Budget Overview */}
        <section
          aria-label="Current Nutrition Plan and Budget Overview"
          className="grid gap-4 lg:grid-cols-12"
        >
          {/* Current Nutrition Plan */}
          <div className="lg:col-span-7 bento-obsidian rounded-[28px] p-4 sm:p-6 space-y-4 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold tracking-tight text-white">
                  Current Nutrition Plan
                </h2>
                <p className="text-xs text-text-secondary">
                  Date: {plan.planDateIso} · {plan.locationLabel}
                </p>
              </div>
              <span className="rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-0.5 text-[11px] font-mono text-emerald-200">
                {plan.isSampleDemo ? "Active (Demo)" : "Active"}
              </span>
            </div>

            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="glass-panel rounded-2xl p-3">
                <dt className="text-[10px] font-mono uppercase text-text-muted">
                  Calorie Target
                </dt>
                <dd className="mt-1 font-mono font-semibold text-white tabular-nums">
                  {plan.dailyCalorieTargetKcal.toLocaleString()} kcal
                </dd>
              </div>
              <div className="glass-panel rounded-2xl p-3">
                <dt className="text-[10px] font-mono uppercase text-text-muted">
                  Protein Target
                </dt>
                <dd className="mt-1 font-mono font-semibold text-white tabular-nums">
                  {plan.dailyProteinTargetG} g
                </dd>
              </div>
              <div className="glass-panel rounded-2xl p-3">
                <dt className="text-[10px] font-mono uppercase text-text-muted">
                  Daily Budget
                </dt>
                <dd className="mt-1 font-mono font-semibold text-white tabular-nums">
                  ₹{plan.dailyBudgetInr.toFixed(2)}
                </dd>
              </div>
              <div className="glass-panel rounded-2xl p-3">
                <dt className="text-[10px] font-mono uppercase text-text-muted">
                  Preference
                </dt>
                <dd className="mt-1 font-medium text-white capitalize truncate">
                  {plan.dietaryPreference}
                </dd>
              </div>
            </dl>

            {/* Daily Totals vs Targets */}
            <div className="grid gap-3 sm:grid-cols-2 pt-1">
              <div className="glass-panel rounded-2xl p-3.5 space-y-2">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-text-secondary">Planned Calories</span>
                  <span className="font-mono text-white tabular-nums">
                    {computed.totalCaloriesKcal.toLocaleString()} /{" "}
                    {plan.dailyCalorieTargetKcal.toLocaleString()} kcal
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-sky-400"
                    style={{ width: `${caloriePct}%` }}
                  />
                </div>
              </div>

              <div className="glass-panel rounded-2xl p-3.5 space-y-2">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-text-secondary">Planned Protein</span>
                  <span className="font-mono text-white tabular-nums">
                    {computed.totalProteinG}g / {plan.dailyProteinTargetG}g
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-400"
                    style={{ width: `${proteinPct}%` }}
                  />
                </div>
              </div>
            </div>
            <p className="text-[11px] text-text-muted">
              Calorie and macro targets are estimated baselines, not medical measurements.
            </p>
          </div>

          {/* Budget Overview & Entitlement */}
          <div className="lg:col-span-5 bento-obsidian rounded-[28px] p-4 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold tracking-tight text-white">
                Budget Overview
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-mono border ${
                  computed.budget.isWithinBudget
                    ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-200"
                    : "bg-rose-500/20 border-rose-400/40 text-rose-200"
                }`}
              >
                {computed.budget.isWithinBudget
                  ? "Within Budget"
                  : "Over Budget"}
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="glass-panel rounded-2xl p-3">
                <dt className="text-[10px] font-mono uppercase text-text-muted">
                  Daily Est. Spend
                </dt>
                <dd className="mt-1 font-mono font-semibold text-white tabular-nums">
                  ₹{computed.budget.dailyEstimatedCostInr.toFixed(2)}
                </dd>
              </div>
              <div className="glass-panel rounded-2xl p-3">
                <dt className="text-[10px] font-mono uppercase text-text-muted">
                  Weekly Est. Spend
                </dt>
                <dd className="mt-1 font-mono font-semibold text-white tabular-nums">
                  ₹{computed.budget.weeklyEstimatedCostInr.toFixed(2)}
                </dd>
              </div>
              <div className="glass-panel rounded-2xl p-3">
                <dt className="text-[10px] font-mono uppercase text-text-muted">
                  Daily Remaining
                </dt>
                <dd className="mt-1 font-mono font-semibold text-emerald-300 tabular-nums">
                  ₹{computed.budget.dailyRemainingInr.toFixed(2)}
                </dd>
              </div>
              <div className="glass-panel rounded-2xl p-3">
                <dt className="text-[10px] font-mono uppercase text-text-muted">
                  Weekly Remaining
                </dt>
                <dd className="mt-1 font-mono font-semibold text-emerald-300 tabular-nums">
                  ₹{computed.budget.weeklyRemainingInr.toFixed(2)}
                </dd>
              </div>
            </dl>

            <div className="glass-panel rounded-2xl p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-text-muted">
                  Plan Regeneration
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-mono uppercase ${
                    entitlement.tier === "pro"
                      ? "bg-violet-500/20 border-violet-400/50 text-violet-200"
                      : "bg-white/[0.08] border-white/15 text-text-secondary"
                  }`}
                >
                  {entitlement.tier === "pro"
                    ? "PRO · Unlocked"
                    : `${entitlement.tier} tier · Pro Required`}
                </span>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">
                {entitlement.statusNote}
              </p>
              {entitlement.tier === "pro" && (
                <Link
                  href="/onboarding"
                  className="mt-1 inline-flex min-h-[36px] items-center rounded-xl bg-violet-500/25 border border-violet-400/50 px-3.5 text-xs font-semibold text-violet-100 hover:bg-violet-500/35 transition-colors"
                >
                  Regenerate Meal Plan →
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* B. Daily Meal Breakdown */}
        <section
          aria-label="Daily Meal Breakdown"
          className="bento-obsidian rounded-[28px] p-4 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-white">
                Your Daily Meal Plan
              </h2>
              <p className="text-xs sm:text-sm text-slate-200">
                {computed.meals.length} easy meals · Prices are average Indian
                market estimates
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
              <span className="rounded-xl bg-white/[0.07] border border-white/12 px-3 py-1 text-white">
                {computed.totalCaloriesKcal} kcal
              </span>
              <span className="rounded-xl bg-white/[0.07] border border-white/12 px-3 py-1 text-emerald-200">
                {computed.totalProteinG}g protein
              </span>
              <span className="rounded-xl bg-white/[0.07] border border-white/12 px-3 py-1 text-sky-200">
                ₹{computed.budget.dailyEstimatedCostInr.toFixed(2)} est.
              </span>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {computed.meals.map((meal) => (
              <div
                key={meal.id}
                className="glass-panel rounded-3xl p-4 sm:p-5 space-y-3.5 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
                    <div className="min-w-0">
                      <span className="text-[11px] font-mono text-sky-300">
                        {meal.timing}
                      </span>
                      <h3 className="text-sm sm:text-base font-semibold text-white truncate">
                        {meal.name}
                      </h3>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums shrink-0">
                      <p className="text-white font-semibold">
                        {meal.totalCaloriesKcal} kcal
                      </p>
                      <p className="text-text-secondary">
                        {meal.totalProteinG}g P · ₹{meal.totalCostInr.toFixed(2)}
                      </p>
                    </div>
                  </div>

                  <ul className="space-y-2 text-xs">
                    {meal.items.map((item) => (
                      <li
                        key={item.food.id}
                        className="flex items-center justify-between gap-2 rounded-2xl bg-white/[0.08] border border-white/15 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {item.food.name}
                          </p>
                          <p className="text-xs font-mono text-slate-200">
                            {item.portionLabel} · Est. price
                          </p>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <p className="text-sm font-semibold text-white">{item.caloriesKcal} kcal</p>
                          <p className="text-xs text-slate-200">
                            {item.proteinG}g protein · ₹{item.estimatedCostInr.toFixed(0)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* D. Food Substitutions */}
        <section
          aria-label="Food Substitutions"
          className="bento-obsidian rounded-[28px] p-4 sm:p-6 space-y-4"
        >
          <div className="border-b border-white/10 pb-3.5">
            <h2 className="text-base sm:text-lg font-semibold tracking-tight text-white">
              Food Substitutions
            </h2>
            <p className="text-xs text-text-secondary">
              Alternatives filtered for{" "}
              <span className="capitalize text-white">
                {plan.dietaryPreference}
              </span>{" "}
              preference and{" "}
              <span className="text-white">
                {plan.restrictions.length > 0
                  ? plan.restrictions.join(", ")
                  : "no"}
              </span>{" "}
              restrictions. Values shown per 100g.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {substitutionRows.map((row) => (
              <div
                key={row.foodId}
                className="glass-panel rounded-2xl p-3.5 space-y-2.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-white">{row.foodName}</p>
                  <p className="text-[11px] font-mono text-text-muted tabular-nums">
                    {row.caloriesPer100g} kcal · {row.proteinPer100g}g P · ₹
                    {row.pricePer100gInr.toFixed(2)}/100g
                  </p>
                </div>
                <div className="space-y-1.5 border-t border-white/10 pt-2">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-sky-300">
                    Suitable Alternatives
                  </p>
                  {row.alternatives.map((alt) => (
                    <div
                      key={alt.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-2.5 py-1.5"
                    >
                      <span className="text-text-secondary truncate">
                        {alt.name}
                      </span>
                      <span className="font-mono text-[11px] text-white tabular-nums shrink-0">
                        {alt.proteinPer100g}g P · ₹
                        {alt.pricePer100gInr.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* E. Printable Plan Document */}
      <PrintableNutritionDocument plan={plan} computed={computed} />
    </>
  );
}
