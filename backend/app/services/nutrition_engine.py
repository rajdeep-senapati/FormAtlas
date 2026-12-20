from dataclasses import dataclass

try:
    from ortools.linear_solver import pywraplp
    HAS_ORTOOLS = True
except ImportError:
    HAS_ORTOOLS = False


@dataclass(frozen=True)
class FoodSpec:
    id: str
    name: str
    category: str
    calories_per_100g: float
    protein_per_100g: float
    carbs_per_100g: float
    fat_per_100g: float
    price_per_100g_inr: float
    price_status: str  # "estimated" | "verified"
    region: str
    source: str
    last_verified_at: str
    suitable_for: tuple[str, ...]
    restriction_flags: tuple[str, ...]
    max_grams_per_day: float


FOOD_CATALOG: tuple[FoodSpec, ...] = (
    FoodSpec("rolled-oats", "Rolled Oats", "carbohydrate", 379, 13.2, 67.7, 6.5, 18, "estimated", "IN-Retail-Avg", "BigBasket / Indian Retail Est. (2025-26)", "2026-12-19", ("omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"), ("dairy-free", "nut-free", "egg-free"), 120),
    FoodSpec("brown-rice-cooked", "Cooked Brown Rice", "carbohydrate", 112, 2.3, 23.5, 0.8, 4, "estimated", "IN-Retail-Avg", "Indian Retail Avg (~₹95/kg dry, cooked)", "2026-12-19", ("omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"), ("dairy-free", "gluten-free", "nut-free", "egg-free"), 350),
    FoodSpec("roti-wheat", "Whole Wheat Chapati", "carbohydrate", 297, 9.6, 56.0, 3.7, 5, "estimated", "IN-Retail-Avg", "Indian Retail Atta Est. (2025-26)", "2026-12-19", ("omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"), ("dairy-free", "nut-free", "egg-free"), 240),
    FoodSpec("dal-cooked", "Cooked Moong / Toor Dal", "protein", 116, 7.6, 20.0, 0.5, 4.5, "estimated", "IN-Retail-Avg", "Consumer Affairs (~₹120/kg dry, cooked)", "2026-12-19", ("omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"), ("dairy-free", "gluten-free", "nut-free", "egg-free"), 350),
    FoodSpec("soya-chunks-dry", "Soya Chunks (Dry)", "protein", 345, 52.0, 33.0, 0.5, 15, "estimated", "IN-Retail-Avg", "Indian Retail (~₹140-160/kg)", "2026-12-19", ("omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"), ("dairy-free", "gluten-free", "nut-free", "egg-free"), 80),
    FoodSpec("paneer-low-fat", "Fresh / Packaged Paneer", "protein", 180, 20.0, 4.0, 9.0, 42, "estimated", "IN-Retail-Avg", "Indian Retail (~₹350-500/kg)", "2026-12-19", ("omnivore", "vegetarian", "eggetarian", "pescatarian"), ("gluten-free", "nut-free", "egg-free"), 200),
    FoodSpec("greek-yogurt-0", "Thick Curd / Greek Yogurt", "protein", 59, 10.2, 3.6, 0.4, 28, "estimated", "IN-Retail-Avg", "Indian Retail Est. (2025-26)", "2026-12-19", ("omnivore", "vegetarian", "eggetarian", "pescatarian"), ("gluten-free", "nut-free", "egg-free"), 300),
    FoodSpec("whole-eggs", "Whole Eggs (Boiled)", "protein", 155, 12.6, 1.1, 10.6, 14, "estimated", "IN-Retail-Avg", "NECC / Retail (~₹75-90/dozen)", "2026-12-19", ("omnivore", "eggetarian", "pescatarian"), ("dairy-free", "gluten-free", "nut-free"), 200),
    FoodSpec("chicken-breast-cooked", "Boneless Chicken Breast", "protein", 165, 31.0, 0.0, 3.6, 45, "estimated", "IN-Retail-Avg", "Indian Retail (~₹350-600/kg)", "2026-12-19", ("omnivore",), ("dairy-free", "gluten-free", "nut-free", "egg-free"), 300),
    FoodSpec("fish-rohu-cooked", "Rohu / White Fish", "protein", 145, 22.0, 0.0, 5.5, 38, "estimated", "IN-Retail-Avg", "Indian Retail Est. (2025-26)", "2026-12-19", ("omnivore", "pescatarian"), ("dairy-free", "gluten-free", "nut-free", "egg-free"), 250),
    FoodSpec("tofu-firm", "Extra-Firm Tofu", "protein", 144, 15.8, 3.5, 8.7, 32, "estimated", "IN-Retail-Avg", "Indian Retail Est. (2025-26)", "2026-12-19", ("omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"), ("dairy-free", "gluten-free", "nut-free", "egg-free"), 250),
    FoodSpec("banana-raw", "Banana", "produce", 89, 1.1, 22.8, 0.3, 5, "estimated", "IN-Retail-Avg", "Local Mandi / Retail (~₹35-60/kg)", "2026-12-19", ("omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"), ("dairy-free", "gluten-free", "nut-free", "egg-free"), 200),
    FoodSpec("broccoli-steamed", "Seasonal Greens / Broccoli", "produce", 35, 2.4, 7.2, 0.4, 16, "estimated", "IN-Retail-Avg", "Indian Retail Est. (2025-26)", "2026-12-19", ("omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"), ("dairy-free", "gluten-free", "nut-free", "egg-free"), 250),
    FoodSpec("peanuts-roasted", "Peanuts (Groundnuts)", "fat", 585, 24.0, 21.0, 49.0, 12, "estimated", "IN-Retail-Avg", "Indian Retail (~₹80-120/kg)", "2026-12-19", ("omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"), ("dairy-free", "gluten-free", "egg-free"), 45),
    FoodSpec("olive-oil", "Cooking Oil (Mustard / Olive)", "fat", 884, 0.0, 0.0, 100.0, 22, "estimated", "IN-Retail-Avg", "Indian Retail Est. (2025-26)", "2026-12-19", ("omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"), ("dairy-free", "gluten-free", "nut-free", "egg-free"), 25),
)


def calculate_targets(
    age: int,
    height_cm: float,
    weight_kg: float,
    training_days_per_week: int,
    fitness_goal: str,
) -> tuple[int, float]:
    """
    Deterministic calorie & protein targets (explicit units: kcal/day, g/day).
    Uses a simplified, sex-neutral estimated baseline derived from body-weight,
    height, and age terms (without the sex-specific Mifflin-St Jeor constant).
    These are general fitness estimates, not medical measurements.
    """
    bmr = 10.0 * weight_kg + 6.25 * height_cm - 5.0 * age
    activity_factor = 1.375 if training_days_per_week <= 3 else 1.55
    tdee = bmr * activity_factor

    adjustments = {
        "fat-loss": -350.0,
        "hypertrophy": 200.0,
        "strength": 150.0,
        "recomposition": 0.0,
        "general-fitness": 0.0,
        "stamina": 100.0,
    }
    calorie_target = max(1400, round(tdee + adjustments.get(fitness_goal, 0.0)))

    protein_multiplier = 1.8 if fitness_goal in ("hypertrophy", "fat-loss", "recomposition", "strength") else 1.5
    protein_target = round(weight_kg * protein_multiplier, 1)
    return calorie_target, protein_target


def optimise_nutrition_plan(
    age: int,
    height_cm: float,
    weight_kg: float,
    training_days_per_week: int,
    fitness_goal: str,
    dietary_preference: str,
    dietary_restrictions: list[str],
    food_dislikes: list[str],
    daily_budget_inr: float,
    food_likes: list[str] | None = None,
    excluded_food_ids: list[str] | None = None,
    applied_constraint_notes: list[str] | None = None,
) -> dict:
    """
    Deterministic nutrition optimiser powered by Google OR-Tools (GLOP LP solver).
    Never uses an LLM for calories, protein, portions, or budget calculations.
    """
    calorie_target, protein_target = calculate_targets(
        age, height_cm, weight_kg, training_days_per_week, fitness_goal
    )

    restrictions = set(r.lower().strip() for r in dietary_restrictions if r.strip())
    dislikes = [d.lower().strip() for d in food_dislikes if d.strip()]
    excluded_ids = set(excluded_food_ids or [])

    # Normalize common allergy/intolerance aliases that might appear in free-text lists
    for item in dislikes:
        if "lactose" in item or "dairy" in item or "milk" in item:
            restrictions.add("dairy-free")
        if "gluten" in item or "celiac" in item:
            restrictions.add("gluten-free")
        if "nut" in item or "peanut" in item:
            restrictions.add("nut-free")
        if "egg" in item:
            restrictions.add("egg-free")
        if "soy" in item or "soya" in item:
            excluded_ids.update(("soya-chunks-dry", "tofu-firm"))

    sorted_restrictions = sorted(restrictions)

    eligible: list[FoodSpec] = []
    rejected_trace: list[dict] = []

    for food in FOOD_CATALOG:
        if dietary_preference not in food.suitable_for:
            rejected_trace.append(
                {"food_id": food.id, "reason": f"Not suitable for '{dietary_preference}'"}
            )
            continue
        missing_flags = [r for r in sorted_restrictions if r not in food.restriction_flags]
        if missing_flags:
            rejected_trace.append(
                {"food_id": food.id, "reason": f"Violates restriction: {', '.join(missing_flags)}"}
            )
            continue
        if food.id in excluded_ids:
            rejected_trace.append(
                {"food_id": food.id, "reason": "Excluded by user natural-language constraint"}
            )
            continue
        if any(
            d and (d in food.name.lower() or d in food.id.lower())
            for d in dislikes
        ):
            rejected_trace.append(
                {"food_id": food.id, "reason": "Excluded by user food dislike"}
            )
            continue
        eligible.append(food)

    if not eligible:
        raise ValueError(
            "No eligible foods remain after applying all dietary restrictions and exclusions. "
            "Please review your diet notes or restrictions."
        )

    if not HAS_ORTOOLS:
        raise RuntimeError(
            "Google OR-Tools (ortools) is required for nutrition optimisation but is not installed."
        )

    solver = pywraplp.Solver.CreateSolver("GLOP")
    if solver is None:
        raise RuntimeError("Failed to initialize Google OR-Tools GLOP solver.")

    # Decision variables: units of 100g per food item
    x = {
        f.id: solver.NumVar(0.0, f.max_grams_per_day / 100.0, f.id)
        for f in eligible
    }

    # Soft slack variables to guarantee honest reporting even when a budget is tight
    budget_over_slack = solver.NumVar(0.0, solver.infinity(), "budget_over_slack")
    cal_under_slack = solver.NumVar(0.0, solver.infinity(), "cal_under_slack")
    prot_under_slack = solver.NumVar(0.0, solver.infinity(), "prot_under_slack")

    # Constraints
    total_cal = solver.Sum(x[f.id] * f.calories_per_100g for f in eligible)
    total_prot = solver.Sum(x[f.id] * f.protein_per_100g for f in eligible)
    total_cost = solver.Sum(x[f.id] * f.price_per_100g_inr for f in eligible)

    solver.Add(total_cal + cal_under_slack >= calorie_target * 0.94)
    solver.Add(total_cal <= calorie_target * 1.05)
    solver.Add(total_prot + prot_under_slack >= protein_target * 0.95)
    solver.Add(total_cost - budget_over_slack <= daily_budget_inr)

    # Objective: minimize daily cost + heavy penalty on unmet targets / budget overshoot
    # Slight preference discount for user-liked foods
    likes = [l.lower().strip() for l in (food_likes or [])]
    objective = solver.Objective()
    for f in eligible:
        is_liked = any(l and l in f.name.lower() for l in likes)
        coeff = max(1.0, f.price_per_100g_inr * (0.85 if is_liked else 1.0))
        objective.SetCoefficient(x[f.id], coeff)
    objective.SetCoefficient(budget_over_slack, 50.0)
    objective.SetCoefficient(cal_under_slack, 5.0)
    objective.SetCoefficient(prot_under_slack, 25.0)
    objective.SetMinimization()

    status_code = solver.Solve()
    status_name = (
        "OPTIMAL"
        if status_code == pywraplp.Solver.OPTIMAL
        else "FEASIBLE"
        if status_code == pywraplp.Solver.FEASIBLE
        else "INFEASIBLE"
    )

    selected_items: list[dict] = []
    tot_cal = 0.0
    tot_prot = 0.0
    tot_carbs = 0.0
    tot_fat = 0.0
    tot_cost = 0.0

    for f in eligible:
        units = x[f.id].solution_value()
        grams = round(units * 100.0)
        if grams < 10:
            continue
        factor = grams / 100.0
        item_cal = round(f.calories_per_100g * factor)
        item_prot = round(f.protein_per_100g * factor, 1)
        item_carbs = round(f.carbs_per_100g * factor, 1)
        item_fat = round(f.fat_per_100g * factor, 1)
        item_cost = round(f.price_per_100g_inr * factor, 2)

        tot_cal += item_cal
        tot_prot += item_prot
        tot_carbs += item_carbs
        tot_fat += item_fat
        tot_cost += item_cost

        selected_items.append(
            {
                "food_id": f.id,
                "name": f.name,
                "category": f.category,
                "grams": grams,
                "calories_kcal": item_cal,
                "protein_g": item_prot,
                "carbs_g": item_carbs,
                "fat_g": item_fat,
                "estimated_cost_inr": item_cost,
                "price_status": f.price_status,
                "source": f.source,
                "last_verified_at": f.last_verified_at,
            }
        )

    tot_cost = round(tot_cost, 2)
    weekly_cost = round(tot_cost * 7.0, 2)
    is_within_budget = tot_cost <= daily_budget_inr

    # Distribute deterministically across 4 daily meal slots
    meal_buckets = [
        {"name": "Breakfast", "timing": "07:30 AM", "items": []},
        {"name": "Lunch", "timing": "12:45 PM", "items": []},
        {"name": "Afternoon Snack", "timing": "04:15 PM", "items": []},
        {"name": "Dinner", "timing": "07:45 PM", "items": []},
    ]
    for idx, item in enumerate(selected_items):
        meal_buckets[idx % len(meal_buckets)]["items"].append(item)

    meals = []
    for bucket in meal_buckets:
        if not bucket["items"]:
            continue
        meals.append(
            {
                "name": bucket["name"],
                "timing": bucket["timing"],
                "items": bucket["items"],
                "total_calories_kcal": sum(i["calories_kcal"] for i in bucket["items"]),
                "total_protein_g": round(sum(i["protein_g"] for i in bucket["items"]), 1),
                "total_cost_inr": round(sum(i["estimated_cost_inr"] for i in bucket["items"]), 2),
            }
        )

    plan = {
        "plan_name": f"FormAtlas {dietary_preference.title()} Optimised Plan",
        "daily_calorie_target": calorie_target,
        "daily_protein_target": protein_target,
        "daily_budget_inr": round(daily_budget_inr, 2),
        "daily_estimated_cost_inr": tot_cost,
        "weekly_estimated_cost_inr": weekly_cost,
        "is_within_budget": is_within_budget,
        "planned_calories_kcal": round(tot_cal),
        "planned_protein_g": round(tot_prot, 1),
        "planned_carbs_g": round(tot_carbs, 1),
        "planned_fat_g": round(tot_fat, 1),
        "solver_used": "Google OR-Tools GLOP",
        "dietary_preference": dietary_preference,
        "restrictions": sorted_restrictions,
        "applied_constraints": list(applied_constraint_notes or []),
        "meals": meals,
    }

    trace = {
        "solver_used": "Google OR-Tools GLOP",
        "solver_status": status_name,
        "calorie_target_kcal": calorie_target,
        "protein_target_g": protein_target,
        "daily_budget_inr": round(daily_budget_inr, 2),
        "achieved_cost_inr": tot_cost,
        "budget_satisfied": is_within_budget,
        "restrictions_applied": sorted_restrictions,
        "excluded_food_ids": sorted(excluded_ids),
        "applied_constraints": list(applied_constraint_notes or []),
        "selected_count": len(selected_items),
        "rejected": rejected_trace,
    }

    return {"plan": plan, "trace": trace}
