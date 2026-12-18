import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { nutritionPreview } from "@/data/dashboardPreview";

export function NutritionPreviewCard() {
  const { calories, macros } = nutritionPreview;
  const remainingCalories = calories.target - calories.current;

  return (
    <Card id="nutrition" padding="lg" className="scroll-mt-24 flex flex-col justify-between">
      <div>
        <SectionHeader
          title="Nutrition Target"
          subtitle="Evidence-based daily energy & macro split"
          action={
            <Badge variant="neutral">
              {remainingCalories} kcal left
            </Badge>
          }
        />

        <div className="mt-4 rounded-lg border border-border-subtle bg-surface-elevated/60 p-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
            <span className="text-xs font-medium text-text-secondary">
              Daily Energy Intake
            </span>
            <span className="text-sm font-mono text-text-primary tabular-nums">
              {calories.current.toLocaleString()} /{" "}
              <span className="text-text-muted">
                {calories.target.toLocaleString()} kcal
              </span>
            </span>
          </div>
          <ProgressBar
            value={calories.current}
            max={calories.target}
            label="Daily energy intake"
            className="mt-2.5"
          />
        </div>

        <div className="mt-5 space-y-4">
          {macros.map((macro) => (
            <div key={macro.label}>
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-medium text-text-primary">
                  {macro.label}
                </span>
                <span className="font-mono text-text-secondary tabular-nums">
                  {macro.current}
                  {macro.unit} /{" "}
                  <span className="text-text-muted">
                    {macro.target}
                    {macro.unit}
                  </span>
                </span>
              </div>
              <ProgressBar
                value={macro.current}
                max={macro.target}
                label={`${macro.label} intake`}
                tone={macro.accent ? "accent" : "neutral"}
                className="mt-1.5"
              />
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
