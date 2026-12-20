import { getFoodById } from "@/data/foods";
import type {
  BudgetSummary,
  ComputedFoodItem,
  ComputedMeal,
  DietaryPreference,
  DietaryRestriction,
  FoodItem,
  NutritionPlanProfile,
} from "@/types/nutrition";

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeFoodPortion(
  food: FoodItem,
  grams: number,
  portionLabel: string
): ComputedFoodItem {
  const factor = Math.max(0, grams) / 100;
  return {
    food,
    grams,
    portionLabel,
    caloriesKcal: Math.round(food.caloriesPer100g * factor),
    proteinG: round1(food.proteinPer100g * factor),
    carbsG: round1(food.carbsPer100g * factor),
    fatG: round1(food.fatPer100g * factor),
    estimatedCostInr: round2(food.pricePer100gInr * factor),
  };
}

export interface ComputedNutritionPlan {
  meals: ComputedMeal[];
  totalCaloriesKcal: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  budget: BudgetSummary;
}

export function computeNutritionPlan(
  plan: NutritionPlanProfile
): ComputedNutritionPlan {
  const meals: ComputedMeal[] = plan.meals.map((meal) => {
    const items: ComputedFoodItem[] = [];
    for (const portion of meal.items) {
      const food = getFoodById(portion.foodId);
      if (!food) continue;
      items.push(
        computeFoodPortion(food, portion.grams, portion.portionLabel)
      );
    }

    const totalCaloriesKcal = items.reduce((s, i) => s + i.caloriesKcal, 0);
    const totalProteinG = round1(items.reduce((s, i) => s + i.proteinG, 0));
    const totalCarbsG = round1(items.reduce((s, i) => s + i.carbsG, 0));
    const totalFatG = round1(items.reduce((s, i) => s + i.fatG, 0));
    const totalCostInr = round2(items.reduce((s, i) => s + i.estimatedCostInr, 0));

    return {
      id: meal.id,
      name: meal.name,
      timing: meal.timing,
      items,
      totalCaloriesKcal,
      totalProteinG,
      totalCarbsG,
      totalFatG,
      totalCostInr,
    };
  });

  const totalCaloriesKcal = meals.reduce((s, m) => s + m.totalCaloriesKcal, 0);
  const totalProteinG = round1(meals.reduce((s, m) => s + m.totalProteinG, 0));
  const totalCarbsG = round1(meals.reduce((s, m) => s + m.totalCarbsG, 0));
  const totalFatG = round1(meals.reduce((s, m) => s + m.totalFatG, 0));
  const dailyEstimatedCostInr = round2(
    meals.reduce((s, m) => s + m.totalCostInr, 0)
  );
  const weeklyBudgetInr = round2(plan.dailyBudgetInr * 7);
  const weeklyEstimatedCostInr = round2(dailyEstimatedCostInr * 7);
  const dailyRemainingInr = round2(plan.dailyBudgetInr - dailyEstimatedCostInr);
  const weeklyRemainingInr = round2(weeklyBudgetInr - weeklyEstimatedCostInr);

  return {
    meals,
    totalCaloriesKcal,
    totalProteinG,
    totalCarbsG,
    totalFatG,
    budget: {
      dailyBudgetInr: round2(plan.dailyBudgetInr),
      weeklyBudgetInr,
      dailyEstimatedCostInr,
      weeklyEstimatedCostInr,
      dailyRemainingInr,
      weeklyRemainingInr,
      isWithinBudget: dailyEstimatedCostInr <= plan.dailyBudgetInr,
    },
  };
}

export function isFoodCompatible(
  food: FoodItem,
  preference: DietaryPreference,
  restrictions: DietaryRestriction[]
): boolean {
  if (!food.suitableFor.includes(preference)) return false;
  return restrictions.every((r) => food.restrictionFlags.includes(r));
}

export function getValidSubstitutions(
  food: FoodItem,
  preference: DietaryPreference,
  restrictions: DietaryRestriction[]
): FoodItem[] {
  const results: FoodItem[] = [];
  for (const subId of food.substitutes) {
    const sub = getFoodById(subId);
    if (!sub) continue;
    if (isFoodCompatible(sub, preference, restrictions)) {
      results.push(sub);
    }
  }
  return results;
}
