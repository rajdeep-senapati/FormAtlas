interface SegmentedProgressBarProps {
  value: number;
  max?: number;
  segments?: number;
  label?: string;
  showPercentage?: boolean;
  tone?: "cyan" | "crimson" | "violet";
  className?: string;
}

export function SegmentedProgressBar({
  value,
  max = 100,
  segments = 20,
  label,
  showPercentage = true,
  tone = "cyan",
  className = "",
}: SegmentedProgressBarProps) {
  const pct = Math.min(100, Math.max(0, Math.round((value / max) * 100)));
  const activeCount = Math.round((pct / 100) * segments);

  const activeGradient =
    tone === "crimson"
      ? "bg-gradient-to-b from-rose-300 to-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.45)]"
      : tone === "violet"
        ? "bg-gradient-to-b from-purple-300 to-violet-500 shadow-[0_0_8px_rgba(139,92,246,0.45)]"
        : "bg-gradient-to-b from-sky-200 to-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.45)]";

  return (
    <div
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={`flex items-center gap-3 ${className}`}
    >
      <div className="flex flex-1 items-center gap-[3px]">
        {Array.from({ length: segments }).map((_, index) => {
          const isActive = index < activeCount;
          return (
            <span
              key={index}
              className={`h-5 flex-1 rounded-full transition-colors ${
                isActive ? activeGradient : "bg-white/10"
              }`}
            />
          );
        })}
      </div>
      {showPercentage && (
        <span className="text-xs font-mono text-text-secondary tabular-nums shrink-0">
          {pct}%
        </span>
      )}
    </div>
  );
}
