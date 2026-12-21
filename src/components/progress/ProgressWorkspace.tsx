"use client";

import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { fetchWithRetry } from "@/lib/api/fetchWithRetry";
import {
  fetchWithCache,
  getCachedEntry,
  invalidateUserCache,
} from "@/lib/cache/clientCache";
import {
  buildProgressTimeline,
  calculateBmi,
} from "@/lib/progress/progressMath";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_COMPANION_API_URL ?? "http://localhost:8000";
import type {
  BodyMeasurementEntry,
  NutritionAdherenceEntry,
  ProgressPhotoEntry,
  WorkoutRecordEntry,
} from "@/types/progress";

const INITIAL_HEIGHT_CM = 178;

export function ProgressWorkspace() {
  const [todayIso, setTodayIso] = useState<string>("");
  const [isSignedIn, setIsSignedIn] = useState<boolean>(false);
  const [authChecked, setAuthChecked] = useState<boolean>(false);
  const [wakingServer, setWakingServer] = useState<boolean>(false);
  const [authPromptAction, setAuthPromptAction] = useState<string | null>(null);

  // Body Metrics state (empty by default — no fabricated user history)
  const [heightCm, setHeightCm] = useState<number>(INITIAL_HEIGHT_CM);
  const [measurements, setMeasurements] = useState<BodyMeasurementEntry[]>([]);
  const [weightInput, setWeightInput] = useState("");
  const [dateInput, setDateInput] = useState("");
  const [waistInput, setWaistInput] = useState("");
  const [chestInput, setChestInput] = useState("");
  const [armsInput, setArmsInput] = useState("");
  const [thighsInput, setThighsInput] = useState("");

  // Progress Photos state (private)
  const [photos, setPhotos] = useState<ProgressPhotoEntry[]>([]);
  const [photoConsent, setPhotoConsent] = useState(false);
  const [photoDate, setPhotoDate] = useState("");

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    queueMicrotask(() => {
      setTodayIso(today);
      setDateInput((prev) => prev || today);
      setPhotoDate((prev) => prev || today);
    });
  }, []);
  const [photoNote, setPhotoNote] = useState("");
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [showPhotoGuide, setShowPhotoGuide] = useState(false);
  const [selectedPhotoFile, setSelectedPhotoFile] = useState<File | null>(null);
  const [estimatingBf, setEstimatingBf] = useState(false);
  const [bfPhotoResult, setBfPhotoResult] = useState<{
    photo_valid: boolean;
    user_message?: string | null;
    body_fat_pct: number;
    range_low_pct: number;
    range_high_pct: number;
    category: string;
    method: string;
    suggestions?: string[];
  } | null>(null);
  const [compareLeftId, setCompareLeftId] = useState<string>("");
  const [compareRightId, setCompareRightId] = useState<string>("");

  // Workout & Nutrition recorded logs (empty by default)
  const [workouts, setWorkouts] = useState<WorkoutRecordEntry[]>([]);
  const [workoutNameInput, setWorkoutNameInput] = useState("");
  const [workoutDurationInput, setWorkoutDurationInput] = useState("45");
  const [workoutLiftInput, setWorkoutLiftInput] = useState("");

  const [nutritionLogs, setNutritionLogs] = useState<NutritionAdherenceEntry[]>(
    []
  );
  const [calInput, setCalInput] = useState("");
  const [proteinInput, setProteinInput] = useState("");
  const [withinBudgetInput, setWithinBudgetInput] = useState(true);

  // Load private progress photos & summary from FastAPI when signed in
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) {
      queueMicrotask(() => setAuthChecked(true));
      return;
    }

    const SUMMARY_STALE_MS = 2 * 60 * 1000;

    type ProgressSummaryPayload = {
      measurements?: {
        id: string;
        date_iso: string;
        weight_kg: number;
        waist_cm?: number;
        chest_cm?: number;
        arms_cm?: number;
        thighs_cm?: number;
      }[];
      workout_sessions?: {
        id: string;
        date_iso: string;
        workout_name: string;
        duration_min: number;
        top_lift_note?: string;
      }[];
      nutrition_logs?: {
        id: string;
        date_iso: string;
        calories_kcal: number;
        protein_g: number;
        within_budget: boolean;
      }[];
    };

    const applySummary = (summary: ProgressSummaryPayload) => {
      if (Array.isArray(summary.measurements)) {
        setMeasurements(
          summary.measurements.map((m) => ({
            id: m.id,
            dateIso: m.date_iso,
            weightKg: Number(m.weight_kg),
            waistCm: m.waist_cm ? Number(m.waist_cm) : undefined,
            chestCm: m.chest_cm ? Number(m.chest_cm) : undefined,
            armsCm: m.arms_cm ? Number(m.arms_cm) : undefined,
            thighsCm: m.thighs_cm ? Number(m.thighs_cm) : undefined,
            source: "user-entered",
          }))
        );
      }
      if (Array.isArray(summary.workout_sessions)) {
        setWorkouts(
          summary.workout_sessions.map((w) => ({
            id: w.id,
            dateIso: w.date_iso,
            workoutName: w.workout_name,
            durationMin: w.duration_min,
            topLiftNote: w.top_lift_note ?? undefined,
          }))
        );
      }
      if (Array.isArray(summary.nutrition_logs)) {
        setNutritionLogs(
          summary.nutrition_logs.map((n) => ({
            id: n.id,
            dateIso: n.date_iso,
            caloriesKcal: n.calories_kcal,
            proteinG: Number(n.protein_g),
            withinBudget: Boolean(n.within_budget),
          }))
        );
      }
    };

    const loadUserProgress = async (userId: string, accessToken: string) => {
      const headers = { Authorization: `Bearer ${accessToken}` };
      const cachedSummary = userId
        ? getCachedEntry<ProgressSummaryPayload>(
            userId,
            "progress:summary",
            SUMMARY_STALE_MS
          )
        : null;
      if (cachedSummary) {
        applySummary(cachedSummary.data);
      }

      try {
        const photosPromise = fetchWithRetry(
          `${API_BASE_URL}/api/v1/progress/photos`,
          { headers },
          { onSlowRequest: () => setWakingServer(true) }
        );
        const summaryPromise =
          cachedSummary && !cachedSummary.isStale
            ? Promise.resolve(cachedSummary.data)
            : fetchWithCache(
                userId || "anon",
                "progress:summary",
                async () => {
                  const res = await fetchWithRetry(
                    `${API_BASE_URL}/api/v1/progress/summary`,
                    { headers },
                    { onSlowRequest: () => setWakingServer(true) }
                  );
                  if (!res.ok) throw new Error(`HTTP ${res.status}`);
                  return (await res.json()) as ProgressSummaryPayload;
                },
                { staleTimeMs: SUMMARY_STALE_MS }
              );

        const [photosRes, summaryData] = await Promise.all([
          photosPromise,
          summaryPromise.catch(() => null),
        ]);

        if (photosRes.ok) {
          const rows = (await photosRes.json()) as {
            id: string;
            date_iso: string;
            signed_url: string | null;
            note?: string;
          }[];
          const mapped: ProgressPhotoEntry[] = rows
            .filter((r) => Boolean(r.signed_url))
            .map((r) => ({
              id: r.id,
              dateIso: r.date_iso,
              previewUrl: r.signed_url as string,
              note: r.note,
              storageStatus: "local-browser-only",
            }));
          setPhotos(mapped);
          if (mapped[0]) setCompareLeftId(mapped[0].id);
          if (mapped[1]) setCompareRightId(mapped[1].id);
        }

        if (summaryData) {
          applySummary(summaryData);
        }
      } catch {
        // Keep cached or empty state gracefully
      } finally {
        setWakingServer(false);
      }
    };

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      const signedIn = Boolean(session?.access_token);
      setIsSignedIn(signedIn);
      setAuthChecked(true);
      if (session?.access_token) {
        await loadUserProgress(session.user?.id ?? "", session.access_token);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const signedIn = Boolean(session?.access_token);
      setIsSignedIn(signedIn);
      setAuthChecked(true);
      if (!signedIn) {
        setPhotos([]);
        setMeasurements([]);
        setWorkouts([]);
        setNutritionLogs([]);
      } else if (session?.access_token) {
        void loadUserProgress(session.user?.id ?? "", session.access_token);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const sortedMeasurements = useMemo(
    () => [...measurements].sort((a, b) => a.dateIso.localeCompare(b.dateIso)),
    [measurements]
  );

  const latestMeasurement =
    sortedMeasurements[sortedMeasurements.length - 1] ?? null;

  const bmi = latestMeasurement
    ? calculateBmi(latestMeasurement.weightKg, heightCm)
    : null;

  const timeline = useMemo(
    () =>
      buildProgressTimeline(measurements, photos, workouts, nutritionLogs),
    [measurements, photos, workouts, nutritionLogs]
  );

  const requireSignIn = (actionLabel: string): boolean => {
    if (!isSignedIn) {
      setAuthPromptAction(actionLabel);
      return false;
    }
    return true;
  };

  const handleAddMeasurement = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!requireSignIn("log body measurements")) return;
    const weight = Number.parseFloat(weightInput);
    if (!Number.isFinite(weight) || weight <= 20 || weight > 350) return;

    const parseOptional = (val: string) => {
      const n = Number.parseFloat(val);
      return Number.isFinite(n) && n > 0 ? n : undefined;
    };

    const payload = {
      date_iso: dateInput || todayIso || new Date().toISOString().slice(0, 10),
      weight_kg: Math.round(weight * 10) / 10,
      waist_cm: parseOptional(waistInput),
      chest_cm: parseOptional(chestInput),
      arms_cm: parseOptional(armsInput),
      thighs_cm: parseOptional(thighsInput),
    };

    const supabase = createClient();
    const session = supabase
      ? (await supabase.auth.getSession()).data.session
      : null;

    if (!session?.access_token) {
      setAuthPromptAction("log body measurements");
      return;
    }

    let savedId = `bm-${Date.now()}`;
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/progress/measurements`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return;
      const row = (await res.json()) as { id?: string };
      if (row.id) savedId = row.id;
    } catch {
      return;
    }

    const entry: BodyMeasurementEntry = {
      id: savedId,
      dateIso: payload.date_iso,
      weightKg: payload.weight_kg,
      waistCm: payload.waist_cm,
      chestCm: payload.chest_cm,
      armsCm: payload.arms_cm,
      thighsCm: payload.thighs_cm,
      source: "user-entered",
    };

    setMeasurements((prev) => [...prev, entry]);
    if (session.user?.id) {
      invalidateUserCache(session.user.id, "progress:summary");
    }
    setWeightInput("");
    setWaistInput("");
    setChestInput("");
    setArmsInput("");
    setThighsInput("");
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!requireSignIn("upload a progress photo")) {
      e.target.value = "";
      return;
    }
    if (!photoConsent) return;
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(null);

    const supabase = createClient();
    const session = supabase
      ? (await supabase.auth.getSession()).data.session
      : null;

    if (!session?.access_token) {
      setAuthPromptAction("upload a progress photo");
      e.target.value = "";
      return;
    }

    setSelectedPhotoFile(file);
    setBfPhotoResult(null);
    setPhotoUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("date_iso", photoDate || todayIso || new Date().toISOString().slice(0, 10));
      formData.append("consent_accepted", "true");
      if (photoNote.trim()) formData.append("note", photoNote.trim());

      const res = await fetch(`${API_BASE_URL}/api/v1/progress/photos`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: formData,
      });
      const data = (await res.json()) as {
        id?: string;
        date_iso?: string;
        signed_url?: string;
        note?: string;
        detail?: string;
      };
      if (!res.ok || !data.id || !data.signed_url) {
        setPhotoError(data.detail ?? "Failed to upload progress photo.");
        return;
      }
      const entry: ProgressPhotoEntry = {
        id: data.id,
        dateIso: data.date_iso ?? photoDate,
        previewUrl: data.signed_url,
        note: data.note,
        storageStatus: "local-browser-only",
      };
      setPhotos((prev) => {
        const next = [entry, ...prev];
        if (next.length === 1) setCompareLeftId(entry.id);
        if (next.length === 2) setCompareRightId(entry.id);
        return next;
      });
      setPhotoNote("");
    } catch {
      setPhotoError("Network error uploading progress photo.");
    } finally {
      setPhotoUploading(false);
      e.target.value = "";
    }
  };

  const handleRunBodyFatEstimate = async () => {
    if (!selectedPhotoFile) {
      setPhotoError("Please upload a photo first before running the estimate.");
      return;
    }
    setPhotoError(null);
    setEstimatingBf(true);
    try {
      const supabase = createClient();
      const session = supabase
        ? (await supabase.auth.getSession()).data.session
        : null;
      if (!session?.access_token) {
        setPhotoError("Please sign in to estimate body-fat percentage from your photo.");
        return;
      }

      const metaSex = session.user?.user_metadata?.anatomy_sex;
      const sex = metaSex === "female" ? "female" : "male";
      const latestWeight = measurements[0]?.weightKg ?? 72;

      const formData = new FormData();
      formData.append("file", selectedPhotoFile);
      formData.append("sex", sex);
      formData.append("age", "25");
      formData.append("height_cm", String(heightCm || INITIAL_HEIGHT_CM));
      formData.append("weight_kg", String(latestWeight));

      const res = await fetch(`${API_BASE_URL}/api/v1/progress/body-fat/from-photo`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setPhotoError(data.detail ?? "Unable to estimate body fat from this photo.");
        return;
      }
      setBfPhotoResult(data);
    } catch {
      setPhotoError("Network error while running body-fat estimation.");
    } finally {
      setEstimatingBf(false);
    }
  };

  const handleDeletePhoto = async (id: string) => {
    const supabase = createClient();
    const session = supabase
      ? (await supabase.auth.getSession()).data.session
      : null;

    if (session?.access_token) {
      await fetch(`${API_BASE_URL}/api/v1/progress/photos/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
    }

    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target && target.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((p) => p.id !== id);
    });
  };

  const handleDeleteAllPhotos = () => {
    photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setPhotos([]);
    setCompareLeftId("");
    setCompareRightId("");
  };

  const handleAddWorkout = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!requireSignIn("log workouts")) return;
    const name = workoutNameInput.trim();
    const duration = Number.parseInt(workoutDurationInput, 10);
    if (!name || !Number.isFinite(duration) || duration <= 0) return;

    const dateIso = new Date().toISOString().slice(0, 10);
    const supabase = createClient();
    const session = supabase
      ? (await supabase.auth.getSession()).data.session
      : null;

    if (!session?.access_token) {
      setAuthPromptAction("log workouts");
      return;
    }

    let savedId = `wk-${Date.now()}`;
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/progress/workouts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          date_iso: dateIso,
          workout_name: name,
          duration_min: duration,
          top_lift_note: workoutLiftInput.trim() || null,
        }),
      });
      if (!res.ok) return;
      const row = (await res.json()) as { id?: string };
      if (row.id) savedId = row.id;
    } catch {
      return;
    }

    setWorkouts((prev) => [
      ...prev,
      {
        id: savedId,
        dateIso,
        workoutName: name,
        durationMin: duration,
        topLiftNote: workoutLiftInput.trim() || undefined,
      },
    ]);
    if (session.user?.id) {
      invalidateUserCache(session.user.id, "progress:summary");
    }
    setWorkoutNameInput("");
    setWorkoutDurationInput("45");
    setWorkoutLiftInput("");
  };

  const handleAddNutritionLog = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!requireSignIn("log nutrition")) return;
    const kcal = Number.parseInt(calInput, 10);
    const protein = Number.parseInt(proteinInput, 10);
    if (!Number.isFinite(kcal) || kcal <= 0 || !Number.isFinite(protein)) return;

    const dateIso = new Date().toISOString().slice(0, 10);
    const supabase = createClient();
    const session = supabase
      ? (await supabase.auth.getSession()).data.session
      : null;

    if (!session?.access_token) {
      setAuthPromptAction("log nutrition");
      return;
    }

    let savedId = `nu-${Date.now()}`;
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/progress/nutrition`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          date_iso: dateIso,
          calories_kcal: kcal,
          protein_g: protein,
          within_budget: withinBudgetInput,
        }),
      });
      if (!res.ok) return;
      const row = (await res.json()) as { id?: string };
      if (row.id) savedId = row.id;
    } catch {
      return;
    }

    setNutritionLogs((prev) => [
      ...prev,
      {
        id: savedId,
        dateIso,
        caloriesKcal: kcal,
        proteinG: protein,
        withinBudget: withinBudgetInput,
      },
    ]);
    if (session.user?.id) {
      invalidateUserCache(session.user.id, "progress:summary");
    }
    setCalInput("");
    setProteinInput("");
  };

  const leftPhoto = photos.find((p) => p.id === compareLeftId) ?? photos[0];
  const rightPhoto =
    photos.find((p) => p.id === compareRightId) ?? photos[1] ?? photos[0];

  return (
    <div className="space-y-6">
      {/* Guest Sign-In Required Modal */}
      {authPromptAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="guest-signin-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-md p-4"
          onClick={() => setAuthPromptAction(null)}
        >
          <div
            className="bento-obsidian w-full max-w-md rounded-[28px] p-6 space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="inline-flex rounded-full bg-sky-500/20 border border-sky-400/40 px-3 py-1 text-[11px] font-mono uppercase tracking-wider text-sky-200">
              Demo Preview
            </span>
            <h2 id="guest-signin-title" className="text-lg sm:text-xl font-semibold text-white">
              Sign in to {authPromptAction}
            </h2>
            <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
              Guest preview is read-only and does not save data or photos in
              memory. Create a free account or sign in to track your real progress.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <Link
                href="/login?next=/progress"
                className="bento-cta-pill flex-1 min-h-[44px] inline-flex items-center justify-center rounded-full px-5 text-xs font-semibold text-white"
              >
                Sign In
              </Link>
              <Link
                href="/signup?next=/progress"
                className="glass-optical-pill flex-1 min-h-[44px] inline-flex items-center justify-center rounded-full px-5 text-xs font-semibold text-white hover:bg-white/[0.14]"
              >
                Create Free Account
              </Link>
            </div>
            <button
              type="button"
              onClick={() => setAuthPromptAction(null)}
              className="text-xs text-text-muted hover:text-white cursor-pointer pt-1"
            >
              Continue demo preview
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-sky-300">
              Progress Tracker
            </span>
            {authChecked && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-mono border ${
                  isSignedIn
                    ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-200"
                    : "bg-amber-500/15 border-amber-400/35 text-amber-200"
                }`}
              >
                {isSignedIn ? "Private & Synced" : "Demo Preview · Read-Only"}
              </span>
            )}
          </div>
          <h1 className="mt-1 text-xl sm:text-2xl font-semibold tracking-tight text-white">
            Your Recorded Progress
          </h1>
          {wakingServer && (
            <p className="mt-1 text-[11px] font-mono text-sky-300">
              Waking up server, please wait...
            </p>
          )}
        </div>
      </div>

      {/* Guest Read-Only Banner */}
      {authChecked && !isSignedIn && (
        <div className="bento-obsidian rounded-[24px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-sky-400/30">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-white">
              You&apos;re viewing the guest demo preview
            </p>
            <p className="text-xs text-text-secondary">
              Sign in to log workouts, save measurements, track meals, or upload private photos.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/login?next=/progress"
              className="bento-cta-pill min-h-[42px] inline-flex items-center rounded-full px-5 text-xs font-semibold text-white"
            >
              Sign In
            </Link>
            <Link
              href="/signup?next=/progress"
              className="glass-optical-pill min-h-[42px] inline-flex items-center rounded-full px-4 text-xs font-medium text-white hover:bg-white/[0.14]"
            >
              Sign Up
            </Link>
          </div>
        </div>
      )}

      {/* A. Body Metrics */}
      <section
        aria-label="Body Metrics"
        className="bento-obsidian rounded-[28px] p-4 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
          <div>
            <h2 className="text-base sm:text-lg font-semibold tracking-tight text-white">
              Body Metrics
            </h2>
            <p className="text-xs text-text-secondary">
              User-entered measurements &amp; automatically calculated BMI
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="height-cm" className="text-text-muted font-mono">
              Height (cm):
            </label>
            <input
              id="height-cm"
              type="number"
              min={100}
              max={250}
              value={heightCm}
              onChange={(e) => setHeightCm(Number(e.target.value) || 170)}
              className="w-20 min-h-[36px] rounded-xl bg-white/[0.07] border border-white/15 px-2.5 font-mono text-white tabular-nums"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="glass-panel rounded-2xl p-3.5">
            <p className="text-[10px] font-mono uppercase text-text-muted">
              Current Weight (User-Entered)
            </p>
            <p className="mt-1 text-lg font-semibold font-mono text-white tabular-nums">
              {latestMeasurement ? `${latestMeasurement.weightKg} kg` : "—"}
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-3.5">
            <p className="text-[10px] font-mono uppercase text-text-muted">
              BMI (Auto-Calculated)
            </p>
            <p className="mt-1 text-lg font-semibold font-mono text-white tabular-nums">
              {bmi ? `${bmi.value} (${bmi.category})` : "—"}
            </p>
            <p className="mt-1 text-[10px] text-text-muted">
              Screening ratio only; does not distinguish muscle from fat.
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-3.5">
            <p className="text-[10px] font-mono uppercase text-text-muted">
              Recorded Entries
            </p>
            <p className="mt-1 text-lg font-semibold font-mono text-white tabular-nums">
              {sortedMeasurements.length}
            </p>
          </div>
        </div>

        {/* Weight History */}
        {sortedMeasurements.length < 2 ? (
          <div className="glass-panel rounded-2xl p-4 text-xs text-text-secondary">
            Log at least 2 weight entries to view your weight history trend.
          </div>
        ) : (
          <div className="glass-panel rounded-2xl p-4 space-y-2">
            <p className="text-[11px] font-mono uppercase tracking-wider text-text-muted">
              Weight History ({sortedMeasurements.length} records)
            </p>
            <div className="flex flex-wrap gap-2">
              {sortedMeasurements.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl bg-white/[0.05] border border-white/10 px-3 py-1.5 text-xs font-mono tabular-nums"
                >
                  <span className="text-text-muted">{m.dateIso}: </span>
                  <span className="text-white font-semibold">{m.weightKg} kg</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Log Measurement Form */}
        <form
          onSubmit={handleAddMeasurement}
          className="grid gap-2.5 sm:grid-cols-6 pt-2 border-t border-white/10"
        >
          <input
            type="date"
            aria-label="Measurement date"
            value={dateInput}
            onChange={(e) => setDateInput(e.target.value)}
            className="min-h-[44px] rounded-2xl bg-white/[0.06] border border-white/15 px-3 text-xs text-white"
          />
          <input
            type="number"
            step="0.1"
            placeholder="Weight (kg)*"
            aria-label="Weight in kg"
            value={weightInput}
            onChange={(e) => setWeightInput(e.target.value)}
            className="min-h-[44px] rounded-2xl bg-white/[0.06] border border-white/15 px-3 text-xs text-white placeholder:text-text-muted"
          />
          <input
            type="number"
            step="0.1"
            placeholder="Waist (cm)"
            aria-label="Waist in cm"
            value={waistInput}
            onChange={(e) => setWaistInput(e.target.value)}
            className="min-h-[44px] rounded-2xl bg-white/[0.06] border border-white/15 px-3 text-xs text-white placeholder:text-text-muted"
          />
          <input
            type="number"
            step="0.1"
            placeholder="Chest (cm)"
            aria-label="Chest in cm"
            value={chestInput}
            onChange={(e) => setChestInput(e.target.value)}
            className="min-h-[44px] rounded-2xl bg-white/[0.06] border border-white/15 px-3 text-xs text-white placeholder:text-text-muted"
          />
          <input
            type="number"
            step="0.1"
            placeholder="Arms / Thighs (cm)"
            aria-label="Arms in cm"
            value={armsInput}
            onChange={(e) => setArmsInput(e.target.value)}
            className="min-h-[44px] rounded-2xl bg-white/[0.06] border border-white/15 px-3 text-xs text-white placeholder:text-text-muted"
          />
          <button
            type={isSignedIn ? "submit" : "button"}
            onClick={() => {
              if (!isSignedIn) setAuthPromptAction("log body measurements");
            }}
            className="min-h-[44px] rounded-2xl bento-sky px-4 text-xs font-semibold text-white cursor-pointer"
          >
            Log Metric
          </button>
        </form>
      </section>

      {/* B. Progress Photos */}
      <section
        aria-label="Progress Photos"
        className="bento-obsidian rounded-[28px] p-4 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3.5">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-semibold tracking-tight text-white">
              Progress Photos
            </h2>
            <p className="text-xs text-text-secondary max-w-2xl">
              Optional visual check-ins kept private to your account.
            </p>
          </div>
          {photos.length > 0 && (
            <button
              type="button"
              onClick={handleDeleteAllPhotos}
              className="min-h-[40px] rounded-2xl bg-rose-500/20 border border-rose-400/40 px-3.5 text-xs font-medium text-rose-100 hover:bg-rose-500/30 transition-colors cursor-pointer"
            >
              Delete All Photos
            </button>
          )}
        </div>

        {/* Consent & Upload */}
        <div className="glass-panel rounded-2xl p-4 space-y-3">
          <label className="flex items-start gap-2.5 text-xs text-text-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={photoConsent}
              onChange={(e) => {
                if (!requireSignIn("upload a progress photo")) return;
                setPhotoConsent(e.target.checked);
              }}
              className="mt-0.5 h-4 w-4 rounded accent-sky-400"
            />
            <span>
              I consent to saving this photo privately for my progress tracking.
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="date"
              aria-label="Photo date"
              max={todayIso}
              value={photoDate}
              onChange={(e) => {
                const picked = e.target.value;
                if (picked && picked > todayIso) {
                  setPhotoError("You cannot upload a photo with a future date.");
                  setPhotoDate(todayIso);
                } else {
                  setPhotoError(null);
                  setPhotoDate(picked);
                }
              }}
              className="min-h-[44px] rounded-2xl bg-white/[0.06] border border-white/15 px-3 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Optional note (e.g. Morning check-in)"
              value={photoNote}
              onChange={(e) => setPhotoNote(e.target.value)}
              className="min-h-[44px] flex-1 min-w-[180px] rounded-2xl bg-white/[0.06] border border-white/15 px-3 text-xs text-white placeholder:text-text-muted"
            />
            <button
              type="button"
              disabled={isSignedIn && (!photoConsent || photoUploading)}
              onClick={() => {
                if (!requireSignIn("upload a progress photo")) return;
                setShowPhotoGuide(true);
              }}
              className={`min-h-[44px] inline-flex items-center rounded-2xl px-4 text-xs font-semibold transition-colors ${
                !isSignedIn || photoConsent
                  ? "bento-sky text-white cursor-pointer"
                  : "bg-white/[0.06] text-text-muted cursor-not-allowed"
              }`}
            >
              {photoUploading ? "Uploading..." : isSignedIn ? "Upload Photo" : "Sign in to Upload"}
            </button>
            {selectedPhotoFile && (
              <button
                type="button"
                disabled={estimatingBf}
                onClick={() => void handleRunBodyFatEstimate()}
                className="min-h-[44px] inline-flex items-center rounded-2xl bg-violet-500/25 border border-violet-400/50 px-4 text-xs font-semibold text-violet-100 hover:bg-violet-500/35 cursor-pointer disabled:opacity-50"
              >
                {estimatingBf ? "Estimating..." : "Run Estimate Body Fat %"}
              </button>
            )}
          </div>

          {showPhotoGuide && (
            <div className="rounded-2xl border border-sky-400/35 bg-[#0c101b]/95 p-4 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-white">
                  What your photo should look like
                </p>
                <button
                  type="button"
                  onClick={() => setShowPhotoGuide(false)}
                  className="text-text-muted hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
              <ul className="space-y-1 text-text-secondary list-disc pl-4">
                <li>Stand straight facing the camera with your <strong className="text-white">full body (head to hips/knees)</strong> visible.</li>
                <li>Make sure your <strong className="text-white">waist and stomach area</strong> are clearly visible (avoid baggy clothes).</li>
                <li>Use <strong className="text-white">good lighting</strong> and a clear, uncluttered background.</li>
                <li>Avoid blurry mirror shots, extreme angles, or photos of objects.</li>
              </ul>
              <div className="flex flex-wrap gap-2 pt-1">
                <label className="min-h-[40px] inline-flex items-center rounded-xl bento-sky px-4 text-xs font-semibold text-white cursor-pointer">
                  <span>Choose Photo</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={!photoConsent || photoUploading}
                    onChange={(e) => {
                      setShowPhotoGuide(false);
                      void handlePhotoUpload(e);
                    }}
                    className="sr-only"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setShowPhotoGuide(false)}
                  className="min-h-[40px] rounded-xl bg-white/[0.06] border border-white/12 px-4 text-xs text-text-secondary hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {photoError && (
            <p className="text-xs text-rose-200">{photoError}</p>
          )}

          {bfPhotoResult && !bfPhotoResult.photo_valid && (
            <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 text-xs text-amber-100 space-y-1">
              <p className="font-semibold">Please upload an appropriate photo</p>
              <p>
                {bfPhotoResult.user_message ??
                  "We could not clearly detect your body and waist area in this photo. Please try a well-lit, front-facing full-body photo."}
              </p>
            </div>
          )}

          {bfPhotoResult && bfPhotoResult.photo_valid && (
            <div className="rounded-2xl border border-violet-400/35 bg-violet-500/10 p-4 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-wider text-violet-200">
                    Estimated Body Fat Range
                  </p>
                  <p className="text-lg font-mono font-semibold text-white">
                    {bfPhotoResult.range_low_pct}% – {bfPhotoResult.range_high_pct}%
                    <span className="ml-2 text-xs font-normal text-text-secondary">
                      (midpoint ~{bfPhotoResult.body_fat_pct}%)
                    </span>
                  </p>
                </div>
                <span className="rounded-full bg-white/[0.1] border border-white/15 px-3 py-1 text-[11px] font-medium text-white">
                  {bfPhotoResult.category}
                </span>
              </div>
              <p className="text-[11px] text-text-secondary">
                This is a rough visual estimate from your photo, not a clinical standard.
              </p>
              {bfPhotoResult.suggestions && bfPhotoResult.suggestions.length > 0 && (
                <div className="rounded-xl bg-black/30 border border-white/10 p-3 space-y-1">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">
                    Suggestions
                  </p>
                  <ul className="space-y-1 text-[11px] text-text-secondary list-disc pl-4">
                    {bfPhotoResult.suggestions.slice(0, 2).map((tip) => (
                      <li key={tip}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Side-by-Side Comparison */}
        {photos.length === 0 ? (
          <p className="text-xs text-text-muted">
            No progress photos uploaded. Photos are optional.
          </p>
        ) : (
          <div
            className={`grid gap-4 ${
              photos.length > 1 ? "sm:grid-cols-2" : "max-w-md"
            }`}
          >
            {(photos.length > 1 ? [leftPhoto, rightPhoto] : [leftPhoto]).map(
              (photo, idx) =>
                photo && (
                  <div
                    key={`${photo.id}-${idx}`}
                    className="glass-panel rounded-2xl p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <select
                        aria-label={`Select photo ${idx + 1} date`}
                        value={photo.id}
                        onChange={(e) =>
                          idx === 0
                            ? setCompareLeftId(e.target.value)
                            : setCompareRightId(e.target.value)
                        }
                        className="rounded-xl bg-white/[0.07] border border-white/15 px-2.5 py-1 text-xs text-white"
                      >
                        {photos.map((p) => (
                          <option
                            key={p.id}
                            value={p.id}
                            className="bg-[#0b0d15]"
                          >
                            {p.dateIso} {p.note ? `— ${p.note}` : ""}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleDeletePhoto(photo.id)}
                        className="text-[11px] text-rose-300 hover:text-rose-200 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.previewUrl}
                      alt={`Progress photo from ${photo.dateIso}`}
                      className="h-56 w-full rounded-xl object-cover bg-black/40"
                    />
                  </div>
                )
            )}
          </div>
        )}
      </section>

      {/* C. Workout Progress & D. Nutrition Progress */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* C. Workout Progress */}
        <section
          aria-label="Workout Progress"
          className="bento-obsidian rounded-[28px] p-4 sm:p-6 space-y-4"
        >
          <div className="border-b border-white/10 pb-3">
            <h2 className="text-base font-semibold tracking-tight text-white">
              Workout Progress
            </h2>
            <p className="text-xs text-text-secondary">
              Recorded completed sessions only (assigned plans are not auto-logged)
            </p>
          </div>

          {workouts.length === 0 ? (
            <div className="glass-panel rounded-2xl p-4 text-xs text-text-secondary">
              No completed workouts recorded yet.
            </div>
          ) : (
            <ul className="space-y-2 text-xs">
              {workouts.map((w) => (
                <li
                  key={w.id}
                  className="glass-panel rounded-2xl p-3 flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-semibold text-white">{w.workoutName}</p>
                    <p className="text-[11px] text-text-muted">
                      {w.dateIso} · {w.durationMin} min
                      {w.topLiftNote ? ` · ${w.topLiftNote}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={handleAddWorkout} className="grid gap-2 sm:grid-cols-3">
            <input
              type="text"
              placeholder="Workout name*"
              value={workoutNameInput}
              onChange={(e) => setWorkoutNameInput(e.target.value)}
              className="min-h-[44px] rounded-2xl bg-white/[0.06] border border-white/15 px-3 text-xs text-white placeholder:text-text-muted"
            />
            <input
              type="text"
              placeholder="Top lift note (optional)"
              value={workoutLiftInput}
              onChange={(e) => setWorkoutLiftInput(e.target.value)}
              className="min-h-[44px] rounded-2xl bg-white/[0.06] border border-white/15 px-3 text-xs text-white placeholder:text-text-muted"
            />
            <button
              type={isSignedIn ? "submit" : "button"}
              onClick={() => {
                if (!isSignedIn) setAuthPromptAction("log workouts");
              }}
              className="min-h-[44px] rounded-2xl bento-sky px-4 text-xs font-semibold text-white cursor-pointer"
            >
              {isSignedIn ? "Log Workout" : "Sign in to Log"}
            </button>
          </form>
        </section>

        {/* D. Nutrition Progress */}
        <section
          aria-label="Nutrition Progress"
          className="bento-obsidian rounded-[28px] p-4 sm:p-6 space-y-4"
        >
          <div className="border-b border-white/10 pb-3">
            <h2 className="text-base font-semibold tracking-tight text-white">
              Nutrition Progress
            </h2>
            <p className="text-xs text-text-secondary">
              Recorded adherence only (calorie intake is never fabricated)
            </p>
          </div>

          {nutritionLogs.length === 0 ? (
            <div className="glass-panel rounded-2xl p-4 text-xs text-text-secondary">
              No nutrition adherence logs recorded yet. Log at least 2 days to
              view trends.
            </div>
          ) : (
            <ul className="space-y-2 text-xs">
              {nutritionLogs.map((n) => (
                <li
                  key={n.id}
                  className="glass-panel rounded-2xl p-3 flex items-center justify-between gap-2 font-mono"
                >
                  <span className="text-white">
                    {n.dateIso}: {n.caloriesKcal} kcal · {n.proteinG}g P
                  </span>
                  <span
                    className={
                      n.withinBudget ? "text-emerald-300" : "text-rose-300"
                    }
                  >
                    {n.withinBudget ? "Within Budget" : "Over Budget"}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <form
            onSubmit={handleAddNutritionLog}
            className="grid gap-2 sm:grid-cols-3"
          >
            <input
              type="number"
              placeholder="Calories (kcal)*"
              value={calInput}
              onChange={(e) => setCalInput(e.target.value)}
              className="min-h-[44px] rounded-2xl bg-white/[0.06] border border-white/15 px-3 text-xs text-white placeholder:text-text-muted"
            />
            <input
              type="number"
              placeholder="Protein (g)*"
              value={proteinInput}
              onChange={(e) => setProteinInput(e.target.value)}
              className="min-h-[44px] rounded-2xl bg-white/[0.06] border border-white/15 px-3 text-xs text-white placeholder:text-text-muted"
            />
            <button
              type={isSignedIn ? "submit" : "button"}
              onClick={() => {
                if (!isSignedIn) {
                  setAuthPromptAction("log nutrition");
                  return;
                }
                setWithinBudgetInput(true);
              }}
              className="min-h-[44px] rounded-2xl bento-sky px-4 text-xs font-semibold text-white cursor-pointer"
            >
              {isSignedIn ? "Log Nutrition" : "Sign in to Log"}
            </button>
          </form>
        </section>
      </div>

      {/* E. Progress Timeline */}
      <section
        aria-label="Progress Timeline"
        className="bento-obsidian rounded-[28px] p-4 sm:p-6 space-y-4"
      >
        <div className="border-b border-white/10 pb-3">
          <h2 className="text-base sm:text-lg font-semibold tracking-tight text-white">
            Progress Timeline
          </h2>
          <p className="text-xs text-text-secondary">
            Chronological view of your actual recorded milestones
          </p>
        </div>

        {timeline.length === 0 ? (
          <p className="text-xs text-text-muted">
            No milestones recorded yet. Add a body metric, photo, workout, or
            nutrition log above.
          </p>
        ) : (
          <ol className="space-y-2.5 text-xs">
            {timeline.map((item) => (
              <li
                key={item.id}
                className="glass-panel rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <p className="font-semibold text-white">{item.title}</p>
                  <p className="text-text-secondary">{item.detail}</p>
                </div>
                <span className="font-mono text-[11px] text-text-muted">
                  {item.dateIso}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
