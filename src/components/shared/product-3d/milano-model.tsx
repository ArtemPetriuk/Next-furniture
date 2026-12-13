import React from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { useStaticMaterials, useUpholstery } from "./materials";
import { useLeatherSweep } from "./leather-sweep";
import { smooth, spring } from "./anim";

/**
 * Kanapa Milano: кутовий диван з шезлонгом ліворуч, горіховий цоколь.
 * Розміри в метрах; ширина основної частини залежить від кількості місць.
 * Додатки (Dodatki) з'являються на моделі з анімацією: шкіра «натягується»,
 * подушки падають, розкладний механізм висувається, підніжок «приземляється».
 */

const DEPTH = 0.95; // глибина основної частини
const CHAISE_W = 0.95; // ширина шезлонга
const CHAISE_D = 1.6; // довжина шезлонга від спинки
const ARM_W = 0.18;
const BACK_T = 0.2;
const CUSHION_W = 0.72; // ширина однієї подушки сидіння

const PLINTH_Y = 0.07; // висота ніжок
const PLINTH_H = 0.08;
const BASE_TOP = 0.32; // верх каркасу під подушками
const SEAT_H = 0.14;
const ARM_TOP = 0.6;
const BACK_TOP = 0.62;

interface Props {
  color: string;
  /** Кількість місць з варіанта («3-osobowa» → 3). */
  seats: number;
  /** Додаток «оббивка шкірою». */
  leather?: boolean;
  /** Додаток «додаткові подушки (4 шт)». */
  pillows?: boolean;
  /** Розкладний механізм вибрано (показуємо в розкладеному стані, коли bedOpen). */
  bedOpen?: boolean;
  /** Додаток «підніжок». */
  footstool?: boolean;
}

const BED_SECONDS = 1.6;
const BED_DEPTH = 0.78; // наскільки висувається спальне місце
const BED_H = 0.26;
const STOOL = { w: 0.64, d: 0.5, h: 0.3 };
const STOOL_Z = 0.42; // центр підніжка від переднього краю дивана
const DROP = 0.75; // з якої висоти падають подушки й підніжок

/**
 * Ширина й глибина дивана (м) — щоб камера вмістила його цілком.
 * Розкладене ліжко (і відсунутий ним підніжок) виходять уперед за контур.
 */
export const milanoSize = (
  seats: number,
  { bedOpen = false, footstool = false }: { bedOpen?: boolean; footstool?: boolean } = {},
) => {
  // Наскільки виходить уперед від центру контуру (центр — посередині довжини шезлонга)
  const frontOfMain = DEPTH - CHAISE_D / 2;
  const reach = bedOpen
    ? frontOfMain + (footstool ? STOOL_Z + BED_DEPTH - 0.1 + STOOL.d / 2 : BED_DEPTH)
    : CHAISE_D / 2;
  const front = Math.max(CHAISE_D / 2, reach);
  return {
    width: CHAISE_W + Math.max(1, seats - 1) * CUSHION_W + ARM_W,
    depth: front + CHAISE_D / 2,
    height: BASE_TOP + SEAT_H + 0.44,
    // Камера дивиться в центр того, що видно, а не в центр самого дивана
    centerZ: (front - CHAISE_D / 2) / 2,
  };
};

export const MilanoModel: React.FC<Props> = ({
  color,
  seats,
  leather = false,
  pillows = false,
  bedOpen = false,
  footstool = false,
}) => {
  const fabric = useUpholstery(color, "velour");
  const m = useStaticMaterials();

  const mainCushions = Math.max(1, seats - 1);
  const mainSeatW = mainCushions * CUSHION_W;
  const width = CHAISE_W + mainSeatW + ARM_W;

  // Система координат: x — уздовж дивана, z — до глядача, y — вгору.
  const left = -width / 2;
  const right = width / 2;
  const back = -DEPTH / 2;
  const front = DEPTH / 2;
  const chaiseFront = back + CHAISE_D;
  const chaiseRight = left + CHAISE_W;

  const seatY = BASE_TOP + SEAT_H / 2;
  const seatZ = (back + BACK_T + front) / 2;
  const seatD = front - back - BACK_T;

  // Прямокутники L-подібного контуру: основна частина + шезлонг
  const blocks = [
    { x: (left + right) / 2, z: 0, w: width, d: DEPTH },
    {
      x: left + CHAISE_W / 2,
      z: (front + chaiseFront) / 2,
      w: CHAISE_W,
      d: chaiseFront - front,
    },
  ];

  const legs: [number, number][] = [
    [left + 0.06, back + 0.06],
    [right - 0.06, back + 0.06],
    [right - 0.06, front - 0.06],
    [left + 0.06, chaiseFront - 0.06],
    [chaiseRight - 0.06, chaiseFront - 0.06],
  ];

  // Габарити у світі (група зміщена так, що контур по центру) — для межі шкіри
  const size = milanoSize(seats);
  const bounds = React.useMemo(
    () =>
      new THREE.Box3(
        new THREE.Vector3(-size.width / 2, 0, -CHAISE_D / 2),
        new THREE.Vector3(size.width / 2, BACK_TOP + 0.05, CHAISE_D / 2),
      ),
    [size.width],
  );
  useLeatherSweep(fabric, leather, bounds);

  // --- Додаткові подушки: де лежать (з урахуванням ширини дивана) ---
  const mainCenter = chaiseRight + mainSeatW / 2;
  const extraPillows = [
    // Дві на шезлонгу, сперті на лівий підлокітник
    // rot у порядку YXZ: y — куди дивиться лицем, x — нахил назад (на підлокітник)
    { pos: [left + ARM_W + 0.13, BASE_TOP + SEAT_H + 0.17, back + BACK_T + 0.62], rot: [-0.42, 1.4, 0.06], w: 0.42, h: 0.4, mat: m.pillowRust },
    { pos: [left + ARM_W + 0.13, BASE_TOP + SEAT_H + 0.16, back + BACK_T + 1.04], rot: [-0.46, 1.68, -0.05], w: 0.4, h: 0.38, mat: m.pillowCream },
    // Одна біля правого підлокітника, одна лежить на сидінні основної частини
    { pos: [right - ARM_W - 0.13, BASE_TOP + SEAT_H + 0.17, seatZ + 0.12], rot: [-0.42, -1.45, -0.05], w: 0.4, h: 0.38, mat: m.pillowCream },
    { pos: [mainCenter - 0.05, BASE_TOP + SEAT_H + 0.07, seatZ + 0.22], rot: [-1.35, 0.5, 0], w: 0.4, h: 0.3, mat: m.pillowRust },
  ] as const;
  const pillowRefs = React.useRef<(THREE.Group | null)[]>([]);
  const pillowState = React.useRef(extraPillows.map(() => ({ x: 0, v: 0 })));
  const pillowsSince = React.useRef(0);
  React.useEffect(() => void (pillowsSince.current = performance.now()), [pillows]);

  // --- Розкладний механізм: спальне місце висувається з-під сидіння і піднімається ---
  const bedRef = React.useRef<THREE.Group>(null);
  const bedProgress = React.useRef(0);
  const bedYLow = BASE_TOP - BED_H / 2 + 0.01;
  const bedYHigh = BASE_TOP + SEAT_H - BED_H / 2;
  const bedZIn = front - BED_DEPTH / 2 - 0.05;
  const bedZOut = front + BED_DEPTH / 2 - 0.02;

  // --- Підніжок: падає перед диваном; коли розкладено — відсувається вперед ---
  const stoolRef = React.useRef<THREE.Group>(null);
  const stoolState = React.useRef({ x: 0, v: 0 });
  const stoolZ = front + STOOL_Z;

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 1 / 30);

    // Подушки по черзі: з'являються зліва направо, зникають у зворотному порядку
    const since = (performance.now() - pillowsSince.current) / 1000;
    pillowState.current.forEach((st, i) => {
      const n = extraPillows.length;
      const goal = pillows ? (since > i * 0.14 ? 1 : 0) : since > (n - 1 - i) * 0.08 ? 0 : 1;
      spring(st, goal, delta, 110, 11);
      const g = pillowRefs.current[i];
      if (!g) return;
      const p = extraPillows[i];
      const scale = smooth(st.x / 0.35);
      g.visible = scale > 0.01;
      g.scale.setScalar(Math.max(0.001, scale));
      g.position.set(p.pos[0], p.pos[1] + (1 - st.x) * DROP, p.pos[2]);
      g.rotation.set(p.rot[0] + (1 - st.x) * 0.9, p.rot[1], p.rot[2] + (1 - st.x) * 0.5);
    });

    // Механізм: спершу висувається, потім піднімається до рівня сидіння
    const goal = bedOpen ? 1 : 0;
    const b = bedProgress.current;
    bedProgress.current =
      b < goal ? Math.min(goal, b + delta / BED_SECONDS) : Math.max(goal, b - delta / BED_SECONDS);
    const bp = bedProgress.current;
    const slide = smooth(bp / 0.6);
    const lift = smooth((bp - 0.55) / 0.45);
    if (bedRef.current) {
      bedRef.current.visible = bp > 0;
      bedRef.current.position.set(
        mainCenter,
        THREE.MathUtils.lerp(bedYLow, bedYHigh, lift),
        THREE.MathUtils.lerp(bedZIn, bedZOut, slide),
      );
    }

    // Підніжок: падає з пружиною, а розкладене ліжко відсуває його вперед
    spring(stoolState.current, footstool ? 1 : 0, delta, 90, 10);
    const sx = stoolState.current.x;
    if (stoolRef.current) {
      const scale = smooth(sx / 0.35);
      stoolRef.current.visible = scale > 0.01;
      stoolRef.current.scale.setScalar(Math.max(0.001, scale));
      stoolRef.current.position.set(
        mainCenter + 0.04,
        (1 - sx) * DROP,
        stoolZ + slide * (BED_DEPTH - 0.1),
      );
      stoolRef.current.rotation.set(0, -0.12 + (1 - sx) * 0.6, 0);
    }
  });

  const backCushions = [
    { x: left + ARM_W + (CHAISE_W - ARM_W) / 2, w: CHAISE_W - ARM_W - 0.02 },
    ...Array.from({ length: mainCushions }, (_, i) => ({
      x: chaiseRight + CUSHION_W * (i + 0.5),
      w: CUSHION_W - 0.02,
    })),
  ];

  return (
    // Центр контуру — у нулі, щоб модель оберталась навколо себе
    <group position={[0, 0, -(chaiseFront + back) / 2]}>
      {/* Ніжки */}
      {legs.map(([x, z]) => (
        <mesh key={`${x}:${z}`} position={[x, PLINTH_Y / 2, z]} material={m.walnut} castShadow>
          <boxGeometry args={[0.06, PLINTH_Y, 0.06]} />
        </mesh>
      ))}

      {blocks.map((b, i) => (
        <group key={i}>
          {/* Горіховий цоколь, трохи втоплений */}
          <mesh
            position={[b.x, PLINTH_Y + PLINTH_H / 2, b.z]}
            material={m.walnut}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[b.w - 0.03, PLINTH_H, b.d - 0.03]} />
          </mesh>
          {/* Каркас під подушками */}
          <RoundedBox
            args={[b.w, BASE_TOP - PLINTH_Y - PLINTH_H, b.d]}
            radius={0.03}
            smoothness={3}
            position={[b.x, (BASE_TOP + PLINTH_Y + PLINTH_H) / 2, b.z]}
            material={fabric}
            castShadow
            receiveShadow
          />
        </group>
      ))}

      {/* Спинка */}
      {/* Від цоколя до верху: без шва між каркасом і спинкою */}
      <RoundedBox
        args={[width, BACK_TOP - PLINTH_Y - PLINTH_H, BACK_T]}
        radius={0.06}
        smoothness={4}
        position={[0, (BACK_TOP + PLINTH_Y + PLINTH_H) / 2, back + BACK_T / 2]}
        material={fabric}
        castShadow
        receiveShadow
      />

      {/* Підлокітник праворуч */}
      <RoundedBox
        args={[ARM_W, ARM_TOP - PLINTH_Y - PLINTH_H, DEPTH]}
        radius={0.06}
        smoothness={4}
        position={[right - ARM_W / 2, (ARM_TOP + PLINTH_Y + PLINTH_H) / 2, 0]}
        material={fabric}
        castShadow
        receiveShadow
      />
      {/* Підлокітник ліворуч, на всю довжину шезлонга */}
      <RoundedBox
        args={[ARM_W, ARM_TOP - PLINTH_Y - PLINTH_H, CHAISE_D]}
        radius={0.06}
        smoothness={4}
        position={[left + ARM_W / 2, (ARM_TOP + PLINTH_Y + PLINTH_H) / 2, (back + chaiseFront) / 2]}
        material={fabric}
        castShadow
        receiveShadow
      />

      {/* Подушка шезлонга */}
      <RoundedBox
        args={[CHAISE_W - ARM_W - 0.02, SEAT_H, CHAISE_D - BACK_T - 0.02]}
        radius={0.055}
        smoothness={5}
        position={[left + ARM_W + (CHAISE_W - ARM_W) / 2, seatY, (back + BACK_T + chaiseFront) / 2]}
        material={fabric}
        castShadow
        receiveShadow
      />
      {/* Подушки сидіння основної частини */}
      {Array.from({ length: mainCushions }, (_, i) => (
        <RoundedBox
          key={i}
          args={[CUSHION_W - 0.02, SEAT_H, seatD - 0.02]}
          radius={0.055}
          smoothness={5}
          position={[chaiseRight + CUSHION_W * (i + 0.5), seatY, seatZ]}
          material={fabric}
          castShadow
          receiveShadow
        />
      ))}

      {/* Подушки спинки, трохи відхилені назад */}
      {backCushions.map((c, i) => (
        <RoundedBox
          key={i}
          args={[c.w, 0.44, 0.17]}
          radius={0.07}
          smoothness={5}
          position={[c.x, BASE_TOP + SEAT_H + 0.2, back + BACK_T + 0.08]}
          rotation={[-0.16, 0, 0]}
          material={fabric}
          castShadow
          receiveShadow
        />
      ))}

      {/* Декоративні подушки, як на фото: дві світлі й одна теракотова */}
      <RoundedBox
        args={[0.42, 0.4, 0.11]}
        radius={0.05}
        smoothness={4}
        position={[left + ARM_W + 0.3, BASE_TOP + SEAT_H + 0.2, back + BACK_T + 0.25]}
        rotation={[-0.28, 0.35, 0.08]}
        material={m.pillowCream}
        castShadow
      />
      <RoundedBox
        args={[0.4, 0.38, 0.11]}
        radius={0.05}
        smoothness={4}
        position={[chaiseRight + 0.25, BASE_TOP + SEAT_H + 0.19, back + BACK_T + 0.26]}
        rotation={[-0.3, 0.1, -0.06]}
        material={m.pillowCream}
        castShadow
      />
      <RoundedBox
        args={[0.4, 0.3, 0.1]}
        radius={0.045}
        smoothness={4}
        position={[right - ARM_W - 0.32, BASE_TOP + SEAT_H + 0.16, back + BACK_T + 0.26]}
        rotation={[-0.3, -0.2, 0.05]}
        material={m.pillowRust}
        castShadow
      />

      {/* Dodatki: додаткові подушки */}
      {extraPillows.map((p, i) => (
        <group
          key={i}
          ref={(el) => {
            pillowRefs.current[i] = el;
            if (el) el.rotation.order = "YXZ";
          }}
          visible={false}
        >
          <RoundedBox
            args={[p.w, p.h, 0.11]}
            radius={0.05}
            smoothness={4}
            material={p.mat}
            castShadow
          />
        </group>
      ))}

      {/* Dodatki: спальне місце розкладного механізму (тканина — та сама, що й у дивана) */}
      <group ref={bedRef} visible={false}>
        <RoundedBox
          args={[mainSeatW - 0.04, BED_H, BED_DEPTH]}
          radius={0.04}
          smoothness={4}
          material={fabric}
          castShadow
          receiveShadow
        />
        {/* Шов посередині матраца */}
        <mesh position={[0, BED_H / 2 - 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[mainSeatW - 0.14, 0.006]} />
          <meshStandardMaterial color="#000000" transparent opacity={0.18} />
        </mesh>
        {/* Горіхові ніжки, на які спирається висунута частина */}
        {[-1, 1].map((sx) => (
          <mesh
            key={sx}
            position={[sx * (mainSeatW / 2 - 0.08), -BED_H / 2 - 0.035, BED_DEPTH / 2 - 0.07]}
            material={m.walnut}
          >
            <boxGeometry args={[0.05, 0.07, 0.05]} />
          </mesh>
        ))}
      </group>

      {/* Dodatki: підніжок у тон дивана */}
      <group ref={stoolRef} visible={false}>
        {[
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([lx, lz]) => (
          <mesh
            key={`${lx}:${lz}`}
            position={[lx * (STOOL.w / 2 - 0.05), PLINTH_Y / 2, lz * (STOOL.d / 2 - 0.05)]}
            material={m.walnut}
            castShadow
          >
            <boxGeometry args={[0.045, PLINTH_Y, 0.045]} />
          </mesh>
        ))}
        <mesh position={[0, PLINTH_Y + 0.02, 0]} material={m.walnut} castShadow>
          <boxGeometry args={[STOOL.w - 0.04, 0.04, STOOL.d - 0.04]} />
        </mesh>
        <RoundedBox
          args={[STOOL.w, STOOL.h - PLINTH_Y - 0.04, STOOL.d]}
          radius={0.05}
          smoothness={5}
          position={[0, PLINTH_Y + 0.04 + (STOOL.h - PLINTH_Y - 0.04) / 2, 0]}
          material={fabric}
          castShadow
          receiveShadow
        />
      </group>
    </group>
  );
};
