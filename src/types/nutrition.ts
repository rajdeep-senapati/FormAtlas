export type DietaryPreference =
  | "omnivore"
  | "vegetarian"
  | "vegan"
  | "eggetarian"
  | "pescatarian";

export type DietaryRestriction =
  | "dairy-free"
  | "gluten-free"
  | "nut-free"
  | "egg-free";

export type PriceStatus = "estimated" | "verified";

export type NutritionPlanStatus = "active" | "active-demo" | "pending-backend";

export type SubscriptionTier = "free" | "pro";

export interface FoodItem {
  id: string;
  name: string;
  category: "protein" | "carbohydrate" | "fat" | "produce" | "dairy-alt";
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  /** Regional price per 100g in INR (₹) */
  pricePer100gInr: number;
  priceStatus: PriceStatus;
  region: string;
  source: string;
  lastVerifiedDate: string;
  suitableFor: DietaryPreference[];
  restrictionFlags: DietaryRestriction[];
  substitutes: string[];
}

export interface PlannedFoodPortion {
  foodId: string;
  grams: number;
  portionLabel: string;
}

export interface PlannedMeal {
  id: string;
  name: string;
  timing: string;
  items: PlannedFoodPortion[];
}

export interface NutritionPlanProfile {
  isSampleDemo: boolean;
  planName: string;
  planStatus: NutritionPlanStatus;
  planDateIso: string;
  dietaryPreference: DietaryPreference;
  restrictions: DietaryRestriction[];
  locationLabel: string;
  dailyCalorieTargetKcal: number;
  dailyProteinTargetG: number;
  dailyBudgetInr: number;
  meals: PlannedMeal[];
}

export interface ComputedFoodItem {
  food: FoodItem;
  grams: number;
  portionLabel: string;
  caloriesKcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  estimatedCostInr: number;
}

export interface ComputedMeal {
  id: string;
  name: string;
  timing: string;
  items: ComputedFoodItem[];
  totalCaloriesKcal: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  totalCostInr: number;
}

export interface BudgetSummary {
  dailyBudgetInr: number;
  weeklyBudgetInr: number;
  dailyEstimatedCostInr: number;
  weeklyEstimatedCostInr: number;
  dailyRemainingInr: number;
  weeklyRemainingInr: number;
  isWithinBudget: boolean;
}

export interface NutritionEntitlementState {
  tier: SubscriptionTier;
  canRegeneratePlan: boolean;
  isBackendEnforced: boolean;
  statusNote: string;
}
