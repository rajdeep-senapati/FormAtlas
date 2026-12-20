"use client";

import Link from "next/link";
import { muscleGroups } from "@/data/anatomy";
import {
  EQUIPMENT_LABELS,
  MOVEMENT_PATTERN_LABELS,
  getExerciseById,
} from "@/data/exercises";
import { getExerciseVideoLink } from "@/lib/training/exerciseMedia";
import type { Exercise, MuscleId } from "@/types/training";

interface ExerciseDetailModalProps {
  exercise: Exercise | null;
  onClose: () => void;
  onSelectExercise: (exerciseId: string) => void;
}

const MUSCLE_NAME_MAP = new Map<string, string>(
  muscleGroups.map((m) => [m.id, m.name])
);

export function getMuscleDisplayName(id: MuscleId): string {
  return MUSCLE_NAME_MAP.get(id) ?? id;
}

export function ExerciseDetailModal({
  exercise,
  onClose,
  onSelectExercise,
}: ExerciseDetailModalProps) {
  if (!exercise) return null;

  const primaryAnchorMuscle = exercise.primaryMuscles[0];
  const videoLink = getExerciseVideoLink(exercise);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="exercise-detail-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-md p-0 sm:p-6"
      onClick={onClose}
    >
      <div
        className="bento-obsidian w-full sm:max-w-2xl max-h-[88vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
              <span className="rounded-full bg-rose-500/20 border border-rose-400/40 px-2.5 py-0.5 text-[11px] font-medium capitalize text-rose-200">
                {exercise.difficulty}
              </span>
              <span className="rounded-full bg-sky-500/15 border border-sky-400/35 px-2.5 py-0.5 text-[11px] font-medium text-sky-200">
                {MOVEMENT_PATTERN_LABELS[exercise.movementPattern]}
              </span>
            </div>
            <h2
              id="exercise-detail-title"
              className="text-lg sm:text-xl font-semibold tracking-tight text-white"
            >
              {exercise.name}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={videoLink.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-rose-500/20 border border-rose-400/40 px-3.5 text-xs font-medium text-rose-100 hover:bg-rose-500/30 transition-colors"
            >
              <span>{videoLink.label}</span>
              <span aria-hidden="true">↗</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] rounded-2xl bg-white/[0.07] border border-white/15 px-3 text-xs font-medium text-white hover:bg-white/[0.14] transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

        {/* Muscles + Anatomy Deep Link */}
        <div className="glass-panel rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-text-muted">
              Target Anatomy
            </span>
            {primaryAnchorMuscle && (
              <Link
                href={`/anatomy?muscle=${primaryAnchorMuscle}`}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-rose-500/20 border border-rose-400/45 px-3 text-xs font-medium text-rose-200 hover:bg-rose-500/30 transition-colors"
              >
                <span>Open {getMuscleDisplayName(primaryAnchorMuscle)} in 3D Anatomy</span>
                <span aria-hidden="true">→</span>
              </Link>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {exercise.primaryMuscles.map((m) => (
              <Link
                key={`p-${m}`}
                href={`/anatomy?muscle=${m}`}
                className="rounded-xl bg-rose-500/20 border border-rose-400/40 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-500/30 transition-colors"
              >
                Primary: {getMuscleDisplayName(m)}
              </Link>
            ))}
            {exercise.secondaryMuscles.map((m) => (
              <Link
                key={`s-${m}`}
                href={`/anatomy?muscle=${m}`}
                className="rounded-xl bg-white/[0.06] border border-white/12 px-2.5 py-1 text-xs text-text-secondary hover:text-white transition-colors"
              >
                Secondary: {getMuscleDisplayName(m)}
              </Link>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-mono text-text-muted mr-1">
              Equipment:
            </span>
            {exercise.equipment.map((eq) => (
              <span
                key={eq}
                className="rounded-lg bg-white/[0.06] border border-white/12 px-2 py-0.5 text-[11px] text-text-secondary"
              >
                {EQUIPMENT_LABELS[eq]}
              </span>
            ))}
          </div>
        </div>

        {/* Execution Instructions */}
        <div className="space-y-2">
          <h3 className="text-xs font-mono uppercase tracking-wider text-text-muted">
            Step-by-Step Instructions
          </h3>
          <ol className="space-y-2">
            {exercise.instructions.map((step, idx) => (
              <li
                key={idx}
                className="flex gap-3 rounded-2xl bg-white/[0.04] border border-white/10 p-3 text-xs sm:text-sm text-text-secondary leading-relaxed"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 font-mono text-[11px] text-white">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Form Cues & Common Mistakes */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="glass-panel rounded-2xl p-4 space-y-2">
            <h3 className="text-xs font-mono uppercase tracking-wider text-sky-300">
              Form Cues
            </h3>
            <ul className="space-y-1.5 text-xs text-text-secondary leading-relaxed list-disc pl-4">
              {exercise.formCues.map((cue, idx) => (
                <li key={idx}>{cue}</li>
              ))}
            </ul>
          </div>

          <div className="glass-panel rounded-2xl p-4 space-y-2">
            <h3 className="text-xs font-mono uppercase tracking-wider text-amber-300">
              Common Mistakes
            </h3>
            <ul className="space-y-1.5 text-xs text-text-secondary leading-relaxed list-disc pl-4">
              {exercise.commonMistakes.map((mistake, idx) => (
                <li key={idx}>{mistake}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Safety & Variations */}
        <div className="glass-panel rounded-2xl p-4 space-y-3">
          <div>
            <h3 className="text-xs font-mono uppercase tracking-wider text-rose-300">
              Safety Considerations
            </h3>
            <p className="mt-1 text-xs text-text-secondary leading-relaxed">
              {exercise.safetyConsiderations}
            </p>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 pt-2 border-t border-white/10 text-xs">
            <div>
              <span className="text-text-muted font-mono">Easier Variation:</span>
              <p className="mt-0.5 text-white font-medium">
                {exercise.easierVariation}
              </p>
            </div>
            <div>
              <span className="text-text-muted font-mono">Harder Variation:</span>
              <p className="mt-0.5 text-white font-medium">
                {exercise.harderVariation}
              </p>
            </div>
          </div>
        </div>

        {/* Substitutions */}
        {exercise.substitutions.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-mono uppercase tracking-wider text-text-muted">
              Related Substitutions
            </h3>
            <div className="flex flex-wrap gap-2">
              {exercise.substitutions.map((subId) => {
                const sub = getExerciseById(subId);
                if (!sub) return null;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => onSelectExercise(sub.id)}
                    className="min-h-[40px] rounded-2xl bg-white/[0.06] border border-white/12 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/[0.12] transition-colors cursor-pointer"
                  >
                    {sub.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
