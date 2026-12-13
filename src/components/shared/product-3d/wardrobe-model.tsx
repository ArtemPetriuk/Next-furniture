import React from "react";
import * as THREE from "three";
import { ThreeEvent, useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { approach, smooth, spring } from "./anim";
import { fabricBump, mirrorSheen, oakGrain, roomEnv } from "./textures";

/**
 * Szafa 3-drzwiowa: корпус з карнизом, фігурний цоколь з ніжками, троє дверцят
 * у рамках (скло; у варіанті «Z lustrem» праві — дзеркало), усередині полиці,
 * штанга з одягом і коробки. Усе будується в коді, розміри в метрах.
 * Дверцята відчиняються кліком. Додатки: LED вмикається, коли дверцята
 * відчиняються (датчик руху); преміум-вішаки по одному заїжджають на штангу.
 */

const W = 1.3; // ширина корпусу
const D = 0.58; // глибина корпусу
const T = 0.022; // товщина плити
const BACK_T = 0.008;
const PLINTH_H = 0.12;
const CARCASS_TOP = 1.98;
const DOOR_Y0 = PLINTH_H + 0.04;
const DOOR_Y1 = CARCASS_TOP - 0.07;
const DOOR_T = 0.022;
const STILE = 0.062; // ширина рамки дверцят
const RAIL_TOP = 0.066;
const RAIL_BOTTOM = 0.08;
const CORNICE_OUT = 0.088; // наскільки карниз виступає
const CORNICE_H = 0.13;
const CORNICE_Y = CARCASS_TOP - 0.04;
const HEIGHT = CORNICE_Y + CORNICE_H;

const INNER_W = W - 2 * T;
const DOOR_W = INNER_W / 3;
const X_LEFT = -W / 2 + T;
const X_RIGHT = W / 2 - T;
const X_DIV = X_LEFT + 2 * DOOR_W; // перегородка за межею 2-х і 3-х дверцят
const FLOOR_Y = PLINTH_H + T;
const CEIL_Y = CARCASS_TOP - T;
const Z_BACK = -D / 2 + BACK_T;
const Z_FRONT_IN = D / 2 - DOOR_T - 0.006; // до тильного боку дверцят
const SHELF_D = Z_FRONT_IN - Z_BACK - 0.01;
const SHELF_Z = Z_BACK + SHELF_D / 2;
const RAIL_Z = (Z_BACK + Z_FRONT_IN) / 2;

const OPEN_ANGLE = 1.75; // ~100°
const PEEK_ANGLE = 0.07; // дверцята ледь прочиняються під курсором
const LED_COLOR = "#ffcb8a";

/** Полиці для відділення з полицями (верх кожної). */
const SHELF_YS = [0.48, 0.84, 1.2, 1.56];
const TOP_SHELF_Y = 1.68; // над штангою
const RAIL_Y = 1.6;
const LOW_SHELF_Y = 0.46; // під одягом

export type WardrobeLayout = "shelves" | "rail" | "mirror";

/** «Z półkami» / «Z drążkiem» / «Z lustrem» → що всередині й на фасаді. */
export const parseWardrobeLayout = (variant?: string): WardrobeLayout =>
  /półk|polk/i.test(variant ?? "") ? "shelves" : /lustr/i.test(variant ?? "") ? "mirror" : "rail";

/** Розміри (м) для камери; відчинені дверцята виходять уперед. */
export const wardrobeSize = ({ open = false }: { open?: boolean } = {}) => {
  const back = D / 2 + CORNICE_OUT;
  const front = open ? D / 2 + DOOR_W * 0.98 : back;
  return {
    width: W + 2 * CORNICE_OUT,
    depth: back + front,
    height: HEIGHT,
    centerZ: (front - back) / 2,
  };
};

interface Props {
  color: string;
  variant?: string;
  open: boolean;
  led?: boolean;
  hangers?: boolean;
  onToggle?: () => void;
}

// ---------------------------------------------------------------------------
// Матеріали

/** Світлий колір без відтінку — фарба, насичений тепло-коричневий — дуб. */
const isWood = (hex: string) => {
  const hsl = { h: 0, s: 0, l: 0 };
  new THREE.Color(hex).getHSL(hsl);
  return hsl.s > 0.22 && hsl.l > 0.2 && hsl.l < 0.85;
};

/**
 * Фасад і корпус. Колір плавно переходить до нового; для дуба зверху
 * проступають волокна (шейдер бере координати з геометрії, тож UV не потрібні
 * і волокна йдуть уздовж довгого боку кожної деталі).
 */
const usePaint = (hex: string) => {
  const { material, grain } = React.useMemo(() => {
    const grain = { value: isWood(hex) ? 1 : 0 };
    // Світліше оточення: біла фарба інакше виходить сірою
    const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.5, envMapIntensity: 1.35 });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uOak = { value: oakGrain() };
      shader.uniforms.uGrain = grain;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec3 vOakPos;\nvarying vec3 vOakNormal;",
        )
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvOakPos = position;\nvOakNormal = normal;",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec3 vOakPos;\nvarying vec3 vOakNormal;\nuniform sampler2D uOak;\nuniform float uGrain;",
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          {
            vec3 n = abs(vOakNormal);
            // Волокна вздовж висоти на вертикальних гранях, уздовж ширини — на горизонтальних
            vec2 p = n.y > 0.5 ? vOakPos.zx : (n.x > 0.5 ? vOakPos.zy : vOakPos.xy);
            vec3 g = texture2D(uOak, p * vec2(1.6, 0.35)).rgb;
            diffuseColor.rgb *= mix(vec3(1.0), g * 1.16, uGrain);
          }`,
        );
    };
    return { material: m, grain };
    // Колір і волокна далі міняються в useFrame, тут лише початкові
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const target = React.useMemo(() => new THREE.Color(hex), [hex]);
  const wood = isWood(hex);
  useFrame((_, delta) => {
    const k = 1 - Math.exp(-8 * delta);
    material.color.lerp(target, k);
    grain.value += ((wood ? 1 : 0) - grain.value) * k;
    material.roughness = THREE.MathUtils.lerp(0.48, 0.62, grain.value);
  });

  React.useEffect(() => () => material.dispose(), [material]);
  return material;
};

const useStatic = () => {
  const materials = React.useMemo(() => {
    const room = roomEnv();
    const fabric = (color: string) =>
      new THREE.MeshStandardMaterial({
        color,
        roughness: 1,
        bumpMap: fabricBump(),
        bumpScale: 0.8,
        envMapIntensity: 0.6,
      });
    return {
      // Нутро світле й тепле, як на фото; трохи притемнене (усередині менше світла)
      interior: new THREE.MeshStandardMaterial({
        color: "#efe5d3",
        roughness: 0.7,
        envMapIntensity: 0.55,
      }),
      glass: new THREE.MeshPhysicalMaterial({
        color: "#eef5f3",
        roughness: 0.03,
        metalness: 0,
        transparent: true,
        opacity: 0.16,
        envMap: room,
        envMapIntensity: 1.3,
        depthWrite: false,
      }),
      mirror: new THREE.MeshStandardMaterial({
        color: "#e2e9ec",
        metalness: 1,
        roughness: 0.035,
        envMap: room,
      }),
      sheen: new THREE.MeshBasicMaterial({
        map: mirrorSheen(),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
      nickel: new THREE.MeshStandardMaterial({ color: "#c9c9c6", metalness: 1, roughness: 0.28 }),
      chrome: new THREE.MeshStandardMaterial({ color: "#e4e4e4", metalness: 1, roughness: 0.12 }),
      hook: new THREE.MeshStandardMaterial({ color: "#3b3b3e", metalness: 0.8, roughness: 0.35 }),
      hangerWood: new THREE.MeshStandardMaterial({ color: "#dcbc8f", roughness: 0.45 }),
      hangerPlain: new THREE.MeshStandardMaterial({ color: "#2a2a2c", roughness: 0.6 }),
      boxGrey: fabric("#4a4f57"),
      boxWood: new THREE.MeshStandardMaterial({ color: "#a8784f", roughness: 0.6 }),
      led: new THREE.MeshStandardMaterial({
        color: "#f3f0ea",
        roughness: 0.4,
        emissive: LED_COLOR,
        emissiveIntensity: 0,
      }),
      sensorLens: new THREE.MeshStandardMaterial({
        color: "#1b1b1d",
        roughness: 0.15,
        emissive: "#ff5a3c",
        emissiveIntensity: 0,
      }),
      clothes: {
        brown: fabric("#6e5a45"),
        black: fabric("#222225"),
        charcoal: fabric("#2f3138"),
        cream: fabric("#e6dac3"),
        oat: fabric("#d4c3a3"),
        stone: fabric("#b5a892"),
        grey: fabric("#8a8f96"),
        navy: fabric("#3d4b63"),
        rust: fabric("#a3502f"),
        sage: fabric("#7d8a6e"),
      },
    };
  }, []);

  React.useEffect(
    () => () => {
      const { clothes, ...rest } = materials;
      [...Object.values(rest), ...Object.values(clothes)].forEach((m) => m.dispose());
    },
    [materials],
  );
  return materials;
};

type Mats = ReturnType<typeof useStatic>;

// ---------------------------------------------------------------------------
// Геометрія

/** Профіль карниза: [виступ, висота] від стінки корпусу вгору; дубль точки — гострий кут. */
const corniceProfile = (): [number, number][] => {
  const pts: [number, number][] = [
    [0, 0],
    [0, 0],
    [0.012, 0],
    [0.012, 0],
    [0.012, 0.02],
    [0.012, 0.02],
    [0.024, 0.026],
    [0.024, 0.026],
  ];
  // Велика викружка (cove): центр зовні й знизу, тож поверхня вгнута
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI - (i / 10) * (Math.PI / 2);
    pts.push([0.077 + 0.053 * Math.cos(a), 0.026 + 0.064 * Math.sin(a)]);
  }
  pts.push(
    [0.077, 0.09],
    [0.081, 0.09],
    [0.081, 0.09],
    [0.081, 0.104],
    [0.081, 0.104],
    // Валик під верхньою полицею карниза
    [0.085, 0.106],
    [0.088, 0.111],
    [0.088, 0.111],
    [0.088, CORNICE_H],
  );
  return pts;
};

/** Протягує профіль уздовж замкненого контуру зі скосами в кутах. */
const sweepGeometry = (profile: [number, number][], path: [number, number][]) => {
  const n = path.length;
  const normals = path.map((a, i) => {
    const b = path[(i + 1) % n];
    const e = new THREE.Vector2(b[0] - a[0], b[1] - a[1]).normalize();
    return new THREE.Vector2(-e.y, e.x); // нормаль назовні від контуру
  });
  const miter = path.map((_, i) => {
    const n1 = normals[(i - 1 + n) % n];
    const n2 = normals[i];
    return n1.clone().add(n2).divideScalar(1 + n1.dot(n2));
  });

  const positions: number[] = [];
  const indices: number[] = [];
  for (let s = 0; s < n; s++) {
    const ends = [s, (s + 1) % n];
    const base = positions.length / 3;
    for (const i of ends) {
      for (const [d, y] of profile) {
        positions.push(path[i][0] + miter[i].x * d, y, path[i][1] + miter[i].y * d);
      }
    }
    const m = profile.length;
    for (let j = 0; j < m - 1; j++) {
      const a = base + j;
      const b = base + m + j;
      indices.push(a, b, b + 1, a, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
};

/** Фартух цоколя з вирізом-аркою між фігурними ніжками. */
const apronGeometry = (half: number) => {
  const foot = 0.07;
  const archY = 0.066;
  const s = new THREE.Shape();
  s.moveTo(-half, 0);
  s.lineTo(-half + foot, 0);
  s.bezierCurveTo(-half + foot, 0.04, -half + foot + 0.025, archY, -half + foot + 0.09, archY);
  s.lineTo(half - foot - 0.09, archY);
  s.bezierCurveTo(half - foot - 0.025, archY, half - foot, 0.04, half - foot, 0);
  s.lineTo(half, 0);
  s.lineTo(half, PLINTH_H - 0.018);
  s.lineTo(-half, PLINTH_H - 0.018);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 10,
  });
  g.translate(0, 0, -0.016);
  return g;
};

/** Вішак (вид збоку: плечики трикутником з перекладиною), центр — вісь штанги. */
const HANGER_DROP = 0.066; // від осі штанги до верху плечиків
const hangerBodyGeometry = () => {
  const s = new THREE.Shape();
  s.moveTo(0, 0.01);
  s.quadraticCurveTo(0.12, -0.035, 0.222, -0.132);
  s.quadraticCurveTo(0.236, -0.15, 0.222, -0.17);
  s.lineTo(-0.222, -0.17);
  s.quadraticCurveTo(-0.236, -0.15, -0.222, -0.132);
  s.quadraticCurveTo(-0.12, -0.035, 0, 0.01);
  const hole = new THREE.Path();
  hole.moveTo(0, -0.03);
  hole.lineTo(0.17, -0.146);
  hole.lineTo(-0.17, -0.146);
  hole.closePath();
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 8,
  });
  g.translate(0, -HANGER_DROP, -0.004);
  g.rotateY(Math.PI / 2); // площина вішака — уздовж глибини шафи
  return g;
};

const hookGeometry = () => {
  const r = 0.0175; // радіус гачка навколо штанги
  const pts = [
    [0, -HANGER_DROP + 0.005],
    [0, -0.038],
    [0.01, -0.018],
    [r, 0],
    [r * 0.7, r * 0.72],
    [0, r],
    [-r * 0.7, r * 0.72],
    [-r, 0],
    [-r * 0.82, -r * 0.5],
  ].map(([u, v]) => new THREE.Vector3(0, v, u));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.0026, 6);
};

/** Силует одягу на вішаку (піджак, пальто, светр), м'які краї; центр — вісь штанги. */
const garmentGeometry = (length: number, thick: number, wide = 0.2) => {
  const s = new THREE.Shape();
  const top = -HANGER_DROP + 0.012;
  s.moveTo(-0.05, top);
  s.lineTo(-wide, top - 0.05);
  s.quadraticCurveTo(-wide - 0.018, top - 0.07, -wide - 0.02, top - 0.12);
  s.lineTo(-wide - 0.022, top - length * 0.62);
  s.lineTo(-wide + 0.012, top - length * 0.64);
  s.lineTo(-wide + 0.016, top - length);
  s.lineTo(wide - 0.016, top - length);
  s.lineTo(wide - 0.012, top - length * 0.64);
  s.lineTo(wide + 0.022, top - length * 0.62);
  s.lineTo(wide + 0.02, top - 0.12);
  s.quadraticCurveTo(wide + 0.018, top - 0.07, wide, top - 0.05);
  s.lineTo(0.05, top);
  s.quadraticCurveTo(0, top - 0.045, -0.05, top);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: thick * 0.4,
    bevelEnabled: true,
    bevelThickness: thick * 0.3,
    bevelSize: 0.018,
    bevelSegments: 3,
    curveSegments: 6,
  });
  g.translate(0, 0, -thick * 0.2);
  g.rotateY(Math.PI / 2);
  return g;
};

/** Детерміновані «випадкові» числа, щоб одяг лежав однаково при кожному відкритті. */
const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// ---------------------------------------------------------------------------
// Частини

/** Дошка з різними матеріалами граней: [+x, −x, +y, −y, +z, −z]. */
const Board: React.FC<{
  size: [number, number, number];
  position: [number, number, number];
  material: THREE.Material | THREE.Material[];
  shadow?: boolean;
}> = ({ size, position, material, shadow = true }) => (
  <mesh position={position} material={material} castShadow={shadow} receiveShadow>
    <boxGeometry args={size} />
  </mesh>
);

interface DoorProps {
  index: number;
  /** 1 — завіси ліворуч (дверцята йдуть праворуч від осі), −1 — праворуч. */
  side: 1 | -1;
  hingeX: number;
  panel: "glass" | "mirror";
  paint: THREE.Material;
  m: Mats;
  angleRef: React.MutableRefObject<number[]>;
  onToggle?: () => void;
  onHover: (index: number | null) => void;
}

const DOOR_H = DOOR_Y1 - DOOR_Y0 - 0.004;
const DOOR_GAP = 0.0015;
const DW = DOOR_W - 2 * DOOR_GAP;

const Door: React.FC<DoorProps> = ({
  index,
  side,
  hingeX,
  panel,
  paint,
  m,
  angleRef,
  onToggle,
  onHover,
}) => {
  const ref = React.useRef<THREE.Group>(null);
  useFrame(() => {
    if (ref.current) ref.current.rotation.y = -side * angleRef.current[index];
  });

  const panelW = DW - 2 * STILE;
  const panelH = DOOR_H - RAIL_TOP - RAIL_BOTTOM;
  const panelY = (RAIL_BOTTOM - RAIL_TOP) / 2;
  const bead = 0.012;
  const freeX = side * (DW / 2 - STILE / 2);
  const handleY = 1.02 - (DOOR_Y0 + DOOR_Y1) / 2;

  return (
    <group ref={ref} position={[hingeX + side * DOOR_GAP, (DOOR_Y0 + DOOR_Y1) / 2, D / 2]}>
      <group
        position={[(side * DW) / 2, 0, -DOOR_T / 2]}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          onToggle?.();
        }}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          onHover(index);
        }}
        onPointerOut={() => onHover(null)}
      >
        {/* Рамка: стійки й перекладини */}
        {[-1, 1].map((sx) => (
          <Board
            key={sx}
            size={[STILE, DOOR_H, DOOR_T]}
            position={[sx * (DW / 2 - STILE / 2), 0, 0]}
            material={paint}
          />
        ))}
        <Board
          size={[panelW, RAIL_TOP, DOOR_T]}
          position={[0, DOOR_H / 2 - RAIL_TOP / 2, 0]}
          material={paint}
        />
        <Board
          size={[panelW, RAIL_BOTTOM, DOOR_T]}
          position={[0, -DOOR_H / 2 + RAIL_BOTTOM / 2, 0]}
          material={paint}
        />
        {/* Штапик довкола скла */}
        {[-1, 1].map((s) => (
          <React.Fragment key={s}>
            <Board
              size={[bead, panelH, 0.008]}
              position={[s * (panelW / 2 - bead / 2), panelY, DOOR_T / 2]}
              material={paint}
              shadow={false}
            />
            <Board
              size={[panelW, bead, 0.008]}
              position={[0, panelY + s * (panelH / 2 - bead / 2), DOOR_T / 2]}
              material={paint}
              shadow={false}
            />
          </React.Fragment>
        ))}

        {panel === "glass" ? (
          <mesh position={[0, panelY, 0]} material={m.glass} renderOrder={2}>
            <planeGeometry args={[panelW, panelH]} />
          </mesh>
        ) : (
          <>
            <mesh position={[0, panelY, 0.004]} material={m.mirror}>
              <planeGeometry args={[panelW, panelH]} />
            </mesh>
            {/* Відблиски, щоб дзеркало читалось як дзеркало під будь-яким кутом */}
            <mesh position={[0, panelY, 0.0045]} material={m.sheen} renderOrder={3}>
              <planeGeometry args={[panelW, panelH]} />
            </mesh>
            <Board
              size={[panelW, panelH, 0.006]}
              position={[0, panelY, -0.0005]}
              material={paint}
              shadow={false}
            />
          </>
        )}

        {/* Ручка-скоба */}
        <group position={[freeX, handleY, DOOR_T / 2]}>
          <mesh position={[0, 0, 0.032]} material={m.nickel} castShadow>
            <cylinderGeometry args={[0.0065, 0.0065, 0.2, 14]} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh
              key={s}
              position={[0, s * 0.08, 0.016]}
              rotation={[Math.PI / 2, 0, 0]}
              material={m.nickel}
            >
              <cylinderGeometry args={[0.0042, 0.0042, 0.032, 10]} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
};

/** Стос складеного одягу на полиці. */
const FoldedStack: React.FC<{
  position: [number, number, number];
  width: number;
  colors: THREE.Material[];
  seed: number;
}> = ({ position, width, colors, seed }) => {
  const rand = rng(seed);
  let y = 0;
  return (
    <group position={position}>
      {colors.map((mat, i) => {
        const h = 0.045 + rand() * 0.015;
        const el = (
          <RoundedBox
            key={i}
            args={[width - rand() * 0.03, h, 0.3 - rand() * 0.03]}
            radius={0.018}
            smoothness={3}
            position={[(rand() - 0.5) * 0.02, y + h / 2, (rand() - 0.5) * 0.02]}
            rotation={[0, (rand() - 0.5) * 0.06, 0]}
            material={mat}
            castShadow
            receiveShadow
          />
        );
        y += h;
        return el;
      })}
    </group>
  );
};

// ---------------------------------------------------------------------------

export const WardrobeModel: React.FC<Props> = ({
  color,
  variant,
  open,
  led = false,
  hangers = false,
  onToggle,
}) => {
  const paint = usePaint(color);
  const m = useStatic();
  const layout = parseWardrobeLayout(variant);

  // Грані дошок: зовні фарба/дуб, усередині — світле нутро
  const leftSide = [m.interior, paint, paint, paint, paint, paint];
  const rightSide = [paint, m.interior, paint, paint, paint, paint];
  const topBoard = [paint, paint, paint, m.interior, paint, paint];
  const bottomBoard = [paint, paint, m.interior, paint, paint, paint];
  const backBoard = [paint, paint, paint, paint, m.interior, paint];
  const divider = [m.interior, m.interior, m.interior, m.interior, paint, m.interior];

  const geo = React.useMemo(() => {
    const path: [number, number][] = [
      [-W / 2, D / 2],
      [W / 2, D / 2],
      [W / 2, -D / 2],
      [-W / 2, -D / 2],
    ];
    return {
      cornice: sweepGeometry(corniceProfile(), path),
      apronFront: apronGeometry(W / 2 + 0.011),
      apronSide: apronGeometry(D / 2 + 0.011),
      hangerBody: hangerBodyGeometry(),
      hook: hookGeometry(),
      coat: garmentGeometry(1.0, 0.09, 0.205),
      jacket: garmentGeometry(0.88, 0.08),
      sweater: garmentGeometry(0.68, 0.09, 0.19),
      cardigan: garmentGeometry(0.78, 0.075, 0.195),
      shirt: garmentGeometry(0.74, 0.05, 0.19),
    };
  }, []);
  React.useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo]);

  // Відділення: ліве (двоє дверцят) і праве (одні)
  const secA = { x0: X_LEFT, x1: X_DIV - T / 2 };
  const secB = { x0: X_DIV + T / 2, x1: X_RIGHT };
  const railSec = layout === "shelves" ? secB : secA;
  const shelfSec = layout === "shelves" ? secA : secB;
  const railW = railSec.x1 - railSec.x0;
  const shelfW = shelfSec.x1 - shelfSec.x0;
  const shelfCx = (shelfSec.x0 + shelfSec.x1) / 2;
  const railCx = (railSec.x0 + railSec.x1) / 2;

  // --- Одяг на штанзі (як на фото: пальто, піджаки, светри) ---
  const c = m.clothes;
  const wardrobe = [
    { geo: geo.coat, mat: c.brown },
    { geo: geo.jacket, mat: c.black },
    { geo: geo.coat, mat: c.charcoal },
    { geo: geo.sweater, mat: c.cream },
    { geo: geo.cardigan, mat: c.oat },
    { geo: geo.shirt, mat: c.stone },
    { geo: geo.jacket, mat: c.grey },
  ];
  const narrow = layout === "shelves";
  const garments = narrow ? [wardrobe[0], wardrobe[3], wardrobe[5]] : wardrobe;
  const garmentStep = narrow ? 0.055 : 0.062;
  const garmentX = (i: number) => railSec.x0 + 0.06 + i * garmentStep;
  // Преміум-вішаки займають решту штанги
  const HANGERS = 10;
  const hangerStart = garmentX(garments.length - 1) + (narrow ? 0.05 : 0.06);
  const hangerEnd = railSec.x1 - 0.035;
  const hangerX = (i: number) =>
    hangerStart + ((hangerEnd - hangerStart) * i) / (HANGERS - 1);

  const tiltRand = rng(17);
  const garmentTilt = garments.map(() => (tiltRand() - 0.5) * 0.14);

  // --- Анімації ---
  const doorState = React.useRef([0, 1, 2].map(() => ({ x: 0, v: 0 })));
  const angles = React.useRef([0, 0, 0]);
  const [hovered, setHovered] = React.useState<number | null>(null);
  // Коли востаннє відчинили/зачинили (до першої зміни — «давно», без затримок)
  const openSince = React.useRef(-1e9);
  const prevOpen = React.useRef(open);
  React.useEffect(() => {
    if (prevOpen.current !== open) openSince.current = performance.now();
    prevOpen.current = open;
  }, [open]);
  React.useEffect(() => {
    document.body.style.cursor = hovered !== null ? "pointer" : "";
    return () => void (document.body.style.cursor = "");
  }, [hovered]);

  const hangerRefs = React.useRef<(THREE.Group | null)[]>([]);
  const hangerState = React.useRef(
    Array.from({ length: HANGERS }, () => ({ x: 0, arrivedAt: -1 })),
  );
  const hangersSince = React.useRef(0);
  React.useEffect(() => void (hangersSince.current = performance.now()), [hangers]);

  const ledLevel = React.useRef(0);
  const ledLights = React.useRef<(THREE.PointLight | null)[]>([]);
  const sensorRef = React.useRef<THREE.Group>(null);
  const sensorScale = React.useRef({ x: 0, v: 0 });
  const triggeredAt = React.useRef(-10);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 1 / 30);
    const now = performance.now() / 1000;

    // Дверцята по черзі, з легким перескоком на пружині
    const since = now - openSince.current / 1000;
    doorState.current.forEach((st, i) => {
      const closed = hovered === i ? PEEK_ANGLE : 0;
      const delay = open ? i * 0.08 : (2 - i) * 0.06;
      const target = open ? OPEN_ANGLE : closed;
      const previous = open ? closed : OPEN_ANGLE;
      spring(st, since > delay ? target : previous, delta, 55, 10.5);
      angles.current[i] = Math.max(0, st.x);
    });

    // LED: датчик руху вмикає світло, щойно дверцята прочиняються
    const doorOpen = Math.max(...angles.current) > 0.18;
    const wantLed = led && doorOpen;
    if (wantLed && ledLevel.current === 0) triggeredAt.current = now;
    ledLevel.current = approach(ledLevel.current, wantLed ? 1 : 0, delta / (wantLed ? 0.45 : 0.7));
    const level = smooth(ledLevel.current);
    m.led.emissiveIntensity = level * 3.2;
    ledLights.current.forEach((l) => l && (l.intensity = level * Number(l.userData.power)));

    // Датчик з'являється разом із додатком і блимає, коли «бачить» рух
    spring(sensorScale.current, led ? 1 : 0, delta, 140, 14);
    if (sensorRef.current) {
      const s = Math.max(0.001, sensorScale.current.x);
      sensorRef.current.scale.setScalar(s);
      sensorRef.current.visible = sensorScale.current.x > 0.01;
    }
    const blink = now - triggeredAt.current;
    m.sensorLens.emissiveIntensity = blink < 0.6 ? (Math.sin(blink * 30) > 0 ? 2.5 : 0) : 0;

    // Вішаки: заїжджають спереду по одному, чіпляються за штангу й гойдаються
    const hSince = now - hangersSince.current / 1000;
    hangerState.current.forEach((st, i) => {
      const goal = hangers
        ? hSince > i * 0.13
          ? 1
          : 0
        : hSince > (HANGERS - 1 - i) * 0.05
          ? 0
          : 1;
      const before = st.x;
      st.x = approach(st.x, goal, delta / (hangers ? 0.5 : 0.3));
      if (st.x === 1 && before < 1) st.arrivedAt = now;
      const g = hangerRefs.current[i];
      if (!g) return;
      const p = st.x;
      g.visible = p > 0.001;
      const travel = smooth(p / 0.8);
      const drop = smooth((p - 0.8) / 0.2);
      g.position.set(hangerX(i), RAIL_Y + 0.045 * (1 - drop), RAIL_Z + (1 - travel) * 0.6);
      g.scale.setScalar(Math.max(0.001, smooth(p / 0.25)));
      const t = st.arrivedAt > 0 && p === 1 ? now - st.arrivedAt : 0;
      g.rotation.x = p === 1 ? 0.32 * Math.exp(-t * 3.2) * Math.sin(t * 10) : -0.25 * (1 - drop);
    });
  });

  // LED-стрічки: під стелею кожного відділення, під верхньою полицею і під полицями
  const strips: { x: number; y: number; w: number }[] = [
    { x: railCx, y: CEIL_Y - 0.006, w: railW - 0.04 },
    { x: shelfCx, y: CEIL_Y - 0.006, w: shelfW - 0.04 },
    { x: railCx, y: TOP_SHELF_Y - T - 0.006, w: railW - 0.04 },
    ...SHELF_YS.map((y) => ({ x: shelfCx, y: y - T - 0.006, w: shelfW - 0.04 })),
  ];
  const lights: { pos: [number, number, number]; power: number }[] = [
    { pos: [railCx, TOP_SHELF_Y - 0.08, 0.12], power: 1.1 },
    { pos: [railCx, LOW_SHELF_Y + 0.25, 0.14], power: 0.6 },
    { pos: [shelfCx, SHELF_YS[2] + 0.2, 0.15], power: 0.7 },
    { pos: [shelfCx, SHELF_YS[0] + 0.15, 0.15], power: 0.55 },
  ];

  const stackColors = [
    [c.cream, c.navy, c.oat],
    [c.grey, c.rust],
    [c.sage, c.cream, c.stone, c.charcoal],
    [c.oat, c.grey, c.cream],
    [c.navy, c.stone],
    [c.rust, c.oat, c.cream],
    [c.charcoal, c.grey, c.sage],
    [c.stone, c.cream],
  ];
  const wideShelves = shelfW > 0.6;

  const carcassH = CARCASS_TOP - PLINTH_H;

  return (
    <group>
      {/* --- Цоколь --- */}
      <mesh geometry={geo.apronFront} position={[0, 0, D / 2 + 0.011]} material={paint} castShadow />
      <mesh
        geometry={geo.apronFront}
        position={[0, 0, -D / 2 - 0.011]}
        rotation={[0, Math.PI, 0]}
        material={paint}
        castShadow
      />
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          geometry={geo.apronSide}
          position={[s * (W / 2 + 0.011), 0, 0]}
          rotation={[0, (s * Math.PI) / 2, 0]}
          material={paint}
          castShadow
        />
      ))}
      <RoundedBox
        args={[W + 0.034, 0.02, D + 0.034]}
        radius={0.006}
        smoothness={2}
        position={[0, PLINTH_H - 0.01, 0]}
        material={paint}
        castShadow
        receiveShadow
      />

      {/* --- Корпус --- */}
      <Board size={[T, carcassH, D]} position={[-W / 2 + T / 2, PLINTH_H + carcassH / 2, 0]} material={leftSide} />
      <Board size={[T, carcassH, D]} position={[W / 2 - T / 2, PLINTH_H + carcassH / 2, 0]} material={rightSide} />
      <Board
        size={[INNER_W, T, D - BACK_T - T]}
        position={[0, CARCASS_TOP - T / 2, (BACK_T - T) / 2]}
        material={topBoard}
      />
      <Board
        size={[INNER_W, T, D - BACK_T - T]}
        position={[0, PLINTH_H + T / 2, (BACK_T - T) / 2]}
        material={bottomBoard}
      />
      <Board size={[W, carcassH, BACK_T]} position={[0, PLINTH_H + carcassH / 2, -D / 2 + BACK_T / 2]} material={backBoard} />
      {/* Фриз над дверцятами й планка під ними */}
      <Board
        size={[INNER_W, CARCASS_TOP - DOOR_Y1, T]}
        position={[0, (CARCASS_TOP + DOOR_Y1) / 2, D / 2 - T / 2]}
        material={paint}
      />
      <Board
        size={[INNER_W, DOOR_Y0 - PLINTH_H, T]}
        position={[0, (DOOR_Y0 + PLINTH_H) / 2, D / 2 - T / 2]}
        material={paint}
      />
      <Board
        size={[T, CEIL_Y - FLOOR_Y, Z_FRONT_IN - Z_BACK]}
        position={[X_DIV, (CEIL_Y + FLOOR_Y) / 2, (Z_FRONT_IN + Z_BACK) / 2]}
        material={divider}
      />

      {/* --- Карниз --- */}
      <mesh geometry={geo.cornice} position={[0, CORNICE_Y, 0]} material={paint} castShadow receiveShadow />
      <Board
        size={[W + 2 * CORNICE_OUT - 0.004, 0.014, D + 2 * CORNICE_OUT - 0.004]}
        position={[0, HEIGHT - 0.007, 0]}
        material={paint}
      />

      {/* --- Відділення зі штангою --- */}
      <Board
        size={[railW, T, SHELF_D]}
        position={[railCx, TOP_SHELF_Y - T / 2, SHELF_Z]}
        material={m.interior}
      />
      <Board
        size={[railW, T, SHELF_D]}
        position={[railCx, LOW_SHELF_Y - T / 2, SHELF_Z]}
        material={m.interior}
      />
      <mesh position={[railCx, RAIL_Y, RAIL_Z]} rotation={[0, 0, Math.PI / 2]} material={m.chrome} castShadow>
        <cylinderGeometry args={[0.0125, 0.0125, railW, 20]} />
      </mesh>
      {[railSec.x0 + 0.004, railSec.x1 - 0.004].map((x) => (
        <mesh key={x} position={[x, RAIL_Y, RAIL_Z]} rotation={[0, 0, Math.PI / 2]} material={m.chrome}>
          <cylinderGeometry args={[0.022, 0.022, 0.008, 20]} />
        </mesh>
      ))}

      {garments.map((g, i) => (
        <group key={i} position={[garmentX(i), RAIL_Y, RAIL_Z]} rotation={[0, garmentTilt[i], 0]}>
          <mesh geometry={geo.hook} material={m.chrome} />
          <mesh geometry={geo.hangerBody} material={m.hangerPlain} />
          <mesh geometry={g.geo} material={g.mat} castShadow receiveShadow />
        </group>
      ))}

      {/* Dodatki: преміум-вішаки */}
      {Array.from({ length: HANGERS }, (_, i) => (
        <group
          key={i}
          ref={(el) => {
            hangerRefs.current[i] = el;
          }}
          visible={false}
        >
          <mesh geometry={geo.hook} material={m.hook} />
          <mesh geometry={geo.hangerBody} material={m.hangerWood} castShadow />
        </group>
      ))}

      {/* Нижня частина: коробки */}
      {narrow ? (
        <RoundedBox
          args={[railW - 0.08, 0.2, 0.34]}
          radius={0.012}
          smoothness={2}
          position={[railCx, FLOOR_Y + 0.1, SHELF_Z + 0.02]}
          material={m.boxGrey}
          castShadow
          receiveShadow
        />
      ) : (
        <>
          <RoundedBox
            args={[0.34, 0.21, 0.36]}
            radius={0.012}
            smoothness={2}
            position={[railSec.x0 + 0.21, FLOOR_Y + 0.105, SHELF_Z + 0.02]}
            material={m.boxGrey}
            castShadow
            receiveShadow
          />
          <Board
            size={[0.27, 0.13, 0.3]}
            position={[railSec.x1 - 0.2, FLOOR_Y + 0.065, SHELF_Z + 0.04]}
            material={m.boxWood}
          />
        </>
      )}
      {/* На верхній полиці — складений одяг */}
      <FoldedStack
        position={[railSec.x0 + (narrow ? railW / 2 : 0.2), TOP_SHELF_Y, SHELF_Z]}
        width={narrow ? railW - 0.08 : 0.32}
        colors={[c.stone, c.cream, c.grey]}
        seed={3}
      />
      {!narrow && (
        <RoundedBox
          args={[0.3, 0.2, 0.34]}
          radius={0.01}
          smoothness={2}
          position={[railSec.x1 - 0.2, TOP_SHELF_Y + 0.1, SHELF_Z]}
          material={m.boxGrey}
          castShadow
          receiveShadow
        />
      )}

      {/* --- Відділення з полицями --- */}
      {SHELF_YS.map((y, i) => (
        <React.Fragment key={y}>
          <Board size={[shelfW, T, SHELF_D]} position={[shelfCx, y - T / 2, SHELF_Z]} material={m.interior} />
          {wideShelves ? (
            <>
              <FoldedStack
                position={[shelfSec.x0 + shelfW * 0.27, y, SHELF_Z]}
                width={0.32}
                colors={stackColors[(i * 2) % stackColors.length]}
                seed={10 + i}
              />
              <FoldedStack
                position={[shelfSec.x0 + shelfW * 0.73, y, SHELF_Z]}
                width={0.32}
                colors={stackColors[(i * 2 + 1) % stackColors.length]}
                seed={20 + i}
              />
            </>
          ) : (
            <FoldedStack
              position={[shelfCx, y, SHELF_Z]}
              width={shelfW - 0.08}
              colors={stackColors[i % stackColors.length]}
              seed={30 + i}
            />
          )}
        </React.Fragment>
      ))}
      <FoldedStack
        position={[shelfCx, FLOOR_Y, SHELF_Z]}
        width={Math.min(0.34, shelfW - 0.08)}
        colors={[c.charcoal, c.navy]}
        seed={41}
      />

      {/* --- Dodatki: LED із датчиком руху --- */}
      {strips.map((s, i) => (
        <mesh key={i} position={[s.x, s.y, Z_FRONT_IN - 0.03]} material={m.led}>
          <boxGeometry args={[s.w, 0.008, 0.014]} />
        </mesh>
      ))}
      {lights.map((l, i) => (
        <pointLight
          key={i}
          ref={(el) => {
            ledLights.current[i] = el;
          }}
          position={l.pos}
          color={LED_COLOR}
          intensity={0}
          distance={1.5}
          decay={2}
          userData={{ power: l.power }}
        />
      ))}
      <group ref={sensorRef} position={[railCx, CEIL_Y - 0.008, Z_FRONT_IN - 0.07]} visible={false}>
        <mesh material={m.led}>
          <cylinderGeometry args={[0.018, 0.02, 0.012, 20]} />
        </mesh>
        <mesh position={[0, -0.007, 0]} material={m.sensorLens}>
          <sphereGeometry args={[0.009, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        </mesh>
      </group>

      {/* --- Дверцята: ліві на лівих завісах, середні й праві — на правих --- */}
      <Door index={0} side={1} hingeX={X_LEFT} panel="glass" paint={paint} m={m} angleRef={angles} onToggle={onToggle} onHover={setHovered} />
      <Door index={1} side={-1} hingeX={X_DIV} panel="glass" paint={paint} m={m} angleRef={angles} onToggle={onToggle} onHover={setHovered} />
      <Door
        index={2}
        side={-1}
        hingeX={X_RIGHT}
        panel={layout === "mirror" ? "mirror" : "glass"}
        paint={paint}
        m={m}
        angleRef={angles}
        onToggle={onToggle}
        onHover={setHovered}
      />
    </group>
  );
};

