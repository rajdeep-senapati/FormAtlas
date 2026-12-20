import test from "node:test";
import assert from "node:assert/strict";
import { muscleGroups } from "@/data/anatomy";
import { EXERCISES, getExerciseById } from "@/data/exercises";
import {
  validateSetInput,
  validateTrainingConfig,
} from "@/lib/training/validation";
import {
  generateProgramme,
  hasRequiredEquipment,
  isRecoveryCompatible,
} from "@/lib/training/workoutGenerator";
import { getExerciseVideoLink } from "@/lib/training/exerciseMedia";

test("exercise library muscle IDs align with src/data/anatomy.ts", () => {
  const validMuscleIds = new Set(muscleGroups.map((m) => m.id));
  assert.ok(EXERCISES.length >= 20, "Expected curated exercise dataset >= 20");

  for (const ex of EXERCISES) {
    assert.ok(ex.primaryMuscles.length > 0, `${ex.id} missing primaryMuscles`);
    for (const m of [...ex.primaryMuscles, ...ex.secondaryMuscles]) {
      assert.ok(
        validMuscleIds.has(m),
        `Exercise ${ex.id} references unknown muscle ID: ${m}`
      );
    }
    for (const subId of ex.substitutions) {
      assert.ok(
        getExerciseById(subId),
        `Exercise ${ex.id} references missing substitution: ${subId}`
      );
    }
  }
});

test("validateTrainingConfig clamps days/duration and ensures bodyweight fallback", () => {
  const clamped = validateTrainingConfig({
    availableDaysPerWeek: 99,
    sessionDurationMin: 5,
    availableEquipment: [],
  });

  assert.equal(clamped.isSampleDemo, true);
  assert.equal(clamped.availableDaysPerWeek, 6);
  assert.equal(clamped.sessionDurationMin, 25);
  assert.ok(clamped.availableEquipment.includes("bodyweight"));
});

test("validateSetInput rejects invalid reps/weights and accepts bodyweight blanks", () => {
  assert.equal(validateSetInput("0", "50").valid, false);
  assert.equal(validateSetInput("8.5", "50").valid, false);
  assert.equal(validateSetInput("10", "-5").valid, false);
  assert.equal(validateSetInput("10", "600").valid, false);

  const bw = validateSetInput("12", "");
  assert.equal(bw.valid, true);
  assert.equal(bw.reps, 12);
  assert.equal(bw.weightKg, null);

  const weighted = validateSetInput("8", "62.54");
  assert.equal(weighted.valid, true);
  assert.equal(weighted.reps, 8);
  assert.equal(weighted.weightKg, 62.5);
});

test("generator strictly respects bodyweight-only equipment constraint", () => {
  const programme = generateProgramme({
    availableDaysPerWeek: 3,
    sessionDurationMin: 45,
    availableEquipment: ["bodyweight"],
    goal: "general-fitness",
  });

  assert.equal(programme.split, "full-body");
  assert.equal(programme.workouts.length, 3);

  for (const workout of programme.workouts) {
    assert.ok(workout.exercises.length >= 2);
    assert.ok(workout.estimatedDurationMin <= 45);
    for (const item of workout.exercises) {
      const ex = getExerciseById(item.exerciseId);
      assert.ok(ex);
      assert.equal(
        hasRequiredEquipment(ex, ["bodyweight"]),
        true,
        `Invalid equipment selected: ${ex.id} requires ${ex.equipment.join(",")}`
      );
      for (const subId of item.validSubstitutions) {
        const sub = getExerciseById(subId);
        assert.ok(sub);
        assert.equal(hasRequiredEquipment(sub, ["bodyweight"]), true);
      }
    }
  }
});

test("generator respects recovery constraints (lower-back, shoulder, knee)", () => {
  const lowerBackSafe = generateProgramme({
    availableDaysPerWeek: 4,
    sessionDurationMin: 60,
    recoveryConstraint: "lower-back-friendly",
  });
  for (const w of lowerBackSafe.workouts) {
    for (const item of w.exercises) {
      const ex = getExerciseById(item.exerciseId)!;
      assert.equal(
        isRecoveryCompatible(ex, "lower-back-friendly"),
        true,
        `${ex.id} violates lower-back-friendly constraint`
      );
    }
  }

  const shoulderSafe = generateProgramme({
    availableDaysPerWeek: 4,
    sessionDurationMin: 60,
    recoveryConstraint: "shoulder-friendly",
  });
  for (const w of shoulderSafe.workouts) {
    for (const item of w.exercises) {
      const ex = getExerciseById(item.exerciseId)!;
      assert.equal(isRecoveryCompatible(ex, "shoulder-friendly"), true);
    }
  }

  const kneeSafe = generateProgramme({
    availableDaysPerWeek: 4,
    sessionDurationMin: 60,
    recoveryConstraint: "knee-friendly",
  });
  for (const w of kneeSafe.workouts) {
    for (const item of w.exercises) {
      const ex = getExerciseById(item.exerciseId)!;
      assert.equal(isRecoveryCompatible(ex, "knee-friendly"), true);
    }
  }
});

test("generator is deterministic and distributes recovery days properly", () => {
  const input = {
    goal: "strength" as const,
    experienceLevel: "intermediate" as const,
    availableDaysPerWeek: 4,
    sessionDurationMin: 55,
  };
  const a = generateProgramme(input);
  const b = generateProgramme(input);
  assert.deepEqual(a, b);

  assert.equal(a.schedule.filter((d) => d.isTrainingDay).length, 4);
  assert.equal(a.schedule.filter((d) => !d.isTrainingDay).length, 3);
});

test("getExerciseVideoLink builds reliable YouTube search fallback and honors backend videoUrl", () => {
  const sample = EXERCISES[0];
  const fallback = getExerciseVideoLink(sample);
  assert.equal(fallback.isBackendProvided, false);
  assert.ok(fallback.url.startsWith("https://www.youtube.com/results?search_query="));

  const withBackendVideo = {
    ...sample,
    videoUrl: "https://example.com/verified-demo.mp4",
  };
  const backendLink = getExerciseVideoLink(withBackendVideo);
  assert.equal(backendLink.isBackendProvided, true);
  assert.equal(backendLink.url, "https://example.com/verified-demo.mp4");
});
