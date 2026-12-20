import { getMovementVisualStyle } from "@/lib/training/exerciseMedia";
import type { Exercise } from "@/types/training";

interface ExerciseThumbnailProps {
  exercise: Exercise;
  muscleLabel: string;
}

function MovementGlyph({
  glyph,
}: {
  glyph: ReturnType<typeof getMovementVisualStyle>["glyph"];
}) {
  const commonProps = {
    viewBox: "0 0 40 40",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: "h-7 w-7",
    "aria-hidden": true,
  };

  switch (glyph) {
    case "push":
      return (
        <svg {...commonProps}>
          <path d="M8 26h24" />
          <path d="M12 20h16" />
          <path d="M20 8v12" />
          <path d="M15 13l5-5 5 5" />
        </svg>
      );
    case "pull":
      return (
        <svg {...commonProps}>
          <path d="M10 10h20" />
          <path d="M20 14v16" />
          <path d="M15 25l5 5 5-5" />
          <circle cx="20" cy="10" r="2" />
        </svg>
      );
    case "squat":
      return (
        <svg {...commonProps}>
          <circle cx="20" cy="9" r="3" />
          <path d="M12 16h16" />
          <path d="M20 12v9l-5 6v6" />
          <path d="M20 21l5 6v6" />
        </svg>
      );
    case "hinge":
      return (
        <svg {...commonProps}>
          <circle cx="26" cy="12" r="3" />
          <path d="M13 21l10-6" />
          <path d="M13 21l-2 11" />
          <path d="M18 21l2 11" />
          <path d="M8 32h24" />
        </svg>
      );
    case "lunge":
      return (
        <svg {...commonProps}>
          <circle cx="20" cy="9" r="3" />
          <path d="M20 12v9l-7 4v7" />
          <path d="M20 21l7 5-2 6" />
        </svg>
      );
    case "core":
      return (
        <svg {...commonProps}>
          <rect x="12" y="10" width="16" height="20" rx="5" />
          <path d="M16 16h8M16 20h8M16 24h8" />
        </svg>
      );
    case "carry":
      return (
        <svg {...commonProps}>
          <circle cx="20" cy="9" r="3" />
          <path d="M20 12v11l-4 9M20 23l4 9" />
          <path d="M12 16v9M28 16v9" />
          <rect x="10" y="25" width="4" height="5" rx="1" />
          <rect x="26" y="25" width="4" height="5" rx="1" />
        </svg>
      );
    case "isolation":
    default:
      return (
        <svg {...commonProps}>
          <circle cx="20" cy="20" r="9" />
          <circle cx="20" cy="20" r="3" />
          <path d="M20 7v4M20 29v4M7 20h4M29 20h4" />
        </svg>
      );
  }
}

export function ExerciseThumbnail({
  exercise,
  muscleLabel,
}: ExerciseThumbnailProps) {
  const style = getMovementVisualStyle(exercise.movementPattern);

  if (exercise.thumbnailUrl) {
    return (
      <div className="relative h-20 w-24 sm:h-24 sm:w-28 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-black/40">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={exercise.thumbnailUrl}
          alt={`${exercise.name} demonstration`}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`relative flex h-20 w-24 sm:h-24 sm:w-28 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border bg-gradient-to-br p-2 ${style.accentClass}`}
    >
      <MovementGlyph glyph={style.glyph} />
      <span className="text-[10px] font-mono uppercase tracking-wider text-white/90">
        {style.badge}
      </span>
      <span className="max-w-full truncate text-[9px] text-text-secondary">
        {muscleLabel}
      </span>
    </div>
  );
}
