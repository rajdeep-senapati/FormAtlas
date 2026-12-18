export type AnatomySex = "male" | "female";
export type AnatomyCameraPreset = "front" | "three-quarter" | "back" | "side";
export type MuscleCategory = "Upper Body" | "Core" | "Lower Body";

export interface MuscleGroup {
  id: string;
  name: string;
  anatomicalName: string;
  primarySide: "front" | "back";
  category: MuscleCategory;
  location: string;
  primaryAction: string;
  exercises: string[];
  /** Exact mesh node names inside the open-anatomy-3d GLB models */
  meshKeys: string[];
  /** Preferred horizontal camera orbit angle in degrees (0 = front, 180 = back) */
  focusAzimuthDeg: number;
  /** Preferred vertical camera elevation angle in degrees above horizon */
  focusElevationDeg: number;
}

export const ANATOMY_ATTRIBUTION =
  "3D Anatomy: BodyParts3D © DBCLS (CC BY 4.0); Female organs: HuBMAP (CC BY 4.0); Female body: MakeHuman (CC0); packaged via open-anatomy-3d.";

export const MODEL_URLS: Record<AnatomySex, string> = {
  male: "/anatomy/anatomy-male.glb",
  female: "/anatomy/anatomy-female.glb",
};

/** Deep internal muscles excluded from surface raycasting so external muscles remain easy to click */
export const INTERNAL_MUSCLE_KEYS = new Set<string>([
  "diaphragm",
  "pelvic_floor",
]);

/** Secondary hand/foot muscle meshes rendered for anatomical completeness */
export const ACCESSORY_MUSCLE_KEYS = new Set<string>([
  "hand_muscles_l",
  "hand_muscles_r",
  "foot_muscles_l",
  "foot_muscles_r",
]);

export const muscleGroups: MuscleGroup[] = [
  // ================= UPPER BODY =================
  {
    id: "chest",
    name: "Chest / Pectorals",
    anatomicalName: "Pectoralis Major & Minor",
    primarySide: "front",
    category: "Upper Body",
    location: "Anterior upper thorax",
    primaryAction: "Horizontal adduction, flexion & internal rotation of the humerus",
    exercises: ["Incline Dumbbell Press", "Barbell Bench Press", "Cable Fly"],
    meshKeys: ["chest_muscles_l", "chest_muscles_r"],
    focusAzimuthDeg: 14,
    focusElevationDeg: 10,
  },
  {
    id: "deltoids",
    name: "Deltoids",
    anatomicalName: "Deltoideus (Anterior, Lateral & Posterior)",
    primarySide: "front",
    category: "Upper Body",
    location: "Glenohumeral shoulder cap",
    primaryAction: "Shoulder abduction, flexion & horizontal extension",
    exercises: ["Overhead Press", "Cable Lateral Raise", "Reverse Pec Deck"],
    meshKeys: ["deltoid_l", "deltoid_r"],
    focusAzimuthDeg: 38,
    focusElevationDeg: 12,
  },
  {
    id: "upper-arms",
    name: "Upper Arms",
    anatomicalName: "Biceps & Triceps Brachii",
    primarySide: "front",
    category: "Upper Body",
    location: "Anterior & posterior upper arm",
    primaryAction: "Elbow flexion, forearm supination & elbow extension",
    exercises: ["Incline Dumbbell Curl", "Overhead Cable Extension", "EZ-Bar Curl"],
    meshKeys: ["upper_arm_muscles_l", "upper_arm_muscles_r"],
    focusAzimuthDeg: 42,
    focusElevationDeg: 8,
  },
  {
    id: "forearms",
    name: "Forearms",
    anatomicalName: "Brachioradialis, Flexors & Extensors",
    primarySide: "front",
    category: "Upper Body",
    location: "Distal arm (elbow to wrist)",
    primaryAction: "Wrist flexion, extension, pronation & grip stabilization",
    exercises: ["Reverse Curl", "Wrist Curl", "Farmer's Carry"],
    meshKeys: ["forearm_muscles_l", "forearm_muscles_r"],
    focusAzimuthDeg: 30,
    focusElevationDeg: 6,
  },
  {
    id: "trapezius",
    name: "Trapezius",
    anatomicalName: "Trapezius (Upper, Mid & Lower)",
    primarySide: "back",
    category: "Upper Body",
    location: "Posterior neck & upper thoracic spine",
    primaryAction: "Scapular elevation, retraction & upward rotation",
    exercises: ["Barbell Shrug", "Face Pull", "Kelso Shrug"],
    meshKeys: ["trapezius_l", "trapezius_r"],
    focusAzimuthDeg: 180,
    focusElevationDeg: 14,
  },
  {
    id: "back",
    name: "Lats & Back",
    anatomicalName: "Latissimus Dorsi, Rhomboids & Erector Spinae",
    primarySide: "back",
    category: "Upper Body",
    location: "Posterior torso & lumbar spine",
    primaryAction: "Shoulder extension, adduction, scapular retraction & spinal extension",
    exercises: ["Weighted Pull-Up", "Chest-Supported Row", "Lat Pulldown"],
    meshKeys: ["back_muscles_l", "back_muscles_r"],
    focusAzimuthDeg: 180,
    focusElevationDeg: 10,
  },
  {
    id: "shoulder-girdle",
    name: "Shoulder Girdle & Serratus",
    anatomicalName: "Serratus Anterior & Scapular Stabilizers",
    primarySide: "front",
    category: "Upper Body",
    location: "Lateral ribcage & scapular border",
    primaryAction: "Scapular protraction, upward rotation & thoracic stability",
    exercises: ["Serratus Punch", "Overhead Carry", "Ab Wheel Rollout"],
    meshKeys: ["shoulder_muscles_l", "shoulder_muscles_r"],
    focusAzimuthDeg: 52,
    focusElevationDeg: 10,
  },
  {
    id: "rotator-cuff",
    name: "Rotator Cuff",
    anatomicalName: "Supraspinatus, Infraspinatus & Teres Minor",
    primarySide: "back",
    category: "Upper Body",
    location: "Deep posterior & superior scapula",
    primaryAction: "External rotation & humeral head centration",
    exercises: ["Cable External Rotation", "Face Pull", "Cuban Press"],
    meshKeys: ["rotator_cuff_l", "rotator_cuff_r"],
    focusAzimuthDeg: 158,
    focusElevationDeg: 12,
  },
  {
    id: "neck",
    name: "Neck",
    anatomicalName: "Sternocleidomastoid & Cervical Musculature",
    primarySide: "front",
    category: "Upper Body",
    location: "Anterior & lateral cervical spine",
    primaryAction: "Cervical flexion, lateral flexion & head rotation",
    exercises: ["Neck Flexion Harness", "Isometric Neck Hold", "Plate Neck Curl"],
    meshKeys: ["neck_muscles_l", "neck_muscles_r"],
    focusAzimuthDeg: 28,
    focusElevationDeg: 14,
  },

  // ================= CORE =================
  {
    id: "abs",
    name: "Abs & Obliques",
    anatomicalName: "Rectus Abdominis & Obliquus Externus",
    primarySide: "front",
    category: "Core",
    location: "Anterior & lateral abdominal wall",
    primaryAction: "Spinal flexion, trunk rotation & anti-extension bracing",
    exercises: ["Cable Crunch", "Hanging Leg Raise", "Pallof Press"],
    meshKeys: ["abdominal_muscles"],
    focusAzimuthDeg: 12,
    focusElevationDeg: 6,
  },
  {
    id: "intercostals",
    name: "Intercostals",
    anatomicalName: "External & Internal Intercostals",
    primarySide: "front",
    category: "Core",
    location: "Intercostal spaces of the ribcage",
    primaryAction: "Ribcage expansion, forced expiration & lateral trunk stability",
    exercises: ["Dumbbell Pullover", "Side Plank", "Cable Woodchopper"],
    meshKeys: ["intercostals_l", "intercostals_r"],
    focusAzimuthDeg: 38,
    focusElevationDeg: 10,
  },
  {
    id: "hip-flexors",
    name: "Hip Flexors",
    anatomicalName: "Iliopsoas (Psoas Major & Iliacus)",
    primarySide: "front",
    category: "Core",
    location: "Anterior pelvis & lumbar origin",
    primaryAction: "Hip flexion & anterior pelvic stabilization",
    exercises: ["Hanging Knee Raise", "Banded March", "L-Sit Hold"],
    meshKeys: ["iliopsoas_l", "iliopsoas_r"],
    focusAzimuthDeg: 16,
    focusElevationDeg: 6,
  },

  // ================= LOWER BODY =================
  {
    id: "quadriceps",
    name: "Quadriceps",
    anatomicalName: "Quadriceps Femoris",
    primarySide: "front",
    category: "Lower Body",
    location: "Anterior thigh",
    primaryAction: "Knee extension & hip flexion (rectus femoris)",
    exercises: ["High-Bar Squat", "Leg Extension", "Bulgarian Split Squat"],
    meshKeys: ["quadriceps_l", "quadriceps_r"],
    focusAzimuthDeg: 18,
    focusElevationDeg: 4,
  },
  {
    id: "adductors",
    name: "Adductors",
    anatomicalName: "Adductor Magnus, Longus & Gracilis",
    primarySide: "front",
    category: "Lower Body",
    location: "Medial thigh",
    primaryAction: "Hip adduction, hip extension assist & pelvic control",
    exercises: ["Seated Adductor Machine", "Copenhagen Plank", "Sumo Squat"],
    meshKeys: ["adductors_l", "adductors_r"],
    focusAzimuthDeg: 12,
    focusElevationDeg: 4,
  },
  {
    id: "glutes",
    name: "Glutes",
    anatomicalName: "Gluteus Maximus, Medius & Minimus",
    primarySide: "back",
    category: "Lower Body",
    location: "Posterior & lateral pelvis",
    primaryAction: "Hip extension, abduction & external rotation",
    exercises: ["Barbell Hip Thrust", "Romanian Deadlift", "Walking Lunge"],
    meshKeys: ["gluteal_l", "gluteal_r"],
    focusAzimuthDeg: 180,
    focusElevationDeg: 6,
  },
  {
    id: "hamstrings",
    name: "Hamstrings",
    anatomicalName: "Biceps Femoris, Semitendinosus & Semimembranosus",
    primarySide: "back",
    category: "Lower Body",
    location: "Posterior thigh",
    primaryAction: "Knee flexion & hip extension",
    exercises: ["Seated Leg Curl", "Romanian Deadlift", "Nordic Curl"],
    meshKeys: ["hamstrings_l", "hamstrings_r"],
    focusAzimuthDeg: 180,
    focusElevationDeg: 4,
  },
  {
    id: "shins",
    name: "Shins / Tibialis",
    anatomicalName: "Tibialis Anterior & Peroneals",
    primarySide: "front",
    category: "Lower Body",
    location: "Anterior & lateral lower leg",
    primaryAction: "Ankle dorsiflexion & foot inversion",
    exercises: ["Tibialis Raise", "Heel Walk", "Dorsiflexion Band Pull"],
    meshKeys: ["shin_muscles_l", "shin_muscles_r"],
    focusAzimuthDeg: 22,
    focusElevationDeg: 2,
  },
  {
    id: "calves",
    name: "Calves",
    anatomicalName: "Gastrocnemius & Soleus",
    primarySide: "back",
    category: "Lower Body",
    location: "Posterior lower leg",
    primaryAction: "Ankle plantarflexion & knee flexion assist",
    exercises: ["Standing Calf Raise", "Seated Calf Raise", "Leg Press Calf Raise"],
    meshKeys: ["calf_l", "calf_r"],
    focusAzimuthDeg: 180,
    focusElevationDeg: 2,
  },
];

const meshKeyToMuscleMap = new Map<string, MuscleGroup>();
for (const group of muscleGroups) {
  for (const key of group.meshKeys) {
    meshKeyToMuscleMap.set(key, group);
  }
}

export function findMuscleByMeshKey(meshKey: string): MuscleGroup | undefined {
  return meshKeyToMuscleMap.get(meshKey);
}
