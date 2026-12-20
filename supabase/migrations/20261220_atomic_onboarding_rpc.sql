-- Atomic Onboarding & Plan Persistence RPC
-- Executes profile upsert, onboarding_responses upsert, archiving previous active plans,
-- inserting the new workout plan + exercises, and inserting the new nutrition plan
-- inside a SINGLE PostgreSQL transaction. Any failure rolls back the entire transaction.
--
-- Security: Restricted exclusively to `service_role` (called only by FastAPI after
-- JWT authentication and server-side entitlement checks). Does not weaken RLS.

create or replace function public.persist_onboarding_and_plans(
  p_user_id uuid,
  p_profile jsonb,
  p_onboarding jsonb,
  p_workout_plan jsonb,
  p_workout_exercises jsonb,
  p_nutrition_plan jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_workout_plan_id uuid;
  v_nutrition_plan_id uuid;
  v_ex jsonb;
begin
  -- 1. Upsert basic profile fields
  insert into public.profiles (user_id, age, height_cm, country_code, region, updated_at)
  values (
    p_user_id,
    (p_profile ->> 'age')::integer,
    (p_profile ->> 'height_cm')::numeric(5,1),
    coalesce(nullif(p_profile ->> 'country_code', ''), 'IN'),
    p_profile ->> 'region',
    now()
  )
  on conflict (user_id) do update set
    age = excluded.age,
    height_cm = excluded.height_cm,
    country_code = excluded.country_code,
    region = excluded.region,
    updated_at = now();

  -- 2. Upsert onboarding responses
  insert into public.onboarding_responses (
    user_id,
    age,
    height_cm,
    weight_kg,
    country_code,
    region,
    fitness_goal,
    experience_level,
    training_days_per_week,
    session_duration_min,
    training_location,
    available_equipment,
    equipment_details,
    physical_limitations,
    dietary_preference,
    dietary_restrictions,
    food_likes,
    food_dislikes,
    daily_budget_inr,
    updated_at
  )
  values (
    p_user_id,
    (p_onboarding ->> 'age')::integer,
    (p_onboarding ->> 'height_cm')::numeric(5,1),
    (p_onboarding ->> 'weight_kg')::numeric(5,1),
    coalesce(nullif(p_onboarding ->> 'country_code', ''), 'IN'),
    p_onboarding ->> 'region',
    p_onboarding ->> 'fitness_goal',
    p_onboarding ->> 'experience_level',
    (p_onboarding ->> 'training_days_per_week')::integer,
    (p_onboarding ->> 'session_duration_min')::integer,
    p_onboarding ->> 'training_location',
    coalesce(array(select jsonb_array_elements_text(p_onboarding -> 'available_equipment')), array['bodyweight']),
    coalesce(p_onboarding -> 'equipment_details', '{}'::jsonb),
    coalesce(array(select jsonb_array_elements_text(p_onboarding -> 'physical_limitations')), array[]::text[]),
    p_onboarding ->> 'dietary_preference',
    coalesce(array(select jsonb_array_elements_text(p_onboarding -> 'dietary_restrictions')), array[]::text[]),
    coalesce(array(select jsonb_array_elements_text(p_onboarding -> 'food_likes')), array[]::text[]),
    coalesce(array(select jsonb_array_elements_text(p_onboarding -> 'food_dislikes')), array[]::text[]),
    (p_onboarding ->> 'daily_budget_inr')::numeric(8,2),
    now()
  )
  on conflict (user_id) do update set
    age = excluded.age,
    height_cm = excluded.height_cm,
    weight_kg = excluded.weight_kg,
    country_code = excluded.country_code,
    region = excluded.region,
    fitness_goal = excluded.fitness_goal,
    experience_level = excluded.experience_level,
    training_days_per_week = excluded.training_days_per_week,
    session_duration_min = excluded.session_duration_min,
    training_location = excluded.training_location,
    available_equipment = excluded.available_equipment,
    equipment_details = excluded.equipment_details,
    physical_limitations = excluded.physical_limitations,
    dietary_preference = excluded.dietary_preference,
    dietary_restrictions = excluded.dietary_restrictions,
    food_likes = excluded.food_likes,
    food_dislikes = excluded.food_dislikes,
    daily_budget_inr = excluded.daily_budget_inr,
    updated_at = now();

  -- 3. Archive previously active plans (safe inside this transaction: rolled back on any error below)
  update public.workout_plans
  set status = 'archived'
  where user_id = p_user_id and status = 'active';

  update public.nutrition_plans
  set status = 'archived'
  where user_id = p_user_id and status = 'active';

  -- 4. Insert new active workout plan
  insert into public.workout_plans (
    user_id,
    name,
    goal,
    split,
    weekly_frequency,
    session_duration_min,
    status,
    schedule
  )
  values (
    p_user_id,
    p_workout_plan ->> 'name',
    p_workout_plan ->> 'goal',
    p_workout_plan ->> 'split',
    (p_workout_plan ->> 'weekly_frequency')::integer,
    (p_workout_plan ->> 'session_duration_min')::integer,
    'active',
    coalesce(p_workout_plan -> 'schedule', '[]'::jsonb)
  )
  returning id into v_workout_plan_id;

  -- 5. Insert workout plan exercises
  for v_ex in select value from jsonb_array_elements(coalesce(p_workout_exercises, '[]'::jsonb))
  loop
    insert into public.workout_plan_exercises (
      plan_id,
      user_id,
      day_label,
      workout_name,
      exercise_id,
      exercise_order,
      sets,
      rep_range,
      rest_seconds,
      selection_reason
    )
    values (
      v_workout_plan_id,
      p_user_id,
      v_ex ->> 'day_label',
      v_ex ->> 'workout_name',
      v_ex ->> 'exercise_id',
      (v_ex ->> 'exercise_order')::integer,
      (v_ex ->> 'sets')::integer,
      v_ex ->> 'rep_range',
      (v_ex ->> 'rest_seconds')::integer,
      v_ex ->> 'selection_reason'
    );
  end loop;

  -- 6. Insert new active nutrition plan
  insert into public.nutrition_plans (
    user_id,
    plan_name,
    daily_calorie_target,
    daily_protein_target,
    daily_budget_inr,
    daily_estimated_cost_inr,
    weekly_estimated_cost_inr,
    is_within_budget,
    solver_used,
    dietary_preference,
    restrictions,
    status,
    meals
  )
  values (
    p_user_id,
    p_nutrition_plan ->> 'plan_name',
    (p_nutrition_plan ->> 'daily_calorie_target')::integer,
    (p_nutrition_plan ->> 'daily_protein_target')::numeric(6,1),
    (p_nutrition_plan ->> 'daily_budget_inr')::numeric(8,2),
    (p_nutrition_plan ->> 'daily_estimated_cost_inr')::numeric(8,2),
    (p_nutrition_plan ->> 'weekly_estimated_cost_inr')::numeric(9,2),
    coalesce((p_nutrition_plan ->> 'is_within_budget')::boolean, false),
    p_nutrition_plan ->> 'solver_used',
    p_nutrition_plan ->> 'dietary_preference',
    coalesce(array(select jsonb_array_elements_text(p_nutrition_plan -> 'restrictions')), array[]::text[]),
    'active',
    coalesce(p_nutrition_plan -> 'meals', '[]'::jsonb)
  )
  returning id into v_nutrition_plan_id;

  return jsonb_build_object(
    'workout_plan_id', v_workout_plan_id,
    'nutrition_plan_id', v_nutrition_plan_id
  );
end;
$$;

revoke all on function public.persist_onboarding_and_plans(uuid, jsonb, jsonb, jsonb, jsonb, jsonb) from public;
revoke all on function public.persist_onboarding_and_plans(uuid, jsonb, jsonb, jsonb, jsonb, jsonb) from anon;
revoke all on function public.persist_onboarding_and_plans(uuid, jsonb, jsonb, jsonb, jsonb, jsonb) from authenticated;
grant execute on function public.persist_onboarding_and_plans(uuid, jsonb, jsonb, jsonb, jsonb, jsonb) to service_role;
