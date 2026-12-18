import * as THREE from 'three';
import type { RoomTheme } from './types';
import type { WorldTexturePack } from './worldTextures';
import { addContactShadow } from './worldModels';

const THEME_ACCENTS: Record<RoomTheme, number> = {
  slate: 0x38bdf8,
  amber: 0xf59e0b,
  emerald: 0x10b981,
  crimson: 0xf43f5e,
};

export interface RoomDynamicHandles {
  printerHead?: THREE.Mesh;
  roomDrone?: THREE.Group;
  holoMap?: THREE.Mesh;
  serverLeds: THREE.MeshStandardMaterial[];
  pcHitProxy: THREE.Mesh;
  doorHitProxy: THREE.Mesh;
  pcPos: THREE.Vector3;
}

function rMat(
  color: number,
  opts?: {
    roughness?: number;
    metalness?: number;
    emissive?: number;
    emissiveIntensity?: number;
    map?: THREE.Texture;
  },
) {
  const params: THREE.MeshStandardMaterialParameters = {
    color,
    roughness: opts?.roughness ?? 0.72,
    metalness: opts?.metalness ?? 0.14,
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    flatShading: true,
  };
  if (opts?.map) params.map = opts.map;
  return new THREE.MeshStandardMaterial(params);
}

function addBlock(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function buildHackerRoomScene(
  ownedItems: string[],
  theme: RoomTheme,
  textures: WorldTexturePack,
): { group: THREE.Group; handles: RoomDynamicHandles } {
  const group = new THREE.Group();
  const owned = new Set(ownedItems);
  const accentHex = THEME_ACCENTS[theme] ?? 0x38bdf8;
  const pcPos = new THREE.Vector3(-0.5, 0, -2.5);
  const pcHitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 2.2, 2.0),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  pcHitProxy.position.set(-0.5, 1.15, -3.4);
  pcHitProxy.userData.roomAction = 'open_pc';
  group.add(pcHitProxy);

  // Interior Voxel Apartment Exit Door on back-right wall (unobstructed camera sightline)
  const doorFrameMat = rMat(0x1f2937, { metalness: 0.45, roughness: 0.4 });
  const doorPanelMat = rMat(0x283548, { roughness: 0.55 });
  const doorSignMat = rMat(0x10b981, { emissive: 0x10b981, emissiveIntensity: 2.0 });
  addBlock(group, 1.62, 2.65, 0.16, 4.52, 1.325, -4.48, doorFrameMat);
  addBlock(group, 1.36, 2.46, 0.2, 4.52, 1.24, -4.46, doorPanelMat);
  addBlock(group, 0.12, 0.34, 0.24, 5.02, 1.15, -4.42, rMat(0xf59e0b, { metalness: 0.8 }));
  addBlock(group, 1.18, 0.22, 0.22, 4.52, 2.84, -4.44, doorSignMat);

  const doorHitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 2.9, 1.0),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  doorHitProxy.position.set(4.52, 1.45, -4.3);
  doorHitProxy.userData.roomAction = 'exit_city';
  group.add(doorHitProxy);

  const handles: RoomDynamicHandles = {
    serverLeds: [],
    pcHitProxy,
    doorHitProxy,
    pcPos,
  };

  const floorMat = rMat(0xffffff, { map: textures.roomFloorMap, roughness: 0.65 });
  addBlock(group, 11.6, 0.25, 9.6, 0, -0.125, 0, floorMat);

  const wallMat = rMat(0xffffff, { map: textures.roomWallMap, roughness: 0.8 });
  addBlock(group, 11.6, 4.4, 0.28, 0, 2.2, -4.65, wallMat);
  addBlock(group, 0.28, 4.4, 9.6, -5.65, 2.2, 0, wallMat);

  // Panoramic skyline window overlooking voxel city night towers
  addBlock(group, 0.3, 1.0, 9.6, 5.65, 0.5, 0, wallMat);
  addBlock(group, 0.3, 0.65, 9.6, 5.65, 4.05, 0, wallMat);
  addBlock(group, 0.18, 2.75, 0.18, 5.65, 2.35, -1.5, rMat(0x18202c));
  addBlock(group, 0.18, 2.75, 0.18, 5.65, 2.35, 1.5, rMat(0x18202c));

  const skyBackdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 8),
    new THREE.MeshBasicMaterial({ color: 0x0c1626 }),
  );
  skyBackdrop.position.set(11.8, 2.6, 0);
  skyBackdrop.rotation.y = -Math.PI / 2;
  group.add(skyBackdrop);

  const towerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.facadeStyles[0],
    emissiveMap: textures.facadeStyles[0],
    emissive: new THREE.Color(0xe6be78),
    emissiveIntensity: 0.55,
    roughness: 0.6,
    flatShading: true,
  });
  for (const mt of [
    { z: -3.4, h: 6.5, w: 2.2 },
    { z: -0.4, h: 8.6, w: 2.6 },
    { z: 2.8, h: 5.8, w: 2.2 },
  ]) {
    addBlock(group, 2.2, mt.h, mt.w, 9.2, mt.h / 2 - 1.5, mt.z, towerMat);
  }

  // Pixel-art Poster mounted on Left Wall
  addBlock(group, 0.1, 1.75, 1.38, -5.46, 2.35, -0.6, rMat(0x111827));
  const poster = new THREE.Mesh(
    new THREE.PlaneGeometry(1.22, 1.58),
    new THREE.MeshBasicMaterial({ map: textures.roomPosterMap }),
  );
  poster.position.set(-5.4, 2.35, -0.6);
  poster.rotation.y = Math.PI / 2;
  group.add(poster);

  // Ceiling LED Accent Cove Strip + Wall Floating Shelf
  const neonMat = rMat(accentHex, { emissive: accentHex, emissiveIntensity: 2.1, roughness: 0.2 });
  addBlock(group, 10.6, 0.12, 0.14, 0, 4.05, -4.45, neonMat);
  addBlock(group, 0.14, 0.12, 8.6, -5.45, 4.05, 0, neonMat);

  // Voxel Layered Rug in Center
  addBlock(group, 4.5, 0.05, 3.1, 0.4, 0.025, 0.65, rMat(0x273449, { roughness: 0.92 }));
  addBlock(group, 4.1, 0.06, 2.7, 0.4, 0.03, 0.65, rMat(0x1e293b, { roughness: 0.92 }));

  // --- Main Voxel Hacker Desk ---
  const deskGroup = new THREE.Group();
  deskGroup.position.set(-0.5, 0, -3.55);
  const deskWood = rMat(0x364152, { roughness: 0.55 });
  const deskMetal = rMat(0x151b26, { roughness: 0.38, metalness: 0.65 });

  addBlock(deskGroup, 3.55, 0.12, 1.4, 0, 0.9, 0, deskWood);
  addBlock(deskGroup, 3.58, 0.06, 0.06, 0, 0.9, -0.71, neonMat);
  addBlock(deskGroup, 0.16, 0.88, 1.2, -1.58, 0.44, 0, deskMetal);
  addBlock(deskGroup, 0.16, 0.88, 1.2, 1.58, 0.44, 0, deskMetal);

  const screenMat = new THREE.MeshBasicMaterial({ map: textures.terminalScreenMap });
  const hasQuantum = owned.has('pc_quantum_rig');
  const hasDual = owned.has('pc_workstation_dual');

  if (hasQuantum) {
    const angles = [-0.28, 0, 0.28];
    const offsets = [-1.04, 0, 1.04];
    for (let i = 0; i < 3; i++) {
      const mFrame = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.6, 0.08), deskMetal);
      mFrame.position.set(offsets[i], 1.4, -0.25 + Math.abs(offsets[i]) * 0.16);
      mFrame.rotation.y = -angles[i];
      const mDisp = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.52), screenMat);
      mDisp.position.z = 0.045;
      mFrame.add(mDisp);
      deskGroup.add(mFrame);
    }
    addBlock(deskGroup, 0.46, 0.78, 0.68, 1.46, 1.35, -0.05, deskMetal);
    addBlock(
      deskGroup,
      0.08,
      0.62,
      0.58,
      1.22,
      1.35,
      -0.05,
      rMat(0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 2.2 }),
    );
  } else if (hasDual) {
    for (const mx of [-0.58, 0.58]) {
      const mFrame = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.58, 0.08), deskMetal);
      mFrame.position.set(mx, 1.38, -0.22);
      mFrame.rotation.y = mx < 0 ? 0.14 : -0.14;
      const mDisp = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.5), screenMat);
      mDisp.position.z = 0.045;
      mFrame.add(mDisp);
      deskGroup.add(mFrame);
    }
    addBlock(deskGroup, 0.36, 0.62, 0.58, 1.42, 1.26, 0, deskMetal);
  } else {
    addBlock(deskGroup, 0.62, 0.05, 0.44, 0, 0.98, 0.05, deskMetal);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.4, 0.04), deskMetal);
    lid.position.set(0, 1.18, -0.16);
    lid.rotation.x = -0.16;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.34), screenMat);
    scr.position.z = 0.025;
    lid.add(scr);
    deskGroup.add(lid);
  }

  // Voxel Mechanical RGB Keyboard + Mug + Glowing Desk Monitor Indicator
  addBlock(deskGroup, 0.68, 0.05, 0.24, 0, 0.99, 0.32, rMat(0x1e293b, { emissive: accentHex, emissiveIntensity: 0.55 }));
  addBlock(deskGroup, 0.14, 0.18, 0.14, -1.18, 1.05, 0.25, rMat(0xf59e0b));
  group.add(deskGroup);

  // Voxel Ergonomic Gaming Chair
  const chair = new THREE.Group();
  chair.position.set(-0.5, 0, -2.02);
  addContactShadow(chair, 0.72, textures.contactShadowMap, 0.03);
  const chairMat = rMat(0x1b2434);
  addBlock(chair, 0.72, 0.14, 0.68, 0, 0.54, 0, chairMat);
  addBlock(chair, 0.66, 0.98, 0.14, 0, 1.04, 0.28, chairMat);
  addBlock(chair, 0.44, 0.16, 0.16, 0, 1.42, 0.26, neonMat);
  addBlock(chair, 0.14, 0.44, 0.14, 0, 0.28, 0, deskMetal);
  addBlock(chair, 0.76, 0.09, 0.14, 0, 0.07, 0, deskMetal);
  addBlock(chair, 0.14, 0.09, 0.76, 0, 0.07, 0, deskMetal);
  group.add(chair);

  // Cozy Voxel Bed with Layered Blanket & Pillow
  const bed = new THREE.Group();
  bed.position.set(-4.0, 0, 1.75);
  addBlock(bed, 2.38, 0.38, 3.18, 0, 0.19, 0, deskMetal);
  addBlock(bed, 2.22, 0.28, 3.0, 0, 0.48, 0, rMat(0xe2e8f0));
  addBlock(bed, 2.26, 0.3, 2.05, 0, 0.51, 0.5, rMat(0x334155));
  addBlock(bed, 2.28, 0.08, 0.25, 0, 0.66, -0.35, neonMat);
  addBlock(bed, 1.56, 0.2, 0.58, 0, 0.7, -1.06, rMat(0xcbd5e1));
  group.add(bed);

  // --- Purchasable Voxel 3D Printer Workbench ---
  const hasIndustrialPrinter = owned.has('printer_3d_industrial');
  const hasCompactPrinter = owned.has('printer_3d_compact');
  if (hasIndustrialPrinter || hasCompactPrinter) {
    const bench = new THREE.Group();
    bench.position.set(2.48, 0, -3.55);
    addBlock(bench, 1.65, 0.88, 1.15, 0, 0.44, 0, deskWood);

    const pScale = hasIndustrialPrinter ? 1.26 : 0.94;
    const pColor = hasIndustrialPrinter ? 0xfb923c : 0xf59e0b;
    const printer = new THREE.Group();
    printer.position.set(0, 0.88, 0);
    printer.scale.setScalar(pScale);

    addBlock(printer, 1.0, 0.2, 0.9, 0, 0.1, 0, deskMetal);
    addBlock(printer, 0.1, 1.0, 0.1, -0.44, 0.58, 0, deskMetal);
    addBlock(printer, 0.1, 1.0, 0.1, 0.44, 0.58, 0, deskMetal);
    addBlock(printer, 1.0, 0.12, 0.14, 0, 1.06, 0, deskMetal);
    addBlock(printer, 0.68, 0.06, 0.66, 0, 0.22, 0, rMat(pColor, { emissive: pColor, emissiveIntensity: 0.7 }));
    addBlock(printer, 0.26, 0.26, 0.26, 0, 0.38, 0, rMat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 0.5 }));

    const printerHead = addBlock(
      printer,
      0.2,
      0.22,
      0.2,
      0,
      0.66,
      0,
      rMat(pColor, { emissive: pColor, emissiveIntensity: 1.4 }),
    );
    handles.printerHead = printerHead;
    bench.add(printer);
    group.add(bench);
  }

  // --- Purchasable 64TB NAS Server Rack ---
  if (owned.has('rack_nas_cluster')) {
    const rack = new THREE.Group();
    rack.position.set(-4.35, 0, -3.5);
    addBlock(rack, 1.2, 2.65, 1.1, 0, 1.325, 0, deskMetal);
    for (let i = 0; i < 6; i++) {
      const ledMat = rMat(i % 2 === 0 ? 0x10b981 : 0x38bdf8, {
        emissive: i % 2 === 0 ? 0x10b981 : 0x38bdf8,
        emissiveIntensity: 1.7,
      });
      handles.serverLeds.push(ledMat);
      addBlock(rack, 0.92, 0.1, 0.08, 0, 0.45 + i * 0.37, 0.56, ledMat);
    }
    group.add(rack);
  }

  // --- Purchasable Directional SDR Antenna ---
  if (owned.has('antenna_sdr_array')) {
    const ant = new THREE.Group();
    ant.position.set(4.5, 0, 1.4);
    addBlock(ant, 0.22, 1.5, 0.22, 0, 0.75, 0, deskMetal);
    addBlock(ant, 0.75, 0.12, 0.75, 0, 0.06, 0, deskMetal);
    addBlock(ant, 0.18, 0.95, 0.95, 0.15, 1.8, 0, rMat(0x94a3b8, { metalness: 0.6 }));
    addBlock(ant, 0.2, 0.2, 0.2, 0.36, 1.85, 0, rMat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 2.0 }));
    group.add(ant);
  }

  // --- Purchasable Quad-Recon Drone Charging Pad ---
  if (owned.has('drone_dock_mk2')) {
    const dock = new THREE.Group();
    dock.position.set(2.8, 0, 1.8);
    addBlock(dock, 1.4, 0.16, 1.4, 0, 0.08, 0, deskMetal);
    addBlock(dock, 1.12, 0.04, 1.12, 0, 0.18, 0, rMat(0xa855f7, { emissive: 0xa855f7, emissiveIntensity: 1.3 }));

    const drone = new THREE.Group();
    drone.position.y = 1.1;
    addBlock(drone, 0.56, 0.16, 0.56, 0, 0, 0, deskMetal);
    addBlock(drone, 0.22, 0.12, 0.1, 0, 0, 0.3, rMat(0xa855f7, { emissive: 0xa855f7, emissiveIntensity: 2.0 }));
    handles.roomDrone = drone;
    dock.add(drone);
    group.add(dock);
  }

  // --- Purchasable Holographic City Mesh Wall Display ---
  if (owned.has('holo_city_board')) {
    addBlock(group, 2.9, 1.42, 0.1, -0.5, 2.8, -4.46, deskMetal);
    const holoMap = new THREE.Mesh(
      new THREE.PlaneGeometry(2.68, 1.22),
      new THREE.MeshBasicMaterial({
        map: textures.terminalScreenMap,
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.94,
      }),
    );
    holoMap.position.set(-0.5, 2.8, -4.39);
    handles.holoMap = holoMap;
    group.add(holoMap);
  }

  return { group, handles };
}
