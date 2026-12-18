interface GlowingSliderProps {
  value: number;
  max?: number;
  label?: string;
  showPercentage?: boolean;
  tone?: "orange" | "cyan" | "pink" | "violet";
  className?: string;
}

const toneStyles = {
  orange: {
    track: "bg-gradient-to-r from-orange-500 via-amber-400 to-rose-400",
    glow: "0 0 18px rgba(251, 146, 60, 0.72), 0 0 6px rgba(255, 190, 120, 0.55)",
  },
  cyan: {
    track: "bg-gradient-to-r from-blue-500 via-sky-400 to-cyan-300",
    glow: "0 0 18px rgba(56, 189, 248, 0.72), 0 0 6px rgba(147, 224, 255, 0.55)",
  },
  pink: {
    track: "bg-gradient-to-r from-pink-500 via-rose-400 to-amber-300",
    glow: "0 0 18px rgba(244, 114, 182, 0.72), 0 0 6px rgba(255, 180, 210, 0.55)",
  },
  violet: {
    track: "bg-gradient-to-r from-violet-600 via-purple-400 to-fuchsia-300",
    glow: "0 0 18px rgba(167, 139, 250, 0.72), 0 0 6px rgba(216, 180, 254, 0.55)",
  },
};

export function GlowingSlider({
  value,
  max = 100,
  label,
  showPercentage = true,
  tone = "cyan",
  className = "",
}: GlowingSliderProps) {
  const pct = Math.min(100, Math.max(0, Math.round((value / max) * 100)));
  const style = toneStyles[tone];

  return (
    <div
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={`flex items-center gap-3 ${className}`}
    >
      <div className="relative h-2 flex-1 rounded-full bg-white/[0.08] border border-white/15 shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] overflow-visible">
        {/* Glowing Fill */}
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${style.track}`}
          style={{
            width: `${pct}%`,
            boxShadow: style.glow,
          }}
        />
        {/* Luminous Thumb Knob (like the reference top-left slider) */}
        <span
          aria-hidden="true"
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3.5 w-3.5 rounded-full bg-white border border-white/80 transition-all duration-500 ease-out"
          style={{
            left: `${pct}%`,
            boxShadow: `0 0 12px rgba(255, 255, 255, 0.9), ${style.glow}`,
          }}
        />
      </div>
      {showPercentage && (
        <span className="text-xs font-mono text-text-secondary tabular-nums shrink-0">
          {pct}%
        </span>
      )}
    </div>
  );
}
