export interface BodyMeasurementEntry {
  id: string;
  dateIso: string;
  weightKg: number;
  waistCm?: number;
  chestCm?: number;
  armsCm?: number;
  thighsCm?: number;
  source: "user-entered";
}

export interface ProgressPhotoEntry {
  id: string;
  dateIso: string;
  /** Local object URL in browser preview; backend will use short-lived signed URLs */
  previewUrl: string;
  note?: string;
  storageStatus: "local-browser-only";
}

export interface WorkoutRecordEntry {
  id: string;
  dateIso: string;
  workoutName: string;
  durationMin: number;
  topLiftNote?: string;
}

export interface NutritionAdherenceEntry {
  id: string;
  dateIso: string;
  caloriesKcal: number;
  proteinG: number;
  withinBudget: boolean;
}

export interface TimelineMilestone {
  id: string;
  dateIso: string;
  category: "body" | "photo" | "workout" | "nutrition";
  title: string;
  detail: string;
}
