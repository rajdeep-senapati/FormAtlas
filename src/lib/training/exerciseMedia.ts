import type { Exercise, MovementPattern } from "@/types/training";

export interface ExerciseVideoLink {
  url: string;
  label: string;
  isBackendProvided: boolean;
}

/**
 * Resolves a reliable YouTube demonstration link for an exercise.
 * Uses backend-provided `videoUrl` when present; otherwise falls back to a
 * deterministic YouTube search URL without fabricating unverified video IDs.
 */
export function getExerciseVideoLink(exercise: Exercise): ExerciseVideoLink {
  if (exercise.videoUrl) {
    return {
      url: exercise.videoUrl,
      label: "Watch Demonstration",
      isBackendProvided: true,
    };
  }

  const query =
    exercise.youtubeSearchQuery ?? `${exercise.name} exercise form tutorial`;
  const encoded = encodeURIComponent(query);

  return {
    url: `https://www.youtube.com/results?search_query=${encoded}`,
    label: "YouTube Form Search",
    isBackendProvided: false,
  };
}

export interface MovementVisualStyle {
  badge: string;
  accentClass: string;
  glyph: "push" | "pull" | "squat" | "hinge" | "lunge" | "core" | "isolation" | "carry";
}

const PATTERN_VISUALS: Record<MovementPattern, MovementVisualStyle> = {
  "horizontal-push": {
    badge: "Press",
    accentClass: "from-sky-500/25 via-indigo-500/15 to-transparent border-sky-400/35 text-sky-200",
    glyph: "push",
  },
  "vertical-push": {
    badge: "Overhead",
    accentClass: "from-sky-500/25 via-cyan-500/15 to-transparent border-sky-400/35 text-sky-200",
    glyph: "push",
  },
  "horizontal-pull": {
    badge: "Row",
    accentClass: "from-emerald-500/25 via-teal-500/15 to-transparent border-emerald-400/35 text-emerald-200",
    glyph: "pull",
  },
  "vertical-pull": {
    badge: "Pulldown",
    accentClass: "from-emerald-500/25 via-sky-500/15 to-transparent border-emerald-400/35 text-emerald-200",
    glyph: "pull",
  },
  squat: {
    badge: "Squat",
    accentClass: "from-rose-500/25 via-orange-500/15 to-transparent border-rose-400/35 text-rose-200",
    glyph: "squat",
  },
  hinge: {
    badge: "Hinge",
    accentClass: "from-amber-500/25 via-rose-500/15 to-transparent border-amber-400/35 text-amber-200",
    glyph: "hinge",
  },
  lunge: {
    badge: "Split",
    accentClass: "from-rose-500/25 via-pink-500/15 to-transparent border-rose-400/35 text-rose-200",
    glyph: "lunge",
  },
  core: {
    badge: "Core",
    accentClass: "from-violet-500/25 via-sky-500/15 to-transparent border-violet-400/35 text-violet-200",
    glyph: "core",
  },
  isolation: {
    badge: "Focus",
    accentClass: "from-violet-500/25 via-fuchsia-500/15 to-transparent border-violet-400/35 text-violet-200",
    glyph: "isolation",
  },
  carry: {
    badge: "Carry",
    accentClass: "from-amber-500/25 via-yellow-500/15 to-transparent border-amber-400/35 text-amber-200",
    glyph: "carry",
  },
};

export function getMovementVisualStyle(
  pattern: MovementPattern
): MovementVisualStyle {
  return PATTERN_VISUALS[pattern];
}
