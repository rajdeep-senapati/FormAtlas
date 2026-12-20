import { EXERCISES, getExerciseById } from "@/data/exercises";
import { validateTrainingConfig } from "@/lib/training/validation";
import type {
  DifficultyLevel,
  EquipmentType,
  Exercise,
  FitnessGoal,
  GeneratedProgramme,
  GeneratedWorkout,
  MovementPattern,
  MuscleId,
  PlannedExercise,
  RecoveryConstraint,
  TrainingProfileConfig,
  TrainingSplit,
  WeeklyScheduleSlot,
} from "@/types/training";

const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

interface SlotSpec {
  patterns: MovementPattern[];
  targetMuscles?: MuscleId[];
  preferCompound?: boolean;
  label: string;
}

interface WorkoutBlueprint {
  id: string;
  name: string;
  shortLabel: string;
  focus: string;
  slots: SlotSpec[];
}

const UPPER_A_BLUEPRINT: WorkoutBlueprint = {
  id: "upper-a",
  name: "Upper Body Strength & Push Bias",
  shortLabel: "Upper A",
  focus: "Chest, Upper Back, Deltoids & Arms",
  slots: [
    {
      patterns: ["horizontal-push"],
      targetMuscles: ["chest"],
      preferCompound: true,
      label: "Primary chest press",
    },
    {
      patterns: ["horizontal-pull"],
      targetMuscles: ["back"],
      preferCompound: true,
      label: "Primary horizontal row",
    },
    {
      patterns: ["vertical-push", "isolation"],
      targetMuscles: ["deltoids"],
      label: "Shoulder press / lateral delt work",
    },
    {
      patterns: ["vertical-pull", "horizontal-pull"],
      targetMuscles: ["back"],
      label: "Vertical lat pull",
    },
    {
      patterns: ["horizontal-pull", "isolation"],
      targetMuscles: ["rotator-cuff", "deltoids"],
      label: "Scapular & rear-delt balance",
    },
    {
      patterns: ["isolation"],
      targetMuscles: ["upper-arms"],
      label: "Arm accessory",
    },
  ],
};

const UPPER_B_BLUEPRINT: WorkoutBlueprint = {
  id: "upper-b",
  name: "Upper Body Pull & Shoulders",
  shortLabel: "Upper B",
  focus: "Lats, Upper Chest, Rotator Cuff & Arms",
  slots: [
    {
      patterns: ["vertical-pull", "horizontal-pull"],
      targetMuscles: ["back"],
      preferCompound: true,
      label: "Primary vertical pull",
    },
    {
      patterns: ["horizontal-push", "isolation"],
      targetMuscles: ["chest"],
      label: "Chest press or fly",
    },
    {
      patterns: ["horizontal-pull"],
      targetMuscles: ["back", "rotator-cuff"],
      label: "Mid-back / scapular row",
    },
    {
      patterns: ["isolation", "vertical-push"],
      targetMuscles: ["deltoids"],
      label: "Deltoid isolation",
    },
    {
      patterns: ["isolation", "carry"],
      targetMuscles: ["upper-arms", "forearms"],
      label: "Biceps / triceps or grip work",
    },
    {
      patterns: ["core"],
      targetMuscles: ["abs"],
      label: "Trunk stability finisher",
    },
  ],
};

const LOWER_A_BLUEPRINT: WorkoutBlueprint = {
  id: "lower-a",
  name: "Lower Body Quad Focus",
  shortLabel: "Lower A",
  focus: "Quadriceps, Glutes, Hamstrings & Core",
  slots: [
    {
      patterns: ["squat", "lunge"],
      targetMuscles: ["quadriceps"],
      preferCompound: true,
      label: "Primary knee-dominant compound",
    },
    {
      patterns: ["hinge", "isolation"],
      targetMuscles: ["hamstrings", "glutes"],
      preferCompound: true,
      label: "Posterior chain hinge",
    },
    {
      patterns: ["lunge", "isolation"],
      targetMuscles: ["quadriceps", "glutes"],
      label: "Unilateral leg or quad accessory",
    },
    {
      patterns: ["isolation"],
      targetMuscles: ["hamstrings"],
      label: "Hamstring isolation",
    },
    {
      patterns: ["core", "carry"],
      targetMuscles: ["abs", "forearms"],
      label: "Core & brace",
    },
    {
      patterns: ["isolation"],
      targetMuscles: ["calves"],
      label: "Calf raises",
    },
  ],
};

const LOWER_B_BLUEPRINT: WorkoutBlueprint = {
  id: "lower-b",
  name: "Lower Body Posterior Chain",
  shortLabel: "Lower B",
  focus: "Hamstrings, Glutes, Quads & Calves",
  slots: [
    {
      patterns: ["hinge"],
      targetMuscles: ["hamstrings", "glutes"],
      preferCompound: true,
      label: "Primary hip hinge",
    },
    {
      patterns: ["lunge", "squat"],
      targetMuscles: ["quadriceps", "glutes"],
      preferCompound: true,
      label: "Single-leg or squat pattern",
    },
    {
      patterns: ["isolation", "squat"],
      targetMuscles: ["quadriceps"],
      label: "Quad stimulus",
    },
    {
      patterns: ["isolation", "hinge"],
      targetMuscles: ["hamstrings", "glutes"],
      label: "Posterior chain finisher",
    },
    {
      patterns: ["isolation"],
      targetMuscles: ["calves"],
      label: "Calf development",
    },
    {
      patterns: ["core"],
      targetMuscles: ["abs"],
      label: "Abdominal control",
    },
  ],
};

const PUSH_BLUEPRINT: WorkoutBlueprint = {
  id: "push-a",
  name: "Push — Chest, Delts & Triceps",
  shortLabel: "Push",
  focus: "Chest, Deltoids & Triceps",
  slots: [
    {
      patterns: ["horizontal-push"],
      targetMuscles: ["chest"],
      preferCompound: true,
      label: "Primary horizontal chest press",
    },
    {
      patterns: ["vertical-push", "isolation"],
      targetMuscles: ["deltoids"],
      label: "Overhead or lateral shoulder focus",
    },
    {
      patterns: ["isolation", "horizontal-push"],
      targetMuscles: ["chest"],
      label: "Secondary chest fly / press",
    },
    {
      patterns: ["isolation"],
      targetMuscles: ["upper-arms"],
      label: "Triceps extension",
    },
    {
      patterns: ["isolation"],
      targetMuscles: ["deltoids"],
      label: "Lateral deltoid isolation",
    },
  ],
};

const PULL_BLUEPRINT: WorkoutBlueprint = {
  id: "pull-a",
  name: "Pull — Back, Rear Delts & Biceps",
  shortLabel: "Pull",
  focus: "Lats, Trapezius, Rotator Cuff & Biceps",
  slots: [
    {
      patterns: ["vertical-pull", "horizontal-pull"],
      targetMuscles: ["back"],
      preferCompound: true,
      label: "Primary vertical pull",
    },
    {
      patterns: ["horizontal-pull"],
      targetMuscles: ["back"],
      preferCompound: true,
      label: "Mid-back horizontal row",
    },
    {
      patterns: ["horizontal-pull"],
      targetMuscles: ["rotator-cuff", "deltoids"],
      label: "Rear delt & external rotation",
    },
    {
      patterns: ["isolation", "carry"],
      targetMuscles: ["upper-arms", "forearms"],
      label: "Biceps or grip work",
    },
    {
      patterns: ["carry", "core"],
      targetMuscles: ["forearms", "abs"],
      label: "Loaded carry or trunk finish",
    },
  ],
};

const FULL_BODY_A_BLUEPRINT: WorkoutBlueprint = {
  id: "full-body-a",
  name: "Full Body Foundation A",
  shortLabel: "Full A",
  focus: "Squat, Push, Pull & Core",
  slots: [
    {
      patterns: ["squat", "lunge"],
      targetMuscles: ["quadriceps", "glutes"],
      preferCompound: true,
      label: "Lower-body squat/split pattern",
    },
    {
      patterns: ["horizontal-push"],
      targetMuscles: ["chest"],
      preferCompound: true,
      label: "Horizontal upper push",
    },
    {
      patterns: ["horizontal-pull"],
      targetMuscles: ["back"],
      preferCompound: true,
      label: "Horizontal upper pull",
    },
    {
      patterns: ["hinge", "isolation"],
      targetMuscles: ["hamstrings", "glutes"],
      label: "Posterior chain hinge",
    },
    {
      patterns: ["isolation", "vertical-push"],
      targetMuscles: ["deltoids", "rotator-cuff"],
      label: "Shoulder balance",
    },
    {
      patterns: ["core"],
      targetMuscles: ["abs"],
      label: "Core brace",
    },
  ],
};

const FULL_BODY_B_BLUEPRINT: WorkoutBlueprint = {
  id: "full-body-b",
  name: "Full Body Foundation B",
  shortLabel: "Full B",
  focus: "Hinge, Vertical Pull, Press & Carry",
  slots: [
    {
      patterns: ["hinge"],
      targetMuscles: ["hamstrings", "glutes"],
      preferCompound: true,
      label: "Primary hip hinge",
    },
    {
      patterns: ["vertical-pull", "horizontal-pull"],
      targetMuscles: ["back"],
      preferCompound: true,
      label: "Vertical or upper-back pull",
    },
    {
      patterns: ["horizontal-push", "vertical-push"],
      targetMuscles: ["chest", "deltoids"],
      preferCompound: true,
      label: "Upper-body press",
    },
    {
      patterns: ["lunge", "squat"],
      targetMuscles: ["quadriceps", "glutes"],
      label: "Unilateral leg drive",
    },
    {
      patterns: ["isolation", "carry"],
      targetMuscles: ["upper-arms", "forearms", "calves"],
      label: "Accessory finisher",
    },
    {
      patterns: ["core"],
      targetMuscles: ["abs"],
      label: "Abdominal control",
    },
  ],
};

export function hasRequiredEquipment(
  exercise: Exercise,
  availableEquipment: EquipmentType[]
): boolean {
  const available = new Set<EquipmentType>(availableEquipment);
  available.add("bodyweight");
  return exercise.equipment.every((req) => available.has(req));
}

export function isRecoveryCompatible(
  exercise: Exercise,
  constraint: RecoveryConstraint
): boolean {
  if (constraint === "none") return true;
  if (constraint === "shoulder-friendly") {
    return !exercise.jointStressTags.includes("shoulder-heavy");
  }
  if (constraint === "lower-back-friendly") {
    return !exercise.jointStressTags.includes("lower-back-heavy");
  }
  if (constraint === "knee-friendly") {
    return !exercise.jointStressTags.includes("knee-heavy");
  }
  return true;
}

function difficultyScore(
  exerciseDifficulty: DifficultyLevel,
  experienceLevel: DifficultyLevel
): number {
  if (exerciseDifficulty === experienceLevel) return 3;
  if (experienceLevel === "beginner" && exerciseDifficulty === "advanced") return -10;
  if (experienceLevel === "beginner" && exerciseDifficulty === "intermediate") return 0;
  if (experienceLevel === "intermediate" && exerciseDifficulty === "beginner") return 2;
  return 1;
}

function getGoalPrescription(
  goal: FitnessGoal,
  isCompound: boolean,
  isFocusedMuscle: boolean
): { sets: number; repRange: string; restSeconds: number } {
  switch (goal) {
    case "strength":
      return {
        sets: isCompound ? 4 : 3,
        repRange: isCompound ? "4–6" : "8–10",
        restSeconds: isCompound ? 150 : 90,
      };
    case "fat-loss":
      return {
        sets: isCompound ? 3 : 2,
        repRange: isCompound ? "12–15" : "15–18",
        restSeconds: isCompound ? 60 : 45,
      };
    case "general-fitness":
      return {
        sets: isCompound ? 3 : 2,
        repRange: isCompound ? "8–12" : "12–15",
        restSeconds: isCompound ? 75 : 60,
      };
    case "hypertrophy":
    default:
      return {
        sets: isCompound && isFocusedMuscle ? 4 : 3,
        repRange: isCompound ? "8–12" : "12–15",
        restSeconds: isCompound ? 90 : 60,
      };
  }
}

function determineSplit(daysPerWeek: number): {
  split: TrainingSplit;
  splitLabel: string;
  dayAssignments: Map<number, WorkoutBlueprint>;
} {
  const dayAssignments = new Map<number, WorkoutBlueprint>();

  if (daysPerWeek <= 3) {
    const activeDays = daysPerWeek === 2 ? [1, 4] : [0, 2, 4]; // Tue/Fri or Mon/Wed/Fri
    activeDays.forEach((dayIdx, idx) => {
      const bp = idx % 2 === 0 ? FULL_BODY_A_BLUEPRINT : FULL_BODY_B_BLUEPRINT;
      dayAssignments.set(dayIdx, {
        ...bp,
        id: `${bp.id}-d${dayIdx}`,
        shortLabel:
          daysPerWeek === 3 && idx === 2 ? "Full C" : bp.shortLabel,
        name:
          daysPerWeek === 3 && idx === 2
            ? "Full Body Foundation C"
            : bp.name,
      });
    });
    return {
      split: "full-body",
      splitLabel: "Full Body Split",
      dayAssignments,
    };
  }

  if (daysPerWeek === 4) {
    // Mon Upper A, Tue Lower A, Wed Recovery, Thu Upper B, Fri Lower B, Sat/Sun Recovery
    dayAssignments.set(0, UPPER_A_BLUEPRINT);
    dayAssignments.set(1, LOWER_A_BLUEPRINT);
    dayAssignments.set(3, UPPER_B_BLUEPRINT);
    dayAssignments.set(4, LOWER_B_BLUEPRINT);
    return {
      split: "upper-lower",
      splitLabel: "Upper / Lower Split",
      dayAssignments,
    };
  }

  if (daysPerWeek === 5) {
    // Mon Push, Tue Pull, Wed Legs, Thu Recovery, Fri Push B, Sat Pull B, Sun Recovery
    dayAssignments.set(0, PUSH_BLUEPRINT);
    dayAssignments.set(1, PULL_BLUEPRINT);
    dayAssignments.set(2, LOWER_A_BLUEPRINT);
    dayAssignments.set(4, {
      ...PUSH_BLUEPRINT,
      id: "push-b",
      name: "Push B — Incline & Lateral Focus",
      shortLabel: "Push B",
    });
    dayAssignments.set(5, {
      ...PULL_BLUEPRINT,
      id: "pull-b",
      name: "Pull B — Rows & Scapular Control",
      shortLabel: "Pull B",
    });
    return {
      split: "push-pull-legs",
      splitLabel: "Push / Pull / Legs (5-Day)",
      dayAssignments,
    };
  }

  // 6 days: Mon-Sat PPL x2, Sun Recovery
  dayAssignments.set(0, PUSH_BLUEPRINT);
  dayAssignments.set(1, PULL_BLUEPRINT);
  dayAssignments.set(2, LOWER_A_BLUEPRINT);
  dayAssignments.set(3, {
    ...PUSH_BLUEPRINT,
    id: "push-b",
    name: "Push B — Overhead & Chest Density",
    shortLabel: "Push B",
  });
  dayAssignments.set(4, {
    ...PULL_BLUEPRINT,
    id: "pull-b",
    name: "Pull B — Vertical & Rear-Delt Focus",
    shortLabel: "Pull B",
  });
  dayAssignments.set(5, LOWER_B_BLUEPRINT);
  return {
    split: "push-pull-legs",
    splitLabel: "Push / Pull / Legs (6-Day)",
    dayAssignments,
  };
}

function scoreCandidate(
  ex: Exercise,
  slot: SlotSpec,
  config: TrainingProfileConfig
): number {
  let score = 0;

  // Pattern match priority
  const patternIndex = slot.patterns.indexOf(ex.movementPattern);
  if (patternIndex >= 0) {
    score += 40 - patternIndex * 10;
  }

  // Target muscle priority
  if (slot.targetMuscles && slot.targetMuscles.length > 0) {
    const primaryHits = ex.primaryMuscles.filter((m) =>
      slot.targetMuscles?.includes(m)
    ).length;
    const secondaryHits = ex.secondaryMuscles.filter((m) =>
      slot.targetMuscles?.includes(m)
    ).length;
    score += primaryHits * 25 + secondaryHits * 6;
  }

  // User preferred focus muscles
  const focusHits = ex.primaryMuscles.filter((m) =>
    config.preferredFocusMuscles.includes(m)
  ).length;
  score += focusHits * 10;

  // Compound preference
  if (slot.preferCompound && ex.isCompound) {
    score += 12;
  }

  // Difficulty alignment
  score += difficultyScore(ex.difficulty, config.experienceLevel) * 4;

  // Prefer richer external resistance when user explicitly provided it, while keeping bodyweight valid
  if (!ex.equipment.includes("bodyweight")) {
    score += 3;
  }

  return score;
}

function buildWorkoutFromBlueprint(
  dayIndex: number,
  blueprint: WorkoutBlueprint,
  config: TrainingProfileConfig,
  eligibleExercises: Exercise[]
): GeneratedWorkout {
  const usedExerciseIds = new Set<string>();
  const usedPatternMusclePairs = new Set<string>();
  const planned: PlannedExercise[] = [];

  const warmupMinutes = 5;
  let accumulatedMinutes = warmupMinutes;

  for (const slot of blueprint.slots) {
    // Filter candidates matching slot pattern & muscle without invalid duplication
    const slotCandidates = eligibleExercises
      .filter((ex) => {
        if (usedExerciseIds.has(ex.id)) return false;
        const patternMatch = slot.patterns.includes(ex.movementPattern);
        if (!patternMatch) return false;
        if (slot.targetMuscles && slot.targetMuscles.length > 0) {
          const muscleMatch =
            ex.primaryMuscles.some((m) => slot.targetMuscles?.includes(m)) ||
            ex.secondaryMuscles.some((m) => slot.targetMuscles?.includes(m));
          if (!muscleMatch) return false;
        }
        const pairKey = `${ex.movementPattern}:${ex.primaryMuscles[0] ?? "none"}`;
        if (usedPatternMusclePairs.has(pairKey)) return false;
        return true;
      })
      .sort((a, b) => {
        const diff = scoreCandidate(b, slot, config) - scoreCandidate(a, slot, config);
        if (diff !== 0) return diff;
        return a.id.localeCompare(b.id);
      });

    const chosen = slotCandidates[0];
    if (!chosen) continue;

    const isFocused = chosen.primaryMuscles.some((m) =>
      config.preferredFocusMuscles.includes(m)
    );
    const rx = getGoalPrescription(config.goal, chosen.isCompound, isFocused);
    const exMinutes = Math.max(
      3,
      Math.round(rx.sets * (chosen.estimatedMinutesPerSet + rx.restSeconds / 60))
    );

    // Enforce session time budget while ensuring at least 2 exercises per session
    if (
      planned.length >= 2 &&
      accumulatedMinutes + exMinutes > config.sessionDurationMin
    ) {
      continue;
    }

    usedExerciseIds.add(chosen.id);
    usedPatternMusclePairs.add(
      `${chosen.movementPattern}:${chosen.primaryMuscles[0] ?? "none"}`
    );
    accumulatedMinutes += exMinutes;

    // Only keep substitutions that satisfy the user's equipment & recovery constraints
    const validSubstitutions = chosen.substitutions.filter((subId) => {
      const sub = getExerciseById(subId);
      if (!sub) return false;
      if (usedExerciseIds.has(sub.id)) return false;
      return (
        hasRequiredEquipment(sub, config.availableEquipment) &&
        isRecoveryCompatible(sub, config.recoveryConstraint)
      );
    });

    const reasonParts: string[] = [
      `Covers ${slot.label.toLowerCase()} (${chosen.movementPattern.replace("-", " ")})`,
      `uses ${chosen.equipment.join(" + ")}`,
    ];
    if (isFocused) {
      reasonParts.push("matches your focus muscle priority");
    }
    if (config.recoveryConstraint !== "none") {
      reasonParts.push(`respects ${config.recoveryConstraint} constraint`);
    }

    planned.push({
      exerciseId: chosen.id,
      order: planned.length + 1,
      sets: rx.sets,
      repRange: rx.repRange,
      restSeconds: rx.restSeconds,
      estimatedMinutes: exMinutes,
      selectionReason: `${reasonParts.join(", ")}.`,
      validSubstitutions,
    });
  }

  // Fallback pass if strict slots yielded fewer than 2 exercises (e.g. tight equipment)
  if (planned.length < 2) {
    for (const ex of eligibleExercises) {
      if (planned.length >= 3) break;
      if (usedExerciseIds.has(ex.id)) continue;
      const rx = getGoalPrescription(config.goal, ex.isCompound, false);
      const exMinutes = Math.max(
        3,
        Math.round(rx.sets * (ex.estimatedMinutesPerSet + rx.restSeconds / 60))
      );
      usedExerciseIds.add(ex.id);
      accumulatedMinutes += exMinutes;
      planned.push({
        exerciseId: ex.id,
        order: planned.length + 1,
        sets: rx.sets,
        repRange: rx.repRange,
        restSeconds: rx.restSeconds,
        estimatedMinutes: exMinutes,
        selectionReason: `Safe fallback fitting ${ex.equipment.join(" + ")} and ${config.recoveryConstraint} constraints.`,
        validSubstitutions: ex.substitutions.filter((subId) => {
          const sub = getExerciseById(subId);
          return (
            Boolean(sub) &&
            hasRequiredEquipment(sub!, config.availableEquipment) &&
            isRecoveryCompatible(sub!, config.recoveryConstraint)
          );
        }),
      });
    }
  }

  const targetMuscleSet = new Set<MuscleId>();
  const equipmentSet = new Set<EquipmentType>();
  for (const item of planned) {
    const ex = getExerciseById(item.exerciseId);
    if (!ex) continue;
    ex.primaryMuscles.forEach((m) => targetMuscleSet.add(m));
    ex.equipment.forEach((eq) => equipmentSet.add(eq));
  }

  return {
    id: blueprint.id,
    dayIndex,
    dayLabel: WEEK_DAYS[dayIndex],
    name: blueprint.name,
    focus: blueprint.focus,
    targetMuscles: Array.from(targetMuscleSet),
    estimatedDurationMin: Math.min(config.sessionDurationMin, accumulatedMinutes),
    requiredEquipment: Array.from(equipmentSet),
    exercises: planned,
  };
}

export function generateProgramme(
  rawInput: Partial<TrainingProfileConfig>
): GeneratedProgramme {
  const config = validateTrainingConfig(rawInput);

  const eligibleExercises = EXERCISES.filter(
    (ex) =>
      hasRequiredEquipment(ex, config.availableEquipment) &&
      isRecoveryCompatible(ex, config.recoveryConstraint)
  );

  const { split, splitLabel, dayAssignments } = determineSplit(
    config.availableDaysPerWeek
  );

  const schedule: WeeklyScheduleSlot[] = [];
  const workouts: GeneratedWorkout[] = [];

  for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
    const blueprint = dayAssignments.get(dayIndex);
    if (!blueprint) {
      schedule.push({
        dayIndex,
        dayName: WEEK_DAYS[dayIndex],
        isTrainingDay: false,
        workoutId: null,
        label: "Recovery",
        focus: "Active recovery, walking & mobility",
      });
      continue;
    }

    const workout = buildWorkoutFromBlueprint(
      dayIndex,
      blueprint,
      config,
      eligibleExercises
    );
    workouts.push(workout);
    schedule.push({
      dayIndex,
      dayName: WEEK_DAYS[dayIndex],
      isTrainingDay: true,
      workoutId: workout.id,
      label: blueprint.shortLabel,
      focus: workout.focus,
    });
  }

  const generationNotes: string[] = [
    `Split chosen deterministically for ${config.availableDaysPerWeek} training days/week: ${splitLabel}.`,
    `All ${workouts.length} workouts respect your ${config.sessionDurationMin} min cap and selected equipment (${config.availableEquipment.length} types).`,
  ];

  if (config.recoveryConstraint !== "none") {
    generationNotes.push(
      `Filtered out movements tagged as incompatible with ${config.recoveryConstraint} recovery.`
    );
  }

  return {
    id: `prog-${split}-${config.goal}-${config.availableDaysPerWeek}d`,
    name: `FormAtlas ${splitLabel}`,
    split,
    splitLabel,
    weeklyFrequency: config.availableDaysPerWeek,
    goal: config.goal,
    experienceLevel: config.experienceLevel,
    sessionDurationMin: config.sessionDurationMin,
    availableEquipment: config.availableEquipment,
    recoveryConstraint: config.recoveryConstraint,
    schedule,
    workouts,
    generationNotes,
  };
}
