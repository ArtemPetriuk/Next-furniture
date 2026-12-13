import React from "react";
import * as THREE from "three";
import { ThreeEvent, useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { leatherNormal } from "./textures";

/**
 * Pufa: модель зроблена в Blender за фото товару (scripts/blender/build_pufa.py)
 * і лежить у public/models як GLB, по файлу на кожен розмір.
 * Тканина в GLB — сіра (букле + запечене затінення), колір товару множиться в коді.
 * Кришка — вузол «Lid» з віссю на задньому краї; амортизатори малюються тут,
 * бо вони рухаються разом із кришкою.
 * Оббивка шкірою (додаток): копія подушки з матеріалом шкіри; межа між тканиною
 * і шкірою пробігає по подушці по діагоналі зі світною «строчкою» (шейдер).
 */

// Розміри з Blender-скрипта, м
const MAX_DEPTH = 0.384;
const LEG_H = 0.105;
const FRAME_H = 0.042;
const FLOOR_T = 0.01;
const WALL = 0.016;
const CUSH_H = 0.122;
const BOX_TOP = LEG_H + FRAME_H;
const OPEN_ANGLE = -0.87; // ~50°, як на фото
const PEEK_ANGLE = -0.05; // кришка ледь піднімається під курсором
/** Запечене затінення робить тканину темнішою; підсилюємо колір, щоб він відповідав hex. */
const FABRIC_GAIN = 1.22;

/** Шкіра без запеченого затінення світліша за тканину; трохи притемнюємо. */
const LEATHER_GAIN = 0.9;
/** Скільки секунд шкіра «натягується» на подушку. */
const WRAP_SECONDS = 1.5;
/** Розмір одного повтору зерна шкіри, м. */
const GRAIN_TILE = 0.07;
/** Напрямок, у якому біжить межа (локальні осі подушки: x — довжина, y — висота). */
const SWEEP_DIR = new THREE.Vector3(1, 0.3, 0.45).normalize();

const STRUT_BODY = 0.085;
const STRUT_ROD = 0.085;

/** Є дві моделі: 80 і 40 см. */
const modelLength = (length: number) => (length >= 0.6 ? 0.8 : 0.4);
const modelUrl = (length: number) => `/models/pufa-${Math.round(modelLength(length) * 100)}.glb`;

/** Розміри (м) для камери; висота — з відкритою кришкою, щоб вона не виходила за кадр. */
export const pufaSize = (length: number) => {
  const width = modelLength(length);
  const depth = Math.min(MAX_DEPTH, width);
  return {
    width,
    depth,
    height: BOX_TOP + depth * Math.sin(-OPEN_ANGLE) + CUSH_H * 0.6,
  };
};

type SweepUniforms = {
  uSweepEdge: { value: number };
  uSweepDir: { value: THREE.Vector3 };
  uSweepGlow: { value: number };
};

/** Додає в шейдер координату вздовж SWEEP_DIR; `body` — код на початку fragment main. */
const patchSweep = (
  material: THREE.Material,
  uniforms: SweepUniforms,
  key: string,
  body: string,
  emissive = "",
) => {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSweepPos;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSweepPos = transformed;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vSweepPos;\nuniform float uSweepEdge;\nuniform vec3 uSweepDir;\nuniform float uSweepGlow;",
      )
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>\nfloat sweepS = dot(vSweepPos, uSweepDir);\n${body}`,
      )
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${emissive}`);
  };
  material.customProgramCacheKey = () => key;
  material.needsUpdate = true;
};

/** Скільки метрів поверхні припадає на одиницю UV (UV подушки — розгортка з Blender). */
const metresPerUv = (geometry: THREE.BufferGeometry) => {
  const pos = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  if (!pos || !uv) return 1;
  const index = geometry.getIndex();
  const count = index ? index.count : pos.count;
  const at = (i: number) => (index ? index.getX(i) : i);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  let area3d = 0;
  let areaUv = 0;
  for (let i = 0; i + 2 < count; i += 3) {
    const [i0, i1, i2] = [at(i), at(i + 1), at(i + 2)];
    a.fromBufferAttribute(pos, i0);
    b.fromBufferAttribute(pos, i1).sub(a);
    c.fromBufferAttribute(pos, i2).sub(a);
    area3d += b.cross(c).length() / 2;
    const u0 = uv.getX(i0);
    const v0 = uv.getY(i0);
    areaUv +=
      Math.abs((uv.getX(i1) - u0) * (uv.getY(i2) - v0) - (uv.getX(i2) - u0) * (uv.getY(i1) - v0)) / 2;
  }
  return areaUv > 0 ? Math.sqrt(area3d / areaUv) : 1;
};

const easeInOut = (t: number) => t * t * (3 - 2 * t);

interface Props {
  color: string;
  /** Довжина в метрах (з варіанта). */
  length: number;
  open: boolean;
  onToggle: () => void;
  /** Обрано додаток «оббивка шкірою». */
  leather?: boolean;
}

export const PufaModel: React.FC<Props> = ({ color, length, open, onToggle, leather = false }) => {
  const width = modelLength(length);
  const depth = Math.min(MAX_DEPTH, width);
  const { scene } = useGLTF(modelUrl(length));
  const [hovered, setHovered] = React.useState(false);

  const { lid, fabric, cushion } = React.useMemo(() => {
    let fabricMat: THREE.MeshPhysicalMaterial | null = null;
    let cushionMesh: THREE.Mesh | null = null;
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const mat = mesh.material as THREE.MeshPhysicalMaterial;
      if (mat.name === "Fabric") {
        fabricMat = mat;
        cushionMesh = mesh;
      }
    });
    return {
      lid: scene.getObjectByName("Lid") ?? null,
      fabric: fabricMat as THREE.MeshPhysicalMaterial | null,
      cushion: cushionMesh as THREE.Mesh | null,
    };
  }, [scene]);

  // --- Шкіра: копія подушки, межа «тканина/шкіра» біжить уздовж SWEEP_DIR ---
  const wrap = React.useMemo(() => {
    if (!cushion || !fabric) return null;
    const geometry = cushion.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    // Проєкції кутів подушки на напрямок → де межа починається і закінчується
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Vector3(
        i & 1 ? box.max.x : box.min.x,
        i & 2 ? box.max.y : box.min.y,
        i & 4 ? box.max.z : box.min.z,
      );
      const d = p.dot(SWEEP_DIR);
      min = Math.min(min, d);
      max = Math.max(max, d);
    }

    // Уніформи спільні для тканини й шкіри: обидві знають, де межа
    const uniforms: SweepUniforms = (fabric.userData.sweep ??= {
      uSweepEdge: { value: -1e3 },
      uSweepDir: { value: SWEEP_DIR },
      uSweepGlow: { value: 0 },
    });
    if (!fabric.userData.sweepPatched) {
      // Тканина зникає там, де вже лягла шкіра
      patchSweep(fabric, uniforms, "pufa-fabric-sweep", "if (sweepS < uSweepEdge) discard;");
      fabric.userData.sweepPatched = true;
    }

    const grain = leatherNormal().clone();
    grain.needsUpdate = true;
    const repeat = metresPerUv(geometry) / GRAIN_TILE;
    grain.repeat.set(repeat, repeat);

    const material = new THREE.MeshPhysicalMaterial({
      name: "UpholsteryLeather",
      color: color,
      roughness: 0.42,
      clearcoat: 0.35,
      clearcoatRoughness: 0.35,
      normalMap: grain,
      normalScale: new THREE.Vector2(0.45, 0.45),
    });
    patchSweep(
      material,
      uniforms,
      "pufa-leather-sweep",
      "if (sweepS >= uSweepEdge) discard;",
      // Світна «строчка» на краю шкіри, поки вона натягується
      "totalEmissiveRadiance += vec3(1.0, 0.86, 0.62) * uSweepGlow * (1.0 - smoothstep(0.0, 0.022, uSweepEdge - sweepS));",
    );

    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = "CushionLeather";
    mesh.receiveShadow = true;
    mesh.castShadow = false; // тінь і так дає подушка з тканиною
    mesh.visible = false;
    return { mesh, material, grain, uniforms, min: min - 0.01, max: max + 0.01 };
    // Колір далі міняється в useFrame
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cushion, fabric]);

  React.useEffect(() => {
    if (!wrap || !cushion) return;
    cushion.add(wrap.mesh);
    return () => {
      cushion.remove(wrap.mesh);
      cushion.scale.set(1, 1, 1);
      // Модель з кешу useGLTF: при наступному відкритті тканина має бути цілою
      wrap.uniforms.uSweepEdge.value = -1e3;
      wrap.uniforms.uSweepGlow.value = 0;
      wrap.material.dispose();
      wrap.grain.dispose();
    };
  }, [wrap, cushion]);

  const leatherTarget = React.useMemo(
    () => new THREE.Color(color).multiplyScalar(LEATHER_GAIN),
    [color],
  );
  const wrapProgress = React.useRef(0);

  // Колір: одразу правильний на першому кадрі, далі плавно до нового
  const target = React.useMemo(() => new THREE.Color(color).multiplyScalar(FABRIC_GAIN), [color]);
  const firstFrame = React.useRef(true);

  const motion = React.useRef({ angle: 0, velocity: 0 });
  const struts = React.useRef<(THREE.Group | null)[]>([]);
  const rods = React.useRef<(THREE.Group | null)[]>([]);
  const strutX = width / 2 - WALL - 0.012;
  const anchor = React.useMemo(
    () => new THREE.Vector3(0, LEG_H + FLOOR_T + 0.012, -depth / 2 + depth * 0.12),
    [depth],
  );
  const lidMount = React.useMemo(() => new THREE.Vector3(0, -0.002, depth * 0.42), [depth]);
  const tmp = React.useMemo(
    () => ({ b: new THREE.Vector3(), dir: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) }),
    [],
  );

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 1 / 30);
    if (fabric) {
      if (firstFrame.current) fabric.color.copy(target);
      else fabric.color.lerp(target, 1 - Math.exp(-8 * delta));
      fabric.sheenColor.copy(fabric.color).offsetHSL(0, 0, 0.1);
    }
    if (wrap) {
      if (firstFrame.current) wrap.material.color.copy(leatherTarget);
      else wrap.material.color.lerp(leatherTarget, 1 - Math.exp(-8 * delta));

      // Шкіра натягується (або знімається) з постійною швидкістю, межа — з пом'якшенням
      const goalWrap = leather ? 1 : 0;
      const t = wrapProgress.current;
      const next =
        t < goalWrap
          ? Math.min(goalWrap, t + delta / WRAP_SECONDS)
          : Math.max(goalWrap, t - delta / WRAP_SECONDS);
      wrapProgress.current = next;
      const eased = easeInOut(next);
      const moving = next > 0 && next < 1;
      wrap.uniforms.uSweepEdge.value =
        next <= 0 ? -1e3 : next >= 1 ? 1e3 : THREE.MathUtils.lerp(wrap.min, wrap.max, eased);
      wrap.uniforms.uSweepGlow.value = moving ? Math.sin(Math.PI * next) * 1.6 : 0;
      wrap.mesh.visible = next > 0;
      // Подушка ледь «дихає», поки на неї лягає матеріал
      if (cushion) {
        const puff = Math.sin(Math.PI * next) * 0.035;
        cushion.scale.set(1 + puff * 0.3, 1 + puff, 1 + puff * 0.3);
      }
    }
    firstFrame.current = false;

    // Пружина з легким «відскоком», як у газового підйомника
    const s = motion.current;
    const goal = open ? OPEN_ANGLE : hovered ? PEEK_ANGLE : 0;
    s.velocity += ((goal - s.angle) * 60 - s.velocity * 13) * delta;
    s.angle += s.velocity * delta;
    if (s.angle > 0) {
      // Кришка лягає на раму, а не провалюється в неї
      s.angle = 0;
      s.velocity = 0;
    }
    if (lid) lid.rotation.x = s.angle;

    // Амортизатори: від точки на бічній стінці до точки на кришці, що обертається
    const cos = Math.cos(s.angle);
    const sin = Math.sin(s.angle);
    tmp.b.set(
      0,
      BOX_TOP + lidMount.y * cos - lidMount.z * sin,
      -depth / 2 + lidMount.y * sin + lidMount.z * cos,
    );
    tmp.dir.copy(tmp.b).sub(anchor).normalize();
    struts.current.forEach((body, i) => {
      const rod = rods.current[i];
      if (!body || !rod) return;
      const x = i === 0 ? -strutX : strutX;
      body.position.set(x, anchor.y, anchor.z);
      body.quaternion.setFromUnitVectors(tmp.up, tmp.dir);
      rod.position.set(x, tmp.b.y, tmp.b.z);
      rod.quaternion.copy(body.quaternion);
    });
  });

  // Клік, а не кінець обертання камери (тоді палець встиг зрушити)
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 5) return;
    onToggle();
  };
  const hover = (on: boolean) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(on);
    document.body.style.cursor = on ? "pointer" : "";
  };
  React.useEffect(() => () => void (document.body.style.cursor = ""), []);

  return (
    <group>
      <primitive
        object={scene}
        onClick={handleClick}
        onPointerOver={hover(true)}
        onPointerOut={hover(false)}
      />
      {[0, 1].map((i) => (
        <React.Fragment key={i}>
          <group ref={(el) => void (struts.current[i] = el)}>
            <mesh position={[0, STRUT_BODY / 2, 0]} castShadow>
              <cylinderGeometry args={[0.0065, 0.0065, STRUT_BODY, 12]} />
              <meshStandardMaterial color="#1f1f21" metalness={0.8} roughness={0.35} />
            </mesh>
          </group>
          <group ref={(el) => void (rods.current[i] = el)}>
            <mesh position={[0, -STRUT_ROD / 2, 0]}>
              <cylinderGeometry args={[0.003, 0.003, STRUT_ROD, 10]} />
              <meshStandardMaterial color="#d8d8dc" metalness={1} roughness={0.18} />
            </mesh>
          </group>
        </React.Fragment>
      ))}
    </group>
  );
};
