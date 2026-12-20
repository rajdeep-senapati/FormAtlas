from supabase import Client


def fetch_user_context(db: Client, user_id: str, question: str) -> str:
    """
    Retrieves only relevant context for the authenticated user_id from Supabase.
    Never falls back to sample dashboard data. If records do not exist,
    explicitly states that the record is unavailable.
    """
    lower = question.lower()
    sections: list[str] = []

    needs_workout = any(
        kw in lower
        for kw in ("workout", "exercise", "set", "rep", "rest", "muscle", "split", "routine", "plan")
    )
    needs_nutrition = any(
        kw in lower
        for kw in ("nutrition", "meal", "calorie", "protein", "budget", "food", "diet", "swap", "plan")
    )
    needs_progress = any(
        kw in lower
        for kw in ("progress", "weight", "bmi", "trend", "consistency", "history", "log")
    )

    if not (needs_workout or needs_nutrition or needs_progress):
        needs_workout = True

    if needs_workout:
        try:
            ob_res = (
                db.table("onboarding_responses")
                .select("fitness_goal, experience_level, training_days_per_week, session_duration_min, training_location, available_equipment, physical_limitations, equipment_details, dietary_restrictions")
                .eq("user_id", user_id)
                .limit(1)
                .execute()
            )
            if ob_res.data:
                sections.append(f"Onboarding Profile: {ob_res.data[0]}")
            res = (
                db.table("workout_plans")
                .select("id, name, goal, split, weekly_frequency, session_duration_min, status")
                .eq("user_id", user_id)
                .eq("status", "active")
                .limit(1)
                .execute()
            )
            if res.data:
                plan = res.data[0]
                sections.append(f"Workout Plan: {plan}")
                ex_res = (
                    db.table("workout_plan_exercises")
                    .select("day_label, workout_name, exercise_id, sets, rep_range, rest_seconds")
                    .eq("plan_id", plan["id"])
                    .eq("user_id", user_id)
                    .limit(20)
                    .execute()
                )
                if ex_res.data:
                    sections.append(f"Planned Exercises: {ex_res.data}")
            else:
                sections.append("Workout Plan: No assigned workout plan found for this user.")
        except Exception:
            sections.append("Workout Plan: Unavailable in database.")

    if needs_nutrition:
        try:
            res = (
                db.table("nutrition_plans")
                .select("plan_name, daily_calorie_target, daily_protein_target, daily_budget_inr, dietary_preference, restrictions")
                .eq("user_id", user_id)
                .limit(1)
                .execute()
            )
            if res.data:
                sections.append(f"Nutrition Plan: {res.data[0]}")
            else:
                sections.append("Nutrition Plan: No assigned nutrition plan found for this user.")
        except Exception:
            sections.append("Nutrition Plan: Unavailable in database.")

    if needs_progress:
        try:
            bm_res = (
                db.table("body_measurements")
                .select("date_iso, weight_kg, waist_cm")
                .eq("user_id", user_id)
                .order("date_iso", desc=True)
                .limit(5)
                .execute()
            )
            ws_res = (
                db.table("workout_sessions")
                .select("date_iso, workout_name, duration_min, top_lift_note")
                .eq("user_id", user_id)
                .order("date_iso", desc=True)
                .limit(5)
                .execute()
            )
            nl_res = (
                db.table("nutrition_logs")
                .select("date_iso, calories_kcal, protein_g, within_budget")
                .eq("user_id", user_id)
                .order("date_iso", desc=True)
                .limit(5)
                .execute()
            )
            if bm_res.data:
                sections.append(f"Recent Body Measurements: {bm_res.data}")
            if ws_res.data:
                sections.append(f"Recent Workout Sessions: {ws_res.data}")
            if nl_res.data:
                sections.append(f"Recent Nutrition Logs: {nl_res.data}")
            if not (bm_res.data or ws_res.data or nl_res.data):
                sections.append("Progress: No recorded measurements, workouts, or nutrition logs found for this user.")
        except Exception:
            sections.append("Progress: Unavailable in database.")

    return "\n".join(sections)
