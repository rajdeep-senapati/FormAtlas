import type {
  BodyMeasurementEntry,
  NutritionAdherenceEntry,
  ProgressPhotoEntry,
  TimelineMilestone,
  WorkoutRecordEntry,
} from "@/types/progress";

export interface BmiResult {
  value: number;
  category: "Underweight" | "Normal range" | "Overweight" | "Obese";
}

/**
 * Pure deterministic BMI calculation: weight (kg) / (height (m))^2.
 * Note: BMI is a general screening ratio and does not distinguish muscle from fat.
 */
export function calculateBmi(
  weightKg: number,
  heightCm: number
): BmiResult | null {
  if (!Number.isFinite(weightKg) || !Number.isFinite(heightCm)) return null;
  if (weightKg <= 0 || heightCm <= 0) return null;

  const heightM = heightCm / 100;
  const raw = weightKg / (heightM * heightM);
  const value = Math.round(raw * 10) / 10;

  let category: BmiResult["category"] = "Normal range";
  if (value < 18.5) category = "Underweight";
  else if (value < 25) category = "Normal range";
  else if (value < 30) category = "Overweight";
  else category = "Obese";

  return { value, category };
}

/**
 * Builds a chronological timeline (newest first) from actual recorded entries.
 */
export function buildProgressTimeline(
  measurements: BodyMeasurementEntry[],
  photos: ProgressPhotoEntry[],
  workouts: WorkoutRecordEntry[],
  nutritionLogs: NutritionAdherenceEntry[]
): TimelineMilestone[] {
  const items: TimelineMilestone[] = [];

  for (const m of measurements) {
    items.push({
      id: `m-${m.id}`,
      dateIso: m.dateIso,
      category: "body",
      title: `Weight logged: ${m.weightKg} kg`,
      detail: m.waistCm ? `Waist: ${m.waistCm} cm` : "User-entered body metric",
    });
  }

  for (const p of photos) {
    items.push({
      id: `p-${p.id}`,
      dateIso: p.dateIso,
      category: "photo",
      title: "Progress photo added (Private)",
      detail: p.note ? p.note : "Stored locally in browser session",
    });
  }

  for (const w of workouts) {
    items.push({
      id: `w-${w.id}`,
      dateIso: w.dateIso,
      category: "workout",
      title: `Completed: ${w.workoutName}`,
      detail: w.topLiftNote
        ? `${w.durationMin} min · ${w.topLiftNote}`
        : `${w.durationMin} min recorded`,
    });
  }

  for (const n of nutritionLogs) {
    items.push({
      id: `n-${n.id}`,
      dateIso: n.dateIso,
      category: "nutrition",
      title: `Nutrition logged: ${n.caloriesKcal} kcal`,
      detail: `${n.proteinG}g protein · ${
        n.withinBudget ? "Within budget" : "Over budget"
      }`,
    });
  }

  return items.sort((a, b) => b.dateIso.localeCompare(a.dateIso));
}
