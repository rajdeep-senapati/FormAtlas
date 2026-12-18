interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  tone?: "accent" | "neutral";
  className?: string;
}

export function ProgressBar({
  value,
  max = 100,
  label,
  tone = "accent",
  className = "",
}: ProgressBarProps) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));

  return (
    <div
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-label={label}
      className={`h-1.5 w-full overflow-hidden rounded-full bg-white/10 ${className}`}
    >
      <div
        className={`h-full rounded-full transition-all duration-300 ${
          tone === "accent"
            ? "bg-gradient-to-r from-accent-violet via-accent-pink to-accent-coral"
            : "bg-accent-blue"
        }`}
        style={{ width: `${percentage}%` }}
      />
    </div>
  );
}
