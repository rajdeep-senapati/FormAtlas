"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { fetchWithRetry } from "@/lib/api/fetchWithRetry";
import { invalidateUserCache } from "@/lib/cache/clientCache";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_COMPANION_API_URL ?? "http://localhost:8000";

const STEPS = [
  { id: 1, label: "About You", title: "Tell us about you & your goal" },
  { id: 2, label: "Your Training", title: "Where & how do you train?" },
  { id: 3, label: "Your Diet", title: "Food preferences & daily budget" },
];

const GOAL_OPTIONS = [
  {
    id: "hypertrophy",
    label: "Muscle Building",
    desc: "Build size & definition steadily",
  },
  {
    id: "fat-loss",
    label: "Fat Loss",
    desc: "Lean out while protecting muscle",
  },
  {
    id: "strength",
    label: "Strength",
    desc: "Lift heavier with solid technique",
  },
  {
    id: "recomposition",
    label: "Recomposition",
    desc: "Lose fat & gain muscle together",
  },
  {
    id: "general-fitness",
    label: "General Fitness",
    desc: "Feel fitter, healthier & consistent",
  },
  {
    id: "stamina",
    label: "Stamina",
    desc: "Boost endurance & daily energy",
  },
];

const EXPERIENCE_OPTIONS = [
  { id: "beginner", label: "Beginner", desc: "0–6 months training" },
  { id: "intermediate", label: "Intermediate", desc: "6–24 months consistent" },
  { id: "advanced", label: "Advanced", desc: "2+ years structured lifting" },
];

const LOCATION_OPTIONS = [
  { id: "home", label: "Home", desc: "Minimal or bodyweight setup" },
  { id: "gym", label: "Gym", desc: "Machines, cables & free weights" },
  { id: "mixed", label: "Mixed", desc: "Some home days, some gym days" },
];

const DIET_OPTIONS = [
  { id: "vegetarian", label: "Vegetarian", desc: "Dairy & plant proteins, no meat/eggs" },
  { id: "eggetarian", label: "Eggetarian", desc: "Vegetarian plus whole eggs" },
  { id: "omnivore", label: "Non-Vegetarian", desc: "Includes chicken, fish, eggs & dairy" },
  { id: "pescatarian", label: "Pescatarian", desc: "Plant, dairy, eggs & fish" },
  { id: "vegan", label: "Vegan", desc: "100% plant-based meals" },
];

const EQUIPMENT_OPTIONS = [
  { id: "bodyweight", label: "No equipment (Bodyweight)" },
  { id: "dumbbells", label: "Dumbbells" },
  { id: "resistance-bands", label: "Resistance bands" },
  { id: "pull-up-bar", label: "Pull-up bar" },
  { id: "backpack", label: "Backpack (weighted)" },
  { id: "bench", label: "Bench" },
  { id: "gym-equipment", label: "Full gym equipment" },
];

const LIMITATION_OPTIONS = [
  "Shoulder discomfort",
  "Lower-back sensitivity",
  "Knee discomfort",
];

const RESTRICTION_OPTIONS = [
  { id: "dairy-free", label: "Dairy-free" },
  { id: "gluten-free", label: "Gluten-free" },
  { id: "nut-free", label: "Nut-free" },
  { id: "egg-free", label: "Egg-free" },
];

const BUDGET_PRESETS = [200, 300, 400, 600];
const DURATION_PRESETS = [30, 45, 60, 75, 90];

interface BodyFatEstimate {
  body_fat_pct: number;
  lean_mass_kg: number | null;
  fat_mass_kg: number | null;
  category: string;
  method: string;
  confidence_note: string;
}

interface GeneratedResult {
  workout_plan: { name: string; split: string; weekly_frequency: number };
  nutrition_plan: {
    plan_name: string;
    daily_calorie_target: number;
    daily_protein_target: number;
    daily_estimated_cost_inr: number;
    daily_budget_inr: number;
    is_within_budget: boolean;
    solver_used: string;
  };
  parsed_constraints?: {
    parser_used: string;
    limitation_tags: string[];
    excluded_exercise_ids: string[];
    dietary_restrictions: string[];
    excluded_food_ids: string[];
    applied_summary: string[];
  };
  body_fat_estimate?: BodyFatEstimate | null;
}

export function OnboardingWizard() {
  const router = useRouter();
  const submittingRef = useRef(false);
  const [step, setStep] = useState(1);
  const [displayName, setDisplayName] = useState("");
  const [anatomySex, setAnatomySex] = useState<"male" | "female">("male");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoConsent, setPhotoConsent] = useState(false);
  const [age, setAge] = useState("24");
  const [heightCm, setHeightCm] = useState("175");
  const [weightKg, setWeightKg] = useState("72");
  const [region, setRegion] = useState("India");

  // Optional tape measurements for U.S. Navy body-fat estimate
  const [neckCm, setNeckCm] = useState("");
  const [waistCm, setWaistCm] = useState("");
  const [hipCm, setHipCm] = useState("");

  const [goal, setGoal] = useState("hypertrophy");
  const [experience, setExperience] = useState("beginner");
  const [days, setDays] = useState("3");
  const [duration, setDuration] = useState("45");
  const [location, setLocation] = useState("home");
  const [equipment, setEquipment] = useState<string[]>(["bodyweight"]);
  const [limitations, setLimitations] = useState<string[]>([]);
  const [trainingNotes, setTrainingNotes] = useState("");
  const [diet, setDiet] = useState("vegetarian");
  const [restrictions, setRestrictions] = useState<string[]>([]);
  const [nutritionNotes, setNutritionNotes] = useState("");
  const [likes, setLikes] = useState("");
  const [dislikes, setDislikes] = useState("");
  const [budgetInr, setBudgetInr] = useState("350");

  const [submitting, setSubmitting] = useState(false);
  const [wakingServer, setWakingServer] = useState(false);
  const [generationPhase, setGenerationPhase] = useState<"idle" | "saving" | "verifying" | "error">("idle");
  const [pendingVerificationData, setPendingVerificationData] = useState<GeneratedResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GeneratedResult | null>(null);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user?.user_metadata?.full_name) {
        setDisplayName(String(session.user.user_metadata.full_name));
      }
      if (
        session?.user?.user_metadata?.anatomy_sex === "male" ||
        session?.user?.user_metadata?.anatomy_sex === "female"
      ) {
        setAnatomySex(session.user.user_metadata.anatomy_sex);
      }
      if (!session?.access_token) return;
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/plans/current`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        const ob = data.onboarding;
        if (!ob) return;
        if (ob.age) setAge(String(ob.age));
        if (ob.height_cm) setHeightCm(String(ob.height_cm));
        if (ob.weight_kg) setWeightKg(String(ob.weight_kg));
        if (ob.region) setRegion(String(ob.region));
        if (ob.fitness_goal) setGoal(String(ob.fitness_goal));
        if (ob.experience_level) setExperience(String(ob.experience_level));
        if (ob.training_days_per_week) setDays(String(ob.training_days_per_week));
        if (ob.session_duration_min) setDuration(String(ob.session_duration_min));
        if (ob.training_location) setLocation(String(ob.training_location));
        if (Array.isArray(ob.available_equipment) && ob.available_equipment.length > 0) {
          setEquipment(ob.available_equipment);
        }
        if (Array.isArray(ob.physical_limitations)) setLimitations(ob.physical_limitations);
        if (ob.equipment_details && typeof ob.equipment_details === "object") {
          if (typeof ob.equipment_details.training_notes === "string") {
            setTrainingNotes(ob.equipment_details.training_notes);
          }
          if (typeof ob.equipment_details.nutrition_notes === "string") {
            setNutritionNotes(ob.equipment_details.nutrition_notes);
          }
        }
        if (ob.dietary_preference) setDiet(String(ob.dietary_preference));
        if (Array.isArray(ob.dietary_restrictions)) setRestrictions(ob.dietary_restrictions);
        if (Array.isArray(ob.food_likes)) setLikes(ob.food_likes.join(", "));
        if (Array.isArray(ob.food_dislikes)) setDislikes(ob.food_dislikes.join(", "));
        if (ob.daily_budget_inr) setBudgetInr(String(ob.daily_budget_inr));
      } catch {
        // Keep defaults if backend unreachable
      }
    });
  }, []);

  const toggleItem = (
    list: string[],
    value: string,
    setter: (next: string[]) => void
  ) => {
    setter(
      list.includes(value) ? list.filter((i) => i !== value) : [...list, value]
    );
  };

  const validateStep = (targetStep: number): boolean => {
    setError(null);
    if (targetStep === 1) {
      if (!displayName.trim()) {
        setError("Please enter your name so we can personalize your dashboard.");
        return false;
      }
      const parsedAge = Number.parseInt(age, 10);
      const parsedHeight = Number.parseFloat(heightCm);
      const parsedWeight = Number.parseFloat(weightKg);
      if (!Number.isFinite(parsedAge) || parsedAge < 13 || parsedAge > 120) {
        setError("Please enter a valid age between 13 and 120.");
        return false;
      }
      if (!Number.isFinite(parsedHeight) || parsedHeight < 100 || parsedHeight > 250) {
        setError("Please enter a valid height between 100 and 250 cm.");
        return false;
      }
      if (!Number.isFinite(parsedWeight) || parsedWeight < 25 || parsedWeight > 350) {
        setError("Please enter a valid weight between 25 and 350 kg.");
        return false;
      }
      if (waistCm.trim() || neckCm.trim() || (anatomySex === "female" && hipCm.trim())) {
        const w = Number.parseFloat(waistCm);
        const n = Number.parseFloat(neckCm);
        if (!Number.isFinite(w) || w < 40 || w > 220) {
          setError("Optional waist measurement must be between 40 and 220 cm (or leave all tape fields blank).");
          return false;
        }
        if (!Number.isFinite(n) || n < 20 || n > 70) {
          setError("Optional neck measurement must be between 20 and 70 cm (or leave all tape fields blank).");
          return false;
        }
        if (anatomySex === "female") {
          const h = Number.parseFloat(hipCm);
          if (!Number.isFinite(h) || h < 50 || h > 220) {
            setError("Hip measurement (50–220 cm) is required for the female U.S. Navy body-fat formula.");
            return false;
          }
        }
      }
    }
    if (targetStep === 2) {
      const parsedDays = Number.parseInt(days, 10);
      const parsedDuration = Number.parseInt(duration, 10);
      if (!Number.isFinite(parsedDays) || parsedDays < 2 || parsedDays > 6) {
        setError("Training days per week must be between 2 and 6.");
        return false;
      }
      if (!Number.isFinite(parsedDuration) || parsedDuration < 20 || parsedDuration > 120) {
        setError("Session duration must be between 20 and 120 minutes.");
        return false;
      }
    }
    if (targetStep === 3) {
      const parsedBudget = Number.parseFloat(budgetInr);
      if (!Number.isFinite(parsedBudget) || parsedBudget < 50 || parsedBudget > 10000) {
        setError("Daily food budget must be between ₹50 and ₹10,000.");
        return false;
      }
    }
    return true;
  };

  const handleContinue = () => {
    if (!validateStep(step)) return;
    setStep((prev) => Math.min(3, prev + 1));
  };

  const verifyPersistedPlans = async (
    accessToken: string,
    generatedData: GeneratedResult
  ) => {
    setGenerationPhase("verifying");
    setError(null);
    const verifyRes = await fetchWithRetry(
      `${API_BASE_URL}/api/v1/plans/current`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
      { onSlowRequest: () => setWakingServer(true) }
    );
    if (!verifyRes.ok) {
      setGenerationPhase("error");
      setError(
        "Your plans were saved, but we could not verify them yet. Please tap Retry Verification."
      );
      return false;
    }
    const verified = (await verifyRes.json()) as {
      workout_plan?: unknown;
      nutrition_plan?: unknown;
    };
    if (!verified.workout_plan || !verified.nutrition_plan) {
      setGenerationPhase("error");
      setError(
        "Your workout and nutrition plans are not both available yet. Please tap Retry Verification."
      );
      return false;
    }

    // Compute deterministic body-fat estimate for the completion screen (non-blocking)
    let bodyFatEstimate: BodyFatEstimate | null = null;
    try {
      const bfPayload: Record<string, string | number> = {
        sex: anatomySex,
        age: Number.parseInt(age, 10),
        height_cm: Number.parseFloat(heightCm),
        weight_kg: Number.parseFloat(weightKg),
      };
      if (waistCm.trim() && neckCm.trim()) {
        bfPayload.waist_cm = Number.parseFloat(waistCm);
        bfPayload.neck_cm = Number.parseFloat(neckCm);
        if (anatomySex === "female" && hipCm.trim()) {
          bfPayload.hip_cm = Number.parseFloat(hipCm);
        }
      }
      const bfRes = await fetch(`${API_BASE_URL}/api/v1/progress/body-fat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(bfPayload),
      });
      if (bfRes.ok) {
        bodyFatEstimate = (await bfRes.json()) as BodyFatEstimate;
      }
    } catch {
      // Non-blocking
    }

    setPendingVerificationData(null);
    setGenerationPhase("idle");
    setResult({
      ...generatedData,
      body_fat_estimate: bodyFatEstimate,
    });
    router.refresh();
    return true;
  };

  const handleRetryVerification = async () => {
    if (submittingRef.current || !pendingVerificationData) return;
    const supabase = createClient();
    if (!supabase) return;
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) {
      setError("Please sign in again to verify your saved plans.");
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      await verifyPersistedPlans(session.access_token, pendingVerificationData);
    } catch {
      setGenerationPhase("error");
      setError(
        "Still unable to verify your saved plans. Please tap Retry Verification."
      );
    } finally {
      setWakingServer(false);
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleGenerate = async () => {
    if (submittingRef.current) return;
    // If generation already succeeded and only verification failed, never re-POST.
    if (pendingVerificationData) {
      await handleRetryVerification();
      return;
    }
    if (!validateStep(1) || !validateStep(2) || !validateStep(3)) return;

    const supabase = createClient();
    if (!supabase) {
      setError("Supabase public env vars are not configured in .env.local.");
      return;
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) {
      setError("Please sign in to FormAtlas before completing onboarding.");
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setGenerationPhase("saving");
    setError(null);
    setResult(null);
    try {
      const trimmedName = displayName.trim();
      await supabase.auth.updateUser({
        data: {
          full_name: trimmedName || undefined,
          anatomy_sex: anatomySex,
        },
      });
      if (trimmedName) {
        await supabase.from("profiles").upsert(
          {
            user_id: session.user.id,
            display_name: trimmedName,
          },
          { onConflict: "user_id" }
        );
      }

      // Optionally save waist measurement into progress measurements if entered
      const parsedWaist = waistCm.trim() ? Number.parseFloat(waistCm) : null;
      const parsedWeight = Number.parseFloat(weightKg);
      if (parsedWaist && Number.isFinite(parsedWaist)) {
        await fetch(`${API_BASE_URL}/api/v1/progress/measurements`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            date_iso: new Date().toISOString().slice(0, 10),
            weight_kg: parsedWeight,
            waist_cm: parsedWaist,
          }),
        }).catch(() => undefined);
      }

      // Optionally upload private starting progress photo to progress-photos/{USER_AUTH_ID}/
      if (photoFile && photoConsent) {
        const photoForm = new FormData();
        photoForm.append("file", photoFile);
        photoForm.append("date_iso", new Date().toISOString().slice(0, 10));
        photoForm.append("consent_accepted", "true");
        photoForm.append("note", "Starting photo (onboarding)");
        await fetch(`${API_BASE_URL}/api/v1/progress/photos`, {
          method: "POST",
          headers: { Authorization: `Bearer ${session.access_token}` },
          body: photoForm,
        }).catch(() => undefined);
      }

      const res = await fetchWithRetry(
        `${API_BASE_URL}/api/v1/onboarding`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            age: Number.parseInt(age, 10),
            height_cm: Number.parseFloat(heightCm),
            weight_kg: parsedWeight,
            country_code: "IN",
            region: region.trim() || null,
            fitness_goal: goal,
            experience_level: experience,
            training_days_per_week: Number.parseInt(days, 10),
            session_duration_min: Number.parseInt(duration, 10),
            training_location: location,
            available_equipment: equipment.length > 0 ? equipment : ["bodyweight"],
            physical_limitations: limitations,
            dietary_preference: diet,
            dietary_restrictions: restrictions,
            food_likes: likes
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
            food_dislikes: dislikes
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
            daily_budget_inr: Number.parseFloat(budgetInr),
            training_notes: trainingNotes.trim() || null,
            nutrition_notes: nutritionNotes.trim() || null,
          }),
        },
        { maxAttempts: 1, onSlowRequest: () => setWakingServer(true) }
      );
      const data = await res.json();
      if (!res.ok) {
        setGenerationPhase("error");
        setError(data.detail ?? "Unable to save onboarding and generate plans.");
        return;
      }

      const generated = data as GeneratedResult;
      if (session.user?.id) {
        invalidateUserCache(session.user.id, "plans:");
      }
      // Save successful POST result so any retry only calls GET /api/v1/plans/current
      setPendingVerificationData(generated);
      await verifyPersistedPlans(session.access_token, generated);
    } catch {
      setGenerationPhase("error");
      setError(`Network error reaching FastAPI backend at ${API_BASE_URL}.`);
    } finally {
      setWakingServer(false);
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (submitting && !result) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="bento-obsidian rounded-[28px] p-6 sm:p-8 space-y-4 max-w-xl mx-auto text-center"
      >
        <div className="mx-auto h-10 w-10 rounded-full border-2 border-sky-400/30 border-t-sky-300 animate-spin" />
        <div className="space-y-1.5">
          <p className="text-[11px] font-mono uppercase tracking-wider text-sky-300">
            {generationPhase === "verifying"
              ? "Step 2 of 2 · Confirming Saved Plans"
              : "Step 1 of 2 · Generating & Saving"}
          </p>
          <h1 className="text-xl font-semibold text-white">
            {generationPhase === "verifying"
              ? "Verifying your workout & nutrition plans..."
              : "Building your personalised plans..."}
          </h1>
          <p className="text-xs text-text-secondary max-w-md mx-auto leading-relaxed">
            Please keep this page open. You&apos;ll see your plans once both are
            saved and confirmed ready.
          </p>
          {wakingServer && (
            <p className="text-[11px] font-mono text-sky-300">
              Waking up server, please wait...
            </p>
          )}
        </div>
      </div>
    );
  }

  if (result) {
    return (
      <div className="bento-obsidian rounded-[28px] p-6 sm:p-8 space-y-6 max-w-2xl mx-auto">
        <div className="space-y-2">
          <span className="inline-flex rounded-full bg-emerald-500/20 border border-emerald-400/40 px-3 py-1 text-[11px] font-mono text-emerald-200">
            Plans Ready
          </span>
          <h1 className="text-2xl font-semibold text-white">
            Welcome, {displayName.trim() || "Athlete"} — Your Plan Is Ready
          </h1>
          <p className="text-xs text-text-secondary">
            Built directly from your answers, equipment, food preferences, and
            daily INR budget.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <div className="glass-panel rounded-2xl p-4 space-y-1.5">
            <p className="font-mono uppercase text-[10px] text-sky-300">
              Workout Plan
            </p>
            <p className="text-sm font-semibold text-white">
              {result.workout_plan.name}
            </p>
            <p className="text-text-secondary">
              {result.workout_plan.weekly_frequency} days/week ·{" "}
              {result.workout_plan.split}
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-4 space-y-1.5">
            <p className="font-mono uppercase text-[10px] text-emerald-300">
              Nutrition Plan ({result.nutrition_plan.solver_used})
            </p>
            <p className="text-sm font-semibold text-white">
              {result.nutrition_plan.daily_calorie_target} kcal ·{" "}
              {result.nutrition_plan.daily_protein_target}g protein
            </p>
            <p className="text-text-secondary">
              Est. ₹{result.nutrition_plan.daily_estimated_cost_inr} / ₹
              {result.nutrition_plan.daily_budget_inr} day (
              {result.nutrition_plan.is_within_budget
                ? "Within Budget"
                : "Over Budget"}
              )
            </p>
          </div>
        </div>

        {result.parsed_constraints &&
          result.parsed_constraints.applied_summary.length > 0 && (
            <div className="glass-panel rounded-2xl p-4 space-y-2 text-xs border border-emerald-400/25">
              <p className="font-mono uppercase text-[10px] text-emerald-300">
                Custom Constraints Applied
              </p>
              <ul className="space-y-1 text-text-secondary list-disc pl-4">
                {result.parsed_constraints.applied_summary.map((note) => (
                  <li key={note} className="text-slate-100">
                    {note}
                  </li>
                ))}
              </ul>
            </div>
          )}

        {result.body_fat_estimate && (
          <div className="glass-panel rounded-2xl p-4 space-y-2 text-xs border border-violet-400/25">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono uppercase text-[10px] text-violet-300">
                Estimated Body Fat · {result.body_fat_estimate.method}
              </p>
              <span className="rounded-full bg-white/[0.08] px-2.5 py-0.5 text-[10px] font-mono text-white">
                {result.body_fat_estimate.category}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-4">
              <p className="text-2xl font-mono font-semibold text-white">
                {result.body_fat_estimate.body_fat_pct}%
              </p>
              {result.body_fat_estimate.lean_mass_kg !== null && (
                <p className="text-text-secondary">
                  Lean mass:{" "}
                  <strong className="text-emerald-200">
                    {result.body_fat_estimate.lean_mass_kg} kg
                  </strong>
                </p>
              )}
              {result.body_fat_estimate.fat_mass_kg !== null && (
                <p className="text-text-secondary">
                  Fat mass:{" "}
                  <strong className="text-amber-200">
                    {result.body_fat_estimate.fat_mass_kg} kg
                  </strong>
                </p>
              )}
            </div>
            <p className="text-[11px] text-text-secondary leading-relaxed">
              {result.body_fat_estimate.confidence_note}
            </p>
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <Link
            href="/training"
            className="bento-cta-pill min-h-[44px] inline-flex items-center rounded-full px-5 text-sm font-semibold text-white"
          >
            View Training Plan
          </Link>
          <Link
            href="/nutrition"
            className="min-h-[44px] inline-flex items-center rounded-full bg-white/[0.08] border border-white/15 px-5 text-sm font-medium text-white hover:bg-white/[0.14]"
          >
            View Nutrition Plan
          </Link>
          <Link
            href="/dashboard"
            className="min-h-[44px] inline-flex items-center rounded-full px-4 text-xs font-medium text-text-secondary hover:text-white"
          >
            Go to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const currentStepMeta = STEPS[step - 1];

  return (
    <div className="bento-obsidian rounded-[28px] p-5 sm:p-8 space-y-6 max-w-2xl mx-auto">
      {/* Friendly Progress Bar */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-mono uppercase tracking-wider text-sky-300">
            Step {step} of 3 · Takes under 2 minutes
          </span>
          <span className="text-text-muted">{Math.round((step / 3) * 100)}% complete</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-400 via-violet-400 to-fuchsia-400 transition-all duration-300"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>
        <div className="grid grid-cols-3 gap-2">
          {STEPS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                if (s.id < step || validateStep(step)) {
                  setStep(s.id);
                }
              }}
              className={`min-h-[34px] rounded-xl text-[11px] font-medium transition-colors cursor-pointer ${
                s.id === step
                  ? "bg-white/[0.14] text-white border border-white/25"
                  : s.id < step
                    ? "bg-emerald-500/15 text-emerald-200 border border-emerald-400/25"
                    : "bg-white/[0.04] text-text-muted border border-white/5"
              }`}
            >
              {s.id < step ? "✓ " : `${s.id}. `}
              {s.label}
            </button>
          ))}
        </div>
        <h1 className="text-xl sm:text-2xl font-semibold text-white pt-1">
          {currentStepMeta.title}
        </h1>
      </div>

      {/* STEP 1: ABOUT YOU & GOAL */}
      {step === 1 && (
        <div className="space-y-5 text-xs">
          <label className="block space-y-1.5">
            <span className="font-medium text-white">Your Name</span>
            <p className="text-[11px] text-text-muted">
              Used to greet you on your personal dashboard.
            </p>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Rajdeep Senapati"
              className="min-h-[44px] w-full rounded-2xl bg-white/[0.06] border border-white/15 px-3.5 text-white placeholder:text-text-muted"
            />
          </label>

          <div className="space-y-1.5">
            <span className="font-medium text-white">Anatomical Profile</span>
            <p className="text-[11px] text-text-muted">
              Selects your personalised 3D Anatomy Explorer &amp; body-fat formula.
            </p>
            <div className="glass-optical-pill relative grid grid-cols-2 rounded-full p-1 max-w-xs">
              {(["male", "female"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setAnatomySex(option)}
                  aria-pressed={anatomySex === option}
                  className={`min-h-[40px] rounded-full text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    anatomySex === option
                      ? "bg-white/20 text-white shadow-inner"
                      : "text-text-secondary hover:text-white"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
            <label className="space-y-1">
              <span className="text-text-secondary">Age (yrs)</span>
              <input
                type="number"
                min={13}
                max={120}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="min-h-[44px] w-full rounded-2xl bg-white/[0.06] border border-white/15 px-3 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-text-secondary">Height (cm)</span>
              <input
                type="number"
                min={100}
                max={250}
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="min-h-[44px] w-full rounded-2xl bg-white/[0.06] border border-white/15 px-3 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-text-secondary">Weight (kg)</span>
              <input
                type="number"
                min={25}
                max={350}
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="min-h-[44px] w-full rounded-2xl bg-white/[0.06] border border-white/15 px-3 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-text-secondary">Country / City</span>
              <input
                type="text"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                placeholder="India"
                className="min-h-[44px] w-full rounded-2xl bg-white/[0.06] border border-white/15 px-3 text-white placeholder:text-text-muted"
              />
            </label>
          </div>

          {/* Goal Cards */}
          <div className="space-y-2">
            <span className="font-medium text-white">What is your main fitness goal?</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {GOAL_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGoal(opt.id)}
                  aria-pressed={goal === opt.id}
                  className={`min-h-[58px] rounded-2xl border p-3 text-left transition-colors cursor-pointer ${
                    goal === opt.id
                      ? "bg-sky-500/20 border-sky-400/60 text-white"
                      : "bg-white/[0.04] border-white/10 text-text-secondary hover:bg-white/[0.08]"
                  }`}
                >
                  <p className="font-semibold text-white">{opt.label}</p>
                  <p className="text-[11px] text-text-secondary mt-0.5">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Experience Cards */}
          <div className="space-y-2">
            <span className="font-medium text-white">Your training experience</span>
            <div className="grid gap-2 sm:grid-cols-3">
              {EXPERIENCE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setExperience(opt.id)}
                  aria-pressed={experience === opt.id}
                  className={`min-h-[56px] rounded-2xl border p-3 text-left transition-colors cursor-pointer ${
                    experience === opt.id
                      ? "bg-violet-500/20 border-violet-400/60 text-white"
                      : "bg-white/[0.04] border-white/10 text-text-secondary hover:bg-white/[0.08]"
                  }`}
                >
                  <p className="font-semibold text-white">{opt.label}</p>
                  <p className="text-[11px] text-text-secondary mt-0.5">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Optional Tape Measurements for Body Fat % */}
          <div className="glass-panel rounded-2xl p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-white">
                Tape Measurements (Optional — Better Body Fat %)
              </span>
              <span className="rounded-full bg-violet-500/20 border border-violet-400/35 px-2 py-0.5 text-[10px] font-mono text-violet-200">
                U.S. Navy Formula
              </span>
            </div>
            <p className="text-[11px] text-text-secondary leading-relaxed">
              Adding neck &amp; waist{anatomySex === "female" ? " & hip" : ""} in cm
              gives you a validated body-fat estimate (~3–4% margin). Skip if you
              don&apos;t have a tape measure — we&apos;ll use a rough BMI fallback.
            </p>
            <div
              className={`grid gap-2.5 ${
                anatomySex === "female" ? "grid-cols-3" : "grid-cols-2"
              }`}
            >
              <label className="space-y-1">
                <span className="text-[11px] text-text-secondary">Neck (cm)</span>
                <input
                  type="number"
                  step="0.1"
                  value={neckCm}
                  onChange={(e) => setNeckCm(e.target.value)}
                  placeholder="e.g. 38"
                  className="min-h-[40px] w-full rounded-xl bg-white/[0.06] border border-white/15 px-3 text-white placeholder:text-text-muted"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-text-secondary">Waist (cm)</span>
                <input
                  type="number"
                  step="0.1"
                  value={waistCm}
                  onChange={(e) => setWaistCm(e.target.value)}
                  placeholder="e.g. 85"
                  className="min-h-[40px] w-full rounded-xl bg-white/[0.06] border border-white/15 px-3 text-white placeholder:text-text-muted"
                />
              </label>
              {anatomySex === "female" && (
                <label className="space-y-1">
                  <span className="text-[11px] text-text-secondary">Hip (cm)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={hipCm}
                    onChange={(e) => setHipCm(e.target.value)}
                    placeholder="e.g. 96"
                    className="min-h-[40px] w-full rounded-xl bg-white/[0.06] border border-white/15 px-3 text-white placeholder:text-text-muted"
                  />
                </label>
              )}
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: TRAINING & EQUIPMENT */}
      {step === 2 && (
        <div className="space-y-5 text-xs">
          <div className="space-y-2">
            <span className="font-medium text-white">How many days per week can you train?</span>
            <div className="flex flex-wrap gap-2">
              {["2", "3", "4", "5", "6"].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`min-h-[42px] min-w-[64px] rounded-2xl border px-3 font-semibold cursor-pointer transition-colors ${
                    days === d
                      ? "bg-sky-500/25 border-sky-400/60 text-white"
                      : "bg-white/[0.05] border-white/12 text-text-secondary hover:bg-white/[0.1]"
                  }`}
                >
                  {d} days
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="font-medium text-white">Minutes per workout session</span>
            <div className="flex flex-wrap items-center gap-2">
              {DURATION_PRESETS.map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => setDuration(String(min))}
                  className={`min-h-[40px] rounded-2xl border px-3.5 font-medium cursor-pointer transition-colors ${
                    duration === String(min)
                      ? "bg-sky-500/25 border-sky-400/60 text-white"
                      : "bg-white/[0.05] border-white/12 text-text-secondary hover:bg-white/[0.1]"
                  }`}
                >
                  {min} min
                </button>
              ))}
              <input
                type="number"
                min={20}
                max={120}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                aria-label="Custom minutes per session"
                className="min-h-[40px] w-20 rounded-2xl bg-white/[0.06] border border-white/15 px-3 text-white"
              />
            </div>
          </div>

          <div className="space-y-2">
            <span className="font-medium text-white">Where will you train?</span>
            <div className="grid gap-2 sm:grid-cols-3">
              {LOCATION_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLocation(opt.id)}
                  aria-pressed={location === opt.id}
                  className={`min-h-[58px] rounded-2xl border p-3 text-left transition-colors cursor-pointer ${
                    location === opt.id
                      ? "bg-sky-500/20 border-sky-400/60 text-white"
                      : "bg-white/[0.04] border-white/10 text-text-secondary hover:bg-white/[0.08]"
                  }`}
                >
                  <p className="font-semibold text-white">{opt.label}</p>
                  <p className="text-[11px] text-text-secondary mt-0.5">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div>
              <p className="font-medium text-white">What equipment do you actually have?</p>
              <p className="text-[11px] text-text-muted">
                Tap every item available to you — we never assign exercises requiring gear you don&apos;t own.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {EQUIPMENT_OPTIONS.map((opt) => {
                const active = equipment.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleItem(equipment, opt.id, setEquipment)}
                    className={`min-h-[40px] rounded-2xl border px-3.5 text-xs cursor-pointer transition-colors ${
                      active
                        ? "bg-sky-500/25 border-sky-400/60 text-white font-medium"
                        : "bg-white/[0.05] border-white/12 text-text-secondary hover:bg-white/[0.09]"
                    }`}
                  >
                    {active ? "✓ " : ""}
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div>
              <p className="font-medium text-white">Any physical limitations? (Optional)</p>
              <p className="text-[11px] text-text-muted">
                We&apos;ll automatically filter out movements that could irritate these areas.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {LIMITATION_OPTIONS.map((lim) => {
                const active = limitations.includes(lim);
                return (
                  <button
                    key={lim}
                    type="button"
                    onClick={() => toggleItem(limitations, lim, setLimitations)}
                    className={`min-h-[40px] rounded-2xl border px-3.5 text-xs cursor-pointer transition-colors ${
                      active
                        ? "bg-rose-500/25 border-rose-400/60 text-rose-100 font-medium"
                        : "bg-white/[0.05] border-white/12 text-text-secondary hover:bg-white/[0.09]"
                    }`}
                  >
                    {active ? "✓ " : ""}
                    {lim}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="font-medium text-white">
              Any other injuries, pain, or training notes? (Optional)
            </span>
            <p className="text-[11px] text-text-muted">
              Write in plain English — we&apos;ll automatically adjust your exercises to stay safe.
            </p>
            <textarea
              rows={2}
              maxLength={1000}
              value={trainingNotes}
              onChange={(e) => setTrainingNotes(e.target.value)}
              placeholder="e.g. I have an ankle sprain, mild wrist pain, no jumping in my apartment..."
              className="w-full rounded-2xl bg-white/[0.06] border border-white/15 px-3.5 py-2.5 text-xs text-white placeholder:text-text-muted resize-none focus:outline-none focus:border-sky-400/60"
            />
          </label>
        </div>
      )}

      {/* STEP 3: NUTRITION & BUDGET */}
      {step === 3 && (
        <div className="space-y-5 text-xs">
          <div className="space-y-2">
            <span className="font-medium text-white">Choose your dietary preference</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {DIET_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDiet(opt.id)}
                  aria-pressed={diet === opt.id}
                  className={`min-h-[58px] rounded-2xl border p-3 text-left transition-colors cursor-pointer ${
                    diet === opt.id
                      ? "bg-emerald-500/20 border-emerald-400/60 text-white"
                      : "bg-white/[0.04] border-white/10 text-text-secondary hover:bg-white/[0.08]"
                  }`}
                >
                  <p className="font-semibold text-white">{opt.label}</p>
                  <p className="text-[11px] text-text-secondary mt-0.5">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div>
              <span className="font-medium text-white">Daily Food Budget (₹ INR)</span>
              <p className="text-[11px] text-text-muted">
                Our optimizer uses real Indian grocery prices to hit your protein target within budget.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {BUDGET_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setBudgetInr(String(amt))}
                  className={`min-h-[40px] rounded-2xl border px-3.5 font-medium cursor-pointer transition-colors ${
                    budgetInr === String(amt)
                      ? "bg-emerald-500/25 border-emerald-400/60 text-white"
                      : "bg-white/[0.05] border-white/12 text-text-secondary hover:bg-white/[0.1]"
                  }`}
                >
                  ₹{amt}/day
                </button>
              ))}
              <input
                type="number"
                min={50}
                max={10000}
                value={budgetInr}
                onChange={(e) => setBudgetInr(e.target.value)}
                aria-label="Custom daily budget in INR"
                className="min-h-[40px] w-28 rounded-2xl bg-white/[0.06] border border-white/15 px-3 text-white"
              />
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-medium text-white">Allergies or restrictions (Optional)</p>
            <div className="flex flex-wrap gap-2">
              {RESTRICTION_OPTIONS.map((r) => {
                const active = restrictions.includes(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => toggleItem(restrictions, r.id, setRestrictions)}
                    className={`min-h-[40px] rounded-2xl border px-3.5 text-xs cursor-pointer transition-colors ${
                      active
                        ? "bg-emerald-500/25 border-emerald-400/60 text-emerald-100 font-medium"
                        : "bg-white/[0.05] border-white/12 text-text-secondary hover:bg-white/[0.09]"
                    }`}
                  >
                    {active ? "✓ " : ""}
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="font-medium text-white">
              Any other allergies, intolerances, or diet notes? (Optional)
            </span>
            <p className="text-[11px] text-text-muted">
              Write in plain English — we&apos;ll automatically filter your meal plan.
            </p>
            <textarea
              rows={2}
              maxLength={1000}
              value={nutritionNotes}
              onChange={(e) => setNutritionNotes(e.target.value)}
              placeholder="e.g. I am lactose intolerant, allergic to soya chunks, avoid high-sugar fruits..."
              className="w-full rounded-2xl bg-white/[0.06] border border-white/15 px-3.5 py-2.5 text-xs text-white placeholder:text-text-muted resize-none focus:outline-none focus:border-emerald-400/60"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-text-secondary">
                Foods you love (optional)
              </span>
              <input
                type="text"
                value={likes}
                onChange={(e) => setLikes(e.target.value)}
                placeholder="e.g. oats, paneer, eggs"
                className="min-h-[44px] w-full rounded-2xl bg-white/[0.06] border border-white/15 px-3 text-white placeholder:text-text-muted"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-text-secondary">
                Foods to avoid (optional)
              </span>
              <input
                type="text"
                value={dislikes}
                onChange={(e) => setDislikes(e.target.value)}
                placeholder="e.g. peanuts, tofu"
                className="min-h-[44px] w-full rounded-2xl bg-white/[0.06] border border-white/15 px-3 text-white placeholder:text-text-muted"
              />
            </label>
          </div>

          {/* Optional Starting Progress Photo */}
          <div className="glass-panel rounded-2xl p-4 space-y-3">
            <span className="block font-semibold text-white">
              Starting Photo (Optional)
            </span>
            <ul className="space-y-1 text-[11px] text-text-secondary list-disc pl-4">
              <li>Good, clear lighting with an uncluttered background</li>
              <li>Stand straight facing the camera with your waist clearly visible</li>
              <li>Avoid blurry shots or baggy clothes</li>
            </ul>
            <label className="flex items-start gap-2 text-[11px] text-text-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={photoConsent}
                onChange={(e) => setPhotoConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-sky-400"
              />
              <span>
                I consent to uploading this photo privately for my progress tracking.
              </span>
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              <label
                className={`min-h-[40px] inline-flex items-center rounded-xl px-3.5 text-xs font-medium transition-colors ${
                  photoConsent
                    ? "bg-sky-500/20 border border-sky-400/40 text-sky-100 cursor-pointer"
                    : "bg-white/[0.06] border border-white/10 text-text-muted cursor-not-allowed"
                }`}
              >
                <span>{photoFile ? "Change Photo" : "Choose Photo"}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={!photoConsent}
                  onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
              </label>
              {photoFile && (
                <span className="text-[11px] text-emerald-200 truncate max-w-[200px]">
                  Selected: {photoFile.name}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-100 flex flex-wrap items-center justify-between gap-2"
        >
          <span>{error}</span>
          {generationPhase === "error" && (
            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                void (pendingVerificationData
                  ? handleRetryVerification()
                  : handleGenerate())
              }
              className="rounded-lg bg-rose-500/30 border border-rose-300/40 px-3 py-1 text-[11px] font-semibold text-white hover:bg-rose-500/45 cursor-pointer disabled:opacity-50"
            >
              {pendingVerificationData ? "Retry Verification" : "Retry"}
            </button>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
        {step > 1 ? (
          <button
            key={`back-${step}`}
            type="button"
            onClick={() => {
              setError(null);
              setStep(step - 1);
            }}
            className="min-h-[44px] rounded-full bg-white/[0.08] border border-white/15 px-5 text-xs font-medium text-white cursor-pointer hover:bg-white/[0.14]"
          >
            Back
          </button>
        ) : (
          <span />
        )}

        {step < 3 ? (
          <button
            key={`continue-${step}`}
            type="button"
            onClick={handleContinue}
            className="bento-sky min-h-[44px] rounded-full px-6 text-xs font-semibold text-white cursor-pointer"
          >
            Continue
          </button>
        ) : (
          <button
            key="generate-plans"
            type="button"
            disabled={submitting}
            onClick={() => void handleGenerate()}
            className="bento-cta-pill min-h-[44px] rounded-full px-6 text-xs sm:text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
          >
            {submitting
              ? "Building Your Plan..."
              : "Generate My Personalised Plans"}
          </button>
        )}
      </div>
    </div>
  );
}
