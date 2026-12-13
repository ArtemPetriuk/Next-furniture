import React from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

/**
 * Оббивка шкірою для моделей, де вся тканина — один матеріал (диван Milano).
 * Межа «тканина/шкіра» біжить по моделі у світових координатах; там, де вже
 * шкіра, шейдер прибирає відблиск велюру й рельєф тканини, додає лак (clearcoat)
 * і робить поверхню гладкішою. На краю світиться «строчка».
 * (Пуф робить те саме інакше: окремою копією подушки, див. pufa-model.tsx.)
 */

const LEATHER_ROUGHNESS = 0.32;
const LEATHER_TONE = 0.84; // шкіра без відблиску велюру виглядає світлішою; притемнюємо

type SweepUniforms = {
  uSweepEdge: { value: number };
  uSweepDir: { value: THREE.Vector3 };
  uSweepGlow: { value: number };
};

const patch = (material: THREE.MeshPhysicalMaterial, uniforms: SweepUniforms) => {
  // Лак існує в шейдері лише при clearcoat > 0; поза шкірою маска його обнуляє
  material.clearcoat = 0.55;
  material.clearcoatRoughness = 0.25;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSweepWorld;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvSweepWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vSweepWorld;\nuniform float uSweepEdge;\nuniform vec3 uSweepDir;\nuniform float uSweepGlow;",
      )
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
float sweepS = dot(vSweepWorld, uSweepDir);
float sweepMask = step(sweepS, uSweepEdge);`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>\ndiffuseColor.rgb *= mix(1.0, ${LEATHER_TONE.toFixed(2)}, sweepMask);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `vec3 sweepNormal0 = normal;
#include <normal_fragment_maps>
normal = normalize(mix(normal, sweepNormal0, sweepMask));`,
      )
      .replace(
        "#include <lights_physical_fragment>",
        `#include <lights_physical_fragment>
material.roughness = mix(material.roughness, ${LEATHER_ROUGHNESS.toFixed(2)}, sweepMask);
#ifdef USE_CLEARCOAT
material.clearcoat *= sweepMask;
#endif
#ifdef USE_SHEEN
material.sheenColor *= 1.0 - sweepMask;
#endif`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
totalEmissiveRadiance += vec3(1.0, 0.86, 0.62) * uSweepGlow * sweepMask * (1.0 - smoothstep(0.0, 0.03, uSweepEdge - sweepS));`,
      );
  };
  material.customProgramCacheKey = () => "leather-sweep";
  material.needsUpdate = true;
};

const easeInOut = (t: number) => t * t * (3 - 2 * t);

/**
 * Підключає шкіру до матеріалу оббивки й анімує її появу/зникнення.
 * `bounds` — габарити моделі у світі (м): з них рахується, де межа стартує і фінішує.
 */
export const useLeatherSweep = (
  material: THREE.MeshPhysicalMaterial,
  leather: boolean,
  bounds: THREE.Box3,
  { seconds = 2, dir = new THREE.Vector3(1, 0.35, 0.3) } = {},
) => {
  const uniforms = React.useMemo<SweepUniforms>(
    () => ({
      uSweepEdge: { value: -1e3 },
      uSweepDir: { value: dir.clone().normalize() },
      uSweepGlow: { value: 0 },
    }),
    // Напрямок задається один раз
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  React.useLayoutEffect(() => patch(material, uniforms), [material, uniforms]);

  const range = React.useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    const p = new THREE.Vector3();
    for (let i = 0; i < 8; i++) {
      p.set(
        i & 1 ? bounds.max.x : bounds.min.x,
        i & 2 ? bounds.max.y : bounds.min.y,
        i & 4 ? bounds.max.z : bounds.min.z,
      );
      const d = p.dot(uniforms.uSweepDir.value);
      min = Math.min(min, d);
      max = Math.max(max, d);
    }
    return { min: min - 0.02, max: max + 0.02 };
  }, [bounds, uniforms]);

  const progress = React.useRef(0);
  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 1 / 30);
    const goal = leather ? 1 : 0;
    const t = progress.current;
    const next =
      t < goal ? Math.min(goal, t + delta / seconds) : Math.max(goal, t - delta / seconds);
    progress.current = next;
    uniforms.uSweepEdge.value =
      next <= 0 ? -1e3 : next >= 1 ? 1e3 : THREE.MathUtils.lerp(range.min, range.max, easeInOut(next));
    uniforms.uSweepGlow.value = next > 0 && next < 1 ? Math.sin(Math.PI * next) * 1.6 : 0;
  });
};
