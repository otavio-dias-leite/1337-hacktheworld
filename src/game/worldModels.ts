import * as THREE from 'three';
import type { WorldTexturePack } from './worldTextures';

export interface CharacterRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  drone?: THREE.Group;
  droneRotors?: THREE.Mesh[];
  hitProxy: THREE.Mesh;
}

function vMat(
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
    roughness: opts?.roughness ?? 0.78,
    metalness: opts?.metalness ?? 0.08,
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    flatShading: true,
  };
  if (opts?.map) params.map = opts.map;
  return new THREE.MeshStandardMaterial(params);
}

function addVoxel(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = false,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function addContactShadow(
  parent: THREE.Object3D,
  radius: number,
  shadowMap: THREE.Texture,
  yOffset = 0.03,
) {
  const mat = new THREE.MeshBasicMaterial({
    map: shadowMap,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = yOffset;
  parent.add(disc);
  return disc;
}

/**
 * Artisanal Chibi-Voxel Character Rig (layered voxel craft: boots, cuffs, hoodie,
 * tech backpack with emblem & antenna, layered hair/cap, visor, cyberdeck & voxel drone).
 */
export function buildHackerCharacter(opts: {
  jacketColor: number;
  pantsColor?: number;
  hairColor: number;
  accentColor: number;
  shadowMap: THREE.Texture;
  withTablet?: boolean;
  withDrone?: boolean;
  withPhone?: boolean;
}): CharacterRig {
  const root = new THREE.Group();
  addContactShadow(root, 0.76, opts.shadowMap, 0.03);

  const pantsMat = vMat(opts.pantsColor ?? 0x222c3c, { roughness: 0.85 });
  const cuffMat = vMat(0x364359, { roughness: 0.82 });
  const bootMat = vMat(0x161b26, { roughness: 0.55, metalness: 0.12 });
  const soleMat = vMat(0xdbe4f0, { roughness: 0.7 });
  const jacketMat = vMat(opts.jacketColor, { roughness: 0.72 });
  const jacketShadeMat = vMat(
    new THREE.Color(opts.jacketColor).multiplyScalar(0.76).getHex(),
    { roughness: 0.76 },
  );
  const accentMat = vMat(opts.accentColor, {
    emissive: opts.accentColor,
    emissiveIntensity: 0.75,
    roughness: 0.25,
    metalness: 0.35,
  });
  const skinMat = vMat(0xe5b795, { roughness: 0.75 });
  const cheekMat = vMat(0xd6967a, { roughness: 0.78 });
  const hairMat = vMat(opts.hairColor, { roughness: 0.8 });
  const hairLightMat = vMat(
    new THREE.Color(opts.hairColor).offsetHSL(0, 0, 0.09).getHex(),
    { roughness: 0.76 },
  );
  const packMat = vMat(0x1b2333, { roughness: 0.55, metalness: 0.25 });

  // Articulated Voxel Legs + Layered Boots + White Sneaker Soles
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.16, 0.68, 0);
    addVoxel(leg, 0.24, 0.42, 0.26, 0, -0.21, 0, pantsMat, true);
    addVoxel(leg, 0.26, 0.09, 0.28, 0, -0.45, 0, cuffMat);
    addVoxel(leg, 0.26, 0.16, 0.34, 0, -0.57, 0.04, bootMat);
    addVoxel(leg, 0.28, 0.06, 0.36, 0, -0.66, 0.04, soleMat);
    // Tiny accent heel tab
    addVoxel(leg, 0.12, 0.06, 0.05, 0, -0.54, -0.14, accentMat);
    root.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Voxel Layered Streetwear Jacket Torso + Hood + Tech Straps + Backpack
  addVoxel(root, 0.62, 0.66, 0.36, 0, 1.03, 0, jacketMat, true);
  addVoxel(root, 0.64, 0.12, 0.38, 0, 0.74, 0, jacketShadeMat); // Belt hem
  addVoxel(root, 0.16, 0.58, 0.38, 0, 1.04, 0.01, jacketShadeMat); // Center zipper placket
  addVoxel(root, 0.06, 0.52, 0.39, 0, 1.05, 0.02, accentMat); // Glowing neon zipper line
  addVoxel(root, 0.56, 0.14, 0.4, 0, 1.38, -0.02, accentMat); // Hoodie collar trim

  // Sculpted Voxel Backpack with glowing emblem & tiny pixel antenna
  addVoxel(root, 0.44, 0.48, 0.2, 0, 1.08, -0.26, packMat, true);
  addVoxel(root, 0.32, 0.18, 0.05, 0, 0.94, -0.37, jacketShadeMat);
  addVoxel(root, 0.24, 0.12, 0.04, 0, 1.18, -0.37, accentMat); // Glowing pack badge
  addVoxel(root, 0.04, 0.28, 0.04, 0.15, 1.44, -0.28, packMat); // Radio antenna
  addVoxel(root, 0.07, 0.07, 0.07, 0.15, 1.6, -0.28, accentMat); // Antenna LED tip

  // Articulated Voxel Arms + Cuffs + Hands
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.42, 1.28, 0);
    addVoxel(arm, 0.22, 0.4, 0.24, 0, -0.2, 0, jacketMat, true);
    addVoxel(arm, 0.24, 0.08, 0.26, 0, -0.42, 0, accentMat); // Wrist cuff
    addVoxel(arm, 0.17, 0.15, 0.17, 0, -0.52, 0.02, skinMat); // Voxel hand
    root.add(arm);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  if (opts.withTablet) {
    rightArm.rotation.x = -0.78;
    const deckFrame = vMat(0x1e293b, { metalness: 0.45, roughness: 0.35 });
    const deckScreen = vMat(0x38bdf8, {
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.5,
      roughness: 0.15,
    });
    addVoxel(rightArm, 0.34, 0.24, 0.05, 0.02, -0.52, 0.18, deckFrame);
    addVoxel(rightArm, 0.28, 0.18, 0.02, 0.02, -0.52, 0.21, deckScreen);
  } else if (opts.withPhone) {
    rightArm.rotation.x = -0.62;
    addVoxel(rightArm, 0.13, 0.2, 0.04, 0, -0.52, 0.12, vMat(0x1e293b));
    addVoxel(
      rightArm,
      0.1,
      0.16,
      0.02,
      0,
      -0.52,
      0.145,
      vMat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 1.2 }),
    );
  }

  // Sculpted Chibi-Voxel Head Group (hidden cleanly in First-Person mode!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.66, 0);
  addVoxel(headGroup, 0.44, 0.44, 0.44, 0, 0, 0, skinMat, true);
  // Subtle voxel ears & cheeks
  addVoxel(headGroup, 0.07, 0.12, 0.1, -0.24, -0.02, 0, cheekMat);
  addVoxel(headGroup, 0.07, 0.12, 0.1, 0.24, -0.02, 0, cheekMat);

  // Layered Voxel Hair / Street Cap with stepped tuft blocks (ArtofSully voxel style!)
  addVoxel(headGroup, 0.48, 0.16, 0.48, 0, 0.22, -0.01, hairMat);
  addVoxel(headGroup, 0.42, 0.1, 0.42, 0, 0.32, -0.02, hairLightMat);
  addVoxel(headGroup, 0.48, 0.24, 0.12, 0, 0.06, -0.2, hairMat); // Back hair
  addVoxel(headGroup, 0.44, 0.06, 0.2, 0, 0.16, 0.26, hairMat); // Cap brim / bangs
  addVoxel(headGroup, 0.14, 0.08, 0.08, -0.14, 0.12, 0.24, hairLightMat); // Pixel bang tuft

  // Glowing Voxel Cyber-Visor Glasses
  addVoxel(headGroup, 0.42, 0.11, 0.07, 0, 0.02, 0.22, vMat(0x0f172a, { metalness: 0.6 }));
  addVoxel(headGroup, 0.14, 0.06, 0.03, -0.1, 0.02, 0.255, accentMat);
  addVoxel(headGroup, 0.14, 0.06, 0.03, 0.1, 0.02, 0.255, accentMat);
  root.add(headGroup);

  // Hovering Sculpted Voxel Quad-Drone
  let drone: THREE.Group | undefined;
  let droneRotors: THREE.Mesh[] | undefined;
  if (opts.withDrone) {
    drone = new THREE.Group();
    drone.position.set(0.95, 2.1, 0.15);

    const chassisMat = vMat(0x1f2937, { metalness: 0.45, roughness: 0.35 });
    const shellMat = vMat(0x334155, { metalness: 0.3, roughness: 0.45 });
    const eyeMat = vMat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 2.0, roughness: 0.1 });

    addVoxel(drone, 0.36, 0.14, 0.36, 0, 0, 0, chassisMat);
    addVoxel(drone, 0.26, 0.08, 0.26, 0, 0.1, 0, shellMat);
    addVoxel(drone, 0.16, 0.1, 0.08, 0, -0.01, 0.19, eyeMat);
    addVoxel(drone, 0.06, 0.06, 0.06, 0, 0.16, -0.05, accentMat);

    droneRotors = [];
    const offsets: Array<[number, number, number]> = [
      [-0.28, 0.08, -0.28],
      [0.28, 0.08, -0.28],
      [-0.28, 0.08, 0.28],
      [0.28, 0.08, 0.28],
    ];
    const rotorMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.72,
    });
    for (const [rx, ry, rz] of offsets) {
      addVoxel(drone, 0.14, 0.04, 0.14, rx * 0.65, 0.02, rz * 0.65, shellMat);
      addVoxel(drone, 0.08, 0.08, 0.08, rx, 0.02, rz, chassisMat);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 0.06), rotorMat);
      blade.position.set(rx, ry, rz);
      drone.add(blade);
      droneRotors.push(blade);
    }
    root.add(drone);
  }

  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 2.25, 1.15),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitProxy.position.set(0, 1.12, 0);
  root.add(hitProxy);

  return { root, headGroup, leftLeg, rightLeg, leftArm, rightArm, drone, droneRotors, hitProxy };
}

/**
 * Artisanal Multi-Layered Voxel Urban Building with storefront bays, striped awnings,
 * stepped corner pilasters, neon trim bands, rooftop water towers / HVAC / dishes, and parody billboards.
 */
export function buildUrbanBuilding(opts: {
  width: number;
  depth: number;
  height: number;
  textures: WorldTexturePack;
  styleIndex?: number;
  billboardIndex?: number;
  billboardSide?: 'front' | 'left' | 'right' | 'back';
  accentColor?: number;
  hasWaterTower?: boolean;
}): THREE.Group {
  const group = new THREE.Group();
  const groundH = 4.4;
  const upperH = Math.max(6, opts.height - groundH);
  const accent = opts.accentColor ?? 0x38bdf8;

  // 1. Ground-floor glowing voxel storefront plinth
  const baseMat = new THREE.MeshStandardMaterial({
    map: opts.textures.storefrontMap,
    emissiveMap: opts.textures.storefrontMap,
    emissive: new THREE.Color(0xffca7a),
    emissiveIntensity: 0.62,
    roughness: 0.42,
    metalness: 0.12,
    flatShading: true,
  });
  addVoxel(group, opts.width, groundH, opts.depth, 0, groundH / 2, 0, baseMat, true);

  // 2. Stepped Voxel Cornice + Accent Neon Ribbon
  const trimMat = vMat(0x283242, { roughness: 0.55, metalness: 0.35 });
  const neonMat = vMat(accent, { emissive: accent, emissiveIntensity: 1.4, roughness: 0.2 });
  addVoxel(group, opts.width + 0.65, 0.55, opts.depth + 0.65, 0, groundH + 0.22, 0, trimMat);
  addVoxel(group, opts.width + 0.72, 0.16, opts.depth + 0.72, 0, groundH + 0.55, 0, neonMat);

  // Voxel Shop Awning over front entrance
  const awningMat = vMat(accent, { roughness: 0.65 });
  addVoxel(group, opts.width * 0.58, 0.26, 1.15, 0, 3.65, opts.depth / 2 + 0.55, awningMat);

  // 3. Upper Multi-Story Voxel Tower with crisp NearestFilter pixel facade
  const styleTex =
    opts.textures.facadeStyles[(opts.styleIndex ?? 0) % opts.textures.facadeStyles.length];
  const upperMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: styleTex,
    emissiveMap: styleTex,
    emissive: new THREE.Color(0xbfa070),
    emissiveIntensity: 0.28,
    roughness: 0.68,
    metalness: 0.12,
    flatShading: true,
  });
  addVoxel(group, opts.width - 0.3, upperH, opts.depth - 0.3, 0, groundH + upperH / 2, 0, upperMat, true);

  // Stepped setback crown on taller towers
  if (opts.height >= 24) {
    const crownW = opts.width * 0.72;
    const crownD = opts.depth * 0.72;
    addVoxel(group, crownW, 3.2, crownD, 0, opts.height + 1.6, 0, upperMat);
    addVoxel(group, crownW + 0.4, 0.36, crownD + 0.4, 0, opts.height + 3.25, 0, trimMat);
  }

  // 4. Stepped Voxel Corner Pilasters
  const pilasterMat = vMat(0x6c798a, { roughness: 0.76 });
  const corners = [
    [-opts.width / 2 + 0.22, -opts.depth / 2 + 0.22],
    [opts.width / 2 - 0.22, -opts.depth / 2 + 0.22],
    [-opts.width / 2 + 0.22, opts.depth / 2 - 0.22],
    [opts.width / 2 - 0.22, opts.depth / 2 - 0.22],
  ];
  for (const [cx, cz] of corners) {
    addVoxel(group, 0.75, opts.height + 0.4, 0.75, cx, opts.height / 2, cz, pilasterMat);
  }

  // 5. Roof Parapet + Voxel HVAC Units + Optional Voxel Water Tower / Antenna
  const roofY = opts.height;
  addVoxel(group, opts.width + 0.45, 0.65, opts.depth + 0.45, 0, roofY + 0.28, 0, trimMat);
  addVoxel(group, opts.width * 0.35, 1.4, opts.depth * 0.32, -opts.width * 0.18, roofY + 1.0, -opts.depth * 0.12, vMat(0x3a4657));
  addVoxel(group, 1.2, 0.85, 1.2, opts.width * 0.2, roofY + 0.8, opts.depth * 0.15, vMat(0x475569));

  if (opts.hasWaterTower) {
    const wood = vMat(0x7c5338, { roughness: 0.85 });
    const legM = vMat(0x2d3748);
    const wx = opts.width * 0.22;
    const wz = -opts.depth * 0.2;
    addVoxel(group, 0.2, 1.4, 0.2, wx - 0.55, roofY + 0.9, wz - 0.55, legM);
    addVoxel(group, 0.2, 1.4, 0.2, wx + 0.55, roofY + 0.9, wz - 0.55, legM);
    addVoxel(group, 0.2, 1.4, 0.2, wx - 0.55, roofY + 0.9, wz + 0.55, legM);
    addVoxel(group, 0.2, 1.4, 0.2, wx + 0.55, roofY + 0.9, wz + 0.55, legM);
    addVoxel(group, 1.8, 1.8, 1.8, wx, roofY + 2.4, wz, wood);
    addVoxel(group, 2.0, 0.45, 2.0, wx, roofY + 3.45, wz, trimMat);
    addVoxel(group, 1.2, 0.4, 1.2, wx, roofY + 3.85, wz, trimMat);
  } else {
    // Rooftop comms mast with blinking beacon
    addVoxel(group, 0.18, 4.2, 0.18, opts.width * 0.25, roofY + 2.4, -opts.depth * 0.2, trimMat);
    addVoxel(group, 0.36, 0.36, 0.36, opts.width * 0.25, roofY + 4.55, -opts.depth * 0.2, neonMat);
  }

  // 6. Optional Crisp Pixel-Art Parody Digital Billboard
  if (opts.billboardIndex !== undefined) {
    const tex =
      opts.textures.billboardTextures[opts.billboardIndex % opts.textures.billboardTextures.length];
    const bW = Math.min(opts.width * 0.74, 8.8);
    const bH = bW * 0.5;
    const board = new THREE.Group();
    addVoxel(board, bW + 0.45, bH + 0.45, 0.34, 0, 0, 0, trimMat);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(bW, bH),
      new THREE.MeshBasicMaterial({ map: tex }),
    );
    screen.position.z = 0.2;
    board.add(screen);

    const side = opts.billboardSide ?? 'front';
    if (side === 'front') {
      board.position.set(0, groundH + 3.8, opts.depth / 2 + 0.26);
    } else if (side === 'back') {
      board.position.set(0, groundH + 3.8, -opts.depth / 2 - 0.26);
      board.rotation.y = Math.PI;
    } else if (side === 'left') {
      board.position.set(-opts.width / 2 - 0.26, groundH + 3.8, 0);
      board.rotation.y = -Math.PI / 2;
    } else {
      board.position.set(opts.width / 2 + 0.26, groundH + 3.8, 0);
      board.rotation.y = Math.PI / 2;
    }
    group.add(board);
  }

  return group;
}

export function buildMetroEntrance(): THREE.Group {
  const group = new THREE.Group();
  const steelMat = vMat(0x213042, { metalness: 0.45, roughness: 0.42 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.5,
    roughness: 0.2,
    flatShading: true,
  });

  addVoxel(group, 0.35, 1.5, 5.4, -2.15, 0.75, 0, steelMat);
  addVoxel(group, 0.35, 1.5, 5.4, 2.15, 0.75, 0, steelMat);
  addVoxel(group, 4.0, 0.24, 5.0, 0, 0.12, 0, vMat(0x0b111c));

  // Stepped Voxel Arch Canopy!
  addVoxel(group, 4.5, 0.35, 5.1, 0, 2.55, 0, glassMat);
  addVoxel(group, 3.3, 0.38, 5.1, 0, 2.95, 0, glassMat);
  addVoxel(group, 2.0, 0.32, 5.1, 0, 3.3, 0, glassMat);

  for (let z = -2.2; z <= 2.25; z += 1.45) {
    addVoxel(group, 0.22, 1.2, 0.22, -2.15, 2.0, z, steelMat);
    addVoxel(group, 0.22, 1.2, 0.22, 2.15, 2.0, z, steelMat);
    addVoxel(group, 4.7, 0.2, 0.22, 0, 2.6, z, steelMat);
  }

  // Glowing Metro Marquee
  addVoxel(
    group,
    3.8,
    0.58,
    0.28,
    0,
    3.55,
    2.45,
    vMat(0x0ea5e9, { emissive: 0x22d3ee, emissiveIntensity: 1.2 }),
  );
  return group;
}

export function buildStreetLamp(): THREE.Group {
  const g = new THREE.Group();
  const poleMat = vMat(0x283344, { metalness: 0.5, roughness: 0.45 });
  addVoxel(g, 0.44, 0.65, 0.44, 0, 0.32, 0, poleMat);
  addVoxel(g, 0.22, 5.5, 0.22, 0, 3.2, 0, poleMat);
  addVoxel(g, 1.65, 0.2, 0.2, 0.72, 5.9, 0, poleMat);
  addVoxel(
    g,
    0.64,
    0.22,
    0.34,
    1.25,
    5.78,
    0,
    vMat(0xfff1c9, { emissive: 0xffc663, emissiveIntensity: 2.2 }),
  );
  return g;
}

export function buildTrafficLight(): THREE.Group {
  const g = new THREE.Group();
  const metal = vMat(0x222b38, { metalness: 0.45, roughness: 0.45 });
  addVoxel(g, 0.28, 5.4, 0.28, 0, 2.7, 0, metal);
  addVoxel(g, 3.2, 0.2, 0.2, 1.5, 5.2, 0, metal);
  addVoxel(g, 0.46, 1.18, 0.36, 2.5, 4.75, 0, metal);

  addVoxel(g, 0.22, 0.22, 0.08, 2.5, 5.1, 0.2, vMat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 2.0 }));
  addVoxel(g, 0.22, 0.22, 0.08, 2.5, 4.75, 0.2, vMat(0xf59e0b, { emissive: 0xf59e0b, emissiveIntensity: 0.5 }));
  addVoxel(g, 0.22, 0.22, 0.08, 2.5, 4.4, 0.2, vMat(0x22c55e, { emissive: 0x22c55e, emissiveIntensity: 0.5 }));
  return g;
}

/**
 * Stepped Multi-Tone Voxel Street Tree (chunky handcrafted voxel canopy!)
 */
export function buildStreetTree(shadowMap: THREE.Texture, scale = 1): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, 1.65 * scale, shadowMap, 0.03);

  addVoxel(g, 1.65, 0.14, 1.65, 0, 0.07, 0, vMat(0x2d3748));
  addVoxel(g, 0.46, 2.4, 0.46, 0, 1.2, 0, vMat(0x5c4230), true);
  addVoxel(g, 0.62, 0.45, 0.62, 0, 0.32, 0, vMat(0x4a3425));

  const leafDark = vMat(0x2b5e3d);
  const leafMid = vMat(0x3b7d4f);
  const leafBright = vMat(0x52a366);

  // Layered stepped voxel crown
  addVoxel(g, 2.35, 1.15, 2.35, 0, 2.8, 0, leafDark, true);
  addVoxel(g, 1.95, 1.1, 1.95, 0.18, 3.6, 0.12, leafMid, true);
  addVoxel(g, 1.25, 0.72, 1.25, -0.1, 4.3, -0.08, leafBright);
  addVoxel(g, 0.9, 0.85, 0.9, -1.05, 3.05, 0.45, leafMid);
  addVoxel(g, 0.85, 0.75, 0.85, 1.0, 2.95, -0.45, leafBright);

  g.scale.setScalar(scale);
  return g;
}

export function buildVoxelVendingMachine(accentHex: number): THREE.Group {
  const g = new THREE.Group();
  const body = vMat(0x1f2937, { metalness: 0.35, roughness: 0.5 });
  const glow = vMat(accentHex, { emissive: accentHex, emissiveIntensity: 1.3 });
  addVoxel(g, 1.15, 2.1, 0.82, 0, 1.05, 0, body, true);
  addVoxel(g, 0.82, 1.12, 0.08, -0.06, 1.35, 0.42, glow);
  addVoxel(g, 0.82, 0.35, 0.08, 0, 0.42, 0.42, vMat(0x0f172a));
  addVoxel(g, 1.18, 0.16, 0.86, 0, 2.15, 0, vMat(accentHex));
  return g;
}

export function buildVoxelBench(): THREE.Group {
  const g = new THREE.Group();
  const wood = vMat(0x7c5338);
  const iron = vMat(0x27303f);
  addVoxel(g, 2.1, 0.14, 0.62, 0, 0.52, 0, wood, true);
  addVoxel(g, 2.1, 0.45, 0.12, 0, 0.82, -0.26, wood);
  addVoxel(g, 0.14, 0.5, 0.58, -0.88, 0.25, 0, iron);
  addVoxel(g, 0.14, 0.5, 0.58, 0.88, 0.25, 0, iron);
  return g;
}

export function buildVoxelParkFountain(): THREE.Group {
  const g = new THREE.Group();
  const stone = vMat(0x64748b);
  const water = vMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.65, roughness: 0.18 });
  addVoxel(g, 5.2, 0.55, 5.2, 0, 0.28, 0, stone, true);
  addVoxel(g, 4.4, 0.36, 4.4, 0, 0.48, 0, water);
  addVoxel(g, 1.2, 1.75, 1.2, 0, 1.05, 0, stone);
  addVoxel(g, 1.9, 0.28, 1.9, 0, 1.95, 0, stone);
  addVoxel(g, 0.65, 0.8, 0.65, 0, 2.35, 0, water);
  return g;
}

export function buildSecurityCamera(visionRange: number): {
  root: THREE.Group;
  lensMat: THREE.MeshStandardMaterial;
  coneMesh: THREE.Mesh;
  coneMat: THREE.MeshBasicMaterial;
  hitProxy: THREE.Mesh;
} {
  const root = new THREE.Group();
  const metal = vMat(0x2d3748, { metalness: 0.5, roughness: 0.4 });
  const armor = vMat(0x475569, { metalness: 0.35, roughness: 0.5 });

  addVoxel(root, 0.36, 0.5, 0.36, 0, 0.25, 0, metal);
  addVoxel(root, 0.22, 4.7, 0.22, 0, 2.6, 0, metal);
  addVoxel(root, 0.22, 0.22, 0.85, 0, 4.82, 0.38, metal);
  addVoxel(root, 0.52, 0.4, 0.78, 0, 4.72, 0.8, armor);

  const lensMat = vMat(0xf59e0b, { emissive: 0xf59e0b, emissiveIntensity: 2.0, roughness: 0.12 });
  addVoxel(root, 0.26, 0.26, 0.18, 0, 4.66, 1.22, lensMat);

  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const coneMesh = new THREE.Mesh(new THREE.RingGeometry(1.2, visionRange * 0.55, 24), coneMat);
  coneMesh.rotation.x = -Math.PI / 2;
  coneMesh.position.y = 0.08;
  root.add(coneMesh);

  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 5.5, 2.3),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitProxy.position.y = 2.75;
  root.add(hitProxy);

  return { root, lensMat, coneMesh, coneMat, hitProxy };
}

export function buildSecurityTurret(shadowMap: THREE.Texture): {
  root: THREE.Group;
  head: THREE.Group;
  opticMat: THREE.MeshStandardMaterial;
  laserBeam: THREE.Mesh;
  hitProxy: THREE.Mesh;
} {
  const root = new THREE.Group();
  addContactShadow(root, 1.1, shadowMap, 0.03);

  const armorMat = vMat(0x2a3648, { metalness: 0.48, roughness: 0.45 });
  const darkMetal = vMat(0x141b26, { metalness: 0.65, roughness: 0.35 });

  // Stepped Voxel Tripod Plinth
  addVoxel(root, 1.45, 0.32, 1.45, 0, 0.16, 0, armorMat, true);
  addVoxel(root, 0.96, 0.34, 0.96, 0, 0.48, 0, darkMetal);
  addVoxel(root, 0.52, 0.68, 0.52, 0, 0.98, 0, darkMetal);

  const head = new THREE.Group();
  head.position.y = 1.48;
  addVoxel(head, 0.96, 0.6, 1.12, 0, 0, 0, armorMat, true);
  addVoxel(head, 0.66, 0.22, 0.82, 0, 0.38, -0.05, darkMetal);
  addVoxel(head, 0.16, 0.16, 0.95, -0.26, -0.04, 0.78, darkMetal);
  addVoxel(head, 0.16, 0.16, 0.95, 0.26, -0.04, 0.78, darkMetal);

  const opticMat = vMat(0xf59e0b, { emissive: 0xf59e0b, emissiveIntensity: 2.0, roughness: 0.12 });
  addVoxel(head, 0.56, 0.18, 0.14, 0, 0.14, 0.56, opticMat);

  const laserBeam = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.08, 12.5),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.78 }),
  );
  laserBeam.position.set(0, 0.14, 6.75);
  laserBeam.visible = false;
  head.add(laserBeam);
  root.add(head);

  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 2.4, 2.0),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitProxy.position.y = 1.2;
  root.add(hitProxy);

  return { root, head, opticMat, laserBeam, hitProxy };
}

export interface VoxelVehicleBuilt {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  frontWheels: THREE.Group[];
  allWheelMeshes: THREE.Object3D[];
  headlightMat: THREE.MeshStandardMaterial;
  sirenRedMat?: THREE.MeshStandardMaterial;
  sirenBlueMat?: THREE.MeshStandardMaterial;
  hitProxy: THREE.Mesh;
}

export function buildVoxelVehicle(
  bodyColor: number,
  textures: WorldTexturePack,
  model: 'sport_gt' | 'jdm_drift' | 'muscle' | 'suv_cyber' | 'taxi' | 'van' | 'police' = 'sport_gt',
): VoxelVehicleBuilt {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const shadowRad = model === 'van' || model === 'suv_cyber' ? 2.75 : 2.45;
  addContactShadow(root, shadowRad, textures.contactShadowMap, 0.03);

  const paintMat = vMat(bodyColor, { roughness: 0.34, metalness: 0.45 });
  const paintShade = vMat(new THREE.Color(bodyColor).multiplyScalar(0.75).getHex(), {
    roughness: 0.44,
    metalness: 0.38,
  });
  const trimMat = vMat(0x161d29, { roughness: 0.52, metalness: 0.34 });
  const chromeMat = vMat(0xcbd5e1, { roughness: 0.25, metalness: 0.8 });
  const glassMat = vMat(0x14263d, { roughness: 0.14, metalness: 0.78 });
  const tireMat = vMat(0x11151d, { roughness: 0.88 });
  const rimMat = vMat(0xb8c7d9, { roughness: 0.3, metalness: 0.75 });
  const headlightMat = vMat(0xe0f2fe, { emissive: 0x7dd3fc, emissiveIntensity: 2.0 });
  const tailMat = vMat(0xf43f5e, { emissive: 0xef4444, emissiveIntensity: 1.9 });

  let sirenRedMat: THREE.MeshStandardMaterial | undefined;
  let sirenBlueMat: THREE.MeshStandardMaterial | undefined;
  let frontZ = 2.38;
  let wheelX = 1.04;
  let wheelY = 0.38;
  let wheelZ = 1.44;
  let wheelSize = 0.74;

  if (model === 'sport_gt') {
    // Low wide supercar (Voltura GT-9) with racing stripes, rear wing, air intakes & twin exhausts
    const stripeMat = vMat(bodyColor, { map: textures.carRacingHoodMap, roughness: 0.32, metalness: 0.48 });
    addVoxel(bodyGroup, 2.24, 0.26, 4.78, 0, 0.38, 0, trimMat, true);
    addVoxel(bodyGroup, 2.18, 0.44, 4.56, 0, 0.7, 0, stripeMat, true);
    // Sculpted side intakes
    addVoxel(bodyGroup, 2.28, 0.32, 1.35, 0, 0.68, -0.45, paintShade);
    // Low aerodynamic cockpit
    addVoxel(bodyGroup, 1.72, 0.42, 2.1, 0, 1.12, -0.1, glassMat, true);
    addVoxel(bodyGroup, 1.62, 0.12, 1.6, 0, 1.38, -0.18, paintMat);
    // Rear GT wing
    addVoxel(bodyGroup, 0.12, 0.36, 0.18, -0.78, 1.06, -2.02, trimMat);
    addVoxel(bodyGroup, 0.12, 0.36, 0.18, 0.78, 1.06, -2.02, trimMat);
    addVoxel(bodyGroup, 2.2, 0.1, 0.38, 0, 1.24, -2.08, paintMat, true);
    // Twin chrome exhausts
    addVoxel(bodyGroup, 0.22, 0.18, 0.24, -0.42, 0.36, -2.38, chromeMat);
    addVoxel(bodyGroup, 0.22, 0.18, 0.24, 0.42, 0.36, -2.38, chromeMat);
    frontZ = 2.38;
  } else if (model === 'jdm_drift') {
    // Boxy JDM street tuner (Kaze R34-X) with widebody fenders, front intercooler, tall GT wing & quad round taillights
    addVoxel(bodyGroup, 2.18, 0.3, 4.74, 0, 0.42, 0, trimMat, true);
    addVoxel(bodyGroup, 2.12, 0.54, 4.52, 0, 0.82, 0, paintMat, true);
    // Widebody fender flares
    addVoxel(bodyGroup, 2.28, 0.38, 1.12, 0, 0.64, 1.4, paintShade);
    addVoxel(bodyGroup, 2.28, 0.38, 1.18, 0, 0.64, -1.4, paintShade);
    // Boxy JDM greenhouse
    addVoxel(bodyGroup, 1.84, 0.54, 2.18, 0, 1.34, -0.18, glassMat, true);
    addVoxel(bodyGroup, 1.78, 0.14, 1.86, 0, 1.66, -0.2, paintMat);
    // Front chrome intercooler + hood vent
    addVoxel(bodyGroup, 1.1, 0.28, 0.12, 0, 0.46, 2.36, chromeMat);
    addVoxel(bodyGroup, 0.65, 0.08, 0.55, 0, 1.12, 1.25, trimMat);
    // Iconic tall tuner wing
    addVoxel(bodyGroup, 0.12, 0.44, 0.2, -0.82, 1.26, -2.0, paintShade);
    addVoxel(bodyGroup, 0.12, 0.44, 0.2, 0.82, 1.26, -2.0, paintShade);
    addVoxel(bodyGroup, 2.12, 0.1, 0.34, 0, 1.48, -2.06, paintMat, true);
    // Quad JDM round-voxel taillights
    for (const tx of [-0.74, -0.44, 0.44, 0.74]) {
      addVoxel(bodyGroup, 0.2, 0.2, 0.12, tx, 0.86, -2.3, tailMat);
    }
    frontZ = 2.38;
  } else if (model === 'muscle') {
    // Classic Muscle V8 (Trovão V8) with chrome supercharger blower on long hood & dual stripes
    const stripeMat = vMat(bodyColor, { map: textures.carRacingHoodMap, roughness: 0.36, metalness: 0.45 });
    addVoxel(bodyGroup, 2.18, 0.34, 4.92, 0, 0.46, 0, trimMat, true);
    addVoxel(bodyGroup, 2.12, 0.56, 4.74, 0, 0.88, 0, stripeMat, true);
    // Chrome supercharger blower sticking out of hood!
    addVoxel(bodyGroup, 0.72, 0.36, 0.88, 0, 1.32, 1.25, chromeMat, true);
    addVoxel(bodyGroup, 0.6, 0.14, 0.22, 0, 1.48, 1.66, vMat(0xf43f5e, { emissive: 0xef4444, emissiveIntensity: 0.6 }));
    // Fastback cabin
    addVoxel(bodyGroup, 1.84, 0.5, 2.05, 0, 1.38, -0.42, glassMat, true);
    addVoxel(bodyGroup, 1.76, 0.14, 1.72, 0, 1.68, -0.46, paintMat);
    // Chrome front/rear bumpers
    addVoxel(bodyGroup, 2.24, 0.2, 0.22, 0, 0.48, 2.46, chromeMat);
    addVoxel(bodyGroup, 2.24, 0.2, 0.22, 0, 0.48, -2.46, chromeMat);
    frontZ = 2.46;
  } else if (model === 'suv_cyber') {
    // Tall boxy off-road SUV (Titan 4x4) with roof rack, rear spare tire & front bull-bar
    wheelY = 0.48;
    wheelSize = 0.92;
    addVoxel(bodyGroup, 2.28, 0.42, 4.86, 0, 0.64, 0, trimMat, true);
    addVoxel(bodyGroup, 2.22, 0.64, 4.68, 0, 1.12, 0, paintMat, true);
    addVoxel(bodyGroup, 2.12, 0.76, 3.15, 0, 1.78, -0.35, glassMat, true);
    addVoxel(bodyGroup, 2.14, 0.16, 3.22, 0, 2.2, -0.35, paintMat);
    // Roof expedition rack + LED light bar
    addVoxel(bodyGroup, 1.9, 0.16, 2.4, 0, 2.38, -0.4, trimMat);
    addVoxel(bodyGroup, 1.5, 0.14, 0.14, 0, 2.34, 1.15, headlightMat);
    // Front bull-bar + rear mounted spare tire
    addVoxel(bodyGroup, 1.9, 0.42, 0.18, 0, 0.88, 2.52, trimMat);
    addVoxel(bodyGroup, 0.88, 0.88, 0.36, 0, 1.24, -2.48, tireMat);
    addVoxel(bodyGroup, 0.44, 0.44, 0.4, 0, 1.24, -2.48, rimMat);
    frontZ = 2.46;
  } else if (model === 'van') {
    // ByteCola Street Food Truck / Delivery Van with pixel menu art & glowing serving awning
    wheelY = 0.44;
    wheelSize = 0.84;
    const vanArt = vMat(0xffffff, { map: textures.carVanArtMap, roughness: 0.48 });
    addVoxel(bodyGroup, 2.3, 0.5, 5.0, 0, 0.62, 0, trimMat, true);
    addVoxel(bodyGroup, 2.24, 1.62, 4.84, 0, 1.64, 0, vanArt, true);
    addVoxel(bodyGroup, 2.28, 0.72, 1.68, 0, 1.72, 1.4, glassMat);
    addVoxel(bodyGroup, 0.78, 0.16, 2.4, 1.4, 2.18, -0.35, vMat(0xf59e0b, { emissive: 0xf59e0b, emissiveIntensity: 0.55 }));
    addVoxel(bodyGroup, 1.48, 0.44, 0.3, 0, 2.66, 0.42, vMat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 1.25 }));
    frontZ = 2.52;
  } else if (model === 'police') {
    // GridOS Interceptor Cruiser with black-and-white livery, push bumper & animated red/blue voxel lightbar!
    const policeSide = vMat(0xffffff, { map: textures.carPoliceSideMap, roughness: 0.38, metalness: 0.42 });
    addVoxel(bodyGroup, 2.14, 0.36, 4.74, 0, 0.48, 0, trimMat, true);
    addVoxel(bodyGroup, 2.08, 0.56, 4.54, 0, 0.88, 0, policeSide, true);
    addVoxel(bodyGroup, 1.84, 0.54, 2.28, 0, 1.4, -0.15, glassMat, true);
    addVoxel(bodyGroup, 1.78, 0.16, 1.94, 0, 1.72, -0.16, vMat(0xf1f5f9, { roughness: 0.35 }));
    // Push bumper
    addVoxel(bodyGroup, 1.4, 0.4, 0.24, 0, 0.68, 2.44, trimMat);
    // Red & Blue siren bar
    sirenRedMat = vMat(0xf43f5e, { emissive: 0xf43f5e, emissiveIntensity: 2.4 });
    sirenBlueMat = vMat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 2.4 });
    addVoxel(bodyGroup, 0.52, 0.22, 0.28, -0.36, 1.9, -0.12, sirenRedMat);
    addVoxel(bodyGroup, 0.22, 0.22, 0.28, 0, 1.9, -0.12, chromeMat);
    addVoxel(bodyGroup, 0.52, 0.22, 0.28, 0.36, 1.9, -0.12, sirenBlueMat);
    frontZ = 2.38;
  } else {
    // taxi — Retro-cyber yellow checkered BitTáxi
    const taxiMat = vMat(0xffffff, { map: textures.carTaxiStripeMap, roughness: 0.4, metalness: 0.35 });
    addVoxel(bodyGroup, 2.12, 0.36, 4.65, 0, 0.5, 0, trimMat, true);
    addVoxel(bodyGroup, 2.06, 0.54, 4.46, 0, 0.88, 0, taxiMat, true);
    addVoxel(bodyGroup, 1.82, 0.56, 2.25, 0, 1.4, -0.15, glassMat, true);
    addVoxel(bodyGroup, 1.74, 0.16, 1.88, 0, 1.72, -0.16, vMat(0xf59e0b, { roughness: 0.4 }));
    addVoxel(
      bodyGroup,
      0.78,
      0.26,
      0.34,
      0,
      1.92,
      -0.12,
      vMat(0xfde047, { emissive: 0xf59e0b, emissiveIntensity: 1.7 }),
    );
    frontZ = 2.34;
  }

  // Headlights & Taillights (for models without custom quad tails)
  addVoxel(bodyGroup, 0.5, 0.18, 0.1, -0.68, wheelY + 0.42, frontZ, headlightMat);
  addVoxel(bodyGroup, 0.5, 0.18, 0.1, 0.68, wheelY + 0.42, frontZ, headlightMat);
  if (model !== 'jdm_drift') {
    addVoxel(bodyGroup, 1.84, 0.18, 0.1, 0, wheelY + 0.46, -frontZ, tailMat);
  }

  // Chunky Voxel Wheels with front steering pivots!
  const frontWheels: THREE.Group[] = [];
  const allWheelMeshes: THREE.Object3D[] = [];
  const wheelCoords: Array<[number, number, number, boolean]> = [
    [-wheelX, wheelY, wheelZ, true],
    [wheelX, wheelY, wheelZ, true],
    [-wheelX, wheelY, -wheelZ, false],
    [wheelX, wheelY, -wheelZ, false],
  ];
  for (const [wx, wy, wz, isFront] of wheelCoords) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);
    const spinGroup = new THREE.Group();
    addVoxel(spinGroup, 0.34, wheelSize, wheelSize, 0, 0, 0, tireMat);
    addVoxel(spinGroup, 0.38, wheelSize * 0.48, wheelSize * 0.48, 0, 0, 0, rimMat);
    addVoxel(spinGroup, 0.4, wheelSize * 0.16, wheelSize * 0.42, 0, 0, 0, trimMat);
    pivot.add(spinGroup);
    root.add(pivot);
    if (isFront) frontWheels.push(pivot);
    allWheelMeshes.push(spinGroup);
  }

  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 2.4, 5.2),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitProxy.position.y = 1.2;
  root.add(hitProxy);

  return {
    root,
    bodyGroup,
    frontWheels,
    allWheelMeshes,
    headlightMat,
    sirenRedMat,
    sirenBlueMat,
    hitProxy,
  };
}

/**
 * Pilotable Flying Voxel Quad-Drone (deployed by player with [6])
 */
export function buildPilotableDrone(): {
  root: THREE.Group;
  rotors: THREE.Mesh[];
} {
  const root = new THREE.Group();
  const hullMat = vMat(0x1e293b, { metalness: 0.55, roughness: 0.32 });
  const accentMat = vMat(0x38bdf8, { emissive: 0x22d3ee, emissiveIntensity: 2.2 });
  const tailLedMat = vMat(0xf43f5e, { emissive: 0xf43f5e, emissiveIntensity: 2.0 });
  const bladeMat = vMat(0xe2e8f0, { roughness: 0.35, metalness: 0.4 });

  // Central voxel fuselage + camera gimbal eye
  addVoxel(root, 0.72, 0.24, 0.88, 0, 0, 0, hullMat);
  addVoxel(root, 0.48, 0.14, 0.52, 0, 0.16, -0.04, vMat(0x334155));
  addVoxel(root, 0.32, 0.22, 0.24, 0, -0.14, 0.38, hullMat);
  addVoxel(root, 0.18, 0.14, 0.1, 0, -0.14, 0.5, accentMat);
  addVoxel(root, 0.44, 0.08, 0.08, 0, 0.06, -0.46, tailLedMat);

  const rotors: THREE.Mesh[] = [];
  for (const [rx, rz] of [
    [-0.64, 0.56],
    [0.64, 0.56],
    [-0.64, -0.56],
    [0.64, -0.56],
  ]) {
    addVoxel(root, 0.16, 0.08, 0.16, rx * 0.55, 0.04, rz * 0.55, hullMat);
    addVoxel(root, 0.24, 0.12, 0.24, rx, 0.08, rz, hullMat);
    addVoxel(root, 0.3, 0.04, 0.3, rx, 0.04, rz, accentMat);
    const blade = addVoxel(root, 0.78, 0.03, 0.1, rx, 0.17, rz, bladeMat);
    rotors.push(blade);
  }

  return { root, rotors };
}

/**
 * Pilotable Voxel RC Jumper Buggy (deployed by player with [7])
 */
export function buildRcJumperCar(shadowMap: THREE.Texture): {
  root: THREE.Group;
  wheels: THREE.Mesh[];
} {
  const root = new THREE.Group();
  addContactShadow(root, 0.85, shadowMap, 0.02);

  const bodyMat = vMat(0xf59e0b, { roughness: 0.35, metalness: 0.4 });
  const darkMat = vMat(0x182030, { roughness: 0.55 });
  const glowMat = vMat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 2.2 });
  const tireMat = vMat(0x0f141c, { roughness: 0.9 });

  // Agile RC stunt chassis + rear wing + whip antenna
  addVoxel(root, 0.72, 0.22, 1.18, 0, 0.28, 0, bodyMat);
  addVoxel(root, 0.56, 0.2, 0.52, 0, 0.46, -0.06, darkMat);
  addVoxel(root, 0.44, 0.12, 0.14, 0, 0.44, 0.22, glowMat);
  // Spoiler
  addVoxel(root, 0.76, 0.08, 0.22, 0, 0.64, -0.52, bodyMat);
  addVoxel(root, 0.08, 0.22, 0.08, -0.24, 0.5, -0.5, darkMat);
  addVoxel(root, 0.08, 0.22, 0.08, 0.24, 0.5, -0.5, darkMat);
  // Tall glowing RC radio antenna
  addVoxel(root, 0.05, 0.82, 0.05, -0.24, 0.88, -0.36, darkMat);
  addVoxel(root, 0.12, 0.12, 0.12, -0.24, 1.32, -0.36, glowMat);

  const wheels: THREE.Mesh[] = [];
  for (const [wx, wz] of [
    [-0.46, 0.38],
    [0.46, 0.38],
    [-0.46, -0.38],
    [0.46, -0.38],
  ]) {
    const w = addVoxel(root, 0.22, 0.38, 0.38, wx, 0.2, wz, tireMat);
    wheels.push(w);
  }

  return { root, wheels };
}

export function buildSmartTerminal(
  screenMap: THREE.Texture,
  shadowMap: THREE.Texture,
): {
  root: THREE.Group;
  ledMat: THREE.MeshStandardMaterial;
  hitProxy: THREE.Mesh;
} {
  const root = new THREE.Group();
  addContactShadow(root, 1.0, shadowMap, 0.03);

  const chassisMat = vMat(0x1f2b3d, { metalness: 0.45, roughness: 0.4 });
  addVoxel(root, 1.22, 0.26, 0.96, 0, 0.13, 0, chassisMat);
  addVoxel(root, 1.04, 2.18, 0.44, 0, 1.24, 0, chassisMat, true);

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 1.12),
    new THREE.MeshBasicMaterial({ map: screenMap }),
  );
  screen.position.set(0, 1.44, 0.23);
  root.add(screen);

  const ledMat = vMat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 1.9 });
  addVoxel(root, 0.96, 0.14, 0.48, 0, 2.38, 0, ledMat);

  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 2.6, 1.5),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitProxy.position.y = 1.3;
  root.add(hitProxy);

  return { root, ledMat, hitProxy };
}

export function buildRaidBeacon(): {
  root: THREE.Group;
  outerRing: THREE.Mesh;
  marker: THREE.Mesh;
} {
  const root = new THREE.Group();

  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(1.6, 2.1, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.08;
  root.add(outerRing);

  const pillar = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 5.6, 1.6),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
  );
  pillar.position.y = 2.8;
  root.add(pillar);

  const marker = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.95, 0.95),
    vMat(0xfde68a, { emissive: 0xf59e0b, emissiveIntensity: 1.9, metalness: 0.4 }),
  );
  marker.position.y = 4.4;
  marker.rotation.set(Math.PI / 4, Math.PI / 4, 0);
  root.add(marker);

  return { root, outerRing, marker };
}
