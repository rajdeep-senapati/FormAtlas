import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { AnatomyViewport } from "@/components/anatomy/AnatomyViewport";
import { GlowingSlider } from "@/components/ui/GlowingSlider";
import {
  todaysWorkout,
  nutritionPreview,
  weeklyActivity,
} from "@/data/dashboardPreview";

export default function HomePage() {
  const completedMinutes = weeklyActivity
    .filter((d) => d.completed)
    .reduce((sum, d) => sum + d.minutes, 0);
  const plannedMinutes = weeklyActivity.reduce((sum, d) => sum + d.minutes, 0);

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Top Bento Row: Readiness Tile + Exercises Tile + Glowing Momentum Slider & Single Explorer CTA */}
        <section
          aria-label="Overview widgets"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12"
        >
          {/* Pink-Peach Hero Tile */}
          <div className="lg:col-span-4 bento-pink-peach rounded-[28px] p-5 sm:p-6 flex flex-col justify-between min-h-[170px]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-white/90">
                Readiness
              </span>
              <span className="rounded-full bg-white/25 px-2.5 py-0.5 text-[11px] font-medium text-white">
                Alex Mercer
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-6xl sm:text-7xl font-extralight tracking-tighter text-white tabular-nums leading-none">
                88
              </span>
              <span className="text-sm font-light text-white/85">/ 100</span>
            </div>
          </div>

          {/* Sky-Blue Tile */}
          <div className="lg:col-span-3 bento-sky rounded-[28px] p-5 sm:p-6 flex flex-col justify-between min-h-[170px]">
            <span className="text-xs font-medium text-white/90">
              Today&apos;s Exercises
            </span>
            <div className="text-5xl font-extralight tracking-tight text-white tabular-nums leading-none">
              {todaysWorkout.exercises.length}
            </div>
            <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-medium text-white w-fit">
              {todaysWorkout.estimatedDuration}
            </span>
          </div>

          {/* Glass Momentum Slider + Single Open Anatomy Explorer CTA */}
          <div className="sm:col-span-2 lg:col-span-5 flex flex-col justify-between gap-4">
            <div className="bento-obsidian rounded-[28px] p-5 flex flex-col justify-between flex-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-white">Weekly Momentum</span>
                <span className="font-mono text-text-secondary tabular-nums">
                  {completedMinutes} / {plannedMinutes} min
                </span>
              </div>
              <GlowingSlider
                value={completedMinutes}
                max={plannedMinutes}
                label="Weekly training minutes"
                tone="orange"
                className="mt-4"
              />
            </div>

            <Link
              href="/anatomy"
              className="bento-cta-pill inline-flex min-h-[52px] items-center justify-between rounded-full px-6 text-sm font-semibold text-white"
            >
              <span>Open Anatomy Explorer</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-black">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M3.5 8h9m0 0L9 4.5M12.5 8L9 11.5"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            </Link>
          </div>
        </section>

        {/* Central Interactive Male/Female Translucent Anatomy */}
        <AnatomyViewport mode="dashboard" />

        {/* Bottom Bento Row: Today's Training & Daily Fuel */}
        <section
          aria-label="Training and nutrition"
          className="grid gap-5 lg:grid-cols-12"
        >
          {/* Today's Session */}
          <div
            id="training"
            className="lg:col-span-7 bento-obsidian rounded-[28px] p-5 sm:p-6 scroll-mt-24"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-white/10">
              <div>
                <p className="text-xs font-medium text-sky-400">
                  Today&apos;s Session
                </p>
                <h2 className="mt-1 text-lg sm:text-xl font-semibold tracking-tight text-white">
                  {todaysWorkout.title}
                </h2>
              </div>
              <span className="text-xs font-mono text-text-secondary tabular-nums">
                {todaysWorkout.targetRpe}
              </span>
            </div>

            <ul className="mt-3 divide-y divide-white/10">
              {todaysWorkout.exercises.map((exercise) => (
                <li
                  key={exercise.name}
                  className="flex items-center justify-between gap-3 py-3 text-sm hover:bg-white/[0.03] px-2 -mx-2 rounded-xl transition-colors"
                >
                  <span className="font-medium text-white truncate">
                    {exercise.name}
                  </span>
                  <span className="font-mono text-xs text-text-secondary tabular-nums shrink-0">
                    {exercise.sets} · {exercise.rir}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Daily Fuel with Glowing Sliders */}
          <div
            id="nutrition"
            className="lg:col-span-5 bento-obsidian rounded-[28px] p-5 sm:p-6 scroll-mt-24 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-pink-400">
                    Daily Fuel
                  </p>
                  <h2 className="mt-1 text-3xl font-extralight tracking-tight text-white tabular-nums">
                    {nutritionPreview.calories.current.toLocaleString()} kcal
                  </h2>
                </div>
                <span className="text-xs font-mono text-text-muted tabular-nums">
                  / {nutritionPreview.calories.target.toLocaleString()}
                </span>
              </div>

              <div className="mt-5 space-y-4">
                {nutritionPreview.macros.map((macro, idx) => (
                  <div key={macro.label}>
                    <div className="flex items-baseline justify-between text-xs mb-2">
                      <span className="font-medium text-white">
                        {macro.label}
                      </span>
                      <span className="font-mono text-text-secondary tabular-nums">
                        {macro.current} / {macro.target}
                        {macro.unit}
                      </span>
                    </div>
                    <GlowingSlider
                      value={macro.current}
                      max={macro.target}
                      label={`${macro.label} intake`}
                      showPercentage={false}
                      tone={
                        idx === 0 ? "pink" : idx === 1 ? "cyan" : "violet"
                      }
                    />
                  </div>
                ))}
              </div>
            </div>

            <p className="mt-5 text-[11px] text-text-muted">
              Sample telemetry for visual preview.
            </p>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
