"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ANATOMY_ATTRIBUTION,
  muscleGroups,
  type AnatomySex,
  type MuscleCategory,
} from "@/data/anatomy";
import {
  AnatomyCanvas3D,
  type CameraCommand,
} from "@/components/anatomy/AnatomyCanvas3D";

interface AnatomyViewportProps {
  mode?: "dashboard" | "explorer";
  lockedSex?: AnatomySex;
}

type SideFilter = "all" | "front" | "back";
type PresetKey = "front" | "angle" | "back";

const categories: MuscleCategory[] = ["Upper Body", "Core", "Lower Body"];

const cameraPresets: {
  key: PresetKey;
  label: string;
  azimuthDeg: number;
  elevationDeg: number;
}[] = [
  { key: "front", label: "Front", azimuthDeg: 0, elevationDeg: 8 },
  { key: "angle", label: "3/4", azimuthDeg: 34, elevationDeg: 10 },
  { key: "back", label: "Back", azimuthDeg: 180, elevationDeg: 8 },
];

export function AnatomyViewport({
  mode = "dashboard",
  lockedSex,
}: AnatomyViewportProps) {
  const [selectedSex, setSelectedSex] = useState<AnatomySex>(lockedSex ?? "male");
  const sex: AnatomySex = lockedSex ?? selectedSex;
  const [activePreset, setActivePreset] = useState<PresetKey>("front");
  const [sideFilter, setSideFilter] = useState<SideFilter>("all");
  const [zoomPct, setZoomPct] = useState<number>(100);
  const [selectedMuscleId, setSelectedMuscleId] = useState<string>("chest");
  const [showSkin, setShowSkin] = useState<boolean>(true);
  const [showSkeleton, setShowSkeleton] = useState<boolean>(true);
  const [autoFocus, setAutoFocus] = useState<boolean>(true);
  const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);
  const nonceRef = useRef<number>(1);

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("muscle");
    if (!param) return;
    const match = muscleGroups.find((m) => m.id === param);
    if (!match) return;
    queueMicrotask(() => {
      setSelectedMuscleId(match.id);
      setActivePreset(match.primarySide === "back" ? "back" : "front");
      nonceRef.current += 1;
      setCameraCommand({
        type: "focusMuscle",
        muscleId: match.id,
        nonce: nonceRef.current,
      });
    });
  }, []);

  const nextNonce = () => {
    nonceRef.current += 1;
    return nonceRef.current;
  };

  const selectedMuscle =
    muscleGroups.find((m) => m.id === selectedMuscleId) ?? muscleGroups[0];

  const filteredMuscles =
    sideFilter === "all"
      ? muscleGroups
      : muscleGroups.filter((m) => m.primarySide === sideFilter);

  const handlePresetClick = (preset: (typeof cameraPresets)[number]) => {
    setActivePreset(preset.key);
    setCameraCommand({
      type: "preset",
      azimuthDeg: preset.azimuthDeg,
      elevationDeg: preset.elevationDeg,
      nonce: nextNonce(),
    });
  };

  const handleSelectFromList = (muscleId: string) => {
    setSelectedMuscleId(muscleId);
    const muscle = muscleGroups.find((m) => m.id === muscleId);
    if (muscle) {
      setActivePreset(muscle.primarySide === "back" ? "back" : "front");
    }
    if (autoFocus) {
      setCameraCommand({
        type: "focusMuscle",
        muscleId,
        nonce: nextNonce(),
      });
    }
  };

  const handleSelectFromCanvas = useCallback((muscleId: string) => {
    setSelectedMuscleId(muscleId);
    const muscle = muscleGroups.find((m) => m.id === muscleId);
    if (muscle) {
      setActivePreset(muscle.primarySide === "back" ? "back" : "front");
    }
  }, []);

  const handleResetView = () => {
    setActivePreset("front");
    setZoomPct(100);
    setCameraCommand({
      type: "preset",
      azimuthDeg: 14,
      elevationDeg: 8,
      zoomPct: 100,
      nonce: nextNonce(),
    });
  };

  return (
    <div
      id="anatomy"
      className="bento-obsidian rounded-[28px] p-4 sm:p-6 scroll-mt-24"
    >
      {/* Top Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-white/10">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-semibold tracking-tight text-white">
            {mode === "explorer"
              ? "3D Anatomy Explorer"
              : "3D Muscular Anatomy"}
          </h2>
          <p className="mt-0.5 text-xs text-text-secondary">
            Drag to orbit 360°, scroll to zoom, and click any muscle to
            illuminate it.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Male / Female Control (hidden when locked to user's profile) */}
          {lockedSex ? (
            <span className="glass-optical-pill inline-flex min-h-[36px] items-center rounded-full px-4 text-xs font-medium capitalize text-white">
              {lockedSex} Anatomy
            </span>
          ) : (
            <div
              role="group"
              aria-label="Anatomical sex"
              className="relative grid grid-cols-2 rounded-2xl bg-white/[0.05] border border-white/12 p-1"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-xl bento-magenta transition-transform duration-200 ease-out"
                style={{
                  transform: sex === "female" ? "translateX(100%)" : "translateX(0%)",
                }}
              />
              {(["male", "female"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setSelectedSex(option)}
                  aria-pressed={sex === option}
                  className={`relative z-10 min-h-[36px] min-w-[72px] rounded-xl px-3.5 text-xs font-medium capitalize transition-colors duration-150 cursor-pointer ${
                    sex === option
                      ? "text-white"
                      : "text-text-secondary hover:text-white"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          )}

          {/* 3D Camera Angle Smooth Sliding Control */}
          <div
            role="group"
            aria-label="Camera view angle"
            className="relative grid grid-cols-3 rounded-2xl bg-white/[0.05] border border-white/12 p-1"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(33.333%-2.67px)] rounded-xl bento-sky transition-transform duration-200 ease-out"
              style={{
                transform: `translateX(${
                  cameraPresets.findIndex((p) => p.key === activePreset) * 100
                }%)`,
              }}
            />
            {cameraPresets.map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() => handlePresetClick(preset)}
                aria-pressed={activePreset === preset.key}
                className={`relative z-10 min-h-[36px] min-w-[58px] rounded-xl px-3 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                  activePreset === preset.key
                    ? "text-white"
                    : "text-text-secondary hover:text-white"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main 3D Stage + Muscle Controls */}
      <div className="mt-5 grid gap-5 lg:grid-cols-12 items-start">
        {/* Left: Interactive WebGL 3D Human Stage */}
        <div className="lg:col-span-6 min-w-0 flex flex-col justify-between rounded-3xl glass-stage p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-text-muted px-1">
            <span className="capitalize tabular-nums">
              {sex} · 3D · {zoomPct}%
            </span>
            <span className="flex items-center gap-1.5 text-rose-200 font-medium">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-rose-400 shadow-[0_0_12px_2px_rgba(244,63,94,0.85)]"
              />
              {selectedMuscle.name}
            </span>
          </div>

          <div className="my-2.5">
            <AnatomyCanvas3D
              sex={sex}
              selectedMuscleId={selectedMuscle.id}
              showSkin={showSkin}
              showSkeleton={showSkeleton}
              autoFocus={autoFocus}
              cameraCommand={cameraCommand}
              onSelectMuscle={handleSelectFromCanvas}
              onZoomChange={setZoomPct}
            />
          </div>

          {/* Layer Toggles & Orbit Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-white/10">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setCameraCommand({
                    type: "rotate",
                    deltaDeg: -45,
                    nonce: nextNonce(),
                  })
                }
                className="bento-violet flex h-10 w-10 items-center justify-center rounded-2xl text-white cursor-pointer"
                aria-label="Orbit left 45 degrees"
                title="Orbit left 45°"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() =>
                  setCameraCommand({
                    type: "rotate",
                    deltaDeg: 45,
                    nonce: nextNonce(),
                  })
                }
                className="bento-orange flex h-10 w-10 items-center justify-center rounded-2xl text-white cursor-pointer"
                aria-label="Orbit right 45 degrees"
                title="Orbit right 45°"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
                  <path d="M21 3v5h-5" />
                </svg>
              </button>
              <button
                type="button"
                onClick={handleResetView}
                className="min-h-[40px] rounded-2xl bg-white/[0.06] border border-white/12 px-3.5 text-xs font-mono text-text-secondary hover:text-white hover:bg-white/[0.12] transition-colors duration-150 cursor-pointer"
              >
                Reset
              </button>
            </div>

            {/* Layer & Auto-Focus Toggles */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowSkin((v) => !v)}
                aria-pressed={showSkin}
                className={`min-h-[40px] rounded-xl border px-2.5 text-[11px] font-medium transition-colors duration-150 cursor-pointer ${
                  showSkin
                    ? "bg-sky-500/20 border-sky-400/50 text-sky-200"
                    : "bg-white/[0.04] border-white/10 text-text-muted hover:text-white"
                }`}
              >
                Skin
              </button>
              <button
                type="button"
                onClick={() => setShowSkeleton((v) => !v)}
                aria-pressed={showSkeleton}
                className={`min-h-[40px] rounded-xl border px-2.5 text-[11px] font-medium transition-colors duration-150 cursor-pointer ${
                  showSkeleton
                    ? "bg-white/15 border-white/30 text-white"
                    : "bg-white/[0.04] border-white/10 text-text-muted hover:text-white"
                }`}
              >
                Skeleton
              </button>
              <button
                type="button"
                onClick={() => setAutoFocus((v) => !v)}
                aria-pressed={autoFocus}
                className={`min-h-[40px] rounded-xl border px-2.5 text-[11px] font-medium transition-colors duration-150 cursor-pointer ${
                  autoFocus
                    ? "bg-rose-500/20 border-rose-400/50 text-rose-200"
                    : "bg-white/[0.04] border-white/10 text-text-muted hover:text-white"
                }`}
              >
                Auto-Focus
              </button>
            </div>
          </div>
        </div>

        {/* Right: Selected Muscle Info + Categorized 3D Selectors */}
        <div className="lg:col-span-6 min-w-0 flex flex-col gap-4">
          <div className="relative overflow-hidden rounded-3xl glass-panel p-4 space-y-2.5">
            <div
              aria-hidden="true"
              className="pointer-events-none -top-12 -right-12 absolute h-36 w-36 rounded-full bg-rose-500/15 blur-2xl"
            />
            <div className="relative flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full shrink-0 bg-rose-400 shadow-[0_0_14px_2px_rgba(244,63,94,0.9)]"
                />
                <h3 className="text-base font-semibold text-white truncate">
                  {selectedMuscle.name}
                </h3>
              </div>
              <span className="rounded-full bg-white/[0.09] border border-white/14 px-2.5 py-0.5 text-[11px] font-mono text-text-secondary">
                {selectedMuscle.anatomicalName}
              </span>
            </div>

            <p className="text-xs text-text-secondary leading-relaxed">
              <span className="text-text-muted">Location:</span>{" "}
              {selectedMuscle.location} · {selectedMuscle.primaryAction}
            </p>

            <div className="pt-1">
              <span className="text-[11px] font-mono uppercase tracking-wider text-text-muted">
                Target Exercises
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {selectedMuscle.exercises.map((ex) => (
                  <span
                    key={ex}
                    className="rounded-xl bg-white/[0.07] border border-white/12 px-2.5 py-1 text-xs text-white"
                  >
                    {ex}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Side Filter */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-text-muted">
              Select Muscle Group
            </span>
            <div
              role="group"
              aria-label="Filter muscle list by side"
              className="inline-flex rounded-xl bg-white/[0.04] border border-white/10 p-0.5"
            >
              {(
                [
                  { id: "all", label: "All" },
                  { id: "front", label: "Anterior" },
                  { id: "back", label: "Posterior" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSideFilter(item.id)}
                  aria-pressed={sideFilter === item.id}
                  className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
                    sideFilter === item.id
                      ? "bg-white/14 text-white"
                      : "text-text-muted hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {categories.map((category) => {
              const items = filteredMuscles.filter(
                (m) => m.category === category
              );
              if (items.length === 0) return null;

              return (
                <div key={category}>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-text-muted mb-1.5">
                    {category}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {items.map((muscle) => {
                      const isSelected = muscle.id === selectedMuscle.id;
                      return (
                        <button
                          key={muscle.id}
                          type="button"
                          onClick={() => handleSelectFromList(muscle.id)}
                          aria-pressed={isSelected}
                          className={`min-h-[40px] rounded-2xl border px-3 py-1.5 text-xs font-medium transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
                            isSelected
                              ? "bg-rose-500/25 border-rose-400/80 text-white shadow-[0_0_22px_-3px_rgba(244,63,94,0.55),inset_0_1px_0_rgba(255,255,255,0.3)]"
                              : "bg-white/[0.05] border-white/12 text-text-secondary hover:text-white hover:bg-white/[0.1] hover:border-white/20"
                          }`}
                        >
                          {muscle.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Required CC-BY-4.0 Attribution */}
      <p className="mt-5 pt-3 border-t border-white/10 text-[10px] leading-relaxed text-text-muted">
        {ANATOMY_ATTRIBUTION}
      </p>
    </div>
  );
}
