export type MuscleId =
  | "chest"
  | "deltoids"
  | "upper-arms"
  | "forearms"
  | "trapezius"
  | "back"
  | "shoulder-girdle"
  | "rotator-cuff"
  | "neck"
  | "abs"
  | "intercostals"
  | "hip-flexors"
  | "quadriceps"
  | "adductors"
  | "glutes"
  | "hamstrings"
  | "shins"
  | "calves";

export type MovementPattern =
  | "horizontal-push"
  | "vertical-push"
  | "horizontal-pull"
  | "vertical-pull"
  | "squat"
  | "hinge"
  | "lunge"
  | "core"
  | "isolation"
  | "carry";

export type EquipmentType =
  | "barbell"
  | "dumbbell"
  | "cable"
  | "machine"
  | "bodyweight"
  | "pull-up-bar"
  | "bench";

export type DifficultyLevel = "beginner" | "intermediate" | "advanced";

export type FitnessGoal =
  | "hypertrophy"
  | "strength"
  | "general-fitness"
  | "fat-loss";

export type TrainingSplit = "upper-lower" | "push-pull-legs" | "full-body";

export type RecoveryConstraint =
  | "none"
  | "shoulder-friendly"
  | "lower-back-friendly"
  | "knee-friendly";

export type JointStressTag =
  | "shoulder-heavy"
  | "lower-back-heavy"
  | "knee-heavy";

export interface Exercise {
  id: string;
  name: string;
  primaryMuscles: MuscleId[];
  secondaryMuscles: MuscleId[];
  movementPattern: MovementPattern;
  equipment: EquipmentType[];
  difficulty: DifficultyLevel;
  instructions: string[];
  formCues: string[];
  commonMistakes: string[];
  safetyConsiderations: string;
  easierVariation: string;
  harderVariation: string;
  substitutions: string[];
  estimatedMinutesPerSet: number;
  isCompound: boolean;
  jointStressTags: JointStressTag[];
  /** Optional backend-supplied demonstration thumbnail URL */
  thumbnailUrl?: string | null;
  /** Optional backend-supplied verified demonstration video URL */
  videoUrl?: string | null;
  /** Deterministic YouTube search query fallback when no verified backend videoUrl is provided */
  youtubeSearchQuery?: string;
}

export type PlanStatus = "active" | "active-demo" | "paused" | "pending-backend";

export type SubscriptionTier = "free" | "pro";

export interface PlanEntitlementState {
  tier: SubscriptionTier;
  canGenerateNewPlan: boolean;
  isBackendEnforced: boolean;
  statusNote: string;
}

export interface TrainingProfileConfig {
  /** Explicitly identifies sample/demo settings when no backend profile exists */
  isSampleDemo: true;
  goal: FitnessGoal;
  experienceLevel: DifficultyLevel;
  availableDaysPerWeek: number;
  sessionDurationMin: number;
  availableEquipment: EquipmentType[];
  preferredFocusMuscles: MuscleId[];
  recoveryConstraint: RecoveryConstraint;
}

export interface PlannedExercise {
  exerciseId: string;
  order: number;
  sets: number;
  repRange: string;
  restSeconds: number;
  estimatedMinutes: number;
  selectionReason: string;
  validSubstitutions: string[];
}

export interface GeneratedWorkout {
  id: string;
  dayIndex: number;
  dayLabel: string;
  name: string;
  focus: string;
  targetMuscles: MuscleId[];
  estimatedDurationMin: number;
  requiredEquipment: EquipmentType[];
  exercises: PlannedExercise[];
}

export interface WeeklyScheduleSlot {
  dayIndex: number;
  dayName: string;
  isTrainingDay: boolean;
  workoutId: string | null;
  label: string;
  focus: string;
}

export interface GeneratedProgramme {
  id: string;
  name: string;
  split: TrainingSplit;
  splitLabel: string;
  weeklyFrequency: number;
  goal: FitnessGoal;
  experienceLevel: DifficultyLevel;
  sessionDurationMin: number;
  availableEquipment: EquipmentType[];
  recoveryConstraint: RecoveryConstraint;
  schedule: WeeklyScheduleSlot[];
  workouts: GeneratedWorkout[];
  generationNotes: string[];
}
