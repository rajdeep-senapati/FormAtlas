import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_DEMO_NUTRITION_PLAN,
  FOOD_DATABASE,
  getFoodById,
} from "@/data/foods";
import {
  computeNutritionPlan,
  getValidSubstitutions,
} from "@/lib/nutrition/nutritionMath";

test("food database entries have valid metadata and prices marked as estimated", () => {
  assert.ok(FOOD_DATABASE.length >= 12);
  for (const food of FOOD_DATABASE) {
    assert.ok(food.source.length > 0);
    assert.ok(food.lastVerifiedDate.length > 0);
    assert.equal(food.priceStatus, "estimated");
  }
});

test("computeNutritionPlan produces deterministic totals and budget summary", () => {
  const result = computeNutritionPlan(DEFAULT_DEMO_NUTRITION_PLAN);
  assert.equal(result.meals.length, DEFAULT_DEMO_NUTRITION_PLAN.meals.length);
  assert.ok(result.totalCaloriesKcal > 0);
  assert.ok(result.totalProteinG > 0);
  assert.equal(
    result.budget.weeklyBudgetInr,
    Math.round(DEFAULT_DEMO_NUTRITION_PLAN.dailyBudgetInr * 7 * 100) / 100
  );
  assert.equal(
    result.budget.isWithinBudget,
    result.budget.dailyEstimatedCostInr <=
      DEFAULT_DEMO_NUTRITION_PLAN.dailyBudgetInr
  );
});

test("getValidSubstitutions strictly respects dietary preference and restrictions", () => {
  const yogurt = getFoodById("greek-yogurt-0")!;
  const veganDairyFreeSubs = getValidSubstitutions(yogurt, "vegan", [
    "dairy-free",
  ]);
  assert.ok(veganDairyFreeSubs.length > 0);
  for (const sub of veganDairyFreeSubs) {
    assert.ok(sub.suitableFor.includes("vegan"));
    assert.ok(sub.restrictionFlags.includes("dairy-free"));
  }
});
