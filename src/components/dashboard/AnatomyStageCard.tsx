import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

const focusRegions = [
  {
    region: "Pectoralis & Anterior Delts",
    load: "High · 9 sets",
    tone: "bg-accent",
  },
  {
    region: "Latissimus & Upper Back",
    load: "Optimal · 6 sets",
    tone: "bg-accent-blue",
  },
  {
    region: "Core & Aerobic Base",
    load: "Recovery · Zone 2",
    tone: "bg-accent-violet",
  },
];

export function AnatomyStageCard() {
  return (
    <Card
      id="anatomy"
      variant="hero"
      padding="none"
      className="relative overflow-hidden p-4 sm:p-6 flex flex-col justify-between scroll-mt-24"
    >
      {/* Subtle ambient stage glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-accent/10 blur-3xl"
      />

      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-text-primary">
            Anatomical Load Map
          </h2>
          <p className="mt-0.5 text-xs text-text-secondary">
            Regional stimulus &amp; recovery distribution (Sample Data)
          </p>
        </div>
        <Badge variant="outline">3D Engine · Next Milestone</Badge>
      </div>

      {/* Central Anatomy Placeholder Stage */}
      <div className="relative my-5 flex flex-col items-center justify-center rounded-xl border border-border-subtle bg-canvas/55 px-4 py-6 sm:py-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(163,230,53,0.06)_0%,transparent_65%)]"
        />

        <svg
          viewBox="0 0 200 220"
          className="relative h-44 w-40 sm:h-52 sm:w-48 text-text-muted/50"
          fill="none"
          role="img"
          aria-label="Anatomical silhouette placeholder with regional load markers"
        >
          {/* Head */}
          <circle
            cx="100"
            cy="26"
            r="14"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          {/* Neck & Shoulders */}
          <path
            d="M93 40v8l-31 12c-6 2-10 8-10 15v42c0 4 3 7 7 7s7-3 7-7V80l8 36-6 78c0 4 3 8 7 8s8-3 8-7l11-56 6-18 6 18 11 56c0 4 4 7 8 7s7-4 7-8l-6-78 8-36v37c0 4 3 7 7 7s7-3 7-7V75c0-7-4-13-10-15l-31-12v-8"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          {/* Centerline */}
          <line
            x1="100"
            y1="48"
            x2="100"
            y2="132"
            stroke="currentColor"
            strokeWidth="0.75"
            strokeDasharray="3 3"
          />

          {/* Regional Telemetry Markers */}
          <circle cx="82" cy="70" r="5" fill="rgba(163, 230, 53, 0.25)" stroke="#a3e635" strokeWidth="1.5" />
          <circle cx="118" cy="70" r="5" fill="rgba(163, 230, 53, 0.25)" stroke="#a3e635" strokeWidth="1.5" />
          <circle cx="100" cy="98" r="4.5" fill="rgba(56, 189, 248, 0.25)" stroke="#38bdf8" strokeWidth="1.5" />
          <circle cx="84" cy="154" r="4" fill="rgba(167, 139, 250, 0.25)" stroke="#a78bfa" strokeWidth="1.5" />
          <circle cx="116" cy="154" r="4" fill="rgba(167, 139, 250, 0.25)" stroke="#a78bfa" strokeWidth="1.5" />
        </svg>

        <p className="relative mt-3 text-[11px] font-mono uppercase tracking-widest text-text-muted">
          Interactive 3D Viewport · Planned
        </p>
      </div>

      {/* Regional Summary */}
      <div className="relative grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {focusRegions.map((item) => (
          <div
            key={item.region}
            className="flex items-center gap-2.5 rounded-xl border border-border-subtle bg-surface-elevated/50 px-3 py-2"
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full shrink-0 ${item.tone}`}
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-text-primary truncate">
                {item.region}
              </p>
              <p className="text-[11px] font-mono text-text-muted truncate">
                {item.load}
              </p>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
