import { EQUIPMENT_LABELS, GOAL_LABELS, getExerciseById } from "@/data/exercises";
import { getMuscleDisplayName } from "@/components/training/ExerciseDetailModal";
import type { GeneratedProgramme } from "@/types/training";

interface PrintablePlanDocumentProps {
  programme: GeneratedProgramme;
  isSampleDemo?: boolean;
}

/**
 * Clean, ink-friendly printable workout plan document rendered only in print / PDF output.
 */
export function PrintablePlanDocument({
  programme,
  isSampleDemo = true,
}: PrintablePlanDocumentProps) {
  const trainingDays = programme.schedule.filter((s) => s.isTrainingDay).length;
  const recoveryDays = programme.schedule.length - trainingDays;

  return (
    <article
      aria-label="Printable Workout Plan"
      className="hidden print:block text-gray-900 space-y-6"
    >
      {/* Document Header */}
      <header className="border-b-2 border-gray-900 pb-4 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-gray-600">
            {isSampleDemo
              ? "FormAtlas · Assigned Training Plan (Demo)"
              : "FormAtlas · Assigned Training Plan"}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">
            {programme.name}
          </h1>
          <p className="mt-1 text-sm text-gray-700">
            Goal: {GOAL_LABELS[programme.goal]} · Split: {programme.splitLabel} ·{" "}
            {trainingDays} training days / {recoveryDays} recovery days · ~
            {programme.sessionDurationMin} min/session
          </p>
        </div>
        <div className="text-right text-xs text-gray-600 font-mono">
          <p>Level: {programme.experienceLevel}</p>
          <p>Status: {isSampleDemo ? "Active (Demo)" : "Active"}</p>
        </div>
      </header>

      {/* Weekly Schedule */}
      <section className="space-y-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-gray-800">
          Weekly Schedule
        </h2>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="border-b border-gray-400 text-left">
              <th className="py-1.5 pr-3 font-semibold">Day</th>
              <th className="py-1.5 pr-3 font-semibold">Type</th>
              <th className="py-1.5 pr-3 font-semibold">Session</th>
              <th className="py-1.5 font-semibold">Focus</th>
            </tr>
          </thead>
          <tbody>
            {programme.schedule.map((slot) => (
              <tr key={slot.dayIndex} className="border-b border-gray-200">
                <td className="py-1.5 pr-3 font-mono font-semibold">
                  {slot.dayName}
                </td>
                <td className="py-1.5 pr-3">
                  {slot.isTrainingDay ? "Training" : "Recovery"}
                </td>
                <td className="py-1.5 pr-3 font-medium">{slot.label}</td>
                <td className="py-1.5 text-gray-700">{slot.focus}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Equipment Summary */}
      <section className="text-xs text-gray-700">
        <span className="font-semibold text-gray-900">Equipment: </span>
        {programme.availableEquipment
          .map((eq) => EQUIPMENT_LABELS[eq])
          .join(", ")}
      </section>

      {/* Complete Workout Details */}
      <div className="space-y-6">
        {programme.workouts.map((workout) => (
          <section
            key={workout.id}
            className="break-inside-avoid-page border border-gray-300 rounded-lg p-4 space-y-3"
          >
            <div className="border-b border-gray-300 pb-2 flex items-baseline justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-gray-900">
                  {workout.dayLabel} — {workout.name}
                </h2>
                <p className="text-xs text-gray-700">
                  Focus: {workout.focus} · Targets:{" "}
                  {workout.targetMuscles
                    .map((m) => getMuscleDisplayName(m))
                    .join(", ")}
                </p>
              </div>
              <span className="text-xs font-mono text-gray-700">
                ~{workout.estimatedDurationMin} min
              </span>
            </div>

            <ol className="space-y-3">
              {workout.exercises.map((planned) => {
                const ex = getExerciseById(planned.exerciseId);
                if (!ex) return null;

                return (
                  <li
                    key={`${workout.id}-${planned.exerciseId}`}
                    className="break-inside-avoid border-b border-gray-200 pb-2.5 last:border-b-0 last:pb-0 text-xs space-y-1"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-bold text-gray-900">
                        {planned.order}. {ex.name}
                      </span>
                      <span className="font-mono text-gray-800">
                        {planned.sets} sets × {planned.repRange} reps ·{" "}
                        {planned.restSeconds}s rest
                      </span>
                    </div>
                    <p className="text-gray-700">
                      <span className="font-semibold">Target muscles:</span>{" "}
                      {ex.primaryMuscles
                        .map((m) => getMuscleDisplayName(m))
                        .join(", ")}
                      {ex.secondaryMuscles.length > 0
                        ? ` (Secondary: ${ex.secondaryMuscles
                            .map((m) => getMuscleDisplayName(m))
                            .join(", ")})`
                        : ""}
                    </p>
                    <p className="text-gray-700">
                      <span className="font-semibold">Instructions:</span>{" "}
                      {ex.instructions.slice(0, 2).join(" ")}
                    </p>
                    <p className="text-gray-700">
                      <span className="font-semibold">Form cues:</span>{" "}
                      {ex.formCues.slice(0, 2).join(" · ")}
                    </p>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </article>
  );
}
