import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { todaysWorkout } from "@/data/dashboardPreview";

export function WorkoutPreviewCard() {
  return (
    <Card id="training" padding="lg" className="scroll-mt-24 flex flex-col justify-between">
      <div>
        <SectionHeader
          title="Today's Training"
          subtitle={todaysWorkout.focus}
          action={<Badge variant="accent">{todaysWorkout.targetRpe}</Badge>}
        />

        <div className="mt-4 flex items-center justify-between rounded-lg border border-border-subtle bg-surface-elevated/60 px-3.5 py-2.5">
          <span className="text-sm font-medium text-text-primary">
            {todaysWorkout.title}
          </span>
          <span className="text-xs font-mono text-text-secondary tabular-nums">
            {todaysWorkout.estimatedDuration}
          </span>
        </div>

        <ul className="mt-4 divide-y divide-border-subtle">
          {todaysWorkout.exercises.map((exercise) => (
            <li
              key={exercise.name}
              className="flex items-center justify-between gap-2 py-2.5 text-sm"
            >
              <span className="text-text-primary truncate">{exercise.name}</span>
              <div className="flex items-center gap-2 sm:gap-3 font-mono text-xs tabular-nums shrink-0">
                <span className="text-text-secondary">{exercise.sets}</span>
                <span className="text-text-muted">{exercise.rir}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
