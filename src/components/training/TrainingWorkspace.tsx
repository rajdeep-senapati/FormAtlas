"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { fetchWithRetry } from "@/lib/api/fetchWithRetry";
import { fetchWithCache, getCachedEntry } from "@/lib/cache/clientCache";
import {
  DEFAULT_DEMO_TRAINING_CONFIG,
  GOAL_LABELS,
  getExerciseById,
} from "@/data/exercises";
import { generateProgramme } from "@/lib/training/workoutGenerator";
import {
  ExerciseDetailModal,
  getMuscleDisplayName,
} from "@/components/training/ExerciseDetailModal";
import { PrintablePlanDocument } from "@/components/training/PrintablePlanDocument";
import { WorkoutDetailView } from "@/components/training/WorkoutDetailView";
import type {
  DifficultyLevel,
  EquipmentType,
  Exercise,
  FitnessGoal,
  GeneratedProgramme,
  GeneratedWorkout,
  MovementPattern,
  MuscleId,
  PlanEntitlementState,
  TrainingSplit,
} from "@/types/training";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_COMPANION_API_URL ?? "http://localhost:8000";

const DEMO_ENTITLEMENT: PlanEntitlementState = {
  tier: "free",
  canGenerateNewPlan: false,
  isBackendEnforced: false,
  statusNote:
    "New plan generation is a Pro feature managed through onboarding/profile and enforced by the backend.",
};

export function TrainingWorkspace() {
  const demoProgramme = useMemo(
    () => generateProgramme(DEFAULT_DEMO_TRAINING_CONFIG),
    []
  );

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [wakingServer, setWakingServer] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [userProgramme, setUserProgramme] = useState<GeneratedProgramme | null>(
    null
  );
  const [exerciseOverrides, setExerciseOverrides] = useState<
    Record<string, Exercise>
  >({});
  const [entitlement, setEntitlement] = useState<PlanEntitlementState>(
    DEMO_ENTITLEMENT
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

      const applyPlanData = (data: Record<string, unknown>) => {
        if (data.entitlement && typeof data.entitlement === "object") {
          const ent = data.entitlement as {
            tier: "free" | "pro";
            can_regenerate_plans?: boolean;
          };
          setEntitlement({
            tier: ent.tier,
            canGenerateNewPlan: Boolean(ent.can_regenerate_plans),
            isBackendEnforced: true,
            statusNote:
              ent.tier === "pro"
                ? "Pro subscription active — plan regeneration is unlocked."
                : "New plan generation is a Pro feature managed through onboarding/profile and enforced by the backend.",
          });
        }
        if (data.workout_plan) {
          const wp = data.workout_plan as {
            id: string;
            name: string;
            split: string;
            weekly_frequency: number;
            goal: string;
            session_duration_min: number;
            schedule?: {
              day_name: string;
              is_training_day: boolean;
              label: string;
              focus: string;
            }[];
          };
          const exRows = (data.workout_exercises ?? []) as {
            day_label: string;
            workout_name: string;
            exercise_id: string;
            exercise_name?: string;
            movement_pattern?: string;
            primary_muscles?: string[];
            secondary_muscles?: string[];
            equipment?: string[];
            difficulty?: string;
            instructions?: string[];
            form_cues?: string[];
            exercise_order: number;
            sets: number;
            rep_range: string;
            rest_seconds: number;
            selection_reason: string;
          }[];
          const overrides: Record<string, Exercise> = {};
          for (const row of exRows) {
            const existing = getExerciseById(row.exercise_id);
            if (existing) {
              overrides[row.exercise_id] = existing;
            } else if (row.exercise_name) {
              overrides[row.exercise_id] = {
                id: row.exercise_id,
                name: row.exercise_name,
                primaryMuscles: (row.primary_muscles ?? ["chest"]) as MuscleId[],
                secondaryMuscles: (row.secondary_muscles ?? []) as MuscleId[],
                movementPattern: (row.movement_pattern ?? "horizontal-push") as MovementPattern,
                equipment: (row.equipment ?? ["bodyweight"]) as EquipmentType[],
                difficulty: (row.difficulty ?? "beginner") as DifficultyLevel,
                instructions: row.instructions ?? [],
                formCues: row.form_cues ?? [],
                commonMistakes: [],
                safetyConsiderations: "Maintain controlled tempo and neutral posture.",
                easierVariation: "Reduce range of motion or tempo",
                harderVariation: "Add controlled pause or extra set",
                substitutions: [],
                estimatedMinutesPerSet: 2,
                isCompound: true,
                jointStressTags: [],
              };
            }
          }
          setExerciseOverrides(overrides);

          const scheduleSlots = wp.schedule ?? [];
          const workoutsMap = new Map<string, GeneratedWorkout>();
          scheduleSlots.forEach((slot, idx) => {
            if (!slot.is_training_day) return;
            const dayExercises = exRows
              .filter((e) => e.day_label === slot.day_name)
              .map((e) => ({
                exerciseId: e.exercise_id,
                order: e.exercise_order,
                sets: e.sets,
                repRange: e.rep_range,
                restSeconds: e.rest_seconds,
                estimatedMinutes: Math.max(4, e.sets * 2),
                selectionReason: e.selection_reason,
                validSubstitutions: [],
              }));
            const targetMuscles = Array.from(
              new Set(
                dayExercises.flatMap(
                  (de) =>
                    (overrides[de.exerciseId] ?? getExerciseById(de.exerciseId))
                      ?.primaryMuscles ?? []
                )
              )
            ) as MuscleId[];
            workoutsMap.set(slot.day_name, {
              id: `user-${slot.day_name.toLowerCase()}`,
              dayIndex: idx,
              dayLabel: slot.day_name,
              name: slot.label,
              focus: slot.focus,
              targetMuscles,
              estimatedDurationMin: wp.session_duration_min ?? 45,
              requiredEquipment: ["bodyweight"],
              exercises: dayExercises,
            });
          });

          setUserProgramme({
            id: wp.id,
            name: wp.name,
            split: (wp.split as TrainingSplit) || "full-body",
            splitLabel:
              wp.split === "upper-lower" ? "Upper / Lower" : "Full Body",
            weeklyFrequency: wp.weekly_frequency,
            goal: (wp.goal as FitnessGoal) || "hypertrophy",
            experienceLevel: "intermediate",
            sessionDurationMin: wp.session_duration_min,
            availableEquipment: ["bodyweight"],
            recoveryConstraint: "none",
            schedule: scheduleSlots.map((s, idx) => ({
              dayIndex: idx,
              dayName: s.day_name,
              isTrainingDay: s.is_training_day,
              workoutId: s.is_training_day
                ? `user-${s.day_name.toLowerCase()}`
                : null,
              label: s.label,
              focus: s.focus,
            })),
            workouts: Array.from(workoutsMap.values()),
            generationNotes: [],
          });
        }
      };

      const cached = userId
        ? getCachedEntry<Record<string, unknown>>(userId, "plans:current")
        : null;
      if (cached) {
        applyPlanData(cached.data);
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
                `Unable to load your training plan right now (HTTP ${res.status}).`
              );
            }
            return (await res.json()) as Record<string, unknown>;
          }
        );
        setLoadError(null);
        applyPlanData(data);
      } catch (err) {
        if (!cached) {
          setLoadError(
            err instanceof Error
              ? err.message
              : "Unable to reach the server to load your training plan."
          );
        }
      } finally {
        setWakingServer(false);
        setAuthLoading(false);
      }
    });
  }, []);

  const programme = isAuthenticated ? userProgramme : demoProgramme;

  const [selectedWorkoutId, setSelectedWorkoutId] = useState<string>("");
  const [todayDayIndex, setTodayDayIndex] = useState<number | null>(null);
  const [inspectedExerciseId, setInspectedExerciseId] = useState<string | null>(
    null
  );

  useEffect(() => {
    const idx = new Date().getDay();
    queueMicrotask(() => setTodayDayIndex(idx));
  }, []);

  const selectedWorkout: GeneratedWorkout | null = useMemo(() => {
    if (!programme) return null;
    if (selectedWorkoutId) {
      const match = programme.workouts.find((w) => w.id === selectedWorkoutId);
      if (match) return match;
    }
    if (todayDayIndex !== null) {
      const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      const todayName = dayNames[todayDayIndex];
      const todaySlot = programme.schedule.find(
        (s) => s.dayName.slice(0, 3).toLowerCase() === todayName.toLowerCase()
      );
      if (todaySlot?.isTrainingDay && todaySlot.workoutId) {
        const todayWorkout = programme.workouts.find(
          (w) => w.id === todaySlot.workoutId
        );
        if (todayWorkout) return todayWorkout;
      }
      // Today is a rest day or unmatched: pick the next upcoming training day in the week
      for (let offset = 1; offset <= 7; offset++) {
        const nextName = dayNames[(todayDayIndex + offset) % 7];
        const slot = programme.schedule.find(
          (s) => s.dayName.slice(0, 3).toLowerCase() === nextName.toLowerCase()
        );
        if (slot?.isTrainingDay && slot.workoutId) {
          const nextWorkout = programme.workouts.find(
            (w) => w.id === slot.workoutId
          );
          if (nextWorkout) return nextWorkout;
        }
      }
    }
    return programme.workouts[0] ?? null;
  }, [programme, selectedWorkoutId, todayDayIndex]);

  const inspectedExercise = inspectedExerciseId
    ? exerciseOverrides[inspectedExerciseId] ??
      getExerciseById(inspectedExerciseId) ??
      null
    : null;

  if (authLoading) {
    return (
      <div className="bento-obsidian rounded-[28px] p-6 text-xs text-text-secondary space-y-1.5">
        <p>Loading your training plan...</p>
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
          Unable to load your training plan
        </h1>
        <p className="text-xs text-text-secondary leading-relaxed">{loadError}</p>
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

  if (isAuthenticated && !programme) {
    return (
      <div className="bento-obsidian rounded-[28px] p-6 sm:p-8 space-y-4 max-w-xl">
        <span className="text-[11px] font-mono uppercase tracking-wider text-sky-300">
          No Assigned Workout Plan
        </span>
        <h1 className="text-xl font-semibold text-white">
          Complete Onboarding to Generate Your Plan
        </h1>
        <p className="text-xs text-text-secondary leading-relaxed">
          You are signed in, but no personalised workout plan has been generated
          for your account yet. Complete onboarding to generate your plan.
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

  if (!programme) return null;

  const trainingDaysCount = programme.schedule.filter(
    (s) => s.isTrainingDay
  ).length;
  const recoveryDaysCount = programme.schedule.length - trainingDaysCount;

  const handleDownloadPdf = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  return (
    <>
      {/* Interactive Screen View */}
      <div className="no-print space-y-6">
        {/* Page Header & PDF Download Action */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-sky-300">
                Assigned Training Plan
              </span>
              <span className="rounded-full bg-white/[0.06] border border-white/12 px-2.5 py-0.5 text-[10px] font-mono text-text-secondary">
                {isAuthenticated
                  ? "Personalised · Saved to Account"
                  : "Demo Plan · Assigned After Onboarding"}
              </span>
            </div>
            <h1 className="mt-1 text-xl sm:text-2xl font-semibold tracking-tight text-white">
              {programme.name}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="bento-cta-pill inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 text-xs sm:text-sm font-semibold text-white cursor-pointer"
            >
              <span>Download Plan (PDF)</span>
            </button>
          </div>
        </div>

        {/* Current Workout Plan Overview & Weekly Schedule */}
        <section
          aria-label="Current Workout Plan"
          className="grid gap-4 lg:grid-cols-12"
        >
          {/* Weekly Schedule (Mon-Sun) */}
          <div className="lg:col-span-7 bento-obsidian rounded-[28px] p-4 sm:p-6 space-y-4 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold tracking-tight text-white">
                  Weekly Schedule
                </h2>
                <p className="text-xs text-text-secondary">
                  {trainingDaysCount} training days · {recoveryDaysCount}{" "}
                  recovery days · Select a training day to view its workout
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
              {programme.schedule.map((slot) => {
                const workout = slot.workoutId
                  ? programme.workouts.find((w) => w.id === slot.workoutId) ??
                    null
                  : null;
                const isSelected =
                  workout !== null && selectedWorkout?.id === workout.id;

                return (
                  <button
                    key={slot.dayIndex}
                    type="button"
                    disabled={!workout}
                    onClick={() => {
                      if (!workout) return;
                      setSelectedWorkoutId(workout.id);
                    }}
                    aria-pressed={isSelected}
                    className={`min-h-[92px] rounded-2xl border p-2.5 text-left flex flex-col justify-between gap-1.5 transition-all ${
                      !slot.isTrainingDay
                        ? "bg-white/[0.02] border-white/10 text-text-muted opacity-60 cursor-default"
                        : isSelected
                          ? "bg-sky-500/30 border-sky-300 ring-1 ring-sky-300/60 text-white cursor-pointer shadow-[0_0_18px_rgba(56,189,248,0.22)]"
                          : "bg-sky-500/[0.10] border-sky-400/45 text-white hover:bg-sky-500/20 hover:border-sky-300/80 cursor-pointer"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-mono font-semibold">
                        {slot.dayName}
                      </span>
                      <span
                        className={`text-[9px] font-mono uppercase ${
                          slot.isTrainingDay ? "text-sky-200" : "text-text-muted"
                        }`}
                      >
                        {slot.isTrainingDay ? "View" : "Rest"}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold leading-tight text-white">
                      {slot.label}
                    </span>
                    <span className="text-[10px] font-mono text-slate-200 tabular-nums">
                      {workout ? `${workout.estimatedDurationMin} min` : "Recovery"}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Day Quick Metrics */}
            {selectedWorkout && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                <div className="glass-panel rounded-2xl p-3">
                  <p className="text-[10px] font-mono uppercase text-text-muted">
                    Workout Duration
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-white font-mono tabular-nums">
                    ~{selectedWorkout.estimatedDurationMin} min
                  </p>
                </div>
                <div className="glass-panel rounded-2xl p-3">
                  <p className="text-[10px] font-mono uppercase text-text-muted">
                    Exercises
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-white font-mono tabular-nums">
                    {selectedWorkout.exercises.length} movements
                  </p>
                </div>
                <div className="glass-panel rounded-2xl p-3 col-span-2">
                  <p className="text-[10px] font-mono uppercase text-text-muted">
                    Target Muscle Groups
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-white truncate">
                    {selectedWorkout.targetMuscles
                      .map((m) => getMuscleDisplayName(m))
                      .join(", ")}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Plan Summary & Subscription Entitlement Status */}
          <div className="lg:col-span-5 bento-obsidian rounded-[28px] p-4 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold tracking-tight text-white">
                Plan Details
              </h2>
              <span className="rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-0.5 text-[11px] font-mono text-emerald-200">
                {isAuthenticated ? "Active" : "Active (Demo)"}
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="glass-panel rounded-2xl p-3">
                <dt className="text-[10px] font-mono uppercase text-slate-300">
                  Fitness Goal
                </dt>
                <dd className="mt-1 font-semibold text-white leading-snug">
                  {GOAL_LABELS[programme.goal]}
                </dd>
              </div>
              <div className="glass-panel rounded-2xl p-3">
                <dt className="text-[10px] font-mono uppercase text-slate-300">
                  Programme Split
                </dt>
                <dd className="mt-1 font-semibold text-white leading-snug">
                  {programme.splitLabel}
                </dd>
              </div>
              <div className="glass-panel rounded-2xl p-3">
                <dt className="text-[10px] font-mono uppercase text-text-muted">
                  Weekly Cadence
                </dt>
                <dd className="mt-1 font-mono font-medium text-white tabular-nums">
                  {trainingDaysCount} train / {recoveryDaysCount} rest
                </dd>
              </div>
              <div className="glass-panel rounded-2xl p-3">
                <dt className="text-[10px] font-mono uppercase text-text-muted">
                  Session Duration
                </dt>
                <dd className="mt-1 font-mono font-medium text-white tabular-nums">
                  ~{programme.sessionDurationMin} min
                </dd>
              </div>
            </dl>

            {/* Plan Generation & Subscription Notice */}
            <div className="glass-panel rounded-2xl p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-text-muted">
                  Plan Generation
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
                  Regenerate Workout Plan →
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* Selected Day's Exercises */}
        {selectedWorkout && (
          <WorkoutDetailView
            workout={selectedWorkout}
            exerciseOverrides={isAuthenticated ? exerciseOverrides : undefined}
            onOpenExercise={setInspectedExerciseId}
          />
        )}

        {/* Full Exercise Guidance Modal */}
        <ExerciseDetailModal
          exercise={inspectedExercise}
          onClose={() => setInspectedExerciseId(null)}
          onSelectExercise={setInspectedExerciseId}
        />
      </div>

      {/* Print / PDF Document */}
      <PrintablePlanDocument
        programme={programme}
        isSampleDemo={!isAuthenticated}
      />
    </>
  );
}
