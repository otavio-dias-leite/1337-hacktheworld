import * as THREE from 'three';
import type { WeaponAttachments, WeaponId } from './types';
import { getFinishPalette } from './weapons';

export interface ModularWeaponRig {
  root: THREE.Group;
  parts: {
    receiver: THREE.Group;
    barrel: THREE.Group;
    muzzle: THREE.Group;
    optic: THREE.Group;
    magazine: THREE.Group;
    underbarrel: THREE.Group;
    stock: THREE.Group;
  };
  muzzleTipLocal: THREE.Vector3;
  setDisassembled: (amount: number) => void;
}

function wMat(
  color: number,
  opts?: { roughness?: number; metalness?: number; emissive?: number; emissiveIntensity?: number },
) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts?.roughness ?? 0.52,
    metalness: opts?.metalness ?? 0.45,
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    flatShading: true,
  });
}

function vBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/**
 * Builds a handcrafted modular 3D Voxel Weapon where EVERY attachment slot
 * (muzzle/silencer, optic/scope, magazine/drum, underbarrel/laser/grip, stock)
 * is a real separable sub-group that smoothly slides outward in Exploded/Disassembled mode!
 * Weapon points along +Z in local space.
 */
export function buildModularVoxelWeapon(
  weaponId: WeaponId,
  cfg: WeaponAttachments,
  scale = 1,
): ModularWeaponRig {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const pal = getFinishPalette(cfg.finish);
  const bodyMat = wMat(pal.bodyHex, { roughness: 0.46, metalness: 0.48 });
  const trimMat = wMat(pal.trimHex, { roughness: 0.56, metalness: 0.55 });
  const steelMat = wMat(0x54647a, { roughness: 0.35, metalness: 0.72 });
  const darkSteel = wMat(0x1e2633, { roughness: 0.42, metalness: 0.68 });
  const glowMat = wMat(pal.glowHex, {
    emissive: pal.glowHex,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  const empBlueMat = wMat(0x38bdf8, {
    emissive: 0x22d3ee,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });

  const receiver = new THREE.Group();
  const barrel = new THREE.Group();
  const muzzle = new THREE.Group();
  const optic = new THREE.Group();
  const magazine = new THREE.Group();
  const underbarrel = new THREE.Group();
  const stock = new THREE.Group();

  root.add(receiver, barrel, muzzle, optic, magazine, underbarrel, stock);

  // Per-weapon geometry proportions (length along +Z)
  let barrelEndZ = 0.52;
  let opticY = 0.19;
  let opticZ = 0.04;
  let magY = -0.14;
  let magZ = 0.06;
  let underY = -0.07;
  let underZ = 0.28;
  let stockZ = -0.26;

  if (weaponId === 'pistol_9mm') {
    barrelEndZ = 0.38;
    opticY = 0.15;
    opticZ = 0.02;
    magY = -0.16;
    magZ = -0.08;
    underY = -0.06;
    underZ = 0.18;
    stockZ = -0.2;

    // Chunky voxel pistol slide, frame, grip & trigger guard
    vBox(receiver, 0.12, 0.13, 0.44, 0, 0.06, 0.05, bodyMat);
    vBox(receiver, 0.13, 0.04, 0.42, 0, -0.01, 0.05, trimMat);
    vBox(receiver, 0.1, 0.24, 0.13, 0, -0.15, -0.09, trimMat);
    vBox(receiver, 0.11, 0.03, 0.14, 0, -0.08, 0.03, darkSteel);
    vBox(receiver, 0.135, 0.03, 0.12, 0, 0.08, -0.05, glowMat);
    // Barrel bore
    vBox(barrel, 0.07, 0.07, 0.22, 0, 0.06, 0.27, steelMat);
  } else if (weaponId === 'emp_carbine') {
    barrelEndZ = 0.72;
    opticY = 0.22;
    opticZ = 0.06;
    magY = -0.16;
    magZ = 0.14;
    underY = -0.1;
    underZ = 0.36;
    stockZ = -0.32;

    // Futuristic voxel EMP coil carbine with glowing cyan capacitor rails
    vBox(receiver, 0.16, 0.2, 0.56, 0, 0.05, 0.0, bodyMat);
    vBox(receiver, 0.18, 0.07, 0.34, 0, 0.14, 0.02, trimMat);
    vBox(receiver, 0.11, 0.24, 0.13, 0, -0.16, -0.15, trimMat);
    vBox(receiver, 0.18, 0.06, 0.18, 0, 0.05, -0.04, empBlueMat);
    // Twin electromagnetic coil barrel rings
    vBox(barrel, 0.13, 0.13, 0.42, 0, 0.05, 0.48, darkSteel);
    for (const cz of [0.34, 0.48, 0.62]) {
      vBox(barrel, 0.17, 0.17, 0.05, 0, 0.05, cz, empBlueMat);
    }
  } else if (weaponId === 'smg_vector') {
    barrelEndZ = 0.56;
    opticY = 0.21;
    opticZ = 0.05;
    magY = -0.18;
    magZ = 0.18;
    underY = -0.09;
    underZ = 0.34;
    stockZ = -0.26;

    // Compact angular SMG body
    vBox(receiver, 0.15, 0.2, 0.48, 0, 0.04, 0.04, bodyMat);
    vBox(receiver, 0.17, 0.05, 0.44, 0, 0.14, 0.05, trimMat);
    vBox(receiver, 0.1, 0.24, 0.12, 0, -0.15, -0.12, trimMat);
    vBox(receiver, 0.16, 0.04, 0.2, 0, 0.06, 0.08, glowMat);
    vBox(barrel, 0.08, 0.08, 0.26, 0, 0.05, 0.42, steelMat);
  } else if (weaponId === 'shotgun_breach') {
    barrelEndZ = 0.82;
    opticY = 0.2;
    opticZ = 0.04;
    magY = -0.1;
    magZ = 0.26;
    underY = -0.09;
    underZ = 0.42;
    stockZ = -0.32;

    // Heavy double-tube tactical breach shotgun
    vBox(receiver, 0.16, 0.19, 0.54, 0, 0.04, 0.0, bodyMat);
    vBox(receiver, 0.11, 0.24, 0.14, 0, -0.16, -0.18, trimMat);
    vBox(receiver, 0.17, 0.04, 0.16, 0, 0.07, 0.06, glowMat);
    // Upper barrel + lower pump tube
    vBox(barrel, 0.1, 0.1, 0.58, 0, 0.09, 0.52, darkSteel);
    vBox(barrel, 0.09, 0.09, 0.48, 0, -0.02, 0.47, steelMat);
    // Chunky pump forend
    vBox(barrel, 0.15, 0.12, 0.26, 0, -0.02, 0.42, trimMat);
  } else {
    // rifle_pulse — Full assault rifle
    barrelEndZ = 0.88;
    opticY = 0.22;
    opticZ = 0.04;
    magY = -0.19;
    magZ = 0.14;
    underY = -0.1;
    underZ = 0.44;
    stockZ = -0.34;

    vBox(receiver, 0.16, 0.2, 0.62, 0, 0.05, 0.02, bodyMat);
    vBox(receiver, 0.14, 0.15, 0.36, 0, 0.05, 0.46, trimMat);
    vBox(receiver, 0.11, 0.25, 0.13, 0, -0.17, -0.16, trimMat);
    vBox(receiver, 0.17, 0.04, 0.28, 0, 0.15, 0.1, steelMat);
    vBox(receiver, 0.175, 0.04, 0.18, 0, 0.07, 0.05, glowMat);
    vBox(barrel, 0.08, 0.08, 0.3, 0, 0.06, 0.74, darkSteel);
  }

  // === ATTACHMENT 1: MUZZLE (Silenciador / Compensador / Difusor PEM) ===
  let muzzleExtra = 0;
  if (cfg.muzzle === 'silencer') {
    muzzleExtra = 0.34;
    vBox(muzzle, 0.11, 0.11, 0.34, 0, 0.06, barrelEndZ + 0.16, darkSteel);
    vBox(muzzle, 0.12, 0.12, 0.04, 0, 0.06, barrelEndZ + 0.06, steelMat);
    vBox(muzzle, 0.12, 0.12, 0.04, 0, 0.06, barrelEndZ + 0.24, steelMat);
  } else if (cfg.muzzle === 'compensator') {
    muzzleExtra = 0.18;
    vBox(muzzle, 0.12, 0.12, 0.18, 0, 0.06, barrelEndZ + 0.08, steelMat);
    vBox(muzzle, 0.14, 0.05, 0.06, 0, 0.09, barrelEndZ + 0.09, trimMat);
  } else if (cfg.muzzle === 'emp_diffuser') {
    muzzleExtra = 0.26;
    vBox(muzzle, 0.15, 0.15, 0.14, 0, 0.06, barrelEndZ + 0.07, darkSteel);
    vBox(muzzle, 0.19, 0.04, 0.24, 0, 0.12, barrelEndZ + 0.14, empBlueMat);
    vBox(muzzle, 0.19, 0.04, 0.24, 0, 0.0, barrelEndZ + 0.14, empBlueMat);
  }

  // === ATTACHMENT 2: OPTIC (Red Dot / Holo / 4x Scope) ===
  if (cfg.optic === 'red_dot') {
    vBox(optic, 0.1, 0.04, 0.14, 0, opticY, opticZ, darkSteel);
    vBox(optic, 0.11, 0.09, 0.04, 0, opticY + 0.06, opticZ + 0.04, trimMat);
    vBox(optic, 0.03, 0.03, 0.03, 0, opticY + 0.06, opticZ + 0.04, wMat(0xf43f5e, { emissive: 0xf43f5e, emissiveIntensity: 2.4 }));
  } else if (cfg.optic === 'holo') {
    vBox(optic, 0.13, 0.11, 0.18, 0, opticY + 0.05, opticZ, darkSteel);
    vBox(optic, 0.09, 0.07, 0.2, 0, opticY + 0.06, opticZ, empBlueMat);
  } else if (cfg.optic === 'scope_4x') {
    vBox(optic, 0.1, 0.05, 0.22, 0, opticY, opticZ, darkSteel);
    vBox(optic, 0.11, 0.11, 0.38, 0, opticY + 0.08, opticZ + 0.04, trimMat);
    vBox(optic, 0.13, 0.13, 0.08, 0, opticY + 0.08, opticZ + 0.22, steelMat);
    vBox(optic, 0.09, 0.09, 0.03, 0, opticY + 0.08, opticZ + 0.25, empBlueMat);
  }

  // === ATTACHMENT 3: MAGAZINE (Padrão / Estendido / Tambor / Célula Overclock) ===
  if (cfg.magazine === 'standard') {
    vBox(magazine, 0.09, 0.2, 0.12, 0, magY, magZ, darkSteel);
  } else if (cfg.magazine === 'extended') {
    vBox(magazine, 0.09, 0.34, 0.12, 0, magY - 0.06, magZ, darkSteel);
    vBox(magazine, 0.1, 0.05, 0.13, 0, magY - 0.22, magZ, glowMat);
  } else if (cfg.magazine === 'drum') {
    vBox(magazine, 0.28, 0.24, 0.18, 0, magY - 0.04, magZ, darkSteel);
    vBox(magazine, 0.3, 0.08, 0.08, 0, magY - 0.04, magZ, glowMat);
  } else if (cfg.magazine === 'overclock_cell') {
    vBox(magazine, 0.12, 0.26, 0.15, 0, magY - 0.02, magZ, darkSteel);
    vBox(magazine, 0.14, 0.16, 0.08, 0, magY - 0.02, magZ, empBlueMat);
  }

  // === ATTACHMENT 4: UNDERBARREL (Grip / Laser 3D / Lanterna LED) ===
  if (cfg.underbarrel === 'vertical_grip') {
    vBox(underbarrel, 0.08, 0.22, 0.09, 0, underY - 0.08, underZ, trimMat);
    vBox(underbarrel, 0.09, 0.05, 0.1, 0, underY - 0.16, underZ, glowMat);
  } else if (cfg.underbarrel === 'tactical_laser') {
    vBox(underbarrel, 0.09, 0.08, 0.16, 0, underY - 0.02, underZ, darkSteel);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.72,
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 2.2), beamMat);
    beam.position.set(0, underY - 0.02, underZ + 1.15);
    underbarrel.add(beam);
  } else if (cfg.underbarrel === 'led_light') {
    vBox(underbarrel, 0.1, 0.1, 0.18, 0, underY - 0.02, underZ, steelMat);
    vBox(underbarrel, 0.08, 0.08, 0.04, 0, underY - 0.02, underZ + 0.1, wMat(0xffffff, { emissive: 0xfffbeb, emissiveIntensity: 2.6 }));
  }

  // === ATTACHMENT 5: STOCK (Dobrável / Pesada) ===
  if (cfg.stock === 'folding') {
    vBox(stock, 0.09, 0.04, 0.34, 0, 0.07, stockZ - 0.16, steelMat);
    vBox(stock, 0.09, 0.04, 0.3, 0, -0.02, stockZ - 0.14, steelMat);
    vBox(stock, 0.1, 0.19, 0.06, 0, 0.02, stockZ - 0.33, trimMat);
  } else if (cfg.stock === 'heavy_tactical') {
    vBox(stock, 0.12, 0.17, 0.4, 0, 0.02, stockZ - 0.2, bodyMat);
    vBox(stock, 0.13, 0.22, 0.07, 0, 0.01, stockZ - 0.4, trimMat);
    vBox(stock, 0.13, 0.04, 0.16, 0, 0.1, stockZ - 0.2, glowMat);
  }

  const muzzleTipLocal = new THREE.Vector3(0, 0.06, barrelEndZ + muzzleExtra + 0.06);

  // Exploded / Disassembled Assembly Controller (0 = assembled, 1 = fully disassembled!)
  const setDisassembled = (amount: number) => {
    const t = Math.max(0, Math.min(1, amount));
    barrel.position.set(0, 0, t * 0.24);
    muzzle.position.set(0, 0, t * 0.52);
    optic.position.set(0, t * 0.32, 0);
    magazine.position.set(0, -t * 0.34, 0);
    underbarrel.position.set(0, -t * 0.26, t * 0.14);
    stock.position.set(0, 0, -t * 0.38);
  };

  return {
    root,
    parts: { receiver, barrel, muzzle, optic, magazine, underbarrel, stock },
    muzzleTipLocal,
    setDisassembled,
  };
}
