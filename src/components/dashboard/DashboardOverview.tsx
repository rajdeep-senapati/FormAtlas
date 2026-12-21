"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { fetchWithRetry } from "@/lib/api/fetchWithRetry";
import { fetchWithCache, getCachedEntry } from "@/lib/cache/clientCache";
import { GlowingSlider } from "@/components/ui/GlowingSlider";
import {
  todaysWorkout as demoWorkout,
  nutritionPreview as demoNutrition,
  weeklyActivity,
} from "@/data/dashboardPreview";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_COMPANION_API_URL ?? "http://localhost:8000";

interface LivePlanSnapshot {
  workoutName?: string;
  workoutExercises?: { name: string; meta: string }[];
  durationLabel?: string;
  calorieTarget?: number;
  proteinTarget?: number;
  plannedCalories?: number;
  plannedProtein?: number;
  hasPlan: boolean;
}

export function DashboardOverview() {
  const [userName, setUserName] = useState<string>("Guest Preview");
  const [isSignedIn, setIsSignedIn] = useState<boolean>(false);
  const [planLoading, setPlanLoading] = useState<boolean>(true);
  const [snapshot, setSnapshot] = useState<LivePlanSnapshot | null>(null);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) {
      queueMicrotask(() => setPlanLoading(false));
      return;
    }

    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) {
        setPlanLoading(false);
        return;
      }
      setIsSignedIn(true);

      const cachedName = getCachedEntry<string>(
        user.id,
        "profile:displayName",
        10 * 60 * 1000
      );
      if (cachedName) {
        setUserName(cachedName.data);
      }

      const displayNamePromise =
        cachedName && !cachedName.isStale
          ? Promise.resolve(cachedName.data)
          : fetchWithCache(
              user.id,
              "profile:displayName",
              async () => {
                const { data: profileRow } = await supabase
                  .from("profiles")
                  .select("display_name")
                  .eq("user_id", user.id)
                  .maybeSingle();

                const profileName =
                  typeof profileRow?.display_name === "string"
                    ? profileRow.display_name.trim()
                    : "";
                const metaFullName =
                  typeof user.user_metadata?.full_name === "string"
                    ? user.user_metadata.full_name.trim()
                    : "";
                const metaName =
                  typeof user.user_metadata?.name === "string"
                    ? user.user_metadata.name.trim()
                    : "";
                return profileName || metaFullName || metaName || "Member";
              },
              { staleTimeMs: 10 * 60 * 1000 }
            );

      const buildSnapshot = (data: {
        workout_plan?: { name?: string; session_duration_min?: number } | null;
        nutrition_plan?: {
          daily_calorie_target?: number;
          daily_protein_target?: number;
          meals?: { total_calories_kcal?: number; total_protein_g?: number }[];
        } | null;
        workout_exercises?: {
          day_label: string;
          exercise_name?: string;
          exercise_id: string;
          sets: number;
          rep_range: string;
        }[];
      }): LivePlanSnapshot => {
        const wp = data.workout_plan;
        const np = data.nutrition_plan;
        const exRows = data.workout_exercises ?? [];
        if (!wp && !np) return { hasPlan: false };
        const firstDay = exRows[0]?.day_label;
        const todaysRows = exRows.filter((e) => e.day_label === firstDay);
        return {
          hasPlan: true,
          workoutName: wp?.name,
          durationLabel: wp ? `${wp.session_duration_min} min` : undefined,
          workoutExercises: todaysRows.map((e) => ({
            name: e.exercise_name ?? e.exercise_id,
            meta: `${e.sets} × ${e.rep_range}`,
          })),
          calorieTarget: np?.daily_calorie_target,
          proteinTarget: np ? Number(np.daily_protein_target) : undefined,
          plannedCalories: np?.meals?.reduce(
            (sum, m) => sum + (m.total_calories_kcal ?? 0),
            0
          ),
          plannedProtein: np?.meals?.reduce(
            (sum, m) => sum + (m.total_protein_g ?? 0),
            0
          ),
        };
      };

      const cachedPlans = getCachedEntry<Parameters<typeof buildSnapshot>[0]>(
        user.id,
        "plans:current"
      );
      if (cachedPlans) {
        setSnapshot(buildSnapshot(cachedPlans.data));
        setPlanLoading(false);
      }

      displayNamePromise.then((name) => setUserName(name)).catch(() => undefined);

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setPlanLoading(false);
        return;
      }

      if (cachedPlans && !cachedPlans.isStale) {
        return;
      }

      try {
        const data = await fetchWithCache(
          user.id,
          "plans:current",
          async () => {
            const res = await fetchWithRetry(
              `${API_BASE_URL}/api/v1/plans/current`,
              { headers: { Authorization: `Bearer ${session.access_token}` } }
            );
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res.json();
          }
        );
        setSnapshot(buildSnapshot(data as Parameters<typeof buildSnapshot>[0]));
      } catch {
        // Keep cached snapshot or honest empty state on network issue
      } finally {
        setPlanLoading(false);
      }
    });
  }, []);

  const completedMinutes = weeklyActivity
    .filter((d) => d.completed)
    .reduce((sum, d) => sum + d.minutes, 0);
  const plannedMinutes = weeklyActivity.reduce((sum, d) => sum + d.minutes, 0);

  const exerciseCount = isSignedIn
    ? planLoading
      ? "—"
      : snapshot?.workoutExercises?.length ?? 0
    : demoWorkout.exercises.length;
  const durationBadge = isSignedIn
    ? planLoading
      ? "Loading..."
      : snapshot?.durationLabel ?? "No plan yet"
    : demoWorkout.estimatedDuration;

  return (
    <div className="space-y-6">
      {/* Top Bento Row: Identity Tile + Today's Exercises + Dual Action CTAs */}
      <section
        aria-label="Overview widgets"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12"
      >
        {/* Pink-Peach Identity Hero Tile */}
        <div className="lg:col-span-4 bento-pink-peach rounded-[28px] p-5 sm:p-6 flex flex-col justify-between min-h-[176px]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-white/90">
              {isSignedIn ? "Welcome back" : "Sample Preview"}
            </span>
            <span className="rounded-full bg-white/25 px-3 py-0.5 text-[11px] font-medium text-white truncate max-w-[160px]">
              {userName}
            </span>
          </div>
          <div className="mt-2">
            <p className="text-2xl sm:text-3xl font-semibold tracking-tight text-white truncate">
              {userName}
            </p>
            <p className="mt-1 text-xs text-white/85">
              Science-backed training &amp; nutrition overview
            </p>
          </div>
        </div>

        {/* Sky-Blue Tile */}
        <div className="lg:col-span-3 bento-sky rounded-[28px] p-5 sm:p-6 flex flex-col justify-between min-h-[176px]">
          <span className="text-xs font-medium text-white/90">
            Today&apos;s Exercises
          </span>
          <div className="text-5xl font-extralight tracking-tight text-white tabular-nums leading-none">
            {exerciseCount}
          </div>
          <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-medium text-white w-fit">
            {durationBadge}
          </span>
        </div>

        {/* Momentum Slider + Dual Action CTAs (Anatomy Explorer & AI Coach) */}
        <div className="sm:col-span-2 lg:col-span-5 flex flex-col justify-between gap-3.5">
          <div className="bento-obsidian rounded-[28px] p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-white">Weekly Momentum</span>
              <span className="font-mono text-text-secondary tabular-nums">
                {isSignedIn ? "Track in Progress" : `${completedMinutes} / ${plannedMinutes} min`}
              </span>
            </div>
            <GlowingSlider
              value={isSignedIn ? (snapshot?.hasPlan ? 50 : 10) : completedMinutes}
              max={isSignedIn ? 100 : plannedMinutes}
              label="Weekly momentum"
              tone="orange"
              className="mt-4"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Link
              href="/anatomy"
              className="bento-cta-pill inline-flex min-h-[52px] items-center justify-between rounded-full px-5 text-xs sm:text-sm font-semibold text-white"
            >
              <span>Open Anatomy Explorer</span>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-black ml-2">
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M3.5 8h9m0 0L9 4.5M12.5 8L9 11.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </Link>

            <Link
              href="/companion"
              className="glass-optical-pill inline-flex min-h-[52px] items-center justify-between rounded-full px-5 text-xs sm:text-sm font-semibold text-white hover:bg-white/[0.14] transition-colors"
            >
              <span>Open AI Coach</span>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-400/25 border border-sky-300/45 text-sky-100 ml-2">
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M3 4.5h10v6H6.5L3 13V4.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                </svg>
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* Bottom Bento Row: Today's Training & Daily Fuel (Anatomy is on its own dedicated page) */}
      <section
        aria-label="Training and nutrition"
        className="grid gap-5 lg:grid-cols-12"
      >
        {/* Today's Session */}
        <div
          id="training"
          className="lg:col-span-7 bento-obsidian rounded-[28px] p-5 sm:p-6 scroll-mt-24 flex flex-col justify-between"
        >
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-white/10">
              <div>
                <p className="text-xs font-medium text-sky-400">
                  Today&apos;s Session
                </p>
                <h2 className="mt-1 text-lg sm:text-xl font-semibold tracking-tight text-white">
                  {isSignedIn
                    ? planLoading
                      ? "Loading your session..."
                      : snapshot?.workoutName ?? "No Workout Plan Yet"
                    : demoWorkout.title}
                </h2>
              </div>
              {!planLoading && (
                <Link
                  href={isSignedIn && !snapshot?.hasPlan ? "/onboarding" : "/training"}
                  className="text-xs font-medium text-sky-300 hover:text-sky-200"
                >
                  {isSignedIn && !snapshot?.hasPlan ? "Start Onboarding →" : "Open Training →"}
                </Link>
              )}
            </div>

            {isSignedIn && planLoading ? (
              <p className="mt-4 text-xs text-text-secondary">
                Syncing your saved training plan...
              </p>
            ) : isSignedIn && !snapshot?.hasPlan ? (
              <p className="mt-4 text-xs text-text-secondary">
                Complete onboarding to generate your personalised, evidence-backed
                workout plan.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-white/10">
                {(isSignedIn
                  ? snapshot?.workoutExercises ?? []
                  : demoWorkout.exercises.map((ex) => ({
                      name: ex.name,
                      meta: `${ex.sets} · ${ex.rir}`,
                    }))
                ).map((exercise) => (
                  <li
                    key={exercise.name}
                    className="flex items-center justify-between gap-3 py-3 text-sm hover:bg-white/[0.03] px-2 -mx-2 rounded-xl transition-colors"
                  >
                    <span className="font-medium text-white truncate">
                      {exercise.name}
                    </span>
                    <span className="font-mono text-xs text-text-secondary tabular-nums shrink-0">
                      {exercise.meta}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Daily Fuel */}
        <div
          id="nutrition"
          className="lg:col-span-5 bento-obsidian rounded-[28px] p-5 sm:p-6 scroll-mt-24 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-pink-400">Daily Fuel</p>
                <h2 className="mt-1 text-3xl font-extralight tracking-tight text-white tabular-nums">
                  {isSignedIn
                    ? snapshot?.calorieTarget
                      ? `${snapshot.calorieTarget.toLocaleString()} kcal`
                      : "—"
                    : `${demoNutrition.calories.current.toLocaleString()} kcal`}
                </h2>
              </div>
              {!planLoading && (
                <Link
                  href={isSignedIn && !snapshot?.hasPlan ? "/onboarding" : "/nutrition"}
                  className="text-xs font-medium text-pink-300 hover:text-pink-200"
                >
                  {isSignedIn && !snapshot?.hasPlan ? "Setup →" : "Open Fuel →"}
                </Link>
              )}
            </div>

            {isSignedIn && planLoading ? (
              <p className="mt-4 text-xs text-text-secondary">
                Syncing your saved nutrition plan...
              </p>
            ) : isSignedIn && !snapshot?.hasPlan ? (
              <p className="mt-4 text-xs text-text-secondary">
                No nutrition plan saved yet. Complete onboarding to build your
                budget-optimised meal plan.
              </p>
            ) : (
              <div className="mt-5 space-y-4">
                {isSignedIn ? (
                  <>
                    <div>
                      <div className="flex items-baseline justify-between text-xs mb-2">
                        <span className="font-medium text-white">Calories</span>
                        <span className="font-mono text-text-secondary tabular-nums">
                          {Math.round(snapshot?.plannedCalories ?? 0)} / {snapshot?.calorieTarget ?? 0} kcal
                        </span>
                      </div>
                      <GlowingSlider
                        value={snapshot?.plannedCalories ?? 0}
                        max={snapshot?.calorieTarget ?? 2000}
                        label="Planned calories"
                        showPercentage={false}
                        tone="pink"
                      />
                    </div>
                    <div>
                      <div className="flex items-baseline justify-between text-xs mb-2">
                        <span className="font-medium text-white">Protein</span>
                        <span className="font-mono text-text-secondary tabular-nums">
                          {Math.round(snapshot?.plannedProtein ?? 0)} / {snapshot?.proteinTarget ?? 0}g
                        </span>
                      </div>
                      <GlowingSlider
                        value={snapshot?.plannedProtein ?? 0}
                        max={snapshot?.proteinTarget ?? 150}
                        label="Planned protein"
                        showPercentage={false}
                        tone="cyan"
                      />
                    </div>
                  </>
                ) : (
                  demoNutrition.macros.map((macro, idx) => (
                    <div key={macro.label}>
                      <div className="flex items-baseline justify-between text-xs mb-2">
                        <span className="font-medium text-white">
                          {macro.label}
                        </span>
                        <span className="font-mono text-text-secondary tabular-nums">
                          {macro.current} / {macro.target}
                          {macro.unit}
                        </span>
                      </div>
                      <GlowingSlider
                        value={macro.current}
                        max={macro.target}
                        label={`${macro.label} intake`}
                        showPercentage={false}
                        tone={idx === 0 ? "pink" : idx === 1 ? "cyan" : "violet"}
                      />
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <p className="mt-5 text-[11px] text-text-muted">
            {isSignedIn
              ? "Loaded from your saved FormAtlas plans."
              : "Guest sample preview — sign in for personalised plans."}
          </p>
        </div>
      </section>
    </div>
  );
}
