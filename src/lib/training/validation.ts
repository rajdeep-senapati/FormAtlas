import { DEFAULT_DEMO_TRAINING_CONFIG } from "@/data/exercises";
import { muscleGroups } from "@/data/anatomy";
import type {
  DifficultyLevel,
  EquipmentType,
  FitnessGoal,
  MuscleId,
  RecoveryConstraint,
  TrainingProfileConfig,
} from "@/types/training";

const VALID_GOALS = new Set<FitnessGoal>([
  "hypertrophy",
  "strength",
  "general-fitness",
  "fat-loss",
]);

const VALID_DIFFICULTIES = new Set<DifficultyLevel>([
  "beginner",
  "intermediate",
  "advanced",
]);

const VALID_EQUIPMENT = new Set<EquipmentType>([
  "barbell",
  "dumbbell",
  "cable",
  "machine",
  "bodyweight",
  "pull-up-bar",
  "bench",
]);

const VALID_RECOVERY = new Set<RecoveryConstraint>([
  "none",
  "shoulder-friendly",
  "lower-back-friendly",
  "knee-friendly",
]);

const VALID_MUSCLE_IDS = new Set<string>(muscleGroups.map((m) => m.id));

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function validateTrainingConfig(
  input: Partial<TrainingProfileConfig>
): TrainingProfileConfig {
  const goal: FitnessGoal =
    input.goal && VALID_GOALS.has(input.goal)
      ? input.goal
      : DEFAULT_DEMO_TRAINING_CONFIG.goal;

  const experienceLevel: DifficultyLevel =
    input.experienceLevel && VALID_DIFFICULTIES.has(input.experienceLevel)
      ? input.experienceLevel
      : DEFAULT_DEMO_TRAINING_CONFIG.experienceLevel;

  const availableDaysPerWeek = clampNumber(
    input.availableDaysPerWeek ?? DEFAULT_DEMO_TRAINING_CONFIG.availableDaysPerWeek,
    2,
    6
  );

  const sessionDurationMin = clampNumber(
    input.sessionDurationMin ?? DEFAULT_DEMO_TRAINING_CONFIG.sessionDurationMin,
    25,
    90
  );

  const rawEquipment = Array.isArray(input.availableEquipment)
    ? input.availableEquipment.filter((eq): eq is EquipmentType =>
        VALID_EQUIPMENT.has(eq)
      )
    : DEFAULT_DEMO_TRAINING_CONFIG.availableEquipment;

  // Bodyweight is always available as a safe universal baseline
  const equipmentSet = new Set<EquipmentType>(rawEquipment);
  equipmentSet.add("bodyweight");

  const preferredFocusMuscles: MuscleId[] = Array.isArray(
    input.preferredFocusMuscles
  )
    ? (input.preferredFocusMuscles.filter((id) =>
        VALID_MUSCLE_IDS.has(id)
      ) as MuscleId[])
    : DEFAULT_DEMO_TRAINING_CONFIG.preferredFocusMuscles;

  const recoveryConstraint: RecoveryConstraint =
    input.recoveryConstraint && VALID_RECOVERY.has(input.recoveryConstraint)
      ? input.recoveryConstraint
      : DEFAULT_DEMO_TRAINING_CONFIG.recoveryConstraint;

  return {
    isSampleDemo: true,
    goal,
    experienceLevel,
    availableDaysPerWeek,
    sessionDurationMin,
    availableEquipment: Array.from(equipmentSet),
    preferredFocusMuscles,
    recoveryConstraint,
  };
}

export interface SetValidationResult {
  valid: boolean;
  reps: number;
  weightKg: number | null;
  error?: string;
}

export function validateSetInput(
  repsInput: string | number,
  weightInput: string | number | null | undefined
): SetValidationResult {
  const parsedReps =
    typeof repsInput === "number" ? repsInput : Number(String(repsInput).trim());

  if (!Number.isInteger(parsedReps) || parsedReps < 1 || parsedReps > 100) {
    return {
      valid: false,
      reps: 0,
      weightKg: null,
      error: "Enter a whole number of repetitions between 1 and 100.",
    };
  }

  const weightStr =
    weightInput === null || weightInput === undefined
      ? ""
      : String(weightInput).trim();

  if (weightStr === "") {
    return {
      valid: true,
      reps: parsedReps,
      weightKg: null,
    };
  }

  const parsedWeight = Number(weightStr);
  if (!Number.isFinite(parsedWeight) || parsedWeight < 0 || parsedWeight > 500) {
    return {
      valid: false,
      reps: parsedReps,
      weightKg: null,
      error: "Weight must be between 0 and 500 kg (leave blank for bodyweight).",
    };
  }

  const roundedWeight = Math.round(parsedWeight * 10) / 10;

  return {
    valid: true,
    reps: parsedReps,
    weightKg: roundedWeight,
  };
}
