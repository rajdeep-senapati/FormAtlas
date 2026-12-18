export interface OverviewMetric {
  id: string;
  label: string;
  value: string;
  unit?: string;
  delta: string;
  status: "optimal" | "neutral";
}

export interface DailyActivity {
  day: string;
  minutes: number;
  label: string;
  completed: boolean;
}

export interface WorkoutExercise {
  name: string;
  sets: string;
  rir: string;
}

export interface MacroTarget {
  label: string;
  current: number;
  target: number;
  unit: string;
  accent?: boolean;
}

export const overviewMetrics: OverviewMetric[] = [
  {
    id: "readiness",
    label: "Readiness Index",
    value: "88",
    unit: "/ 100",
    delta: "+4% vs 7d avg",
    status: "optimal",
  },
  {
    id: "volume",
    label: "Weekly Volume",
    value: "14,250",
    unit: "kg",
    delta: "16 of 20 sets",
    status: "neutral",
  },
  {
    id: "rhr",
    label: "Resting Heart Rate",
    value: "52",
    unit: "bpm",
    delta: "-2 bpm baseline",
    status: "optimal",
  },
  {
    id: "sleep",
    label: "Sleep Efficiency",
    value: "7h 42m",
    delta: "91% restorative",
    status: "neutral",
  },
];

export const weeklyActivity: DailyActivity[] = [
  { day: "Mon", minutes: 65, label: "Upper A", completed: true },
  { day: "Tue", minutes: 45, label: "Zone 2", completed: true },
  { day: "Wed", minutes: 70, label: "Lower A", completed: true },
  { day: "Thu", minutes: 30, label: "Mobility", completed: true },
  { day: "Fri", minutes: 60, label: "Upper B", completed: false },
  { day: "Sat", minutes: 50, label: "Zone 2", completed: false },
  { day: "Sun", minutes: 0, label: "Rest", completed: false },
];

export const todaysWorkout = {
  title: "Upper Body Hypertrophy B",
  focus: "Chest, Back & Lateral Delts",
  estimatedDuration: "58 min",
  targetRpe: "RPE 8.0",
  exercises: [
    { name: "Incline Dumbbell Press", sets: "3 × 8–10", rir: "2 RIR" },
    { name: "Chest-Supported Row", sets: "3 × 10–12", rir: "1 RIR" },
    { name: "Weighted Pull-Up", sets: "3 × 6–8", rir: "2 RIR" },
    { name: "Cable Lateral Raise", sets: "4 × 12–15", rir: "1 RIR" },
  ] satisfies WorkoutExercise[],
};

export const nutritionPreview = {
  calories: { current: 2140, target: 2650 },
  macros: [
    { label: "Protein", current: 162, target: 185, unit: "g", accent: true },
    { label: "Carbohydrates", current: 235, target: 310, unit: "g" },
    { label: "Fats", current: 61, target: 74, unit: "g" },
  ] satisfies MacroTarget[],
};
