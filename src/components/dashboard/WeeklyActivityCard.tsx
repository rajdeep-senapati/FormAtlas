import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { weeklyActivity } from "@/data/dashboardPreview";

export function WeeklyActivityCard() {
  const maxMinutes = Math.max(...weeklyActivity.map((d) => d.minutes), 1);

  return (
    <Card id="activity" padding="lg" className="scroll-mt-24">
      <SectionHeader
        title="Weekly Activity"
        subtitle="Planned vs. completed training minutes"
        action={<Badge variant="neutral">210 / 320 min</Badge>}
      />

      <div
        className="mt-6 grid grid-cols-7 gap-1.5 sm:gap-3 items-end h-40 pt-4"
        role="img"
        aria-label="Weekly activity bar chart showing training minutes from Monday to Sunday"
      >
        {weeklyActivity.map((item) => {
          const heightPct =
            item.minutes > 0 ? Math.max(14, (item.minutes / maxMinutes) * 100) : 6;

          return (
            <div
              key={item.day}
              className="flex flex-col items-center justify-end h-full gap-1.5 sm:gap-2 min-w-0"
            >
              <span className="text-[10px] font-mono text-text-muted tabular-nums">
                {item.minutes > 0 ? `${item.minutes}m` : "—"}
              </span>

              <div className="w-full max-w-[28px] sm:max-w-[36px] flex-1 flex items-end">
                <div
                  className={`w-full rounded-t-md border transition-colors ${
                    item.completed
                      ? "bg-accent/85 border-accent-border"
                      : item.minutes > 0
                        ? "bg-surface-hover border-border-default border-dashed"
                        : "bg-surface-elevated border-border-subtle"
                  }`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>

              <div className="text-center">
                <p className="text-xs font-medium text-text-primary">
                  {item.day}
                </p>
                <p className="hidden sm:block text-[10px] text-text-muted">
                  {item.label}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
