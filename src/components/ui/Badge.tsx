import type { ReactNode } from "react";

interface BadgeProps {
  children: ReactNode;
  variant?: "neutral" | "accent" | "outline";
  className?: string;
}

const variantClasses = {
  neutral: "bg-surface-elevated/80 text-text-secondary border-border-subtle",
  accent: "bg-accent-violet/20 text-accent-lavender border-accent-violet/40",
  outline: "bg-transparent text-text-secondary border-border-default",
};

export function Badge({
  children,
  variant = "neutral",
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight ${variantClasses[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
