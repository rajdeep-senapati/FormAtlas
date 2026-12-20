import type { ComputedNutritionPlan } from "@/lib/nutrition/nutritionMath";
import type { NutritionPlanProfile } from "@/types/nutrition";

interface PrintableNutritionDocumentProps {
  plan: NutritionPlanProfile;
  computed: ComputedNutritionPlan;
}

export function PrintableNutritionDocument({
  plan,
  computed,
}: PrintableNutritionDocumentProps) {
  return (
    <article
      aria-label="Printable Nutrition Plan"
      className="hidden print:block text-gray-900 space-y-6"
    >
      <header className="border-b-2 border-gray-900 pb-4 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-gray-600">
            {plan.isSampleDemo
              ? "FormAtlas · Assigned Nutrition Plan (Demo)"
              : "FormAtlas · Assigned Nutrition Plan"}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">
            {plan.planName}
          </h1>
          <p className="mt-1 text-sm text-gray-700 capitalize">
            Preference: {plan.dietaryPreference} · Restrictions:{" "}
            {plan.restrictions.length > 0 ? plan.restrictions.join(", ") : "None"}{" "}
            · Date: {plan.planDateIso}
          </p>
        </div>
        <div className="text-right text-xs text-gray-700 font-mono">
          <p>Target: {plan.dailyCalorieTargetKcal} kcal / day</p>
          <p>Protein: {plan.dailyProteinTargetG}g / day</p>
          <p>Budget: ₹{plan.dailyBudgetInr.toFixed(2)} / day</p>
        </div>
      </header>

      <section className="grid grid-cols-3 gap-4 border border-gray-300 rounded-lg p-3 text-xs">
        <div>
          <p className="font-semibold text-gray-900">Daily Totals</p>
          <p className="font-mono text-gray-700">
            {computed.totalCaloriesKcal} kcal · {computed.totalProteinG}g protein
          </p>
        </div>
        <div>
          <p className="font-semibold text-gray-900">Estimated Expenditure</p>
          <p className="font-mono text-gray-700">
            ₹{computed.budget.dailyEstimatedCostInr.toFixed(2)}/day · ₹
            {computed.budget.weeklyEstimatedCostInr.toFixed(2)}/week
          </p>
        </div>
        <div>
          <p className="font-semibold text-gray-900">Budget Status</p>
          <p className="font-mono text-gray-700">
            {computed.budget.isWithinBudget ? "Within Budget" : "Over Budget"} (
            ₹{computed.budget.dailyRemainingInr.toFixed(2)}/day remaining)
          </p>
        </div>
      </section>

      <div className="space-y-4">
        {computed.meals.map((meal) => (
          <section
            key={meal.id}
            className="break-inside-avoid border border-gray-300 rounded-lg p-4 space-y-2"
          >
            <div className="flex items-baseline justify-between border-b border-gray-300 pb-1.5">
              <h2 className="text-sm font-bold text-gray-900">
                {meal.name} ({meal.timing})
              </h2>
              <span className="text-xs font-mono text-gray-700">
                {meal.totalCaloriesKcal} kcal · {meal.totalProteinG}g P · ₹
                {meal.totalCostInr.toFixed(2)} est.
              </span>
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-gray-600 border-b border-gray-200">
                  <th className="py-1 pr-2">Food Item</th>
                  <th className="py-1 pr-2">Portion</th>
                  <th className="py-1 pr-2">Calories</th>
                  <th className="py-1 pr-2">Protein</th>
                  <th className="py-1 text-right">Est. Cost</th>
                </tr>
              </thead>
              <tbody>
                {meal.items.map((item) => (
                  <tr key={item.food.id} className="border-b border-gray-100">
                    <td className="py-1 pr-2 font-medium">{item.food.name}</td>
                    <td className="py-1 pr-2 font-mono">{item.portionLabel}</td>
                    <td className="py-1 pr-2 font-mono">
                      {item.caloriesKcal} kcal
                    </td>
                    <td className="py-1 pr-2 font-mono">{item.proteinG}g</td>
                    <td className="py-1 text-right font-mono">
                      ₹{item.estimatedCostInr.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>

      <footer className="text-[11px] text-gray-600 border-t border-gray-300 pt-3">
        Prices shown are estimated regional reference values ({plan.locationLabel}),
        not real-time store prices. Calorie targets are estimated baselines, not
        medical measurements.
      </footer>
    </article>
  );
}
