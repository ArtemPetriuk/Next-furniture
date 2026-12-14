"use client";

import React from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Lightformer,
  OrbitControls,
  useProgress,
} from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { Rotate3d } from "lucide-react";
import type { Model3dFeature, Model3dKey } from "./registry";
import { MilanoModel, milanoSize } from "./milano-model";
import { PufaModel, pufaSize } from "./pufa-model";
import { WardrobeModel, wardrobeSize } from "./wardrobe-model";

interface Props {
  model: Model3dKey;
  /** Колір оббивки (hex вибраного кольору). */
  color?: string;
  /** Назва варіанта («3-osobowa», «Duża (80cm)»): від неї залежать розміри моделі. */
  variant?: string;
  /** Вибрані додатки, які модель показує з анімацією. */
  features?: Model3dFeature[];
}

/** Колір, коли товар не має вибраного кольору (як на основному фото). */
const DEFAULT_COLOR: Record<Model3dKey, string> = {
  milano: "#ede6da",
  pufa: "#cdb89b",
  wardrobe: "#ffffff",
};

/** Розміри моделі (м) для камери; centerZ — зсув центру вперед, якщо щось висунуто. */
type ModelSize = { width: number; depth: number; height: number; centerZ?: number };

const SHADOW_SCALE: Record<Model3dKey, number> = { milano: 6, pufa: 3, wardrobe: 3.6 };

const parseSeats = (variant?: string) => {
  const n = parseInt(variant ?? "", 10);
  return Number.isFinite(n) && n >= 2 && n <= 6 ? n : 3;
};

/** «Duża (80cm)» → 0.8 м. */
const parseLength = (variant?: string) => {
  const cm = Number(variant?.match(/(\d+)\s*cm/i)?.[1]);
  return cm >= 30 && cm <= 250 ? cm / 100 : 0.8;
};

/** Напрямок камери: спереду-праворуч і трохи згори. */
const VIEW_DIR = new THREE.Vector3(1, 0.62, 1.55).normalize();

/**
 * Ставить камеру так, щоб модель вмістилась при будь-якому повороті,
 * і по ширині, і по висоті панелі (на телефоні панель вузька й висока).
 * Перший раз — одразу; коли модель потім росте (розкладений диван, підніжок),
 * камера плавно від'їжджає, зберігаючи кут, під яким дивиться покупець.
 */
const FitCamera: React.FC<{
  size: ModelSize;
}> = ({ size: { width, depth, height, centerZ = 0 } }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const viewport = useThree((s) => s.size);

  React.useLayoutEffect(() => {
    const aspect = viewport.width / Math.max(1, viewport.height);
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    // Радіус у плані: діагональ, бо модель обертається
    const radius = Math.hypot(width, depth) / 2;
    const fitW = radius / Math.tan(hFov / 2);
    const fitH = (height * 0.75 + radius * 0.5) / Math.tan(vFov / 2);
    const distance = Math.max(fitW, fitH) * 1.08 + radius * 0.4;

    const target = new THREE.Vector3(0, height * 0.42, centerZ);
    if (controls && placed.current) {
      controls.minDistance = Math.min(controls.minDistance, distance * 0.45);
      controls.maxDistance = Math.max(controls.maxDistance, distance * 1.6);
      goal.current = { distance, target, min: distance * 0.45, max: distance * 1.6 };
      return;
    }

    camera.position.copy(target).addScaledVector(VIEW_DIR, distance);
    camera.lookAt(target);
    camera.updateProjectionMatrix();

    if (controls) {
      controls.target.copy(target);
      controls.minDistance = distance * 0.45;
      controls.maxDistance = distance * 1.6;
      controls.update();
      placed.current = true;
    }
  }, [camera, controls, viewport.width, viewport.height, width, depth, height, centerZ]);

  const placed = React.useRef(false);
  const goal = React.useRef<{
    distance: number;
    target: THREE.Vector3;
    min: number;
    max: number;
  } | null>(null);
  const offset = React.useMemo(() => new THREE.Vector3(), []);

  useFrame((_, delta) => {
    const g = goal.current;
    if (!g || !controls) return;
    const k = 1 - Math.exp(-4 * Math.min(delta, 1 / 30));
    controls.target.lerp(g.target, k);
    offset.copy(camera.position).sub(controls.target);
    const d = offset.length();
    const next = d + (g.distance - d) * k;
    camera.position.copy(controls.target).addScaledVector(offset.normalize(), next);
    if (Math.abs(next - g.distance) < 0.003 && controls.target.distanceTo(g.target) < 0.003) {
      controls.minDistance = g.min;
      controls.maxDistance = g.max;
      goal.current = null;
    }
    controls.update();
  });

  return null;
};

/**
 * Студійне освітлення без зовнішніх HDR-файлів. Memo без пропсів тут обов'язковий:
 * drei перезнімає оточення щоразу, як міняються children, а three при повторному
 * знімку псує його, якщо в сцені є ще одна карта оточення іншого розміру (скло й
 * дзеркало шафи). Тоді після першого ж кліку модель темнішала, а тіні різкішали.
 */
const StudioEnvironment = React.memo(function StudioEnvironment() {
  return (
    <Environment resolution={256}>
      <Lightformer intensity={1.2} position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[8, 8, 1]} />
      <Lightformer intensity={0.9} position={[-5, 1.5, 2]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
      <Lightformer intensity={0.6} position={[5, 1.5, -2]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} />
      <Lightformer intensity={0.5} position={[0, 1.5, 6]} scale={[8, 3, 1]} />
    </Environment>
  );
});

/** Без WebGL (старий браузер, вимкнене прискорення) показуємо повідомлення, а не порожнє місце. */
class WebGLBoundary extends React.Component<
  { children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) {
      return (
        <div className="flex h-full items-center justify-center p-6 text-center text-sm text-gray-500">
          Twoja przeglądarka nie może wyświetlić modelu 3D.
        </div>
      );
    }
    return this.props.children;
  }
}

/** Індикатор, поки завантажується файл моделі. */
const ModelLoading: React.FC = () => {
  const { active, progress } = useProgress();
  if (!active) return null;
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <div className="rounded-full bg-white/85 px-3 py-1.5 text-xs font-medium text-gray-600 shadow-sm backdrop-blur-sm">
        Ładowanie modelu 3D… {Math.round(progress)}%
      </div>
    </div>
  );
};

export default function ProductViewer3D({ model, color, variant, features = [] }: Props) {
  const [touched, setTouched] = React.useState(false);
  const [lidOpen, setLidOpen] = React.useState(false);
  const leather = features.includes("leather");
  const hasBed = features.includes("bed");
  // Механізм щойно вибрали → одразу розкладаємо, щоб було видно, що він робить
  const [bedOpen, setBedOpen] = React.useState(hasBed);
  React.useEffect(() => setBedOpen(hasBed), [hasBed]);
  const upholstery = color ?? DEFAULT_COLOR[model];
  const seats = parseSeats(variant);
  const length = parseLength(variant);
  const footstool = features.includes("footstool");
  // Шафа: щойно вибрали LED чи вішаки — відчиняємо дверцята, щоб було видно анімацію
  const led = features.includes("led");
  const hangers = features.includes("hangers");
  const [doorsOpen, setDoorsOpen] = React.useState(led || hangers);
  const prevAddons = React.useRef({ led, hangers });
  React.useEffect(() => {
    const prev = prevAddons.current;
    if ((led && !prev.led) || (hangers && !prev.hangers)) setDoorsOpen(true);
    prevAddons.current = { led, hangers };
  }, [led, hangers]);
  const size = React.useMemo<ModelSize>(
    () =>
      model === "milano"
        ? milanoSize(seats, { bedOpen: hasBed && bedOpen, footstool })
        : model === "wardrobe"
          ? wardrobeSize({ open: doorsOpen })
          : pufaSize(length),
    [model, seats, length, hasBed, bedOpen, footstool, doorsOpen],
  );
  // Центр обертання з першого кадру (далі ним керує FitCamera): інакше модель
  // спершу малюється вище, ніж треба, і стрибає на місце
  const [initialTarget] = React.useState(
    () => new THREE.Vector3(0, size.height * 0.42, size.centerZ ?? 0),
  );

  return (
    <div className="relative h-full w-full bg-gradient-to-b from-[#faf8f5] to-[#e9e4dc] duration-300 animate-in fade-in">
      <WebGLBoundary>
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [3, 1.9, 4], fov: 35 }}
          onCreated={({ gl }) => {
            // Нейтральна тонова крива менше спотворює кольори тканин, ніж стандартна ACES
            gl.toneMapping = THREE.NeutralToneMapping;
            gl.toneMappingExposure = 0.9;
          }}
          aria-label="Model 3D produktu"
        >
          <hemisphereLight args={["#ffffff", "#d9d0c3", 0.35]} />
          <directionalLight
            position={[2.5, 4.5, 3]}
            intensity={2.4}
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.0004}
            shadow-normalBias={0.02}
            shadow-camera-left={-2.5}
            shadow-camera-right={2.5}
            shadow-camera-top={2.5}
            shadow-camera-bottom={-2.5}
          />
          <StudioEnvironment />

          {/* Пуф вантажиться як GLB; поки файл іде, сцена порожня, а зверху індикатор. Диван і шафа — у коді */}
          <React.Suspense fallback={null}>
            {model === "milano" ? (
              <MilanoModel
                color={upholstery}
                seats={seats}
                leather={leather}
                pillows={features.includes("pillows")}
                footstool={footstool}
                bedOpen={hasBed && bedOpen}
              />
            ) : model === "wardrobe" ? (
              <WardrobeModel
                color={upholstery}
                variant={variant}
                open={doorsOpen}
                led={led}
                hangers={hangers}
                onToggle={() => setDoorsOpen((v) => !v)}
              />
            ) : (
              <PufaModel
                color={upholstery}
                length={length}
                open={lidOpen}
                leather={leather}
                onToggle={() => setLidOpen((v) => !v)}
              />
            )}
          </React.Suspense>
          <FitCamera size={size} />

          <ContactShadows
            position={[0, 0.001, 0]}
            opacity={0.65}
            scale={SHADOW_SCALE[model]}
            blur={2.2}
            far={1.2}
            resolution={512}
          />
          <OrbitControls
            makeDefault
            target={initialTarget}
            enablePan={false}
            enableDamping
            minPolarAngle={0.2}
            maxPolarAngle={Math.PI / 2.1}
            autoRotate={!touched}
            autoRotateSpeed={0.7}
            onStart={() => setTouched(true)}
          />
        </Canvas>
      </WebGLBoundary>

      <ModelLoading />

      <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-xs font-medium text-gray-600 shadow-sm backdrop-blur-sm">
        <Rotate3d size={14} />
        Przeciągnij, aby obrócić
      </div>

      {model === "pufa" && (
        <button
          type="button"
          onClick={() => setLidOpen((v) => !v)}
          aria-pressed={lidOpen}
          className="absolute right-3 top-3 rounded-full bg-white/80 px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm backdrop-blur-sm transition hover:bg-white hover:text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
        >
          {lidOpen ? "Zamknij schowek" : "Otwórz schowek"}
        </button>
      )}

      {model === "wardrobe" && (
        <button
          type="button"
          onClick={() => setDoorsOpen((v) => !v)}
          aria-pressed={doorsOpen}
          className="absolute right-3 top-3 rounded-full bg-white/80 px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm backdrop-blur-sm transition hover:bg-white hover:text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
        >
          {doorsOpen ? "Zamknij szafę" : "Otwórz szafę"}
        </button>
      )}

      {model === "milano" && hasBed && (
        <button
          type="button"
          onClick={() => setBedOpen((v) => !v)}
          aria-pressed={bedOpen}
          className="absolute right-3 top-3 rounded-full bg-white/80 px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm backdrop-blur-sm transition hover:bg-white hover:text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
        >
          {bedOpen ? "Złóż sofę" : "Rozłóż sofę"}
        </button>
      )}
    </div>
  );
}
