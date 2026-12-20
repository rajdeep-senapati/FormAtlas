import { useId } from "react";

interface FormAtlasLogoProps {
  size?: number;
  className?: string;
}

/**
 * Custom FormAtlas brand mark:
 * Precision biomechanical "A" lattice formed by twin upward force vectors
 * intersected by an anatomical symmetry horizon inside a luminous obsidian squircle.
 * Uses unique per-instance gradient IDs so multiple logos on one page (including
 * responsive hidden/shown headers) always render reliably on mobile & desktop.
 */
export function FormAtlasLogo({ size = 34, className = "" }: FormAtlasLogoProps) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, "");
  const bgId = `fa-bg-${uid}`;
  const strokeId = `fa-stroke-${uid}`;
  const rimId = `fa-rim-${uid}`;
  const barId = `fa-bar-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#141826" />
          <stop offset="52%" stopColor="#0b0e18" />
          <stop offset="100%" stopColor="#181226" />
        </linearGradient>
        <linearGradient id={strokeId} x1="8" y1="32" x2="32" y2="8" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="48%" stopColor="#a78bfa" />
          <stop offset="100%" stopColor="#fb7185" />
        </linearGradient>
        <linearGradient id={rimId} x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="rgba(255,255,255,0.62)" />
          <stop offset="45%" stopColor="rgba(255,255,255,0.14)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.34)" />
        </linearGradient>
        <linearGradient id={barId} x1="12" y1="23" x2="28" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#fb923c" />
        </linearGradient>
      </defs>

      {/* Glass Squircle Frame */}
      <rect x="1" y="1" width="38" height="38" rx="11" fill={`url(#${bgId})`} stroke={`url(#${rimId})`} strokeWidth="1.25" />

      {/* Subtle Ambient Core Glow */}
      <circle cx="20" cy="19" r="10" fill="#8b5cf6" fillOpacity="0.16" />

      {/* Left & Right Atlas Pillars (Precision Biomechanical Apex) */}
      <path
        d="M11.5 29.5L20 10L28.5 29.5"
        stroke={`url(#${strokeId})`}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Anatomical Symmetry Horizon / Barbell Crossbar */}
      <path
        d="M14.2 22.8H25.8"
        stroke={`url(#${barId})`}
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Apex Focus Node */}
      <circle cx="20" cy="10" r="2" fill="#ffffff" />
      <circle cx="14.2" cy="22.8" r="1.4" fill="#38bdf8" />
      <circle cx="25.8" cy="22.8" r="1.4" fill="#fb923c" />
    </svg>
  );
}
