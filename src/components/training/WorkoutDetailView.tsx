"use client";

import Link from "next/link";
import { EQUIPMENT_LABELS, getExerciseById } from "@/data/exercises";
import { getExerciseVideoLink } from "@/lib/training/exerciseMedia";
import { getMuscleDisplayName } from "@/components/training/ExerciseDetailModal";
import { ExerciseThumbnail } from "@/components/training/ExerciseThumbnail";
import type { Exercise, GeneratedWorkout } from "@/types/training";

interface WorkoutDetailViewProps {
  workout: GeneratedWorkout;
  exerciseOverrides?: Record<string, Exercise>;
  onOpenExercise: (exerciseId: string) => void;
}

export function WorkoutDetailView({
  workout,
  exerciseOverrides,
  onOpenExercise,
}: WorkoutDetailViewProps) {
  return (
    <section
      aria-label="Selected Workout Exercises"
      className="bento-obsidian rounded-[28px] p-4 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-white/10 pb-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-sky-500/20 border border-sky-400/40 px-2.5 py-0.5 text-[11px] font-mono text-sky-200">
              {workout.dayLabel}
            </span>
            <span className="rounded-full bg-white/[0.08] border border-white/12 px-2.5 py-0.5 text-[11px] font-mono text-text-secondary tabular-nums">
              ~{workout.estimatedDurationMin} min
            </span>
            <span className="rounded-full bg-white/[0.08] border border-white/12 px-2.5 py-0.5 text-[11px] font-mono text-text-secondary tabular-nums">
              {workout.exercises.length} exercises
            </span>
          </div>

          <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-white">
            {workout.name}
          </h2>
          <p className="text-xs sm:text-sm text-text-secondary">
            Focus: {workout.focus}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 sm:justify-end">
          {workout.requiredEquipment.map((eq) => (
            <span
              key={eq}
              className="rounded-xl bg-white/[0.06] border border-white/12 px-2.5 py-1 text-[11px] text-text-secondary"
            >
              {EQUIPMENT_LABELS[eq]}
            </span>
          ))}
        </div>
      </div>

      {/* Target Muscle Groups */}
      <div className="glass-panel rounded-2xl p-3.5 space-y-2">
        <span className="text-[11px] font-mono uppercase tracking-wider text-text-muted">
          Target Muscle Groups
        </span>
        <div className="flex flex-wrap gap-1.5">
          {workout.targetMuscles.map((muscleId) => (
            <Link
              key={muscleId}
              href={`/anatomy?muscle=${muscleId}`}
              className="rounded-xl bg-rose-500/18 border border-rose-400/35 px-2.5 py-1 text-xs font-medium text-rose-100 hover:bg-rose-500/30 transition-colors"
            >
              {getMuscleDisplayName(muscleId)}
            </Link>
          ))}
        </div>
      </div>

      {/* Ordered Exercise List */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-mono uppercase tracking-wider text-text-muted">
            Exercises ({workout.exercises.length})
          </h3>
          <span className="text-[11px] text-text-muted">
            Video links open YouTube form tutorials until backend media is connected
          </span>
        </div>

        <ol className="space-y-3.5">
          {workout.exercises.map((planned) => {
            const ex =
              exerciseOverrides?.[planned.exerciseId] ??
              getExerciseById(planned.exerciseId);
            if (!ex) return null;

            const primaryMuscleLabel = ex.primaryMuscles
              .map((m) => getMuscleDisplayName(m))
              .join(", ");
            const videoLink = getExerciseVideoLink(ex);

            return (
              <li
                key={`${workout.id}-${planned.exerciseId}`}
                className="glass-panel rounded-3xl p-4 sm:p-5 space-y-4"
              >
                {/* Top row: Thumbnail + Exercise Header + Actions */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <ExerciseThumbnail
                      exercise={ex}
                      muscleLabel={primaryMuscleLabel}
                    />
                    <div className="min-w-0 space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bento-sky text-[11px] font-semibold text-white tabular-nums">
                          {planned.order}
                        </span>
                        <h4 className="text-sm sm:text-base font-semibold text-white truncate">
                          {ex.name}
                        </h4>
                      </div>

                      {/* Sets, Reps, Rest */}
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
                        <span className="rounded-lg bg-white/[0.08] border border-white/12 px-2.5 py-1 text-white">
                          {planned.sets} sets
                        </span>
                        <span className="rounded-lg bg-white/[0.08] border border-white/12 px-2.5 py-1 text-white">
                          {planned.repRange} reps
                        </span>
                        <span className="rounded-lg bg-sky-500/15 border border-sky-400/30 px-2.5 py-1 text-sky-200">
                          {planned.restSeconds}s rest
                        </span>
                      </div>

                      {/* Target Muscles */}
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="text-text-muted font-mono">
                          Muscles:
                        </span>
                        {ex.primaryMuscles.map((m) => (
                          <Link
                            key={`${ex.id}-p-${m}`}
                            href={`/anatomy?muscle=${m}`}
                            className="rounded-lg bg-rose-500/15 border border-rose-400/30 px-2 py-0.5 text-rose-100 hover:bg-rose-500/25 transition-colors"
                          >
                            {getMuscleDisplayName(m)}
                          </Link>
                        ))}
                        {ex.secondaryMuscles.map((m) => (
                          <Link
                            key={`${ex.id}-s-${m}`}
                            href={`/anatomy?muscle=${m}`}
                            className="rounded-lg bg-white/[0.05] border border-white/10 px-2 py-0.5 text-text-secondary hover:text-white transition-colors"
                          >
                            {getMuscleDisplayName(m)}
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-nowrap items-center justify-between sm:justify-end gap-2.5 shrink-0 w-full sm:w-auto">
                    <a
                      href={videoLink.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-rose-500/20 border border-rose-400/40 px-4 text-xs font-medium text-rose-100 hover:bg-rose-500/30 transition-colors whitespace-nowrap"
                    >
                      <span>YouTube</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => onOpenExercise(ex.id)}
                      className="min-h-[44px] rounded-2xl bg-white/[0.08] border border-white/15 px-4 text-xs font-medium text-white hover:bg-white/[0.15] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Full Details
                    </button>
                  </div>
                </div>

                {/* Short Instructions & Form Cues */}
                <div className="grid gap-3 sm:grid-cols-2 border-t border-white/10 pt-3.5 text-xs">
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-text-muted">
                      Instructions
                    </p>
                    <ol className="space-y-1 text-text-secondary leading-relaxed list-decimal pl-4">
                      {ex.instructions.slice(0, 2).map((step, idx) => (
                        <li key={idx}>{step}</li>
                      ))}
                    </ol>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-sky-300">
                      Form Cues
                    </p>
                    <ul className="space-y-1 text-text-secondary leading-relaxed list-disc pl-4">
                      {ex.formCues.slice(0, 2).map((cue, idx) => (
                        <li key={idx}>{cue}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
