import React from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { fabricBump, walnutMap } from "./textures";

export type Fabric = "velour";

/**
 * Матеріал оббивки. Колір плавно переходить до нового при виборі іншого кольору.
 * Велюр має відблиск (sheen). Пуф має власну тканину в GLB (pufa-model.tsx).
 */
export const useUpholstery = (hex: string, fabric: Fabric) => {
  const material = React.useMemo(() => {
    return new THREE.MeshPhysicalMaterial({
      color: hex,
      roughness: 0.82,
      sheen: 1,
      sheenRoughness: 0.45,
      bumpMap: fabricBump(),
      bumpScale: 0.6,
    });
    // Колір далі міняється в useFrame, тут лише початковий
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fabric]);

  const target = React.useMemo(() => new THREE.Color(hex), [hex]);

  useFrame((_, delta) => {
    material.color.lerp(target, 1 - Math.exp(-8 * delta));
    material.sheenColor.copy(material.color).offsetHSL(0, 0, 0.12);
  });

  React.useEffect(() => () => material.dispose(), [material]);
  return material;
};

/** Матеріали, які не залежать від кольору товару. */
export const useStaticMaterials = () => {
  const materials = React.useMemo(
    () => ({
      walnut: new THREE.MeshStandardMaterial({
        map: walnutMap(),
        roughness: 0.55,
      }),
      metal: new THREE.MeshStandardMaterial({
        color: "#1d1d1f",
        metalness: 0.7,
        roughness: 0.35,
      }),
      felt: new THREE.MeshStandardMaterial({
        color: "#2b2724",
        roughness: 1,
      }),
      pillowCream: new THREE.MeshPhysicalMaterial({
        color: "#efe8dc",
        roughness: 0.9,
        sheen: 0.6,
        bumpMap: fabricBump(),
        bumpScale: 0.5,
      }),
      pillowRust: new THREE.MeshPhysicalMaterial({
        color: "#b3532c",
        roughness: 0.85,
        sheen: 0.8,
        sheenColor: new THREE.Color("#d9825a"),
        bumpMap: fabricBump(),
        bumpScale: 0.5,
      }),
      blanketA: new THREE.MeshStandardMaterial({ color: "#d9cdb8", roughness: 1 }),
      blanketB: new THREE.MeshStandardMaterial({ color: "#8a6a50", roughness: 1 }),
    }),
    [],
  );

  React.useEffect(
    () => () => Object.values(materials).forEach((m) => m.dispose()),
    [materials],
  );
  return materials;
};
