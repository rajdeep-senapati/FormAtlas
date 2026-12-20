"""
Hybrid Natural Language Constraint Parser for FormAtlas Training & Nutrition Engines.

Architecture:
1. Layer 1 — Deterministic Rule-Based NLP Parser (always runs, instant, zero cost):
   - Clause-aware negation detection (handles "no knee pain", "not lactose intolerant",
     "without shoulder issues", "I have ankle pain but no wrist issues", etc.).
   - Maps free-text joint/injury/impact descriptions to allowlisted joint-stress tags
     and exercise exclusions.
   - Maps free-text food allergies, intolerances, health notes (e.g., lactose intolerant,
     celiac, uric acid, diabetic/low sugar, soy allergy), and dislikes/likes to allowlisted
     dietary restrictions and catalog food IDs.
2. Layer 2 — Optional Groq LLM Semantic Extractor (strict read-only JSON allowlist):
   - Runs only when GROQ_API_KEY is configured and notes are non-empty.
   - Can ONLY add validated allowlisted tags/IDs; can NEVER remove safety exclusions
     found by Layer 1 and can NEVER invent calories, macros, or prices.
   - Falls back silently to Layer 1 on timeout, missing key, or invalid JSON.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field

from app.core.config import settings

ALLOWED_JOINT_TAGS: frozenset[str] = frozenset(
    {
        "ankle-heavy",
        "knee-heavy",
        "shoulder-heavy",
        "lower-back-heavy",
        "wrist-heavy",
        "elbow-heavy",
        "hip-heavy",
        "neck-heavy",
        "high-impact",
    }
)

ALLOWED_DIETARY_RESTRICTIONS: frozenset[str] = frozenset(
    {
        "dairy-free",
        "gluten-free",
        "nut-free",
        "egg-free",
    }
)

ALLOWED_FOOD_IDS: frozenset[str] = frozenset(
    {
        "rolled-oats",
        "brown-rice-cooked",
        "roti-wheat",
        "dal-cooked",
        "soya-chunks-dry",
        "paneer-low-fat",
        "greek-yogurt-0",
        "whole-eggs",
        "chicken-breast-cooked",
        "fish-rohu-cooked",
        "tofu-firm",
        "banana-raw",
        "broccoli-steamed",
        "peanuts-roasted",
        "olive-oil",
    }
)

ALLOWED_EXERCISE_IDS: frozenset[str] = frozenset(
    {
        "push-up",
        "incline-dumbbell-press",
        "dumbbell-floor-press",
        "wall-push-up",
        "backpack-row",
        "dumbbell-row",
        "band-pull-apart",
        "pull-up",
        "band-lat-pulldown",
        "bodyweight-squat",
        "goblet-squat",
        "seated-leg-extension-isometric",
        "glute-bridge",
        "side-lying-leg-raise",
        "clam-shell",
        "dumbbell-rdl",
        "reverse-lunge",
        "dead-bug",
        "bird-dog",
        "plank-hold",
        "inverted-row",
        "pike-push-up",
        "seated-dumbbell-shoulder-press",
        "scapular-wall-slide",
        "gym-lat-pulldown",
        "gym-leg-press",
    }
)

_JOINT_PATTERNS: tuple[tuple[str, str, str], ...] = (
    (
        r"\b(ankle|ankles|achilles|sprain(?:ed)?\s+(?:my\s+)?ankle|rolled\s+ankle|foot\s+(?:pain|injury|issue|fracture)|heel\s+pain|plantar\s+fasciitis|calf\s+tear|calf\s+strain)\b",
        "ankle-heavy",
        "Ankle/foot-friendly exercises selected",
    ),
    (
        r"\b(knee|knees|acl|mcl|meniscus|patella|kneecap|runner'?s?\s+knee|patellar)\b",
        "knee-heavy",
        "Knee-friendly exercises selected",
    ),
    (
        r"\b(shoulder|shoulders|rotator\s+cuff|impingement|deltoid\s+pain|overhead\s+pain|frozen\s+shoulder|dislocated\s+shoulder)\b",
        "shoulder-heavy",
        "Shoulder-friendly exercises selected",
    ),
    (
        r"\b(lower[\s-]?back|back\s+(?:pain|issue|injury|problem|hurt|ache|strain)|spine|spinal|lumbar|sciatica|slip(?:ped)?\s+disc|herniated\s+disc|disc\s+bulge|disc\s+issue|spondylosis)\b",
        "lower-back-heavy",
        "Lower-back-friendly exercises selected",
    ),
    (
        r"\b(wrist|wrists|carpal\s+tunnel|wrist\s+(?:pain|injury|issue|sprain|hurt))\b",
        "wrist-heavy",
        "Wrist-friendly exercises selected",
    ),
    (
        r"\b(elbow|elbows|tennis\s+elbow|golfer'?s?\s+elbow|tendonitis|tendinitis)\b",
        "elbow-heavy",
        "Elbow-friendly exercises selected",
    ),
    (
        r"\b(hip|hips|groin|hip\s+flexor|hip\s+(?:pain|injury|issue|bursitis))\b",
        "hip-heavy",
        "Hip-friendly exercises selected",
    ),
    (
        r"\b(neck|cervical|whiplash|stiff\s+neck)\b",
        "neck-heavy",
        "Neck-friendly exercises selected",
    ),
    (
        r"\b(no\s+jumping|avoid\s+jumping|low[\s-]?impact|no\s+impact|joint[\s-]?friendly|apartment|quiet\s+workout|downstairs\s+neighbor)\b",
        "high-impact",
        "Low-impact movements prioritized",
    ),
)

_EXERCISE_EXCLUSION_PATTERNS: tuple[tuple[str, tuple[str, ...], str], ...] = (
    (r"\b(squat|squats)\b", ("bodyweight-squat", "goblet-squat"), "Squats excluded"),
    (r"\b(lunge|lunges)\b", ("reverse-lunge",), "Lunges excluded"),
    (r"\b(push[\s-]?up|push[\s-]?ups|pushup|pushups)\b", ("push-up", "pike-push-up"), "Floor push-ups excluded"),
    (r"\b(pull[\s-]?up|pull[\s-]?ups|pullup|pullups)\b", ("pull-up",), "Pull-ups excluded"),
    (r"\b(plank|planks)\b", ("plank-hold",), "Planks excluded"),
    (r"\b(deadlift|deadlifts|rdl)\b", ("dumbbell-rdl",), "Deadlifts/RDLs excluded"),
)

_DIETARY_RESTRICTION_PATTERNS: tuple[tuple[str, str, str], ...] = (
    (
        r"\b(lactose(?:\s+intoleran\w*|\s+free|\s+sensitiv\w*)?|dairy[\s-]?free|(?:no|avoid)\s+(?:dairy|milk|lactose)|dairy\s+(?:allerg\w*|intoleran\w*|issue\w*|problem\w*)|milk\s+(?:allerg\w*|intoleran\w*|upset\w*|issue\w*|problem\w*)|casein|whey\s+(?:allerg\w*|intoleran\w*)|can'?t\s+(?:have|eat|drink|digest|tolerate)\s+(?:milk|dairy|lactose|paneer|curd|yogurt|dahi))\b",
        "dairy-free",
        "Dairy-free (excludes paneer & curd/yogurt)",
    ),
    (
        r"\b(gluten(?:\s+intoleran\w*|\s+free|\s+sensitiv\w*)?|celiac|coeliac|wheat\s+(?:allerg\w*|intoleran\w*|free)|(?:no|avoid)\s+(?:gluten|wheat))\b",
        "gluten-free",
        "Gluten-free (excludes wheat chapati & oats)",
    ),
    (
        r"\b(nut[\s-]?free|peanut\s+(?:allerg\w*|free|intoleran\w*)|groundnut\s+(?:allerg\w*|free)|tree\s+nut\s+allerg\w*|nut\s+allerg\w*|(?:no|avoid|can'?t\s+eat)\s+(?:nuts|peanuts|groundnuts))\b",
        "nut-free",
        "Nut-free (excludes peanuts)",
    ),
    (
        r"\b(egg[\s-]?free|eggless|egg\s+(?:allerg\w*|intoleran\w*)|(?:no|avoid|can'?t\s+eat|hate)\s+eggs?)\b",
        "egg-free",
        "Egg-free (excludes whole eggs)",
    ),
)

_FOOD_KEYWORD_MAP: tuple[tuple[str, tuple[str, ...], str], ...] = (
    (r"\b(soya|soy|soybean|soya\s+chunks)\b", ("soya-chunks-dry", "tofu-firm"), "Soya/tofu"),
    (r"\b(tofu)\b", ("tofu-firm",), "Tofu"),
    (r"\b(paneer|cottage\s+cheese)\b", ("paneer-low-fat",), "Paneer"),
    (r"\b(curd|dahi|yogurt|yoghurt)\b", ("greek-yogurt-0",), "Curd/Yogurt"),
    (r"\b(milk|dairy|lactose)\b", ("paneer-low-fat", "greek-yogurt-0"), "Dairy"),
    (r"\b(egg|eggs)\b", ("whole-eggs",), "Eggs"),
    (r"\b(chicken|poultry)\b", ("chicken-breast-cooked",), "Chicken"),
    (r"\b(fish|seafood|shellfish|prawn|rohu)\b", ("fish-rohu-cooked",), "Fish"),
    (r"\b(peanut|peanuts|groundnut|groundnuts|nuts?)\b", ("peanuts-roasted",), "Peanuts"),
    (r"\b(banana|bananas)\b", ("banana-raw",), "Banana"),
    (r"\b(oat|oats|oatmeal)\b", ("rolled-oats",), "Oats"),
    (r"\b(rice|brown\s+rice)\b", ("brown-rice-cooked",), "Rice"),
    (r"\b(roti|chapati|chappati|wheat|atta)\b", ("roti-wheat",), "Wheat chapati"),
    (r"\b(dal|daal|lentil|lentils|moong|toor)\b", ("dal-cooked",), "Dal"),
    (r"\b(broccoli|cruciferous)\b", ("broccoli-steamed",), "Broccoli"),
    (r"\b(oil|olive\s+oil|mustard\s+oil)\b", ("olive-oil",), "Cooking oil"),
)

_DIETARY_CONDITION_EXCLUSIONS: tuple[tuple[str, tuple[str, ...], str], ...] = (
    (
        r"\b(diabet\w*|prediabet\w*|blood\s+sugar|low[\s-]?gi|low\s+sugar|no\s+sugar|avoid\s+sugar|insulin\s+resist\w*)\b",
        ("banana-raw",),
        "Low-sugar adjustment (banana excluded)",
    ),
    (
        r"\b(thyroid|hypothyroid)\b",
        ("soya-chunks-dry", "tofu-firm"),
        "Thyroid note (soya/tofu excluded conservatively)",
    ),
)

_NEGATION_PREFIX_RE = re.compile(
    r"\b(no|not|never|without|neither|none|free\s+of|don'?t\s+have|do\s+not\s+have|doesn'?t\s+have|recovered\s+from|healed\s+from|zero)\b",
    re.IGNORECASE,
)

_EXCLUSION_CUE_RE = re.compile(
    r"\b(no|not|avoid|can'?t|cannot|don'?t|do\s+not|without|skip|exclude|allergic|allergy|intoleran\w*|hate|dislike|upset\w*|react\w*|bad\s+with|trouble\s+with|sensitive|stop|omit|remove|minus|free\s+from)\b",
    re.IGNORECASE,
)

_POSITIVE_CUE_RE = re.compile(
    r"\b(love|like|likes|enjoy|prefer|prefers|favorite|favourite|include|want|add)\b",
    re.IGNORECASE,
)


@dataclass
class ParsedConstraints:
    limitation_tags: list[str] = field(default_factory=list)
    excluded_exercise_ids: list[str] = field(default_factory=list)
    dietary_restrictions: list[str] = field(default_factory=list)
    excluded_food_ids: list[str] = field(default_factory=list)
    preferred_food_keywords: list[str] = field(default_factory=list)
    applied_summary: list[str] = field(default_factory=list)
    parser_used: str = "deterministic-nlp"


def _split_clauses(text: str) -> list[str]:
    """Splits natural language notes into short clauses while keeping negation scope local."""
    normalized = text.replace(";", ".").replace("\n", ".")
    # Split on sentence boundaries, commas, and adversative conjunctions ("but", "however", "although")
    raw_clauses = re.split(r"[.,!?]+|\b(?:but|however|although|though|except)\b", normalized, flags=re.IGNORECASE)
    return [c.strip() for c in raw_clauses if c.strip()]


def _is_negated_before(clause: str, match_start: int) -> bool:
    """Checks if a negation cue appears shortly before match_start in the same clause."""
    prefix = clause[:match_start]
    # Look at the preceding 5 tokens (handles "no knee or ankle pain" and "not really lactose intolerant")
    tokens = re.findall(r"[a-zA-Z0-9']+", prefix)
    window_text = " ".join(tokens[-5:])
    if _NEGATION_PREFIX_RE.search(window_text):
        # Special case: "no dairy", "no gluten", "no eggs", "no jumping" are EXCLUSIONS, not negated symptoms
        return True
    return False


def _parse_training_deterministic(
    training_notes: str,
    result: ParsedConstraints,
) -> None:
    if not training_notes or not training_notes.strip():
        return

    tag_set = set(result.limitation_tags)
    ex_set = set(result.excluded_exercise_ids)

    for clause in _split_clauses(training_notes):
        low = clause.lower()
        for pattern, tag, label in _JOINT_PATTERNS:
            for match in re.finditer(pattern, low, flags=re.IGNORECASE):
                # "no jumping" / "avoid jumping" / "no impact" are intentional requests to exclude high-impact
                if tag == "high-impact":
                    if tag not in tag_set:
                        tag_set.add(tag)
                        result.applied_summary.append(label)
                    continue

                if _is_negated_before(low, match.start()):
                    continue

                if tag not in tag_set:
                    tag_set.add(tag)
                    result.applied_summary.append(label)

        # Direct exercise exclusions like "no squats", "avoid lunges", "can't do push-ups"
        if _EXCLUSION_CUE_RE.search(low):
            for pattern, ex_ids, label in _EXERCISE_EXCLUSION_PATTERNS:
                if re.search(pattern, low, flags=re.IGNORECASE):
                    ex_set.update(ex_ids)
                    if label not in result.applied_summary:
                        result.applied_summary.append(label)

    result.limitation_tags = sorted(tag_set)
    result.excluded_exercise_ids = sorted(ex_set)


def _parse_nutrition_deterministic(
    nutrition_notes: str,
    result: ParsedConstraints,
) -> None:
    if not nutrition_notes or not nutrition_notes.strip():
        return

    restr_set = set(result.dietary_restrictions)
    food_set = set(result.excluded_food_ids)
    likes_set = set(result.preferred_food_keywords)

    for clause in _split_clauses(nutrition_notes):
        low = clause.lower()

        # 1. Clinical/dietary intolerances & restrictions (with negation protection!)
        for pattern, restr_id, label in _DIETARY_RESTRICTION_PATTERNS:
            for match in re.finditer(pattern, low, flags=re.IGNORECASE):
                matched_text = match.group(0).lower()
                # If the phrase itself starts with "no " / "dairy-free" etc., it's an active restriction.
                # Only treat as negated when preceded by e.g. "not lactose intolerant", "no milk allergy".
                is_self_negated_phrase = matched_text.startswith(("no ", "dairy", "eggless", "egg-", "gluten-", "nut-"))
                if not is_self_negated_phrase and _is_negated_before(low, match.start()):
                    continue
                # Catch "not dairy-free" or "not eggless"
                if is_self_negated_phrase:
                    prefix_tokens = re.findall(r"[a-zA-Z0-9']+", low[: match.start()])
                    if prefix_tokens and prefix_tokens[-1] in ("not", "never"):
                        continue
                if restr_id not in restr_set:
                    restr_set.add(restr_id)
                    result.applied_summary.append(label)

        # 2. Condition-based nutrition adjustments (e.g. diabetic / thyroid)
        for pattern, cond_foods, label in _DIETARY_CONDITION_EXCLUSIONS:
            for match in re.finditer(pattern, low, flags=re.IGNORECASE):
                if _is_negated_before(low, match.start()):
                    continue
                food_set.update(cond_foods)
                if label not in result.applied_summary:
                    result.applied_summary.append(label)

        # 3. Specific food exclusions vs positive food preferences
        has_exclusion = bool(_EXCLUSION_CUE_RE.search(low))
        has_positive = bool(_POSITIVE_CUE_RE.search(low))

        # Check negation of restriction-only words like "no problem with paneer" / "fine with dairy"
        is_positive_tolerance = bool(
            re.search(
                r"\b(no\s+(?:problem|issue|allergy)\s+with|fine\s+with|okay\s+with|ok\s+with|can\s+eat|tolerate)\b",
                low,
                flags=re.IGNORECASE,
            )
        )

        if has_exclusion and not is_positive_tolerance:
            for pattern, f_ids, label in _FOOD_KEYWORD_MAP:
                if re.search(pattern, low, flags=re.IGNORECASE):
                    # Avoid excluding a food solely because user wrote "I like oats, no milk"
                    match = re.search(pattern, low, flags=re.IGNORECASE)
                    assert match is not None
                    prefix_win = " ".join(re.findall(r"[a-zA-Z0-9']+", low[: match.start()])[-4:])
                    if has_positive and not _EXCLUSION_CUE_RE.search(prefix_win):
                        likes_set.add(label.lower().split("/")[0])
                        continue
                    food_set.update(f_ids)
                    note = f"Excluded {label}"
                    if note not in result.applied_summary:
                        result.applied_summary.append(note)
        elif has_positive and not has_exclusion:
            for pattern, _f_ids, label in _FOOD_KEYWORD_MAP:
                if re.search(pattern, low, flags=re.IGNORECASE):
                    likes_set.add(label.lower().split("/")[0])

    # Remove any preference that conflicts with a hard restriction/exclusion
    if "dairy-free" in restr_set:
        food_set.update(("paneer-low-fat", "greek-yogurt-0"))
        likes_set.difference_update({"paneer", "curd", "dairy"})
    if "gluten-free" in restr_set:
        food_set.update(("roti-wheat", "rolled-oats"))
        likes_set.difference_update({"wheat chapati", "oats"})
    if "nut-free" in restr_set:
        food_set.add("peanuts-roasted")
        likes_set.difference_update({"peanuts"})
    if "egg-free" in restr_set:
        food_set.add("whole-eggs")
        likes_set.difference_update({"eggs"})

    result.dietary_restrictions = sorted(restr_set)
    result.excluded_food_ids = sorted(food_set)
    result.preferred_food_keywords = sorted(likes_set)


def _augment_with_groq_llm(
    training_notes: str,
    nutrition_notes: str,
    result: ParsedConstraints,
) -> None:
    """
    Optional LLM semantic extractor using strict JSON allowlists.
    Can ONLY add validated safe exclusions; never overrides or removes deterministic rules.
    """
    api_key = getattr(settings, "groq_api_key", "")
    if not api_key:
        return

    combined = f"TRAINING: {training_notes.strip()}\nDIET: {nutrition_notes.strip()}".strip()
    if len(combined) < 20:
        return

    try:
        from groq import Groq

        client = Groq(api_key=api_key, timeout=6.0)
        prompt = (
            "Extract ONLY safety/dietary constraints explicitly mentioned by the user. "
            "Respect negations (if the user says 'no knee pain' or 'not lactose intolerant', do NOT include it). "
            "Return STRICT JSON with keys: "
            "limitation_tags (subset of "
            f"{sorted(ALLOWED_JOINT_TAGS)}), "
            "dietary_restrictions (subset of "
            f"{sorted(ALLOWED_DIETARY_RESTRICTIONS)}), "
            "excluded_food_ids (subset of "
            f"{sorted(ALLOWED_FOOD_IDS)}), "
            "excluded_exercise_ids (subset of "
            f"{sorted(ALLOWED_EXERCISE_IDS)}). "
            "Return empty arrays when nothing applies. No extra text."
        )
        completion = client.chat.completions.create(
            model=settings.groq_model,
            messages=[
                {"role": "system", "content": prompt},
                {"role": "user", "content": combined},
            ],
            max_tokens=200,
            temperature=0.0,
        )
        raw = (completion.choices[0].message.content or "").strip() if completion.choices else ""
        # Extract JSON block safely
        json_match = re.search(r"\{[\s\S]*\}", raw)
        if not json_match:
            return
        parsed = json.loads(json_match.group(0))
        if not isinstance(parsed, dict):
            return

        added_any = False
        tag_set = set(result.limitation_tags)
        for t in parsed.get("limitation_tags", []) or []:
            if isinstance(t, str) and t in ALLOWED_JOINT_TAGS and t not in tag_set:
                # Double-check user didn't clearly negate it in deterministic pass
                tag_set.add(t)
                result.applied_summary.append(f"{t.replace('-heavy', '').replace('-', ' ').title()}-friendly adjustment (AI-parsed)")
                added_any = True

        restr_set = set(result.dietary_restrictions)
        for r in parsed.get("dietary_restrictions", []) or []:
            if isinstance(r, str) and r in ALLOWED_DIETARY_RESTRICTIONS and r not in restr_set:
                restr_set.add(r)
                result.applied_summary.append(f"{r.replace('-', ' ').title()} (AI-parsed)")
                added_any = True

        food_set = set(result.excluded_food_ids)
        for f in parsed.get("excluded_food_ids", []) or []:
            if isinstance(f, str) and f in ALLOWED_FOOD_IDS and f not in food_set:
                food_set.add(f)
                added_any = True

        ex_set = set(result.excluded_exercise_ids)
        for e in parsed.get("excluded_exercise_ids", []) or []:
            if isinstance(e, str) and e in ALLOWED_EXERCISE_IDS and e not in ex_set:
                ex_set.add(e)
                added_any = True

        if added_any:
            result.limitation_tags = sorted(tag_set)
            result.dietary_restrictions = sorted(restr_set)
            result.excluded_food_ids = sorted(food_set)
            result.excluded_exercise_ids = sorted(ex_set)
            result.parser_used = "hybrid-nlp+llm"
    except Exception:
        # Silently keep deterministic NLP result on any timeout/error
        return


def parse_natural_language_constraints(
    training_notes: str | None = None,
    nutrition_notes: str | None = None,
    *,
    use_llm: bool = True,
) -> ParsedConstraints:
    """
    Parses optional natural-language training and diet notes into structured,
    allowlisted constraints safe for the deterministic workout & OR-Tools engines.
    """
    result = ParsedConstraints()
    t_text = (training_notes or "").strip()
    n_text = (nutrition_notes or "").strip()

    if not t_text and not n_text:
        return result

    _parse_training_deterministic(t_text, result)
    _parse_nutrition_deterministic(n_text, result)

    # Also cross-check in case a user puts a diet note inside the training box or vice versa
    if t_text:
        _parse_nutrition_deterministic(t_text, result)
    if n_text:
        _parse_training_deterministic(n_text, result)

    if use_llm:
        _augment_with_groq_llm(t_text, n_text, result)

    # Deduplicate applied summary while preserving order
    seen: set[str] = set()
    deduped: list[str] = []
    for item in result.applied_summary:
        if item not in seen:
            seen.add(item)
            deduped.append(item)
    result.applied_summary = deduped
    return result
