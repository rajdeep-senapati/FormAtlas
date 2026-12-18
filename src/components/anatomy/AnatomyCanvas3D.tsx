"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import {
  ACCESSORY_MUSCLE_KEYS,
  INTERNAL_MUSCLE_KEYS,
  MODEL_URLS,
  findMuscleByMeshKey,
  muscleGroups,
  type AnatomySex,
  type MuscleGroup,
} from "@/data/anatomy";

export type CameraCommand =
  | {
      type: "preset";
      azimuthDeg: number;
      elevationDeg: number;
      zoomPct?: number;
      nonce: number;
    }
  | {
      type: "rotate";
      deltaDeg: number;
      nonce: number;
    }
  | {
      type: "zoom";
      zoomPct: number;
      nonce: number;
    }
  | {
      type: "focusMuscle";
      muscleId: string;
      nonce: number;
    };

export interface HoveredMuscleInfo {
  id: string;
  name: string;
  sideLabel: "Left" | "Right" | "Center";
  x: number;
  y: number;
  containerWidth: number;
}

interface AnatomyCanvas3DProps {
  sex: AnatomySex;
  selectedMuscleId: string;
  showSkin: boolean;
  showSkeleton: boolean;
  autoFocus: boolean;
  cameraCommand: CameraCommand | null;
  onSelectMuscle: (muscleId: string) => void;
  onZoomChange?: (zoomPct: number) => void;
}

interface MuscleMeshEntry {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  groupId: string | null;
  isAccessory: boolean;
  worldCenter: THREE.Vector3;
  outwardDir: THREE.Vector3;
}

interface PreparedModel {
  root: THREE.Group;
  height: number;
  skinMeshes: THREE.Mesh[];
  skeletonMeshes: THREE.Mesh[];
  muscleEntries: MuscleMeshEntry[];
  clickableMeshes: THREE.Mesh[];
}

interface CameraGoal {
  azimuthRad: number;
  polarRad: number;
  distance: number;
  target: THREE.Vector3;
}

const COLOR_UNSELECTED = new THREE.Color("#52222c");
const COLOR_ACCESSORY = new THREE.Color("#3b1921");
const COLOR_HOVERED = new THREE.Color("#d84c65");
const COLOR_SELECTED = new THREE.Color("#ff708d");

const EMISSIVE_UNSELECTED = new THREE.Color("#140408");
const EMISSIVE_HOVERED = new THREE.Color("#fb7185");
const EMISSIVE_SELECTED = new THREE.Color("#ff2a5f");

const FOV_DEG = 36;

function normalizeAngleRad(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function zoomPctToDistance(zoomPct: number, baseDistance: number): number {
  const clamped = Math.max(70, Math.min(240, zoomPct));
  return baseDistance / (clamped / 100);
}

function distanceToZoomPct(distance: number, baseDistance: number): number {
  return Math.round(
    Math.max(70, Math.min(240, (baseDistance / Math.max(0.4, distance)) * 100))
  );
}

function getSideLabel(meshKey: string): "Left" | "Right" | "Center" {
  if (meshKey.endsWith("_l")) return "Left";
  if (meshKey.endsWith("_r")) return "Right";
  return "Center";
}

function prepareLoadedModel(sceneRoot: THREE.Group): PreparedModel {
  sceneRoot.updateMatrixWorld(true);
  const bbox = new THREE.Box3().setFromObject(sceneRoot);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  bbox.getSize(size);
  bbox.getCenter(center);

  // Center X/Z at origin and rest feet on y = 0
  sceneRoot.position.set(-center.x, -bbox.min.y, -center.z);
  sceneRoot.updateMatrixWorld(true);

  const skinMeshes: THREE.Mesh[] = [];
  const skeletonMeshes: THREE.Mesh[] = [];
  const muscleEntries: MuscleMeshEntry[] = [];
  const clickableMeshes: THREE.Mesh[] = [];

  // Hide internal organs/vessels/nerves for clean muscular performance view
  for (const hiddenSystem of ["organs", "vessels", "nerves"]) {
    const sysGroup = sceneRoot.getObjectByName(hiddenSystem);
    if (sysGroup) {
      sysGroup.visible = false;
    }
  }

  const skinGroup = sceneRoot.getObjectByName("skin");
  if (skinGroup) {
    skinGroup.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.material = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#b4ccf0"),
        roughness: 0.22,
        metalness: 0.04,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
        side: THREE.FrontSide,
        clearcoat: 0.45,
        clearcoatRoughness: 0.18,
      });
      obj.renderOrder = 4;
      skinMeshes.push(obj);
    });
  }

  const skeletonGroup = sceneRoot.getObjectByName("skeleton");
  if (skeletonGroup) {
    skeletonGroup.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.material = new THREE.MeshStandardMaterial({
        color: new THREE.Color("#cfc6b4"),
        roughness: 0.68,
        metalness: 0.04,
        transparent: true,
        opacity: 0.88,
      });
      obj.renderOrder = 1;
      skeletonMeshes.push(obj);
    });
  }

  const musclesGroup = sceneRoot.getObjectByName("muscles");
  if (musclesGroup) {
    musclesGroup.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const key = obj.name;

      if (INTERNAL_MUSCLE_KEYS.has(key)) {
        obj.visible = false;
        return;
      }

      const group = findMuscleByMeshKey(key);
      const isAccessory = ACCESSORY_MUSCLE_KEYS.has(key);

      const mat = new THREE.MeshStandardMaterial({
        color: (isAccessory ? COLOR_ACCESSORY : COLOR_UNSELECTED).clone(),
        emissive: EMISSIVE_UNSELECTED.clone(),
        emissiveIntensity: 0.14,
        roughness: 0.54,
        metalness: 0.08,
      });
      obj.material = mat;
      obj.renderOrder = 2;

      const meshBox = new THREE.Box3().setFromObject(obj);
      const worldCenter = new THREE.Vector3();
      meshBox.getCenter(worldCenter);

      // Compute outward radial direction from body centerline for targeted lighting
      const outwardDir = new THREE.Vector3(worldCenter.x, 0, worldCenter.z);
      if (outwardDir.lengthSq() < 0.0005) {
        outwardDir.set(0, 0, 1);
      } else {
        outwardDir.normalize();
      }
      if (group?.primarySide === "back" && outwardDir.z > -0.15) {
        outwardDir.z = -Math.abs(outwardDir.z || 0.7);
        outwardDir.normalize();
      } else if (group?.primarySide === "front" && outwardDir.z < 0.15) {
        outwardDir.z = Math.abs(outwardDir.z || 0.7);
        outwardDir.normalize();
      }

      muscleEntries.push({
        mesh: obj,
        material: mat,
        groupId: group?.id ?? null,
        isAccessory,
        worldCenter,
        outwardDir,
      });

      if (group) {
        clickableMeshes.push(obj);
      }
    });
  }

  return {
    root: sceneRoot,
    height: size.y || 1.7,
    skinMeshes,
    skeletonMeshes,
    muscleEntries,
    clickableMeshes,
  };
}

export function AnatomyCanvas3D({
  sex,
  selectedMuscleId,
  showSkin,
  showSkeleton,
  autoFocus,
  cameraCommand,
  onSelectMuscle,
  onZoomChange,
}: AnatomyCanvas3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [loadingProgress, setLoadingProgress] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hoveredInfo, setHoveredInfo] = useState<HoveredMuscleInfo | null>(null);

  // Latest props synced to refs for the animation loop without re-creating WebGL context
  const selectedIdRef = useRef<string>(selectedMuscleId);
  const showSkinRef = useRef<boolean>(showSkin);
  const showSkeletonRef = useRef<boolean>(showSkeleton);
  const autoFocusRef = useRef<boolean>(autoFocus);
  const onSelectRef = useRef(onSelectMuscle);
  const onZoomChangeRef = useRef(onZoomChange);

  useEffect(() => {
    selectedIdRef.current = selectedMuscleId;
    showSkinRef.current = showSkin;
    showSkeletonRef.current = showSkeleton;
    autoFocusRef.current = autoFocus;
    onSelectRef.current = onSelectMuscle;
    onZoomChangeRef.current = onZoomChange;
    dirtyRef.current = true;
  }, [
    selectedMuscleId,
    showSkin,
    showSkeleton,
    autoFocus,
    onSelectMuscle,
    onZoomChange,
  ]);

  const hoveredGroupIdRef = useRef<string | null>(null);
  const activeModelRef = useRef<PreparedModel | null>(null);
  const modelCacheRef = useRef<Record<AnatomySex, PreparedModel | null>>({
    male: null,
    female: null,
  });
  const pivotGroupRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraGoalRef = useRef<CameraGoal | null>(null);
  const baseDistanceRef = useRef<number>(2.75);
  const dirtyRef = useRef<boolean>(true);

  const scheduleFocusForMuscle = (muscleId: string, model: PreparedModel) => {
    const group: MuscleGroup | undefined = muscleGroups.find(
      (m) => m.id === muscleId
    );
    if (!group) return;

    const matching = model.muscleEntries.filter((e) => e.groupId === muscleId);
    const targetY =
      matching.length > 0
        ? matching.reduce((sum, e) => sum + e.worldCenter.y, 0) / matching.length
        : model.height * 0.52;

    const camera = cameraRef.current;
    const controls = controlsRef.current;
    let currentDist = baseDistanceRef.current;
    if (camera && controls) {
      currentDist = camera.position.distanceTo(controls.target);
    }

    const azimuthRad = THREE.MathUtils.degToRad(group.focusAzimuthDeg);
    const polarRad = THREE.MathUtils.degToRad(90 - group.focusElevationDeg);

    cameraGoalRef.current = {
      azimuthRad,
      polarRad,
      distance: Math.min(currentDist, baseDistanceRef.current * 0.86),
      target: new THREE.Vector3(0, targetY, 0),
    };
  };

  // Initialize Three.js WebGL scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      queueMicrotask(() => {
        setLoadError("3D WebGL rendering is unavailable in this browser.");
        setIsLoading(false);
      });
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    renderer.domElement.style.outline = "none";

    const width = container.clientWidth || 480;
    const height = container.clientHeight || 520;
    renderer.setSize(width, height, false);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(FOV_DEG, width / height, 0.08, 30);
    camera.position.set(0.28, 1.04, 2.72);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.rotateSpeed = 0.72;
    controls.zoomSpeed = 0.85;
    controls.minDistance = 0.85;
    controls.maxDistance = 4.4;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI - 0.16;
    controls.target.set(0, 0.89, 0);
    controls.update();
    controlsRef.current = controls;

    // Cancel automatic camera glide if the user grabs the model manually
    const handleControlsStart = () => {
      cameraGoalRef.current = null;
      dirtyRef.current = true;
    };
    const handleControlsChange = () => {
      dirtyRef.current = true;
      if (!cameraGoalRef.current && onZoomChangeRef.current) {
        const d = camera.position.distanceTo(controls.target);
        onZoomChangeRef.current(
          distanceToZoomPct(d, baseDistanceRef.current)
        );
      }
    };
    controls.addEventListener("start", handleControlsStart);
    controls.addEventListener("change", handleControlsChange);

    // Studio 3-point + rim lighting
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0b0f1a, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4eb, 2.35);
    keyLight.position.set(2.4, 3.2, 3.0);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x7dd3fc, 1.05);
    fillLight.position.set(-2.8, 1.7, 1.6);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xf43f5e, 1.25);
    rimLight.position.set(0.2, 2.3, -3.1);
    scene.add(rimLight);

    // Single targeted point light that dynamically illuminates the selected muscle
    const muscleLight = new THREE.PointLight(0xff4d79, 0, 1.45, 1.6);
    scene.add(muscleLight);

    // Minimalist biomechanical floor pedestal rings
    const pedestalGroup = new THREE.Group();
    const ringOuterGeo = new THREE.RingGeometry(0.46, 0.475, 64);
    const ringOuterMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
    });
    const ringOuter = new THREE.Mesh(ringOuterGeo, ringOuterMat);
    ringOuter.rotation.x = -Math.PI / 2;
    ringOuter.position.y = 0.002;
    pedestalGroup.add(ringOuter);

    const ringInnerGeo = new THREE.RingGeometry(0.32, 0.328, 64);
    const ringInnerMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    });
    const ringInner = new THREE.Mesh(ringInnerGeo, ringInnerMat);
    ringInner.rotation.x = -Math.PI / 2;
    ringInner.position.y = 0.003;
    pedestalGroup.add(ringInner);

    const discGeo = new THREE.CircleGeometry(0.46, 64);
    const discMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.001;
    pedestalGroup.add(disc);
    scene.add(pedestalGroup);

    const pivotGroup = new THREE.Group();
    scene.add(pivotGroup);
    pivotGroupRef.current = pivotGroup;

    // Pointer raycasting for hover & click selection
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos: { x: number; y: number } | null = null;

    const hitTestMuscle = (clientX: number, clientY: number) => {
      const model = activeModelRef.current;
      if (!model || model.clickableMeshes.length === 0) return null;

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;

      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(model.clickableMeshes, false);
      if (hits.length === 0) return null;

      const hitMesh = hits[0].object;
      const group = findMuscleByMeshKey(hitMesh.name);
      if (!group) return null;

      return {
        group,
        sideLabel: getSideLabel(hitMesh.name),
        localX: clientX - rect.left,
        localY: clientY - rect.top,
        containerWidth: rect.width,
      };
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    let lastHoverCheck = 0;
    const handlePointerMove = (e: PointerEvent) => {
      if (e.buttons !== 0) {
        if (hoveredGroupIdRef.current !== null) {
          hoveredGroupIdRef.current = null;
          setHoveredInfo(null);
          dirtyRef.current = true;
        }
        return;
      }

      const now = performance.now();
      if (now - lastHoverCheck < 50) return;
      lastHoverCheck = now;

      const hit = hitTestMuscle(e.clientX, e.clientY);
      if (hit) {
        if (hoveredGroupIdRef.current !== hit.group.id) {
          dirtyRef.current = true;
        }
        hoveredGroupIdRef.current = hit.group.id;
        renderer.domElement.style.cursor = "pointer";
        setHoveredInfo({
          id: hit.group.id,
          name: hit.group.name,
          sideLabel: hit.sideLabel,
          x: hit.localX,
          y: hit.localY,
          containerWidth: hit.containerWidth,
        });
      } else {
        if (hoveredGroupIdRef.current !== null) {
          hoveredGroupIdRef.current = null;
          setHoveredInfo(null);
          dirtyRef.current = true;
        }
        renderer.domElement.style.cursor = "grab";
      }
    };

    const handlePointerLeave = () => {
      if (hoveredGroupIdRef.current !== null) {
        dirtyRef.current = true;
      }
      hoveredGroupIdRef.current = null;
      setHoveredInfo(null);
      renderer.domElement.style.cursor = "grab";
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!pointerDownPos) return;
      const dist = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      pointerDownPos = null;
      if (dist > 6) return;

      const hit = hitTestMuscle(e.clientX, e.clientY);
      if (hit) {
        onSelectRef.current(hit.group.id);
        if (autoFocusRef.current && activeModelRef.current) {
          scheduleFocusForMuscle(hit.group.id, activeModelRef.current);
        }
      }
    };

    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
    renderer.domElement.addEventListener("pointermove", handlePointerMove);
    renderer.domElement.addEventListener("pointerleave", handlePointerLeave);
    renderer.domElement.addEventListener("pointerup", handlePointerUp);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, entry.contentRect.width);
        const h = Math.max(1, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        dirtyRef.current = true;
      }
    });
    resizeObserver.observe(container);

    // On-demand render loop: only renders when camera, materials, or lights are animating
    let rafId = 0;
    const clock = new THREE.Clock();
    const spherical = new THREE.Spherical();
    const offset = new THREE.Vector3();
    const lightGoal = new THREE.Vector3();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const lerpAlpha = 1 - Math.exp(-12 * dt);

      const controlsChanged = controls.update();
      const hasGoal = cameraGoalRef.current !== null;

      if (!dirtyRef.current && !controlsChanged && !hasGoal) {
        return;
      }

      let stillAnimating = controlsChanged || hasGoal;

      // Smooth camera transition toward goal
      const goal = cameraGoalRef.current;
      if (goal) {
        controls.target.lerp(goal.target, lerpAlpha);
        offset.copy(camera.position).sub(controls.target);
        spherical.setFromVector3(offset);

        const dTheta = normalizeAngleRad(goal.azimuthRad - spherical.theta);
        const dPhi = goal.polarRad - spherical.phi;
        const dRadius = goal.distance - spherical.radius;

        spherical.theta += dTheta * lerpAlpha;
        spherical.phi += dPhi * lerpAlpha;
        spherical.radius += dRadius * lerpAlpha;

        offset.setFromSpherical(spherical);
        camera.position.copy(controls.target).add(offset);

        if (onZoomChangeRef.current) {
          onZoomChangeRef.current(
            distanceToZoomPct(spherical.radius, baseDistanceRef.current)
          );
        }

        if (
          Math.abs(dTheta) < 0.004 &&
          Math.abs(dPhi) < 0.004 &&
          Math.abs(dRadius) < 0.004 &&
          controls.target.distanceTo(goal.target) < 0.004
        ) {
          cameraGoalRef.current = null;
        }
      }

      const model = activeModelRef.current;
      if (model) {
        // Skin shell opacity
        const targetSkinOpacity = showSkinRef.current ? 0.12 : 0;
        for (const m of model.skinMeshes) {
          const mat = m.material as THREE.MeshPhysicalMaterial;
          const diff = targetSkinOpacity - mat.opacity;
          if (Math.abs(diff) > 0.002) {
            mat.opacity += diff * lerpAlpha;
            stillAnimating = true;
          } else {
            mat.opacity = targetSkinOpacity;
          }
          m.visible = mat.opacity > 0.005;
        }

        // Skeleton visibility
        const targetSkelOpacity = showSkeletonRef.current ? 0.88 : 0;
        for (const m of model.skeletonMeshes) {
          const mat = m.material as THREE.MeshStandardMaterial;
          const diff = targetSkelOpacity - mat.opacity;
          if (Math.abs(diff) > 0.002) {
            mat.opacity += diff * lerpAlpha;
            stillAnimating = true;
          } else {
            mat.opacity = targetSkelOpacity;
          }
          m.visible = mat.opacity > 0.01;
        }

        // Muscle illumination & targeted point light
        const activeId = selectedIdRef.current;
        const hoverId = hoveredGroupIdRef.current;
        const selectedCenters: { center: THREE.Vector3; dir: THREE.Vector3 }[] = [];

        for (const entry of model.muscleEntries) {
          const isSelected = entry.groupId !== null && entry.groupId === activeId;
          const isHovered =
            !isSelected && entry.groupId !== null && entry.groupId === hoverId;

          const targetColor = isSelected
            ? COLOR_SELECTED
            : isHovered
              ? COLOR_HOVERED
              : entry.isAccessory
                ? COLOR_ACCESSORY
                : COLOR_UNSELECTED;

          const targetEmissive = isSelected
            ? EMISSIVE_SELECTED
            : isHovered
              ? EMISSIVE_HOVERED
              : EMISSIVE_UNSELECTED;

          const targetEmissiveIntensity = isSelected
            ? 0.95
            : isHovered
              ? 0.42
              : 0.14;

          const targetRoughness = isSelected ? 0.28 : isHovered ? 0.38 : 0.54;

          const intensityDiff = Math.abs(
            targetEmissiveIntensity - entry.material.emissiveIntensity
          );
          if (intensityDiff > 0.003) {
            entry.material.color.lerp(targetColor, lerpAlpha);
            entry.material.emissive.lerp(targetEmissive, lerpAlpha);
            entry.material.emissiveIntensity +=
              (targetEmissiveIntensity - entry.material.emissiveIntensity) *
              lerpAlpha;
            entry.material.roughness +=
              (targetRoughness - entry.material.roughness) * lerpAlpha;
            stillAnimating = true;
          } else {
            entry.material.color.copy(targetColor);
            entry.material.emissive.copy(targetEmissive);
            entry.material.emissiveIntensity = targetEmissiveIntensity;
            entry.material.roughness = targetRoughness;
          }

          if (isSelected) {
            selectedCenters.push({
              center: entry.worldCenter,
              dir: entry.outwardDir,
            });
          }
        }

        if (selectedCenters.length > 0) {
          lightGoal.set(0, 0, 0);
          for (const item of selectedCenters) {
            lightGoal.add(item.center).addScaledVector(item.dir, 0.36);
          }
          lightGoal.divideScalar(selectedCenters.length);
          muscleLight.position.lerp(lightGoal, lerpAlpha);
          const lightDiff = 3.2 - muscleLight.intensity;
          if (Math.abs(lightDiff) > 0.02) {
            muscleLight.intensity += lightDiff * lerpAlpha;
            stillAnimating = true;
          } else {
            muscleLight.intensity = 3.2;
          }
        } else if (muscleLight.intensity > 0.02) {
          muscleLight.intensity += (0 - muscleLight.intensity) * lerpAlpha;
          stillAnimating = true;
        } else {
          muscleLight.intensity = 0;
        }
      }

      dirtyRef.current = stillAnimating;
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener("start", handleControlsStart);
      controls.removeEventListener("change", handleControlsChange);
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("pointerleave", handlePointerLeave);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      controls.dispose();

      for (const cached of Object.values(modelCacheRef.current)) {
        if (!cached) continue;
        cached.root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            if (Array.isArray(obj.material)) {
              obj.material.forEach((m) => m.dispose());
            } else if (obj.material) {
              obj.material.dispose();
            }
          }
        });
      }
      modelCacheRef.current = { male: null, female: null };
      activeModelRef.current = null;

      ringOuterGeo.dispose();
      ringOuterMat.dispose();
      ringInnerGeo.dispose();
      ringInnerMat.dispose();
      discGeo.dispose();
      discMat.dispose();

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Load or switch Male / Female 3D model
  useEffect(() => {
    const pivotGroup = pivotGroupRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!pivotGroup || !camera || !controls) return;

    let cancelled = false;

    const activateModel = (prepared: PreparedModel) => {
      while (pivotGroup.children.length > 0) {
        pivotGroup.remove(pivotGroup.children[0]);
      }
      pivotGroup.add(prepared.root);
      activeModelRef.current = prepared;

      const baseDist = prepared.height * 1.62;
      baseDistanceRef.current = baseDist;
      const targetY = prepared.height * 0.52;

      controls.minDistance = prepared.height * 0.48;
      controls.maxDistance = prepared.height * 2.6;

      if (!cameraGoalRef.current) {
        controls.target.set(0, targetY, 0);
        const currentDist = camera.position.distanceTo(controls.target);
        if (currentDist > prepared.height * 2.6 || currentDist < prepared.height * 0.48) {
          camera.position.set(0.28, targetY + 0.14, baseDist);
        }
        controls.update();
      }
    };

    const cached = modelCacheRef.current[sex];
    if (cached) {
      activateModel(cached);
      queueMicrotask(() => {
        if (cancelled) return;
        setIsLoading(false);
        setLoadError(null);
      });
      return () => {
        cancelled = true;
      };
    }

    const load = async () => {
      setIsLoading(true);
      setLoadError(null);
      setLoadingProgress(0);
      try {
        await MeshoptDecoder.ready;
        const loader = new GLTFLoader();
        loader.setMeshoptDecoder(MeshoptDecoder);

        const gltf = await loader.loadAsync(MODEL_URLS[sex], (evt) => {
          if (cancelled) return;
          if (evt.total > 0) {
            setLoadingProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
          }
        });

        if (cancelled) return;

        const prepared = prepareLoadedModel(gltf.scene);
        modelCacheRef.current[sex] = prepared;
        activateModel(prepared);

        // Set initial graceful 3/4 front framing on first load
        cameraGoalRef.current = {
          azimuthRad: THREE.MathUtils.degToRad(14),
          polarRad: THREE.MathUtils.degToRad(82),
          distance: prepared.height * 1.62,
          target: new THREE.Vector3(0, prepared.height * 0.52, 0),
        };
        setIsLoading(false);
      } catch (err) {
        if (cancelled) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : "Failed to load 3D anatomy model."
        );
        setIsLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [sex]);

  // Execute programmatic camera commands (presets, +/-45° rotation, zoom, focusMuscle)
  useEffect(() => {
    if (!cameraCommand) return;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    const model = activeModelRef.current;
    if (!camera || !controls || !model) return;

    const offset = camera.position.clone().sub(controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    const baseDist = baseDistanceRef.current;

    if (cameraCommand.type === "preset") {
      cameraGoalRef.current = {
        azimuthRad: THREE.MathUtils.degToRad(cameraCommand.azimuthDeg),
        polarRad: THREE.MathUtils.degToRad(90 - cameraCommand.elevationDeg),
        distance: cameraCommand.zoomPct
          ? zoomPctToDistance(cameraCommand.zoomPct, baseDist)
          : spherical.radius,
        target: new THREE.Vector3(0, model.height * 0.52, 0),
      };
    } else if (cameraCommand.type === "rotate") {
      cameraGoalRef.current = {
        azimuthRad: spherical.theta + THREE.MathUtils.degToRad(cameraCommand.deltaDeg),
        polarRad: spherical.phi,
        distance: spherical.radius,
        target: controls.target.clone(),
      };
    } else if (cameraCommand.type === "zoom") {
      cameraGoalRef.current = {
        azimuthRad: spherical.theta,
        polarRad: spherical.phi,
        distance: zoomPctToDistance(cameraCommand.zoomPct, baseDist),
        target: controls.target.clone(),
      };
    } else if (cameraCommand.type === "focusMuscle") {
      scheduleFocusForMuscle(cameraCommand.muscleId, model);
    }
  }, [cameraCommand]);

  return (
    <div
      ref={containerRef}
      className="relative h-[420px] sm:h-[520px] w-full select-none overflow-hidden rounded-2xl touch-none"
      aria-label={`${sex} interactive 3D muscular anatomy model`}
    >
      {/* Subtle multi-layered stage aura behind the 3D body */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_62%_56%_at_50%_45%,rgba(244,63,94,0.16)_0%,rgba(56,189,248,0.08)_42%,transparent_74%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 bottom-3 h-10 rounded-full bg-rose-500/12 blur-2xl"
      />

      {/* Floating Frosted Glass Hover Muscle Tag */}
      {hoveredInfo && !isLoading && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full rounded-full border border-white/25 bg-black/60 px-3.5 py-1.5 text-[11px] font-medium text-white shadow-[0_10px_30px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.3)] backdrop-blur-xl whitespace-nowrap flex items-center gap-1.5"
          style={{
            left: Math.max(
              76,
              Math.min(hoveredInfo.x, hoveredInfo.containerWidth - 76)
            ),
            top: Math.max(36, hoveredInfo.y - 12),
          }}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-rose-400 shadow-[0_0_8px_#f43f5e]" />
          <span className="text-rose-200">{hoveredInfo.name}</span>
          {hoveredInfo.sideLabel !== "Center" && (
            <span className="text-text-muted font-mono">
              ({hoveredInfo.sideLabel})
            </span>
          )}
        </div>
      )}

      {/* Loading Overlay */}
      {isLoading && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black/45 backdrop-blur-sm">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/15 border-t-rose-400" />
          <p className="text-xs font-mono text-text-secondary tabular-nums">
            Loading 3D {sex} anatomy… {loadingProgress > 0 ? `${loadingProgress}%` : ""}
          </p>
        </div>
      )}

      {/* WebGL / Load Error Fallback */}
      {loadError && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 p-6 text-center bg-black/70">
          <p className="text-sm font-medium text-rose-300">
            Unable to initialize 3D anatomy viewport
          </p>
          <p className="text-xs text-text-secondary max-w-xs">{loadError}</p>
        </div>
      )}
    </div>
  );
}
