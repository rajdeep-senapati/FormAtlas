import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { overviewMetrics } from "@/data/dashboardPreview";

export function OverviewCards() {
  return (
    <section
      aria-label="Fitness overview"
      className="grid grid-cols-1 min-[360px]:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4"
    >
      {overviewMetrics.map((metric) => (
        <Card
          key={metric.id}
          padding="none"
          className="flex flex-col justify-between p-3.5 sm:p-5 min-w-0"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-medium text-text-secondary truncate">
              {metric.label}
            </span>
            {metric.status === "optimal" && (
              <Badge variant="accent" className="shrink-0">
                Optimal
              </Badge>
            )}
          </div>

          <div className="mt-2 sm:mt-3 flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-semibold tracking-tight text-text-primary tabular-nums">
              {metric.value}
            </span>
            {metric.unit && (
              <span className="text-xs font-mono text-text-muted">
                {metric.unit}
              </span>
            )}
          </div>

          <p className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs text-text-muted tabular-nums">
            {metric.delta}
          </p>
        </Card>
      ))}
    </section>
  );
}
