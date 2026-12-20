"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_COMPANION_API_URL ?? "http://localhost:8000";

type AdminTab = "overview" | "users" | "photos" | "traces";

interface AdminOverview {
  metrics: {
    ai_calls_sampled: number;
    llm_calls: number;
    non_llm_calls: number;
    avg_latency_ms: number;
    total_photos_sampled: number;
    total_workout_plans_sampled: number;
    total_nutrition_plans_sampled: number;
    active_entitlements_sampled: number;
  };
  engine_traces: {
    id: string;
    user_id?: string | null;
    engine: string;
    summary?: Record<string, unknown>;
    created_at: string;
  }[];
  audit_logs: {
    id: string;
    actor_user_id?: string | null;
    target_user_id?: string | null;
    action: string;
    metadata?: Record<string, unknown>;
    created_at: string;
  }[];
}

interface AdminUserRow {
  user_id: string;
  email: string;
  display_name: string;
  role: string;
  tier: "free" | "pro";
  entitlement_source: string | null;
  active_entitlement_id: string | null;
}

interface BodyFatEstimate {
  body_fat_pct: number;
  lean_mass_kg: number | null;
  fat_mass_kg: number | null;
  category: string;
  method: string;
  confidence_note: string;
  inputs_used: Record<string, unknown>;
  latest_waist_cm?: number;
}

interface PhotoCvResult {
  body_fat_pct: number;
  range_low_pct: number;
  range_high_pct: number;
  lean_mass_kg: number | null;
  fat_mass_kg: number | null;
  category: string;
  method: string;
  confidence_level: string;
  confidence_note: string;
  quality_checks?: Record<string, unknown>;
  estimated_measurements_cm?: {
    neck_cm: number;
    waist_cm: number;
    hip_cm: number;
    shoulder_to_waist_ratio: number | null;
    waist_to_hip_ratio: number | null;
  } | null;
}

interface AdminPhotoRow {
  id: string;
  user_id: string;
  user_email: string;
  user_name: string;
  anatomy_sex: string;
  date_iso: string;
  storage_path: string;
  note: string | null;
  consent_accepted_at: string | null;
  created_at: string;
  signed_url: string | null;
}

interface UserDetails360 {
  user_id: string;
  entitlement: {
    tier: string;
    source: string | null;
    expires_at?: string | null;
  };
  role: string;
  profile: {
    display_name?: string | null;
    created_at?: string;
  } | null;
  onboarding: {
    age?: number;
    height_cm?: number;
    weight_kg?: number;
    region?: string | null;
    fitness_goal?: string;
    experience_level?: string;
    training_days_per_week?: number;
    session_duration_min?: number;
    training_location?: string;
    available_equipment?: string[];
    physical_limitations?: string[];
    dietary_preference?: string;
    dietary_restrictions?: string[];
    food_likes?: string[];
    food_dislikes?: string[];
    daily_budget_inr?: number;
  } | null;
  workout_plans: {
    id: string;
    name?: string;
    split?: string;
    weekly_frequency?: number;
    status?: string;
    created_at?: string;
  }[];
  nutrition_plans: {
    id: string;
    plan_name: string;
    daily_calorie_target: number;
    daily_protein_target: number;
    daily_budget_inr: number;
    daily_estimated_cost_inr: number;
    is_within_budget: boolean;
    solver_used: string;
    dietary_preference: string;
    status: string;
    created_at: string;
  }[];
  measurements: {
    id: string;
    date_iso: string;
    weight_kg: number;
    waist_cm: number | null;
    chest_cm: number | null;
    arms_cm: number | null;
    thighs_cm: number | null;
    source: string;
  }[];
  workout_sessions: {
    id: string;
    date_iso: string;
    workout_name: string;
    duration_min: number;
    top_lift_note: string | null;
  }[];
  nutrition_logs: {
    id: string;
    date_iso: string;
    calories_kcal: number;
    protein_g: number;
    within_budget: boolean;
  }[];
  photos: {
    id: string;
    date_iso: string;
    storage_path: string;
    note: string | null;
    signed_url: string | null;
  }[];
  body_fat_estimate: BodyFatEstimate | null;
}

interface BodyFatTestResult {
  navy_estimate: BodyFatEstimate | null;
  bmi_fallback: BodyFatEstimate;
}

function formatDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function EstimateCard({
  title,
  estimate,
  accentClass,
}: {
  title: string;
  estimate: BodyFatEstimate;
  accentClass: string;
}) {
  return (
    <div className="glass-panel rounded-2xl p-4 space-y-2.5 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className={`text-[10px] font-mono uppercase tracking-wider ${accentClass}`}>
            {title}
          </p>
          <p className="text-sm font-semibold text-white">{estimate.method}</p>
        </div>
        <span className="rounded-full bg-white/[0.08] border border-white/15 px-2.5 py-0.5 text-[10px] font-mono text-white">
          {estimate.category}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-white/[0.04] p-2.5">
          <p className="text-[10px] text-text-muted">Body Fat</p>
          <p className="text-lg font-mono font-semibold text-white">
            {estimate.body_fat_pct}%
          </p>
        </div>
        <div className="rounded-xl bg-white/[0.04] p-2.5">
          <p className="text-[10px] text-text-muted">Lean Mass</p>
          <p className="text-sm font-mono text-emerald-200 mt-1">
            {estimate.lean_mass_kg !== null ? `${estimate.lean_mass_kg} kg` : "—"}
          </p>
        </div>
        <div className="rounded-xl bg-white/[0.04] p-2.5">
          <p className="text-[10px] text-text-muted">Fat Mass</p>
          <p className="text-sm font-mono text-amber-200 mt-1">
            {estimate.fat_mass_kg !== null ? `${estimate.fat_mass_kg} kg` : "—"}
          </p>
        </div>
      </div>
      <p className="text-[11px] text-text-secondary leading-relaxed">
        {estimate.confidence_note}
      </p>
      <p className="text-[10px] font-mono text-text-muted break-words">
        Inputs: {JSON.stringify(estimate.inputs_used)}
      </p>
    </div>
  );
}

export function AdminConsole() {
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [data, setData] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [pendingDeleteUser, setPendingDeleteUser] = useState<AdminUserRow | null>(null);
  const [deletingUser, setDeletingUser] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailInput, setEmailInput] = useState("");
  const [source, setSource] = useState("admin_granted");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // 360° User Inspector state
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [userDetails, setUserDetails] = useState<UserDetails360 | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  // Photos Audit state
  const [photos, setPhotos] = useState<AdminPhotoRow[]>([]);
  const [photosLoading, setPhotosLoading] = useState(false);
  const [photosLoaded, setPhotosLoaded] = useState(false);
  const [photoAnalyses, setPhotoAnalyses] = useState<Record<string, PhotoCvResult>>({});
  const [analyzingPhotoId, setAnalyzingPhotoId] = useState<string | null>(null);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  // Body Fat Algorithm Tester state
  const [bfSex, setBfSex] = useState<"male" | "female">("male");
  const [bfAge, setBfAge] = useState("24");
  const [bfHeight, setBfHeight] = useState("178");
  const [bfWeight, setBfWeight] = useState("75");
  const [bfWaist, setBfWaist] = useState("85");
  const [bfNeck, setBfNeck] = useState("38");
  const [bfHip, setBfHip] = useState("96");
  const [bfResult, setBfResult] = useState<BodyFatTestResult | null>(null);
  const [bfError, setBfError] = useState<string | null>(null);
  const [bfLoading, setBfLoading] = useState(false);

  const getToken = useCallback(async (): Promise<string | null> => {
    const supabase = createClient();
    if (!supabase) return null;
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.access_token ?? null;
  }, []);

  const loadAll = useCallback(async () => {
    const supabase = createClient();
    if (!supabase) {
      setError("Supabase public env vars are not configured.");
      return;
    }
    const token = await getToken();
    if (!token) {
      setError("Administrator sign-in required.");
      return;
    }
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [ovRes, usersRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/v1/admin/overview`, { headers }),
        fetch(`${API_BASE_URL}/api/v1/admin/users`, { headers }),
      ]);
      if (ovRes.status === 403) {
        setError(
          "Access denied: your account does not hold the backend admin/owner role."
        );
        return;
      }
      if (!ovRes.ok) throw new Error(`HTTP ${ovRes.status}`);
      setData((await ovRes.json()) as AdminOverview);
      if (usersRes.ok) {
        setUsers((await usersRes.json()) as AdminUserRow[]);
      }
      setError(null);
    } catch {
      setError("Unable to reach FastAPI admin endpoints.");
    }
  }, [getToken]);

  const loadPhotos = useCallback(async () => {
    const token = await getToken();
    if (!token) return;
    setPhotosLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/admin/photos`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setPhotos((await res.json()) as AdminPhotoRow[]);
        setPhotosLoaded(true);
      }
    } finally {
      setPhotosLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadAll();
    });
  }, [loadAll]);

  useEffect(() => {
    if (activeTab === "photos" && !photosLoaded && data) {
      queueMicrotask(() => {
        void loadPhotos();
      });
    }
  }, [activeTab, photosLoaded, data, loadPhotos]);

  const analyzePhoto = async (photoId: string) => {
    setAnalyzeError(null);
    setAnalyzingPhotoId(photoId);
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch(
        `${API_BASE_URL}/api/v1/admin/photos/${encodeURIComponent(photoId)}/analyze`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const body = (await res.json()) as PhotoCvResult & { detail?: string };
      if (!res.ok) {
        setAnalyzeError(body.detail ?? "Failed to run OpenCV estimate.");
        return;
      }
      setPhotoAnalyses((prev) => ({ ...prev, [photoId]: body }));
    } catch {
      setAnalyzeError("Unable to reach OpenCV photo analysis endpoint.");
    } finally {
      setAnalyzingPhotoId(null);
    }
  };

  const deleteAdminPhoto = async (photoId: string) => {
    setAnalyzeError(null);
    const token = await getToken();
    if (!token) return;
    const res = await fetch(
      `${API_BASE_URL}/api/v1/admin/photos/${encodeURIComponent(photoId)}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (!res.ok) {
      setAnalyzeError("Failed to delete photo.");
      return;
    }
    setPhotos((prev) => prev.filter((p) => p.id !== photoId));
    setPhotoAnalyses((prev) => {
      const next = { ...prev };
      delete next[photoId];
      return next;
    });
  };

  const inspectUser = async (userId: string) => {
    setSelectedUserId(userId);
    setDetailsLoading(true);
    setUserDetails(null);
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch(
        `${API_BASE_URL}/api/v1/admin/users/${encodeURIComponent(userId)}/details`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.ok) {
        setUserDetails((await res.json()) as UserDetails360);
      }
    } finally {
      setDetailsLoading(false);
    }
  };

  const grantPro = async (payload: { target_user_id?: string; email?: string }) => {
    setStatusMsg(null);
    const token = await getToken();
    if (!token) return;

    const res = await fetch(`${API_BASE_URL}/api/v1/admin/entitlements/grant`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ ...payload, source }),
    });
    const body = (await res.json()) as { detail?: string };
    if (res.ok) {
      setStatusMsg("Pro access granted successfully (admin privileges unchanged).");
      setEmailInput("");
      void loadAll();
      if (selectedUserId && payload.target_user_id === selectedUserId) {
        void inspectUser(selectedUserId);
      }
    } else {
      setStatusMsg(body.detail ?? "Failed to grant Pro access.");
    }
  };

  const revokePro = async (user: AdminUserRow) => {
    if (!user.active_entitlement_id) return;
    setStatusMsg(null);
    const token = await getToken();
    if (!token) return;

    const res = await fetch(`${API_BASE_URL}/api/v1/admin/entitlements/revoke`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        entitlement_id: user.active_entitlement_id,
        target_user_id: user.user_id,
      }),
    });
    if (res.ok) {
      setStatusMsg(`Set ${user.email} back to Free plan.`);
      void loadAll();
      if (selectedUserId === user.user_id) {
        void inspectUser(user.user_id);
      }
    } else {
      setStatusMsg("Failed to revoke Pro access.");
    }
  };

  const confirmDeleteUser = async () => {
    if (!pendingDeleteUser) return;
    const token = await getToken();
    if (!token) return;
    setDeletingUser(true);
    setStatusMsg(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/v1/admin/users/${pendingDeleteUser.user_id}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { detail?: string };
        setStatusMsg(body.detail ?? "Failed to delete user account.");
        return;
      }
      setUsers((prev) => prev.filter((u) => u.user_id !== pendingDeleteUser.user_id));
      if (selectedUserId === pendingDeleteUser.user_id) {
        setSelectedUserId(null);
        setUserDetails(null);
      }
      setStatusMsg(`Deleted account: ${pendingDeleteUser.email}`);
      setPendingDeleteUser(null);
    } finally {
      setDeletingUser(false);
    }
  };

  const handleGrantByEmail = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!emailInput.trim()) return;
    void grantPro({ email: emailInput.trim() });
  };

  const handleRunBodyFatTest = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBfError(null);
    setBfLoading(true);
    try {
      const token = await getToken();
      if (!token) {
        setBfError("Admin session missing.");
        return;
      }
      const payload: Record<string, string | number> = {
        sex: bfSex,
        age: Number.parseInt(bfAge, 10),
        height_cm: Number.parseFloat(bfHeight),
        weight_kg: Number.parseFloat(bfWeight),
      };
      if (bfWaist.trim()) payload.waist_cm = Number.parseFloat(bfWaist);
      if (bfNeck.trim()) payload.neck_cm = Number.parseFloat(bfNeck);
      if (bfSex === "female" && bfHip.trim()) {
        payload.hip_cm = Number.parseFloat(bfHip);
      }

      const res = await fetch(`${API_BASE_URL}/api/v1/admin/body-fat/test`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const body = (await res.json()) as BodyFatTestResult & { detail?: string };
      if (!res.ok) {
        setBfError(body.detail ?? "Body-fat test failed.");
        setBfResult(null);
        return;
      }
      setBfResult(body);
    } catch {
      setBfError("Unable to reach body-fat verification endpoint.");
    } finally {
      setBfLoading(false);
    }
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.display_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.user_id.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const tabs: { id: AdminTab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "users", label: `Users & Pro (${users.length})` },
    { id: "photos", label: "Photos & Body Fat Verifier" },
    { id: "traces", label: "Traces & Audit Logs" },
  ];

  return (
    <main className="min-h-screen text-text-primary p-4 sm:p-8 max-w-6xl mx-auto space-y-6">
      {/* Two-Step Delete Account Confirmation Modal */}
      {pendingDeleteUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-user-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4"
          onClick={() => {
            if (!deletingUser) setPendingDeleteUser(null);
          }}
        >
          <div
            className="bento-obsidian w-full max-w-md rounded-[28px] p-6 space-y-4 border border-rose-400/40"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <span className="inline-flex rounded-full bg-rose-500/20 border border-rose-400/40 px-3 py-0.5 text-[10px] font-mono uppercase tracking-wider text-rose-200">
                Confirm Deletion · Step 2 of 2
              </span>
              <h2
                id="delete-user-modal-title"
                className="text-lg font-semibold text-white"
              >
                Delete this account permanently?
              </h2>
              <p className="text-xs text-text-secondary leading-relaxed">
                You are about to permanently remove{" "}
                <strong className="text-white">{pendingDeleteUser.display_name}</strong>{" "}
                ({pendingDeleteUser.email}). All of their plans, progress logs,
                and photos will be removed, and they will need to register again.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                disabled={deletingUser}
                onClick={() => setPendingDeleteUser(null)}
                className="flex-1 min-h-[42px] rounded-2xl bg-white/[0.08] border border-white/15 px-4 text-xs font-medium text-white hover:bg-white/[0.14] cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingUser}
                onClick={() => void confirmDeleteUser()}
                className="flex-1 min-h-[42px] rounded-2xl bg-rose-600/80 border border-rose-400/60 px-4 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer disabled:opacity-50"
              >
                {deletingUser ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-wider text-rose-300">
            Private Administration Console · RBAC Enforced
          </span>
          <h1 className="text-2xl font-semibold text-white">FormAtlas Admin</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void loadAll();
              if (activeTab === "photos") void loadPhotos();
            }}
            className="min-h-[40px] inline-flex items-center rounded-xl bg-white/[0.06] border border-white/12 px-3.5 text-xs font-medium text-text-secondary hover:text-white cursor-pointer"
          >
            Refresh Data
          </button>
          <Link
            href="/dashboard"
            className="min-h-[40px] inline-flex items-center rounded-xl bg-white/[0.08] border border-white/15 px-4 text-xs font-medium text-white hover:bg-white/[0.12]"
          >
            Back to App
          </Link>
        </div>
      </header>

      {error && (
        <div className="bento-obsidian rounded-2xl border border-rose-400/40 p-5 text-sm text-rose-100">
          {error}
        </div>
      )}

      {data && (
        <>
          {/* Navigation Tabs */}
          <nav
            aria-label="Admin sections"
            className="flex flex-wrap gap-2"
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[40px] rounded-full px-4 text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? "bento-sky text-white border border-sky-400/50"
                    : "bg-white/[0.05] border border-white/10 text-text-secondary hover:text-white hover:bg-white/[0.1]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {/* OVERVIEW TAB */}
          {activeTab === "overview" && (
            <div className="space-y-5">
              <section className="grid gap-3 grid-cols-2 sm:grid-cols-4 text-xs">
                <div className="glass-panel rounded-2xl p-4">
                  <p className="text-text-muted font-mono uppercase text-[10px]">
                    LLM Calls
                  </p>
                  <p className="mt-1 text-2xl font-mono text-white">
                    {data.metrics.llm_calls}
                  </p>
                </div>
                <div className="glass-panel rounded-2xl p-4">
                  <p className="text-text-muted font-mono uppercase text-[10px]">
                    Guard-Blocked
                  </p>
                  <p className="mt-1 text-2xl font-mono text-emerald-300">
                    {data.metrics.non_llm_calls}
                  </p>
                </div>
                <div className="glass-panel rounded-2xl p-4">
                  <p className="text-text-muted font-mono uppercase text-[10px]">
                    Avg Latency
                  </p>
                  <p className="mt-1 text-2xl font-mono text-sky-300">
                    {data.metrics.avg_latency_ms} ms
                  </p>
                </div>
                <div className="glass-panel rounded-2xl p-4">
                  <p className="text-text-muted font-mono uppercase text-[10px]">
                    Active Pro Grants
                  </p>
                  <p className="mt-1 text-2xl font-mono text-violet-300">
                    {data.metrics.active_entitlements_sampled}
                  </p>
                </div>
                <div className="glass-panel rounded-2xl p-4">
                  <p className="text-text-muted font-mono uppercase text-[10px]">
                    Uploaded Photos
                  </p>
                  <p className="mt-1 text-2xl font-mono text-amber-200">
                    {data.metrics.total_photos_sampled}
                  </p>
                </div>
                <div className="glass-panel rounded-2xl p-4">
                  <p className="text-text-muted font-mono uppercase text-[10px]">
                    Workout Plans
                  </p>
                  <p className="mt-1 text-2xl font-mono text-white">
                    {data.metrics.total_workout_plans_sampled}
                  </p>
                </div>
                <div className="glass-panel rounded-2xl p-4">
                  <p className="text-text-muted font-mono uppercase text-[10px]">
                    Nutrition Plans
                  </p>
                  <p className="mt-1 text-2xl font-mono text-white">
                    {data.metrics.total_nutrition_plans_sampled}
                  </p>
                </div>
                <div className="glass-panel rounded-2xl p-4">
                  <p className="text-text-muted font-mono uppercase text-[10px]">
                    Registered Users
                  </p>
                  <p className="mt-1 text-2xl font-mono text-sky-200">
                    {users.length}
                  </p>
                </div>
              </section>

              <section className="bento-obsidian rounded-3xl p-5 space-y-2.5 text-xs text-text-secondary leading-relaxed">
                <h2 className="text-sm font-semibold text-white">
                  Security, Privacy &amp; Body-Fat Verification Rules
                </h2>
                <p>
                  Admin privileges are enforced exclusively via backend{" "}
                  <code className="text-sky-200">require_admin</code> checks against{" "}
                  <code className="text-sky-200">public.user_roles</code>. Granting Pro
                  access never grants admin permissions.
                </p>
                <p>
                  Every time you inspect a user&apos;s 360° profile or open the Photos
                  audit tab, an immutable entry is written to{" "}
                  <code className="text-sky-200">public.audit_logs</code>. Photos are
                  loaded via 1-hour signed URLs from the private{" "}
                  <code className="text-sky-200">progress-photos</code> bucket and are
                  never made public or sent to Groq/AI.
                </p>
                <p>
                  Because ordinary 2D smartphone photos cannot accurately determine
                  body-fat %, FormAtlas computes estimates deterministically using the
                  validated <strong className="text-white">U.S. Navy Circumference Method</strong>{" "}
                  (with a <strong className="text-white">Deurenberg BMI fallback</strong>) and
                  checks uploaded image bytes with SHA-256 to catch duplicate uploads.
                </p>
              </section>
            </div>
          )}

          {/* USERS & PRO TAB */}
          {activeTab === "users" && (
            <div className="space-y-5">
              {/* Grant Pro by Gmail / Email */}
              <form
                onSubmit={handleGrantByEmail}
                className="bento-obsidian rounded-3xl p-5 flex flex-wrap gap-2.5 items-center"
              >
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Enter user Gmail / email to grant Pro..."
                  className="min-h-[42px] flex-1 min-w-[220px] rounded-xl bg-white/[0.06] border border-white/15 px-3 text-xs text-white placeholder:text-text-muted"
                />
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  className="min-h-[42px] rounded-xl bg-[#0b0d15] border border-white/15 px-3 text-xs text-white"
                >
                  <option value="admin_granted">admin_granted</option>
                  <option value="promotional">promotional</option>
                  <option value="owner">owner</option>
                </select>
                <button
                  type="submit"
                  className="min-h-[42px] rounded-xl bento-sky px-4 text-xs font-semibold text-white cursor-pointer"
                >
                  Grant Pro
                </button>
                {statusMsg && (
                  <p className="w-full text-xs text-emerald-200">{statusMsg}</p>
                )}
              </form>

              <section className="bento-obsidian rounded-3xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-sm font-semibold text-white">
                    Registered Accounts ({filteredUsers.length})
                  </h2>
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Filter by name, email, or UUID..."
                    className="min-h-[38px] w-full sm:w-64 rounded-xl bg-white/[0.06] border border-white/15 px-3 text-xs text-white placeholder:text-text-muted"
                  />
                </div>

                {filteredUsers.length === 0 ? (
                  <p className="text-xs text-text-muted">
                    {users.length === 0
                      ? "User listing requires a valid Supabase admin-capable secret key on FastAPI."
                      : "No users match your search filter."}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {filteredUsers.map((u) => (
                      <div
                        key={u.user_id}
                        className="glass-panel rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate">
                            {u.display_name}{" "}
                            <span className="font-normal text-text-secondary">
                              ({u.email})
                            </span>
                          </p>
                          <p className="text-[11px] font-mono text-text-muted truncate">
                            Role: {u.role} · Plan:{" "}
                            <span
                              className={
                                u.tier === "pro"
                                  ? "text-violet-300 font-semibold"
                                  : "text-slate-200"
                              }
                            >
                              {u.tier.toUpperCase()}
                            </span>
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void inspectUser(u.user_id)}
                            className="min-h-[36px] rounded-xl bg-white/[0.08] border border-white/15 px-3 text-xs font-medium text-white hover:bg-white/[0.14] cursor-pointer"
                          >
                            Inspect 360°
                          </button>
                          {u.tier === "pro" ? (
                            <button
                              type="button"
                              onClick={() => void revokePro(u)}
                              className="min-h-[36px] rounded-xl bg-rose-500/20 border border-rose-400/40 px-3 text-xs font-medium text-rose-100 hover:bg-rose-500/30 cursor-pointer"
                            >
                              Set Free
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                void grantPro({ target_user_id: u.user_id })
                              }
                              className="min-h-[36px] rounded-xl bg-violet-500/25 border border-violet-400/50 px-3 text-xs font-semibold text-violet-100 hover:bg-violet-500/35 cursor-pointer"
                            >
                              Grant Pro
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setPendingDeleteUser(u)}
                            className="min-h-[36px] rounded-xl bg-rose-500/15 border border-rose-400/35 px-3 text-xs font-medium text-rose-200 hover:bg-rose-500/30 cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* 360° USER INSPECTOR */}
              {selectedUserId && (
                <section className="bento-obsidian rounded-3xl p-5 sm:p-6 space-y-4 border border-sky-400/30">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <div>
                      <p className="text-[10px] font-mono uppercase tracking-wider text-sky-300">
                        360° User Inspector · Audit Logged
                      </p>
                      <h3 className="text-base font-semibold text-white">
                        {userDetails?.profile?.display_name ?? selectedUserId}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedUserId(null);
                        setUserDetails(null);
                      }}
                      className="min-h-[36px] rounded-xl bg-white/[0.08] border border-white/15 px-3 text-xs text-white cursor-pointer"
                    >
                      Close Inspector
                    </button>
                  </div>

                  {detailsLoading && (
                    <p className="text-xs text-text-secondary">
                      Loading user records and signed photo URLs...
                    </p>
                  )}

                  {!detailsLoading && userDetails && (
                    <div className="space-y-4 text-xs">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="glass-panel rounded-2xl p-4 space-y-1.5">
                          <p className="font-mono uppercase text-[10px] text-violet-300">
                            Onboarding &amp; Account
                          </p>
                          <p className="text-text-secondary">
                            Role: <strong className="text-white">{userDetails.role}</strong> ·
                            Tier:{" "}
                            <strong className="text-violet-200 uppercase">
                              {userDetails.entitlement.tier}
                            </strong>
                          </p>
                          {userDetails.onboarding ? (
                            <div className="space-y-1 text-text-secondary pt-1">
                              <p>
                                {userDetails.onboarding.age} yrs ·{" "}
                                {userDetails.onboarding.height_cm} cm ·{" "}
                                {userDetails.onboarding.weight_kg} kg ·{" "}
                                {userDetails.onboarding.region ?? "India"}
                              </p>
                              <p>
                                Goal:{" "}
                                <span className="text-white">
                                  {userDetails.onboarding.fitness_goal}
                                </span>{" "}
                                ({userDetails.onboarding.experience_level})
                              </p>
                              <p>
                                Training: {userDetails.onboarding.training_days_per_week}
                                d/wk · {userDetails.onboarding.session_duration_min} min ·{" "}
                                {userDetails.onboarding.training_location}
                              </p>
                              <p>
                                Diet: {userDetails.onboarding.dietary_preference} · Budget:{" "}
                                <span className="text-emerald-200">
                                  ₹{userDetails.onboarding.daily_budget_inr}/day
                                </span>
                              </p>
                            </div>
                          ) : (
                            <p className="text-text-muted pt-1">
                              Onboarding not completed yet.
                            </p>
                          )}
                        </div>

                        {userDetails.body_fat_estimate ? (
                          <EstimateCard
                            title="User Body-Fat Estimate"
                            estimate={userDetails.body_fat_estimate}
                            accentClass="text-emerald-300"
                          />
                        ) : (
                          <div className="glass-panel rounded-2xl p-4 flex items-center text-text-muted">
                            No onboarding height/weight yet to calculate body-fat estimate.
                          </div>
                        )}
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="glass-panel rounded-2xl p-4 space-y-2">
                          <p className="font-mono uppercase text-[10px] text-sky-300">
                            Workout Plans ({userDetails.workout_plans.length})
                          </p>
                          {userDetails.workout_plans.length === 0 ? (
                            <p className="text-text-muted">No workout plans yet.</p>
                          ) : (
                            userDetails.workout_plans.map((wp) => (
                              <div
                                key={wp.id}
                                className="rounded-xl bg-white/[0.04] p-2.5 space-y-0.5"
                              >
                                <p className="text-white font-medium">
                                  {wp.name ?? "Workout Plan"} ({wp.status ?? "active"})
                                </p>
                                <p className="text-[11px] text-text-muted">
                                  {wp.split ?? "—"} · {wp.weekly_frequency ?? "—"} days/wk
                                </p>
                              </div>
                            ))
                          )}
                        </div>

                        <div className="glass-panel rounded-2xl p-4 space-y-2">
                          <p className="font-mono uppercase text-[10px] text-emerald-300">
                            Nutrition Plans ({userDetails.nutrition_plans.length})
                          </p>
                          {userDetails.nutrition_plans.length === 0 ? (
                            <p className="text-text-muted">No nutrition plans yet.</p>
                          ) : (
                            userDetails.nutrition_plans.map((np) => (
                              <div
                                key={np.id}
                                className="rounded-xl bg-white/[0.04] p-2.5 space-y-0.5"
                              >
                                <p className="text-white font-medium">
                                  {np.plan_name} ({np.status})
                                </p>
                                <p className="text-[11px] text-text-muted">
                                  {np.daily_calorie_target} kcal · {np.daily_protein_target}g P ·
                                  ₹{np.daily_estimated_cost_inr}/₹{np.daily_budget_inr}
                                </p>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="glass-panel rounded-2xl p-4">
                          <p className="font-mono uppercase text-[10px] text-text-muted">
                            Measurements
                          </p>
                          <p className="text-lg font-mono text-white mt-1">
                            {userDetails.measurements.length}
                          </p>
                          {userDetails.measurements[0] && (
                            <p className="text-[11px] text-text-secondary mt-1">
                              Latest: {userDetails.measurements[0].weight_kg} kg (
                              {userDetails.measurements[0].date_iso})
                            </p>
                          )}
                        </div>
                        <div className="glass-panel rounded-2xl p-4">
                          <p className="font-mono uppercase text-[10px] text-text-muted">
                            Workout Logs
                          </p>
                          <p className="text-lg font-mono text-white mt-1">
                            {userDetails.workout_sessions.length}
                          </p>
                          {userDetails.workout_sessions[0] && (
                            <p className="text-[11px] text-text-secondary mt-1">
                              Latest: {userDetails.workout_sessions[0].workout_name}
                            </p>
                          )}
                        </div>
                        <div className="glass-panel rounded-2xl p-4">
                          <p className="font-mono uppercase text-[10px] text-text-muted">
                            Nutrition Logs
                          </p>
                          <p className="text-lg font-mono text-white mt-1">
                            {userDetails.nutrition_logs.length}
                          </p>
                          {userDetails.nutrition_logs[0] && (
                            <p className="text-[11px] text-text-secondary mt-1">
                              Latest: {userDetails.nutrition_logs[0].calories_kcal} kcal
                            </p>
                          )}
                        </div>
                      </div>

                      {/* User Photos */}
                      <div className="space-y-2">
                        <p className="font-mono uppercase text-[10px] text-amber-200">
                          Private Progress Photos ({userDetails.photos.length})
                        </p>
                        {userDetails.photos.length === 0 ? (
                          <p className="text-text-muted">No photos uploaded by this user.</p>
                        ) : (
                          <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
                            {userDetails.photos.map((p) => (
                              <div
                                key={p.id}
                                className="glass-panel rounded-2xl overflow-hidden flex flex-col"
                              >
                                {p.signed_url ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={p.signed_url}
                                    alt={`Progress photo ${p.date_iso}`}
                                    className="w-full h-40 object-cover bg-black/40"
                                  />
                                ) : (
                                  <div className="w-full h-40 bg-white/[0.04] flex items-center justify-center text-[11px] text-text-muted">
                                    Signed URL unavailable
                                  </div>
                                )}
                                <div className="p-2.5 text-[11px] space-y-0.5">
                                  <p className="font-mono text-white">{p.date_iso}</p>
                                  {p.note && (
                                    <p className="text-text-secondary truncate">{p.note}</p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </section>
              )}
            </div>
          )}

          {/* PHOTOS & BODY FAT VERIFIER TAB */}
          {activeTab === "photos" && (
            <div className="space-y-6">
              {/* Interactive Body Fat Algorithm Tester */}
              <section className="bento-obsidian rounded-3xl p-5 sm:p-6 space-y-4">
                <div className="space-y-1">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">
                    Deterministic Verification Tool
                  </p>
                  <h2 className="text-base font-semibold text-white">
                    Body-Fat Percentage Algorithm Tester
                  </h2>
                  <p className="text-xs text-text-secondary max-w-3xl">
                    Test FormAtlas&apos;s validated{" "}
                    <strong className="text-white">U.S. Navy Circumference Formula</strong>{" "}
                    side-by-side against the{" "}
                    <strong className="text-white">Deurenberg BMI Fallback</strong>. Ordinary
                    2D smartphone photos cannot accurately determine body-fat % — photos are
                    verified with SHA-256 byte checks and side-by-side visual review only.
                  </p>
                </div>

                <form
                  onSubmit={(e) => void handleRunBodyFatTest(e)}
                  className="grid gap-3 grid-cols-2 sm:grid-cols-4 text-xs"
                >
                  <label className="space-y-1">
                    <span className="text-text-secondary">Sex</span>
                    <select
                      value={bfSex}
                      onChange={(e) => setBfSex(e.target.value as "male" | "female")}
                      className="min-h-[42px] w-full rounded-xl bg-[#0b0d15] border border-white/15 px-3 text-white"
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-text-secondary">Age</span>
                    <input
                      type="number"
                      min={13}
                      max={120}
                      required
                      value={bfAge}
                      onChange={(e) => setBfAge(e.target.value)}
                      className="min-h-[42px] w-full rounded-xl bg-white/[0.06] border border-white/15 px-3 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-text-secondary">Height (cm)</span>
                    <input
                      type="number"
                      step="0.1"
                      min={100}
                      max={250}
                      required
                      value={bfHeight}
                      onChange={(e) => setBfHeight(e.target.value)}
                      className="min-h-[42px] w-full rounded-xl bg-white/[0.06] border border-white/15 px-3 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-text-secondary">Weight (kg)</span>
                    <input
                      type="number"
                      step="0.1"
                      min={25}
                      max={350}
                      required
                      value={bfWeight}
                      onChange={(e) => setBfWeight(e.target.value)}
                      className="min-h-[42px] w-full rounded-xl bg-white/[0.06] border border-white/15 px-3 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-text-secondary">Waist (cm)</span>
                    <input
                      type="number"
                      step="0.1"
                      min={40}
                      max={220}
                      value={bfWaist}
                      onChange={(e) => setBfWaist(e.target.value)}
                      placeholder="Optional"
                      className="min-h-[42px] w-full rounded-xl bg-white/[0.06] border border-white/15 px-3 text-white placeholder:text-text-muted"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-text-secondary">Neck (cm)</span>
                    <input
                      type="number"
                      step="0.1"
                      min={20}
                      max={70}
                      value={bfNeck}
                      onChange={(e) => setBfNeck(e.target.value)}
                      placeholder="Optional"
                      className="min-h-[42px] w-full rounded-xl bg-white/[0.06] border border-white/15 px-3 text-white placeholder:text-text-muted"
                    />
                  </label>
                  {bfSex === "female" && (
                    <label className="space-y-1">
                      <span className="text-text-secondary">Hip (cm)</span>
                      <input
                        type="number"
                        step="0.1"
                        min={50}
                        max={220}
                        value={bfHip}
                        onChange={(e) => setBfHip(e.target.value)}
                        placeholder="Required for female Navy"
                        className="min-h-[42px] w-full rounded-xl bg-white/[0.06] border border-white/15 px-3 text-white placeholder:text-text-muted"
                      />
                    </label>
                  )}
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={bfLoading}
                      className="min-h-[42px] w-full rounded-xl bento-sky px-4 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                    >
                      {bfLoading ? "Running..." : "Run Algorithm Test"}
                    </button>
                  </div>
                </form>

                {bfError && (
                  <p className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-100">
                    {bfError}
                  </p>
                )}

                {bfResult && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {bfResult.navy_estimate ? (
                      <EstimateCard
                        title="Primary · U.S. Navy"
                        estimate={bfResult.navy_estimate}
                        accentClass="text-emerald-300"
                      />
                    ) : (
                      <div className="glass-panel rounded-2xl p-4 text-xs text-text-muted flex items-center">
                        Provide waist and neck{bfSex === "female" ? " and hip" : ""}{" "}
                        measurements to compare the U.S. Navy formula.
                      </div>
                    )}
                    <EstimateCard
                      title="Fallback · BMI"
                      estimate={bfResult.bmi_fallback}
                      accentClass="text-amber-200"
                    />
                  </div>
                )}
              </section>

              {/* Uploaded Progress Photos Audit Grid */}
              <section className="bento-obsidian rounded-3xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-wider text-amber-200">
                      Private Bucket Audit · Signed URLs (1h TTL)
                    </p>
                    <h2 className="text-base font-semibold text-white">
                      Uploaded Progress Photos ({photos.length})
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadPhotos()}
                    disabled={photosLoading}
                    className="min-h-[38px] rounded-xl bg-white/[0.08] border border-white/15 px-3.5 text-xs text-white cursor-pointer disabled:opacity-50"
                  >
                    {photosLoading ? "Loading..." : "Reload Photos"}
                  </button>
                </div>

                {analyzeError && (
                  <p className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-100">
                    {analyzeError}
                  </p>
                )}

                {photosLoading && photos.length === 0 ? (
                  <p className="text-xs text-text-secondary">
                    Generating signed URLs and recording audit log...
                  </p>
                ) : photos.length === 0 ? (
                  <p className="text-xs text-text-muted">
                    No user progress photos have been uploaded yet.
                  </p>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {photos.map((photo) => {
                      const cv = photoAnalyses[photo.id];
                      const isAnalyzing = analyzingPhotoId === photo.id;
                      return (
                        <article
                          key={photo.id}
                          className="glass-panel rounded-2xl overflow-hidden flex flex-col"
                        >
                          {photo.signed_url ? (
                            <a
                              href={photo.signed_url}
                              target="_blank"
                              rel="noreferrer"
                              className="block bg-black/40"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={photo.signed_url}
                                alt={`Uploaded by ${photo.user_name} on ${photo.date_iso}`}
                                className="w-full h-56 object-cover"
                              />
                            </a>
                          ) : (
                            <div className="w-full h-56 bg-white/[0.04] flex items-center justify-center text-xs text-text-muted">
                              Signed URL unavailable
                            </div>
                          )}
                          <div className="p-3.5 space-y-1.5 text-xs flex-1 flex flex-col">
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-semibold text-white truncate">
                                {photo.user_name}
                              </p>
                              <span className="font-mono text-[10px] text-sky-200 shrink-0">
                                {photo.date_iso}
                              </span>
                            </div>
                            <p className="text-[11px] text-text-secondary truncate">
                              {photo.user_email} · {photo.anatomy_sex}
                            </p>
                            {photo.note && (
                              <p className="text-[11px] text-emerald-100/90">
                                Note: {photo.note}
                              </p>
                            )}

                            {cv && (
                              <div className="rounded-xl bg-black/35 border border-violet-400/30 p-2.5 space-y-1 text-[11px]">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-white font-semibold">
                                    {cv.body_fat_pct}% ({cv.range_low_pct}–{cv.range_high_pct}%)
                                  </span>
                                  <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] font-mono text-violet-200">
                                    {cv.category}
                                  </span>
                                </div>
                                <p className="text-[10px] text-emerald-200">{cv.method}</p>
                                {cv.estimated_measurements_cm && (
                                  <p className="text-[10px] font-mono text-text-secondary">
                                    Est: neck {cv.estimated_measurements_cm.neck_cm}cm · waist{" "}
                                    {cv.estimated_measurements_cm.waist_cm}cm · hip{" "}
                                    {cv.estimated_measurements_cm.hip_cm}cm
                                  </p>
                                )}
                              </div>
                            )}

                            <p className="text-[10px] font-mono text-text-muted break-all pt-1">
                              {photo.storage_path}
                            </p>
                            <div className="mt-auto pt-2 grid grid-cols-3 gap-1.5">
                              <button
                                type="button"
                                disabled={isAnalyzing}
                                onClick={() => void analyzePhoto(photo.id)}
                                className="min-h-[34px] rounded-xl bento-sky text-[10px] font-semibold text-white cursor-pointer disabled:opacity-50"
                              >
                                {isAnalyzing
                                  ? "..."
                                  : cv
                                    ? "Re-run"
                                    : "Run CV"}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveTab("users");
                                  void inspectUser(photo.user_id);
                                }}
                                className="min-h-[34px] rounded-xl bg-white/[0.08] border border-white/15 text-[10px] font-medium text-white hover:bg-white/[0.14] cursor-pointer"
                              >
                                Inspect
                              </button>
                              <button
                                type="button"
                                onClick={() => void deleteAdminPhoto(photo.id)}
                                className="min-h-[34px] rounded-xl bg-rose-500/20 border border-rose-400/40 text-[10px] font-medium text-rose-100 hover:bg-rose-500/30 cursor-pointer"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TRACES & AUDIT LOGS TAB */}
          {activeTab === "traces" && (
            <div className="grid gap-4 lg:grid-cols-2 text-xs">
              <section className="bento-obsidian rounded-3xl p-5 space-y-3">
                <h2 className="text-sm font-semibold text-white">
                  Recent Engine Traces ({data.engine_traces.length})
                </h2>
                {data.engine_traces.length === 0 ? (
                  <p className="text-text-muted">No engine traces recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {data.engine_traces.map((t) => (
                      <details
                        key={t.id}
                        className="rounded-xl bg-white/[0.04] border border-white/10 p-3"
                      >
                        <summary className="cursor-pointer font-mono text-text-secondary flex items-center justify-between gap-2">
                          <span className="text-sky-200 uppercase font-semibold">
                            {t.engine}
                          </span>
                          <span className="text-[10px] text-text-muted">
                            {formatDate(t.created_at)}
                          </span>
                        </summary>
                        <pre className="mt-2.5 overflow-x-auto rounded-lg bg-black/40 p-2.5 text-[10px] text-emerald-100/90 leading-relaxed">
                          {JSON.stringify(t.summary ?? {}, null, 2)}
                        </pre>
                      </details>
                    ))}
                  </div>
                )}
              </section>

              <section className="bento-obsidian rounded-3xl p-5 space-y-3">
                <h2 className="text-sm font-semibold text-white">
                  Audit Logs ({data.audit_logs.length})
                </h2>
                {data.audit_logs.length === 0 ? (
                  <p className="text-text-muted">No audit logs recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {data.audit_logs.map((a) => (
                      <details
                        key={a.id}
                        className="rounded-xl bg-white/[0.04] border border-white/10 p-3"
                      >
                        <summary className="cursor-pointer font-mono text-text-secondary flex items-center justify-between gap-2">
                          <span className="text-amber-200">{a.action}</span>
                          <span className="text-[10px] text-text-muted">
                            {formatDate(a.created_at)}
                          </span>
                        </summary>
                        <pre className="mt-2.5 overflow-x-auto rounded-lg bg-black/40 p-2.5 text-[10px] text-sky-100/90 leading-relaxed">
                          {JSON.stringify(
                            {
                              actor_user_id: a.actor_user_id ?? null,
                              target_user_id: a.target_user_id ?? null,
                              metadata: a.metadata ?? {},
                            },
                            null,
                            2
                          )}
                        </pre>
                      </details>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}
    </main>
  );
}
