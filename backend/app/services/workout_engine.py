from dataclasses import asdict, dataclass
from urllib.parse import quote_plus


@dataclass(frozen=True)
class ExerciseSpec:
    id: str
    name: str
    pattern: str
    primary_muscles: tuple[str, ...]
    secondary_muscles: tuple[str, ...]
    equipment: tuple[str, ...]
    difficulty: str
    joint_stress: tuple[str, ...]
    instructions: tuple[str, ...]
    form_cues: tuple[str, ...]
    evidence_level: str
    scientific_reference: str
    is_compound: bool


EXERCISE_CATALOG: tuple[ExerciseSpec, ...] = (
    ExerciseSpec(
        id="push-up",
        name="Push-Up",
        pattern="horizontal-push",
        primary_muscles=("chest",),
        secondary_muscles=("deltoids", "upper-arms"),
        equipment=("bodyweight",),
        difficulty="beginner",
        joint_stress=("wrist-heavy",),
        instructions=(
            "Place hands slightly wider than shoulder width with body in a straight line.",
            "Lower chest toward the floor with elbows at ~45 degrees, then press back up.",
        ),
        form_cues=("Brace core and glutes.", "Keep neck neutral."),
        evidence_level="strong",
        scientific_reference="ACSM Resistance Training Guidelines",
        is_compound=True,
    ),
    ExerciseSpec(
        id="incline-dumbbell-press",
        name="Incline Dumbbell Press",
        pattern="horizontal-push",
        primary_muscles=("chest",),
        secondary_muscles=("deltoids", "upper-arms"),
        equipment=("dumbbells", "bench"),
        difficulty="beginner",
        joint_stress=(),
        instructions=(
            "Set bench to ~30 degrees and press dumbbells upward in a controlled arc.",
            "Lower smoothly for 2-3 seconds until dumbbells reach chest level.",
        ),
        form_cues=("Keep shoulder blades gently retracted.", "Avoid flaring elbows to 90 degrees."),
        evidence_level="strong",
        scientific_reference="Rodríguez-Ridao et al., IJERPH 2020",
        is_compound=True,
    ),
    ExerciseSpec(
        id="dumbbell-floor-press",
        name="Dumbbell Floor Press",
        pattern="horizontal-push",
        primary_muscles=("chest",),
        secondary_muscles=("upper-arms", "deltoids"),
        equipment=("dumbbells",),
        difficulty="beginner",
        joint_stress=(),
        instructions=(
            "Lie on your back with knees bent and elbows angled ~45 degrees from your torso.",
            "Lower dumbbells smoothly until triceps gently touch the floor, then press upward.",
        ),
        form_cues=("Neutral wrists stacked over elbows.", "Gentle pause at the floor."),
        evidence_level="strong",
        scientific_reference="ACSM Resistance Training Guidelines",
        is_compound=True,
    ),
    ExerciseSpec(
        id="wall-push-up",
        name="Wall Push-Up (Joint-Friendly)",
        pattern="horizontal-push",
        primary_muscles=("chest",),
        secondary_muscles=("deltoids", "upper-arms"),
        equipment=("bodyweight",),
        difficulty="beginner",
        joint_stress=(),
        instructions=(
            "Stand an arm's length from a wall with palms flat at chest height.",
            "Bend elbows slowly to bring chest close to the wall, then press back smoothly.",
        ),
        form_cues=("Keep wrists relaxed and neutral.", "Maintain a straight line head to heels."),
        evidence_level="general-guidance",
        scientific_reference="Low-load regression for wrist/shoulder comfort",
        is_compound=True,
    ),
    ExerciseSpec(
        id="backpack-row",
        name="Weighted Backpack Bent-Over Row",
        pattern="horizontal-pull",
        primary_muscles=("back",),
        secondary_muscles=("upper-arms", "deltoids"),
        equipment=("backpack",),
        difficulty="beginner",
        joint_stress=("lower-back-heavy",),
        instructions=(
            "Load a sturdy backpack safely, hinge hips back with a flat spine.",
            "Pull the pack toward your lower ribs and pause briefly at the top.",
        ),
        form_cues=("Keep spine neutral.", "Drive elbows back, not outward."),
        evidence_level="general-guidance",
        scientific_reference="General progressive-overload bodyweight/odd-object principle",
        is_compound=True,
    ),
    ExerciseSpec(
        id="dumbbell-row",
        name="Single-Arm Dumbbell Row",
        pattern="horizontal-pull",
        primary_muscles=("back",),
        secondary_muscles=("upper-arms", "deltoids"),
        equipment=("dumbbells",),
        difficulty="beginner",
        joint_stress=(),
        instructions=(
            "Support one hand on a stable surface, hinge torso forward, and row the dumbbell toward your hip.",
            "Lower under control until the shoulder blade fully stretches.",
        ),
        form_cues=("Minimize torso twisting.", "Pull elbow toward back pocket."),
        evidence_level="strong",
        scientific_reference="ACSM Resistance Training Guidelines",
        is_compound=True,
    ),
    ExerciseSpec(
        id="band-pull-apart",
        name="Resistance Band Row / Pull-Apart",
        pattern="horizontal-pull",
        primary_muscles=("back", "deltoids"),
        secondary_muscles=("trapezius",),
        equipment=("resistance-bands",),
        difficulty="beginner",
        joint_stress=(),
        instructions=(
            "Hold a resistance band at chest height with straight arms and pull outward until arms open wide.",
            "Return slowly under tension.",
        ),
        form_cues=("Keep ribs down.", "Squeeze shoulder blades together."),
        evidence_level="limited",
        scientific_reference="NSCA Essentials of Strength Training",
        is_compound=False,
    ),
    ExerciseSpec(
        id="pull-up",
        name="Pull-Up",
        pattern="vertical-pull",
        primary_muscles=("back",),
        secondary_muscles=("upper-arms", "forearms"),
        equipment=("pull-up-bar",),
        difficulty="intermediate",
        joint_stress=("shoulder-heavy", "elbow-heavy"),
        instructions=(
            "Grip the bar slightly wider than shoulder width and pull chest toward the bar.",
            "Lower under control to full elbow extension.",
        ),
        form_cues=("Initiate by depressing shoulder blades.", "Avoid kipping."),
        evidence_level="strong",
        scientific_reference="ACSM Resistance Training Guidelines",
        is_compound=True,
    ),
    ExerciseSpec(
        id="band-lat-pulldown",
        name="Resistance Band Kneeling/Seated Pulldown",
        pattern="vertical-pull",
        primary_muscles=("back",),
        secondary_muscles=("upper-arms",),
        equipment=("resistance-bands",),
        difficulty="beginner",
        joint_stress=(),
        instructions=(
            "Anchor a resistance band overhead and sit upright with chest tall.",
            "Pull elbows down toward your ribs and squeeze your lats for 1 second.",
        ),
        form_cues=("Avoid shrugging shoulders.", "Control the return upward."),
        evidence_level="general-guidance",
        scientific_reference="NSCA Essentials of Strength Training",
        is_compound=True,
    ),
    ExerciseSpec(
        id="bodyweight-squat",
        name="Bodyweight Tempo Squat",
        pattern="squat",
        primary_muscles=("quadriceps", "glutes"),
        secondary_muscles=("hamstrings", "abs"),
        equipment=("bodyweight",),
        difficulty="beginner",
        joint_stress=("knee-heavy", "ankle-heavy"),
        instructions=(
            "Stand shoulder-width apart and lower hips smoothly for 3 seconds.",
            "Drive through midfoot to return to standing.",
        ),
        form_cues=("Track knees over toes.", "Keep torso upright."),
        evidence_level="strong",
        scientific_reference="Schoenfeld et al., JSCR 2017",
        is_compound=True,
    ),
    ExerciseSpec(
        id="goblet-squat",
        name="Dumbbell Goblet Squat",
        pattern="squat",
        primary_muscles=("quadriceps", "glutes"),
        secondary_muscles=("abs",),
        equipment=("dumbbells",),
        difficulty="beginner",
        joint_stress=("knee-heavy", "ankle-heavy"),
        instructions=(
            "Hold a dumbbell vertically against your chest and squat until thighs are parallel to the floor.",
            "Stand smoothly while keeping the weight close to your body.",
        ),
        form_cues=("Maintain tripod foot contact.", "Brace before descending."),
        evidence_level="strong",
        scientific_reference="ACSM Resistance Training Guidelines",
        is_compound=True,
    ),
    ExerciseSpec(
        id="seated-leg-extension-isometric",
        name="Seated Quad Squeeze / Isometric Extension",
        pattern="squat",
        primary_muscles=("quadriceps",),
        secondary_muscles=(),
        equipment=("bodyweight",),
        difficulty="beginner",
        joint_stress=(),
        instructions=(
            "Sit upright on a sturdy chair and extend one knee straight without putting weight on your ankle.",
            "Squeeze the front thigh hard for 5 seconds, lower slowly, and repeat per leg.",
        ),
        form_cues=("Zero ankle pressure required.", "Keep torso steady and breathing smooth."),
        evidence_level="general-guidance",
        scientific_reference="Rehab-informed isometric quadriceps strengthening",
        is_compound=False,
    ),
    ExerciseSpec(
        id="glute-bridge",
        name="Single-Leg or Double-Leg Glute Bridge",
        pattern="hinge",
        primary_muscles=("glutes", "hamstrings"),
        secondary_muscles=("abs",),
        equipment=("bodyweight",),
        difficulty="beginner",
        joint_stress=(),
        instructions=(
            "Lie on your back with knees bent, feet flat, and drive hips upward until shoulders, hips, and knees align.",
            "Pause for 1 second and lower slowly.",
        ),
        form_cues=("Avoid hyperextending the lower back.", "Squeeze glutes at the top."),
        evidence_level="strong",
        scientific_reference="Contreras et al., JAB 2015",
        is_compound=True,
    ),
    ExerciseSpec(
        id="dumbbell-rdl",
        name="Dumbbell Romanian Deadlift",
        pattern="hinge",
        primary_muscles=("hamstrings", "glutes"),
        secondary_muscles=("back", "forearms"),
        equipment=("dumbbells",),
        difficulty="intermediate",
        joint_stress=("lower-back-heavy", "hip-heavy"),
        instructions=(
            "Keep dumbbells close to your thighs and hinge hips back with a slight knee bend.",
            "Stop when you feel a firm hamstring stretch, then drive hips forward.",
        ),
        form_cues=("Maintain a flat spine.", "Think hips back, not torso down."),
        evidence_level="strong",
        scientific_reference="Schoenfeld et al., Sports Med 2016",
        is_compound=True,
    ),
    ExerciseSpec(
        id="reverse-lunge",
        name="Reverse Lunge",
        pattern="lunge",
        primary_muscles=("quadriceps", "glutes"),
        secondary_muscles=("hamstrings",),
        equipment=("bodyweight",),
        difficulty="beginner",
        joint_stress=("knee-heavy", "ankle-heavy"),
        instructions=(
            "Step back with one foot and lower the back knee gently toward the floor.",
            "Drive through the front heel to return to standing.",
        ),
        form_cues=("Keep front shin nearly vertical.", "Stay tall through the torso."),
        evidence_level="strong",
        scientific_reference="NSCA Essentials of Strength Training",
        is_compound=True,
    ),
    ExerciseSpec(
        id="side-lying-leg-raise",
        name="Side-Lying Straight Leg Raise",
        pattern="lunge",
        primary_muscles=("glutes",),
        secondary_muscles=("abs",),
        equipment=("bodyweight",),
        difficulty="beginner",
        joint_stress=(),
        instructions=(
            "Lie on your side with hips stacked and top leg straight.",
            "Lift the top leg upward smoothly without rolling hips back, then lower slowly.",
        ),
        form_cues=("Lead slightly with the heel.", "No ankle or knee load."),
        evidence_level="strong",
        scientific_reference="ACSM Lower-Limb Joint-Sparing Guidance",
        is_compound=False,
    ),
    ExerciseSpec(
        id="clam-shell",
        name="Side-Lying Clamshell",
        pattern="hinge",
        primary_muscles=("glutes",),
        secondary_muscles=("hip-flexors",),
        equipment=("bodyweight",),
        difficulty="beginner",
        joint_stress=(),
        instructions=(
            "Lie on your side with knees bent at ~90 degrees and heels together.",
            "Rotate the top knee upward while keeping hips stacked, pause, and lower slowly.",
        ),
        form_cues=("Keep lower back neutral.", "Zero ankle or knee compression."),
        evidence_level="general-guidance",
        scientific_reference="Gluteal activation rehabilitation protocol",
        is_compound=False,
    ),
    ExerciseSpec(
        id="bird-dog",
        name="Bird-Dog Core Stability",
        pattern="core",
        primary_muscles=("abs", "back"),
        secondary_muscles=("glutes",),
        equipment=("bodyweight",),
        difficulty="beginner",
        joint_stress=(),
        instructions=(
            "Start on hands and knees with a flat spine (or cushion knees if needed).",
            "Extend opposite arm and leg straight out, hold for 2 seconds, and return under control.",
        ),
        form_cues=("Avoid sagging the lower back.", "Keep hips level."),
        evidence_level="strong",
        scientific_reference="McGill Core Stability Principles",
        is_compound=False,
    ),
    ExerciseSpec(
        id="dead-bug",
        name="Dead Bug Core Control",
        pattern="core",
        primary_muscles=("abs",),
        secondary_muscles=("hip-flexors",),
        equipment=("bodyweight",),
        difficulty="beginner",
        joint_stress=(),
        instructions=(
            "Lie supine with arms vertical and knees at 90 degrees. Extend opposite arm and leg slowly.",
            "Return to center while keeping the lower back gently pressed against the floor.",
        ),
        form_cues=("Exhale as limbs extend.", "Zero lower-back arching."),
        evidence_level="strong",
        scientific_reference="McGill Core Stability Principles",
        is_compound=False,
    ),
    ExerciseSpec(
        id="plank-hold",
        name="Forearm Plank",
        pattern="core",
        primary_muscles=("abs",),
        secondary_muscles=("deltoids", "glutes"),
        equipment=("bodyweight",),
        difficulty="beginner",
        joint_stress=(),
        instructions=(
            "Balance on forearms and toes with shoulders stacked over elbows.",
            "Hold a rigid straight line from head to heels for 30-45 seconds.",
        ),
        form_cues=("Squeeze glutes.", "Keep chin tucked slightly."),
        evidence_level="strong",
        scientific_reference="ACSM Resistance Training Guidelines",
        is_compound=False,
    ),
    ExerciseSpec(
        id="inverted-row",
        name="Table / Bar Inverted Row",
        pattern="horizontal-pull",
        primary_muscles=("back",),
        secondary_muscles=("upper-arms", "abs"),
        equipment=("bodyweight",),
        difficulty="beginner",
        joint_stress=(),
        instructions=(
            "Set beneath a sturdy bar or edge, keep your body rigid, and pull your chest upward.",
            "Lower smoothly under control.",
        ),
        form_cues=("Keep hips aligned with torso.", "Pause briefly at the top."),
        evidence_level="general-guidance",
        scientific_reference="Bodyweight horizontal-pull progression",
        is_compound=True,
    ),
    ExerciseSpec(
        id="pike-push-up",
        name="Pike Push-Up",
        pattern="vertical-push",
        primary_muscles=("deltoids",),
        secondary_muscles=("upper-arms", "chest"),
        equipment=("bodyweight",),
        difficulty="intermediate",
        joint_stress=("shoulder-heavy", "wrist-heavy"),
        instructions=(
            "Start in an inverted V shape with hips high and lower the crown of your head forward of your hands.",
            "Press back strongly to the starting pike position.",
        ),
        form_cues=("Keep core tight.", "Elbows angled slightly inward."),
        evidence_level="general-guidance",
        scientific_reference="Bodyweight vertical-push progression",
        is_compound=True,
    ),
    ExerciseSpec(
        id="seated-dumbbell-shoulder-press",
        name="Seated Dumbbell Shoulder Press",
        pattern="vertical-push",
        primary_muscles=("deltoids",),
        secondary_muscles=("upper-arms",),
        equipment=("dumbbells",),
        difficulty="beginner",
        joint_stress=("shoulder-heavy",),
        instructions=(
            "Sit tall with dumbbells at shoulder height and elbows angled slightly forward.",
            "Press overhead without flaring ribs, then lower slowly.",
        ),
        form_cues=("Keep wrists neutral.", "Stop overhead without shrugging."),
        evidence_level="strong",
        scientific_reference="ACSM Resistance Training Guidelines",
        is_compound=True,
    ),
    ExerciseSpec(
        id="scapular-wall-slide",
        name="Scapular Wall Slide",
        pattern="vertical-push",
        primary_muscles=("deltoids", "trapezius"),
        secondary_muscles=("back",),
        equipment=("bodyweight",),
        difficulty="beginner",
        joint_stress=(),
        instructions=(
            "Stand with upper back against a wall, forearms flat against it in a goalpost shape.",
            "Slide arms slowly upward and back down while keeping ribs tucked.",
        ),
        form_cues=("Pain-free range only.", "Gentle shoulder-blade engagement."),
        evidence_level="general-guidance",
        scientific_reference="Scapulothoracic mobility & control guidance",
        is_compound=False,
    ),
    ExerciseSpec(
        id="gym-lat-pulldown",
        name="Cable Lat Pulldown",
        pattern="vertical-pull",
        primary_muscles=("back",),
        secondary_muscles=("upper-arms",),
        equipment=("gym-equipment",),
        difficulty="beginner",
        joint_stress=(),
        instructions=(
            "Grip the bar slightly wider than shoulder width and pull smoothly to the upper chest.",
            "Control the return until elbows are fully extended.",
        ),
        form_cues=("Keep chest lifted.", "Avoid leaning excessively backward."),
        evidence_level="strong",
        scientific_reference="ACSM Resistance Training Guidelines",
        is_compound=True,
    ),
    ExerciseSpec(
        id="gym-leg-press",
        name="Leg Press Machine",
        pattern="squat",
        primary_muscles=("quadriceps", "glutes"),
        secondary_muscles=("hamstrings",),
        equipment=("gym-equipment",),
        difficulty="beginner",
        joint_stress=("knee-heavy",),
        instructions=(
            "Position feet shoulder-width on the sled and lower until knees bend to ~90 degrees.",
            "Press through midfoot without locking knees sharply.",
        ),
        form_cues=("Keep hips firmly against the pad.", "Control the eccentric."),
        evidence_level="strong",
        scientific_reference="ACSM Resistance Training Guidelines",
        is_compound=True,
    ),
)

DAY_NAMES = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")
DAY_SLOTS_BY_FREQ = {
    2: (0, 3),
    3: (0, 2, 4),
    4: (0, 1, 3, 4),
    5: (0, 1, 2, 4, 5),
    6: (0, 1, 2, 3, 4, 5),
}

PRESCRIPTION_BY_GOAL = {
    "hypertrophy": (3, "8-12", 75),
    "strength": (4, "4-6", 120),
    "fat-loss": (3, "12-15", 60),
    "general-fitness": (3, "10-12", 60),
    "stamina": (3, "15-20", 45),
    "recomposition": (3, "8-12", 75),
}


def generate_workout_plan(
    fitness_goal: str,
    experience_level: str,
    training_days_per_week: int,
    session_duration_min: int,
    available_equipment: list[str],
    physical_limitations: list[str],
    extra_limitation_tags: list[str] | None = None,
    excluded_exercise_ids: list[str] | None = None,
    applied_constraint_notes: list[str] | None = None,
) -> dict:
    """
    Deterministic, explainable workout plan generator.
    Strictly respects confirmed equipment, structured physical limitations,
    and natural-language parsed joint/exercise exclusions.
    Returns both the plan and a selection/rejection trace for Admin observability.
    """
    days = max(2, min(6, training_days_per_week))
    confirmed_equipment = set(e.lower().strip() for e in available_equipment)
    confirmed_equipment.add("bodyweight")  # Always available as safe baseline

    limitation_tags = set(extra_limitation_tags or [])
    excluded_ids = set(excluded_exercise_ids or [])
    for lim in physical_limitations:
        low = lim.lower()
        if "shoulder" in low:
            limitation_tags.add("shoulder-heavy")
        if "back" in low or "spine" in low or "lumbar" in low or "sciatica" in low:
            limitation_tags.add("lower-back-heavy")
        if "knee" in low or "acl" in low or "meniscus" in low:
            limitation_tags.add("knee-heavy")
        if "ankle" in low or "foot" in low or "achilles" in low:
            limitation_tags.add("ankle-heavy")
        if "wrist" in low or "carpal" in low:
            limitation_tags.add("wrist-heavy")
        if "elbow" in low or "tendon" in low:
            limitation_tags.add("elbow-heavy")
        if "hip" in low or "groin" in low:
            limitation_tags.add("hip-heavy")
        if "neck" in low or "cervical" in low:
            limitation_tags.add("neck-heavy")
        if "impact" in low or "jump" in low:
            limitation_tags.add("high-impact")

    allowed_difficulties = (
        {"beginner"}
        if experience_level == "beginner"
        else {"beginner", "intermediate", "advanced"}
    )

    eligible: list[ExerciseSpec] = []
    rejected_trace: list[dict] = []

    for ex in EXERCISE_CATALOG:
        if ex.id in excluded_ids:
            rejected_trace.append(
                {
                    "exercise_id": ex.id,
                    "reason": "Excluded directly by user natural-language constraint",
                }
            )
            continue

        missing_eq = [eq for eq in ex.equipment if eq not in confirmed_equipment]
        if missing_eq:
            rejected_trace.append(
                {
                    "exercise_id": ex.id,
                    "reason": f"Missing confirmed equipment: {', '.join(missing_eq)}",
                }
            )
            continue

        conflicts = [tag for tag in ex.joint_stress if tag in limitation_tags]
        if conflicts:
            rejected_trace.append(
                {
                    "exercise_id": ex.id,
                    "reason": f"Excluded due to physical limitation: {', '.join(conflicts)}",
                }
            )
            continue

        if ex.difficulty not in allowed_difficulties:
            rejected_trace.append(
                {
                    "exercise_id": ex.id,
                    "reason": f"Difficulty '{ex.difficulty}' above '{experience_level}' baseline",
                }
            )
            continue

        eligible.append(ex)

    split = "full-body" if days <= 3 else "upper-lower"
    split_label = "Full Body" if split == "full-body" else "Upper / Lower Split"
    active_indices = DAY_SLOTS_BY_FREQ.get(days, (0, 2, 4))
    sets, rep_range, rest_sec = PRESCRIPTION_BY_GOAL.get(
        fitness_goal, (3, "10-12", 60)
    )

    max_exercises = 4 if session_duration_min <= 35 else 5 if session_duration_min <= 55 else 6

    def pick_for_patterns(patterns: tuple[str, ...]) -> list[ExerciseSpec]:
        chosen: list[ExerciseSpec] = []
        used_ids: set[str] = set()
        for pat in patterns:
            match = next((e for e in eligible if e.pattern == pat and e.id not in used_ids), None)
            if match:
                chosen.append(match)
                used_ids.add(match.id)
        for e in eligible:
            if len(chosen) >= max_exercises:
                break
            if e.id not in used_ids and e.pattern in patterns:
                chosen.append(e)
                used_ids.add(e.id)
        return chosen[:max_exercises]

    schedule = []
    exercises_rows = []
    selected_trace = []

    for idx, day_name in enumerate(DAY_NAMES):
        if idx not in active_indices:
            schedule.append(
                {
                    "day_name": day_name,
                    "is_training_day": False,
                    "label": "Recovery",
                    "focus": "Active recovery & sleep",
                    "duration_min": 0,
                }
            )
            continue

        slot_pos = active_indices.index(idx)
        if split == "full-body":
            day_label = f"Full Body {chr(65 + slot_pos)}"
            day_patterns = ("horizontal-push", "horizontal-pull", "squat", "hinge", "core")
            focus = "Full-body compound strength"
        elif slot_pos % 2 == 0:
            day_label = f"Upper {slot_pos // 2 + 1}"
            day_patterns = ("horizontal-push", "horizontal-pull", "vertical-push", "vertical-pull", "core")
            focus = "Chest, back, shoulders & core"
        else:
            day_label = f"Lower {slot_pos // 2 + 1}"
            day_patterns = ("squat", "hinge", "lunge", "core")
            focus = "Quads, hamstrings, glutes & core"

        chosen = pick_for_patterns(day_patterns)
        schedule.append(
            {
                "day_name": day_name,
                "is_training_day": True,
                "label": day_label,
                "focus": focus,
                "duration_min": session_duration_min,
            }
        )

        for order_idx, ex in enumerate(chosen, start=1):
            reason = (
                f"Matched {ex.pattern} slot using confirmed equipment ({', '.join(ex.equipment)}) "
                f"for {fitness_goal} goal ({ex.evidence_level} evidence)."
            )
            video_search_url = (
                f"https://www.youtube.com/results?search_query="
                f"{quote_plus(ex.name + ' proper form tutorial')}"
            )
            exercises_rows.append(
                {
                    "day_label": day_name,
                    "workout_name": day_label,
                    "exercise_id": ex.id,
                    "exercise_name": ex.name,
                    "exercise_order": order_idx,
                    "sets": sets,
                    "rep_range": rep_range,
                    "rest_seconds": rest_sec,
                    "primary_muscles": list(ex.primary_muscles),
                    "secondary_muscles": list(ex.secondary_muscles),
                    "instructions": list(ex.instructions),
                    "form_cues": list(ex.form_cues),
                    "video_url": video_search_url,
                    "selection_reason": reason,
                    "evidence_level": ex.evidence_level,
                    "scientific_reference": ex.scientific_reference,
                }
            )
            selected_trace.append(
                {
                    "day": day_name,
                    "exercise_id": ex.id,
                    "reason": reason,
                }
            )

    plan = {
        "name": f"FormAtlas {split_label} — {fitness_goal.replace('-', ' ').title()}",
        "goal": fitness_goal,
        "split": split,
        "weekly_frequency": days,
        "session_duration_min": session_duration_min,
        "schedule": schedule,
        "exercises": exercises_rows,
        "applied_constraints": list(applied_constraint_notes or []),
    }

    trace = {
        "goal": fitness_goal,
        "experience_level": experience_level,
        "confirmed_equipment": sorted(confirmed_equipment),
        "limitation_tags": sorted(limitation_tags),
        "excluded_exercise_ids": sorted(excluded_ids),
        "applied_constraints": list(applied_constraint_notes or []),
        "eligible_count": len(eligible),
        "selected": selected_trace,
        "rejected": rejected_trace,
    }

    return {"plan": plan, "trace": trace}
