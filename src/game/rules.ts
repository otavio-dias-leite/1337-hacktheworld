import type {
  HackIntent,
  HackableEntity,
  HardwareBonuses,
  HatRank,
  OnlineMission,
  PlayerProfile,
  ReputationCounts,
  RoomHardwareItem,
  WorldReaction,
} from './types';

export const HAT_META: Record<
  HatRank,
  {
    label: string;
    shortTag: string;
    color: string;
    bgTint: string;
    borderTint: string;
    summary: string;
  }
> = {
  green: {
    label: 'Green Hat',
    shortTag: 'GREEN HAT',
    color: '#34d399',
    bgTint: 'rgba(16, 185, 129, 0.16)',
    borderTint: 'rgba(52, 211, 153, 0.45)',
    summary: 'Iniciante explorando a malha urbana GridOS.',
  },
  script_kiddie: {
    label: 'Script Kiddie',
    shortTag: 'SCRIPT KIDDIE',
    color: '#f59e0b',
    bgTint: 'rgba(245, 158, 11, 0.18)',
    borderTint: 'rgba(251, 191, 36, 0.5)',
    summary: 'Dependente de exploits prontos — gera mais ruído na rede.',
  },
  grey: {
    label: 'Grey Hat',
    shortTag: 'GREY HAT',
    color: '#94a3b8',
    bgTint: 'rgba(148, 163, 184, 0.18)',
    borderTint: 'rgba(203, 213, 225, 0.45)',
    summary: 'Invasão silenciosa sem causar estragos. Furtividade aprimorada.',
  },
  black: {
    label: 'Black Hat',
    shortTag: 'BLACK HAT',
    color: '#f43f5e',
    bgTint: 'rgba(244, 63, 94, 0.2)',
    borderTint: 'rgba(251, 113, 133, 0.55)',
    summary: 'Invasão sem autorização e drenagem. Torretas e segurança reagem!',
  },
  white: {
    label: 'White Hat',
    shortTag: 'WHITE HAT',
    color: '#38bdf8',
    bgTint: 'rgba(56, 189, 248, 0.18)',
    borderTint: 'rgba(125, 211, 252, 0.5)',
    summary: 'Auditor autorizado. Torretas aliadas e bônus em contratos.',
  },
};

export function getDistrictName(x: number, z: number): string {
  if (z < -26) return 'TECH CITY · DISTRITO BYTEPARK';
  if (z > 28) return 'TECH CITY · CAIS BITVERDE';
  if (x < -26) return 'TECH CITY · AVENIDA NEON';
  if (x > 26) return 'TECH CITY · DOCAS DIGITAIS';
  return 'TECH CITY · PRAÇA CENTRAL';
}

export const HARDWARE_CATALOG: RoomHardwareItem[] = [
  {
    id: 'pc_laptop_starter',
    name: 'Notebook Linux ThinkCore',
    category: 'computer',
    slot: 'desk',
    tier: 1,
    price: 0,
    description: 'Terminal portátil inicial com distribuição Linux de auditoria.',
    visionBonus: 0,
    puzzleTimeBonus: 0,
    ramBonus: 0,
    creditMultiplier: 0,
    accentColor: '#38bdf8',
  },
  {
    id: 'pc_workstation_dual',
    name: 'Workstation Dual-Display Pro',
    category: 'computer',
    slot: 'desk',
    tier: 2,
    price: 450,
    description: 'Dois monitores ultrawide + GPU dedicada. +6s nos mini-games e +40 RAM.',
    visionBonus: 1.5,
    puzzleTimeBonus: 6,
    ramBonus: 40,
    creditMultiplier: 0.12,
    accentColor: '#22d3ee',
  },
  {
    id: 'pc_quantum_rig',
    name: 'Rig Quântico Netrunner X9',
    category: 'computer',
    slot: 'desk',
    tier: 3,
    price: 1250,
    description: 'Cluster refrigerado a líquido de 3 monitores. +14s nos mini-games e +90 RAM.',
    visionBonus: 3.5,
    puzzleTimeBonus: 14,
    ramBonus: 90,
    creditMultiplier: 0.28,
    accentColor: '#06b6d4',
  },
  {
    id: 'printer_3d_compact',
    name: 'Impressora 3D FabCore Mini',
    category: 'printer3d',
    slot: 'printer',
    tier: 1,
    price: 320,
    description: 'Imprime micro-antenas, carcaças RFID e módulos de bypass em PLA carbono.',
    visionBonus: 2.0,
    puzzleTimeBonus: 3,
    ramBonus: 20,
    creditMultiplier: 0.15,
    accentColor: '#f59e0b',
  },
  {
    id: 'printer_3d_industrial',
    name: 'Impressora 3D SinterPro Industrial',
    category: 'printer3d',
    slot: 'printer',
    tier: 2,
    price: 920,
    description: 'Fabricação de precisão para drones e placas SDR customizadas. +35% créditos.',
    visionBonus: 4.0,
    puzzleTimeBonus: 6,
    ramBonus: 50,
    creditMultiplier: 0.35,
    accentColor: '#fb923c',
  },
  {
    id: 'rack_nas_cluster',
    name: 'Servidor Rack NAS 64TB',
    category: 'network',
    slot: 'rack',
    tier: 2,
    price: 600,
    description: 'Armazena tabelas rainbow e proxies redundantes. +60 RAM máxima.',
    visionBonus: 1.5,
    puzzleTimeBonus: 5,
    ramBonus: 60,
    creditMultiplier: 0.18,
    accentColor: '#10b981',
  },
  {
    id: 'antenna_sdr_array',
    name: 'Antena SDR Direcional GridOS',
    category: 'network',
    slot: 'antenna',
    tier: 2,
    price: 520,
    description: 'Amplia drasticamente o raio de visão pessoal e alcance de interceptação.',
    visionBonus: 6.5,
    puzzleTimeBonus: 2,
    ramBonus: 25,
    creditMultiplier: 0.1,
    accentColor: '#38bdf8',
  },
  {
    id: 'drone_dock_mk2',
    name: 'Base de Drone Quad-Recon',
    category: 'gadget',
    slot: 'drone_pad',
    tier: 2,
    price: 480,
    description: 'Aprimora o drone acompanhante, ampliando o pulso de varredura tática.',
    visionBonus: 4.5,
    puzzleTimeBonus: 3,
    ramBonus: 30,
    creditMultiplier: 0.1,
    accentColor: '#a855f7',
  },
  {
    id: 'holo_city_board',
    name: 'Painel Holográfico de Malha Urbana',
    category: 'gadget',
    slot: 'wall_display',
    tier: 3,
    price: 780,
    description: 'Mapa voxel 3D em tempo real das câmeras e nós de todos os 5 distritos.',
    visionBonus: 3.0,
    puzzleTimeBonus: 5,
    ramBonus: 40,
    creditMultiplier: 0.2,
    accentColor: '#38bdf8',
  },
];

export function computeHatRank(reps: ReputationCounts): HatRank {
  const total = reps.repWhite + reps.repGrey + reps.repBlack + reps.repScript;
  if (total < 2) return 'green';

  if (
    reps.repScript >= 2 &&
    reps.repScript >= Math.max(reps.repWhite, reps.repGrey, reps.repBlack)
  ) {
    return 'script_kiddie';
  }

  if (reps.repBlack >= reps.repWhite && reps.repBlack >= reps.repGrey && reps.repBlack > 0) {
    return 'black';
  }
  if (reps.repWhite >= reps.repGrey && reps.repWhite > 0) {
    return 'white';
  }
  if (reps.repGrey > 0) {
    return 'grey';
  }
  return 'green';
}

export function applyHackReputation(
  current: ReputationCounts,
  intent: HackIntent,
  weight = 1,
): { reps: ReputationCounts; hatRank: HatRank } {
  const next: ReputationCounts = {
    repWhite: current.repWhite + (intent === 'white' ? weight : 0),
    repGrey: current.repGrey + (intent === 'grey' ? weight : 0),
    repBlack: current.repBlack + (intent === 'black' ? weight : 0),
    repScript: current.repScript + (intent === 'script' ? weight : 0),
  };
  return {
    reps: next,
    hatRank: computeHatRank(next),
  };
}

export function computeWorldReaction(hatRank: HatRank, heat: number): WorldReaction {
  const clampedHeat = Math.max(0, Math.min(100, Math.round(heat)));
  switch (hatRank) {
    case 'black':
      return {
        turretPosture: 'hostile',
        securityLevel: Math.max(3, Math.ceil(clampedHeat / 25)),
        statusLabel: 'Procurado pela Malha GridOS · Torretas Hostis',
        npcMood: 'Cidadãos protegem celulares e alertam patrulhas',
        payoutMultiplier: 1.35,
        puzzleTimeMultiplier: 0.92,
      };
    case 'white':
      return {
        turretPosture: 'friendly',
        securityLevel: 0,
        statusLabel: 'Credencial Autorizada · Torretas Aliadas',
        npcMood: 'Empresas liberam recompensas de auditoria',
        payoutMultiplier: 1.25,
        puzzleTimeMultiplier: 1.15,
      };
    case 'grey':
      return {
        turretPosture: 'neutral',
        securityLevel: Math.min(2, Math.floor(clampedHeat / 40)),
        statusLabel: 'Fantasma na Rede · Rastro Mínimo',
        npcMood: 'Sistemas passam despercebidos sem danos',
        payoutMultiplier: 1.1,
        puzzleTimeMultiplier: 1.2,
      };
    case 'script_kiddie':
      return {
        turretPosture: clampedHeat > 45 ? 'hostile' : 'neutral',
        securityLevel: Math.max(1, Math.ceil(clampedHeat / 30)),
        statusLabel: 'Assinatura de Script Detectada · Ruído Alto',
        npcMood: 'Firewalls elevam alerta por exploits prontos',
        payoutMultiplier: 0.85,
        puzzleTimeMultiplier: 1.0,
      };
    case 'green':
    default:
      return {
        turretPosture: 'neutral',
        securityLevel: Math.floor(clampedHeat / 45),
        statusLabel: 'Operador Iniciante · Perfil Limpo',
        npcMood: 'A cidade observa suas primeiras invasões',
        payoutMultiplier: 1.0,
        puzzleTimeMultiplier: 1.1,
      };
  }
}

export function computeHardwareBonuses(ownedIds: string[]): HardwareBonuses {
  const ownedSet = new Set(ownedIds);
  let visionBonus = 0;
  let puzzleTimeBonus = 0;
  let ramBonus = 0;
  let creditMultiplier = 1;
  let has3DPrinter = false;
  let computerTier = 1;

  for (const item of HARDWARE_CATALOG) {
    if (!ownedSet.has(item.id)) continue;
    visionBonus += item.visionBonus;
    puzzleTimeBonus += item.puzzleTimeBonus;
    ramBonus += item.ramBonus;
    creditMultiplier += item.creditMultiplier;
    if (item.category === 'printer3d') has3DPrinter = true;
    if (item.category === 'computer' && item.tier > computerTier) {
      computerTier = item.tier;
    }
  }

  return {
    visionBonus,
    puzzleTimeBonus,
    ramBonus,
    creditMultiplier: Number(creditMultiplier.toFixed(2)),
    has3DPrinter,
    computerTier,
  };
}

export function computeLevelFromXp(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const perLevel = 250;
  const level = Math.min(99, Math.floor(safeXp / perLevel) + 1);
  const currentLevelXp = safeXp % perLevel;
  return {
    level,
    currentLevelXp,
    nextLevelXp: perLevel,
    progressPct: Math.min(100, Math.round((currentLevelXp / perLevel) * 100)),
  };
}

export interface VisionSource {
  x: number;
  z: number;
  radius: number;
  facing?: number;
  fovRadians?: number;
}

export function isPointInVision(
  px: number,
  pz: number,
  playerSource: VisionSource,
  cameraSources: VisionSource[],
): boolean {
  const dxP = px - playerSource.x;
  const dzP = pz - playerSource.z;
  if (dxP * dxP + dzP * dzP <= playerSource.radius * playerSource.radius) {
    return true;
  }

  for (const cam of cameraSources) {
    const dx = px - cam.x;
    const dz = pz - cam.z;
    const distSq = dx * dx + dz * dz;
    if (distSq > cam.radius * cam.radius) continue;
    if (distSq <= 16) return true;
    if (cam.facing === undefined || cam.fovRadians === undefined) {
      return true;
    }
    const angleToPoint = Math.atan2(dx, dz);
    let diff = angleToPoint - cam.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) <= cam.fovRadians * 0.55) {
      return true;
    }
  }

  return false;
}

export function sanitizeHandle(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-. ]/g, '').trim().slice(0, 24);
  return cleaned.length >= 2 ? cleaned : 'Netrunner_1337';
}

export function createInitialHackables(): HackableEntity[] {
  return [
    // === 10 CCTV SECURITY CAMERAS ACROSS ALL 5 DISTRICTS ===
    {
      id: 'cam_plaza_center',
      kind: 'camera',
      label: 'Câmera GridOS · Praça Central',
      ip: '10.74.0.11',
      x: 9.2,
      z: 9.2,
      y: 4.8,
      facing: -2.4,
      visionRange: 23,
      visionFov: Math.PI * 0.85,
      hacked: false,
      hackState: 'normal',
      ownerName: 'GridOS Municipal',
      bounty: 120,
      difficulty: 1,
      puzzleKind: 'signal',
      visibleInFov: true,
    },
    {
      id: 'cam_metro_nw',
      kind: 'camera',
      label: 'Câmera GridOS · Estação Metrô',
      ip: '10.74.0.14',
      x: -10.5,
      z: -10.5,
      y: 5.0,
      facing: 0.7,
      visionRange: 24,
      visionFov: Math.PI * 0.85,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Metrô Setor 7',
      bounty: 145,
      difficulty: 1,
      puzzleKind: 'circuit',
      visibleInFov: false,
    },
    {
      id: 'cam_bytepark_n',
      kind: 'camera',
      label: 'Câmera GridOS · Cruzamento BytePark',
      ip: '10.74.4.18',
      x: 9.5,
      z: -36.5,
      y: 5.2,
      facing: -0.7,
      visionRange: 26,
      visionFov: Math.PI * 0.85,
      hacked: false,
      hackState: 'normal',
      ownerName: 'BytePark Tech',
      bounty: 170,
      difficulty: 2,
      puzzleKind: 'signal',
      visibleInFov: false,
    },
    {
      id: 'cam_bytepark_nw',
      kind: 'camera',
      label: 'Câmera GridOS · DataCenter Norte',
      ip: '10.74.4.88',
      x: -36.5,
      z: -36.5,
      y: 5.4,
      facing: 0.8,
      visionRange: 26,
      visionFov: Math.PI * 0.9,
      hacked: false,
      hackState: 'normal',
      ownerName: 'NuvemCorp Hub',
      bounty: 195,
      difficulty: 2,
      puzzleKind: 'hex',
      visibleInFov: false,
    },
    {
      id: 'cam_neon_west',
      kind: 'camera',
      label: 'Câmera GridOS · Avenida Neon',
      ip: '10.74.2.23',
      x: -36.5,
      z: 9.5,
      y: 4.9,
      facing: 2.2,
      visionRange: 25,
      visionFov: Math.PI * 0.85,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Comércio Neon',
      bounty: 150,
      difficulty: 1,
      puzzleKind: 'ports',
      visibleInFov: false,
    },
    {
      id: 'cam_porto_east',
      kind: 'camera',
      label: 'Câmera GridOS · Porto Digital',
      ip: '10.74.3.31',
      x: 36.5,
      z: -9.5,
      y: 5.1,
      facing: -1.4,
      visionRange: 26,
      visionFov: Math.PI * 0.85,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Subestação Leste',
      bounty: 175,
      difficulty: 2,
      puzzleKind: 'signal',
      visibleInFov: false,
    },
    {
      id: 'cam_bitverde_s',
      kind: 'camera',
      label: 'Câmera GridOS · Parque BitVerde',
      ip: '10.74.5.12',
      x: -9.5,
      z: 36.5,
      y: 4.9,
      facing: 0.5,
      visionRange: 25,
      visionFov: Math.PI * 0.85,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Parques Urbanos',
      bounty: 140,
      difficulty: 1,
      puzzleKind: 'circuit',
      visibleInFov: false,
    },
    {
      id: 'cam_se_avenue',
      kind: 'camera',
      label: 'Câmera GridOS · Rotatória Sudeste',
      ip: '10.74.5.44',
      x: 36.5,
      z: 36.5,
      y: 5.0,
      facing: -2.3,
      visionRange: 25,
      visionFov: Math.PI * 0.85,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Trânsito Leste',
      bounty: 165,
      difficulty: 2,
      puzzleKind: 'decrypt',
      visibleInFov: false,
    },
    {
      id: 'cam_sw_avenue',
      kind: 'camera',
      label: 'Câmera GridOS · Café 404 Sul',
      ip: '10.74.2.77',
      x: -36.5,
      z: 36.5,
      y: 4.9,
      facing: 2.4,
      visionRange: 24,
      visionFov: Math.PI * 0.85,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Distrito Café 404',
      bounty: 155,
      difficulty: 1,
      puzzleKind: 'signal',
      visibleInFov: false,
    },
    {
      id: 'cam_ne_substation',
      kind: 'camera',
      label: 'Câmera GridOS · Torre NuvemCorp',
      ip: '10.74.4.99',
      x: 36.5,
      z: -36.5,
      y: 5.3,
      facing: -2.4,
      visionRange: 26,
      visionFov: Math.PI * 0.9,
      hacked: false,
      hackState: 'normal',
      ownerName: 'NuvemCorp Leste',
      bounty: 200,
      difficulty: 3,
      puzzleKind: 'timing',
      visibleInFov: false,
    },

    // === 5 SECURITY TURRETS ===
    {
      id: 'turret_center_e',
      kind: 'turret',
      label: 'Torreta Sentinel MK-IV #01',
      ip: '192.168.77.4',
      x: 13.0,
      z: -9.5,
      y: 0,
      facing: -1.5,
      visionRange: 13,
      visionFov: Math.PI * 0.5,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Guarda GridOS',
      bounty: 210,
      difficulty: 2,
      puzzleKind: 'timing',
      visibleInFov: false,
    },
    {
      id: 'turret_bytepark_02',
      kind: 'turret',
      label: 'Torreta BytePark #02',
      ip: '192.168.77.12',
      x: -11.5,
      z: -38.5,
      y: 0,
      facing: 0.4,
      visionRange: 14,
      visionFov: Math.PI * 0.55,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Defesa BytePark',
      bounty: 250,
      difficulty: 2,
      puzzleKind: 'hex',
      visibleInFov: false,
    },
    {
      id: 'turret_porto_03',
      kind: 'turret',
      label: 'Torreta Porto Digital #03',
      ip: '192.168.77.33',
      x: 42.0,
      z: -14.0,
      y: 0,
      facing: -1.5,
      visionRange: 14,
      visionFov: Math.PI * 0.55,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Porto Digital',
      bounty: 260,
      difficulty: 3,
      puzzleKind: 'timing',
      visibleInFov: false,
    },
    {
      id: 'turret_neon_04',
      kind: 'turret',
      label: 'Torreta Avenida Neon #04',
      ip: '192.168.77.51',
      x: -41.0,
      z: -11.0,
      y: 0,
      facing: 1.5,
      visionRange: 13,
      visionFov: Math.PI * 0.5,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Segurança Neon',
      bounty: 230,
      difficulty: 2,
      puzzleKind: 'circuit',
      visibleInFov: false,
    },
    {
      id: 'turret_raid_05',
      kind: 'turret',
      label: 'Torreta Núcleo Raid #05',
      ip: '192.168.77.90',
      x: 3.5,
      z: -51.5,
      y: 0,
      facing: 0,
      visionRange: 15,
      visionFov: Math.PI * 0.6,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Núcleo BytePark',
      bounty: 310,
      difficulty: 3,
      puzzleKind: 'decrypt',
      visibleInFov: false,
    },

    // === 8 DRIVABLE & HACKABLE VOXEL VEHICLES (7 REAL-INSPIRED ORIGINAL MODELS!) ===
    {
      id: 'car_sport_01',
      kind: 'car',
      carModel: 'sport_gt',
      carColor: 0xef4444,
      label: 'Voltura GT-9 (Superesportivo)',
      ip: '172.16.4.20',
      x: -7.8,
      z: 4.0,
      y: 0,
      facing: Math.PI / 2,
      visionRange: 0,
      visionFov: 0,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Frota Voltura',
      bounty: 145,
      difficulty: 1,
      puzzleKind: 'timing',
      visibleInFov: true,
    },
    {
      id: 'car_jdm_02',
      kind: 'car',
      carModel: 'jdm_drift',
      carColor: 0x2563eb,
      label: 'Kaze R34-X (JDM Drift)',
      ip: '172.16.4.32',
      x: 7.4,
      z: 3.8,
      y: 0,
      facing: -Math.PI / 2,
      visionRange: 0,
      visionFov: 0,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Clube Drift Neon',
      bounty: 160,
      difficulty: 1,
      puzzleKind: 'ports',
      visibleInFov: true,
    },
    {
      id: 'car_muscle_03',
      kind: 'car',
      carModel: 'muscle',
      carColor: 0xf97316,
      label: 'Trovão V8 Classic (Muscle)',
      ip: '172.16.6.61',
      x: -4.2,
      z: -16.0,
      y: 0,
      facing: 0,
      visionRange: 0,
      visionFov: 0,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Garagem 1337',
      bounty: 185,
      difficulty: 2,
      puzzleKind: 'timing',
      visibleInFov: false,
    },
    {
      id: 'car_suv_04',
      kind: 'car',
      carModel: 'suv_cyber',
      carColor: 0x10b981,
      label: 'Titan 4x4 Urbano (SUV)',
      ip: '172.16.12.7',
      x: 24.5,
      z: -3.4,
      y: 0,
      facing: -Math.PI / 2,
      visionRange: 0,
      visionFov: 0,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Expedição BitVerde',
      bounty: 180,
      difficulty: 2,
      puzzleKind: 'circuit',
      visibleInFov: false,
    },
    {
      id: 'car_police_05',
      kind: 'car',
      carModel: 'police',
      carColor: 0x1e293b,
      label: 'Interceptador GridOS (Viatura)',
      ip: '172.16.99.2',
      x: 3.4,
      z: -28.0,
      y: 0,
      facing: 0,
      visionRange: 0,
      visionFov: 0,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Patrulha Urbana',
      bounty: 240,
      difficulty: 3,
      puzzleKind: 'hex',
      visibleInFov: false,
    },
    {
      id: 'car_van_06',
      kind: 'car',
      carModel: 'van',
      carColor: 0xec4899,
      label: 'Food Truck ByteCola (Van)',
      ip: '172.16.8.12',
      x: -30.0,
      z: 3.5,
      y: 0,
      facing: Math.PI / 2,
      visionRange: 0,
      visionFov: 0,
      hacked: false,
      hackState: 'normal',
      ownerName: 'ByteCola Street',
      bounty: 170,
      difficulty: 2,
      puzzleKind: 'timing',
      visibleInFov: false,
    },
    {
      id: 'car_taxi_07',
      kind: 'car',
      carModel: 'taxi',
      carColor: 0xf59e0b,
      label: 'BitTáxi Urbano #404',
      ip: '172.16.4.88',
      x: -16.0,
      z: 49.0,
      y: 0,
      facing: Math.PI / 2,
      visionRange: 0,
      visionFov: 0,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Coop Táxi Bit',
      bounty: 150,
      difficulty: 1,
      puzzleKind: 'signal',
      visibleInFov: false,
    },
    {
      id: 'car_jdm_08',
      kind: 'car',
      carModel: 'sport_gt',
      carColor: 0x38bdf8,
      label: 'Voltura GT-9 Cyber Cyan',
      ip: '172.16.6.90',
      x: 49.0,
      z: 18.0,
      y: 0,
      facing: Math.PI,
      visionRange: 0,
      visionFov: 0,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Porto Digital Club',
      bounty: 195,
      difficulty: 2,
      puzzleKind: 'decrypt',
      visibleInFov: false,
    },

    // === 5 CITIZEN SMARTPHONES ===
    {
      id: 'phone_npc_01',
      kind: 'phone',
      label: 'Smartphone · Helena (Analista)',
      ip: '100.64.12.7',
      x: 6.4,
      z: 12.2,
      y: 1.2,
      facing: 0,
      visionRange: 0,
      visionFov: 0,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Helena Silva',
      bounty: 115,
      difficulty: 1,
      puzzleKind: 'ports',
      visibleInFov: true,
    },
    {
      id: 'phone_npc_02',
      kind: 'phone',
      label: 'Smartphone · Lucas (DevOps)',
      ip: '100.64.18.42',
      x: -7.5,
      z: 10.6,
      y: 1.2,
      facing: 0,
      visionRange: 0,
      visionFov: 0,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Lucas Moura',
      bounty: 130,
      difficulty: 1,
      puzzleKind: 'signal',
      visibleInFov: true,
    },
    {
      id: 'phone_npc_03',
      kind: 'phone',
      label: 'Smartphone · Diretora K. Vance',
      ip: '100.64.88.9',
      x: 14.0,
      z: -35.0,
      y: 1.2,
      facing: 0,
      visionRange: 0,
      visionFov: 0,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Karen Vance',
      bounty: 245,
      difficulty: 2,
      puzzleKind: 'decrypt',
      visibleInFov: false,
    },
    {
      id: 'phone_npc_04',
      kind: 'phone',
      label: 'Smartphone · Barista Café 404',
      ip: '100.64.45.19',
      x: -36.0,
      z: 16.0,
      y: 1.2,
      facing: 0,
      visionRange: 0,
      visionFov: 0,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Rafael Costa',
      bounty: 140,
      difficulty: 1,
      puzzleKind: 'hex',
      visibleInFov: false,
    },
    {
      id: 'phone_npc_05',
      kind: 'phone',
      label: 'Smartphone · Pesquisadora Mei',
      ip: '100.64.71.33',
      x: 12.0,
      z: 36.0,
      y: 1.2,
      facing: 0,
      visionRange: 0,
      visionFov: 0,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Mei Tanaka',
      bounty: 190,
      difficulty: 2,
      puzzleKind: 'signal',
      visibleInFov: false,
    },

    // === 4 SMART-CITY TERMINALS & MAINFRAMES ===
    {
      id: 'term_plaza_kiosk',
      kind: 'terminal',
      label: 'Totem GridOS · Praça Central',
      ip: '10.0.1.50',
      x: -5.2,
      z: 6.4,
      y: 1.0,
      facing: 0.4,
      visionRange: 0,
      visionFov: 0,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Prefeitura Digital',
      bounty: 155,
      difficulty: 1,
      puzzleKind: 'decrypt',
      visibleInFov: true,
    },
    {
      id: 'term_server_raid',
      kind: 'terminal',
      label: 'Mainframe · Raid BytePark',
      ip: '10.0.4.1',
      x: 8.5,
      z: -53.5,
      y: 1.0,
      facing: 0,
      visionRange: 0,
      visionFov: 0,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Núcleo BytePark',
      bounty: 420,
      difficulty: 3,
      puzzleKind: 'decrypt',
      visibleInFov: false,
    },
    {
      id: 'term_porto_grid',
      kind: 'terminal',
      label: 'Subestação · Porto Digital',
      ip: '10.0.3.80',
      x: 54.0,
      z: -6.0,
      y: 1.0,
      facing: -Math.PI / 2,
      visionRange: 0,
      visionFov: 0,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Energia Porto',
      bounty: 280,
      difficulty: 2,
      puzzleKind: 'circuit',
      visibleInFov: false,
    },
    {
      id: 'term_park_wifi',
      kind: 'terminal',
      label: 'Nó Wi-Fi · Parque BitVerde',
      ip: '10.0.5.20',
      x: 0,
      z: 35.5,
      y: 1.0,
      facing: Math.PI,
      visionRange: 0,
      visionFov: 0,
      hacked: false,
      hackState: 'normal',
      ownerName: 'Rede BitVerde',
      bounty: 195,
      difficulty: 2,
      puzzleKind: 'ports',
      visibleInFov: false,
    },
  ];
}

export const SHOWCASE_HACKERS: PlayerProfile[] = [
  {
    uid: 'showcase_chloe',
    handle: 'CHLOE_SEC',
    hatRank: 'white',
    level: 24,
    xp: 5890,
    credits: 3420,
    repWhite: 18,
    repGrey: 3,
    repBlack: 0,
    repScript: 0,
    hackedCount: 41,
    roomItems: [
      'pc_quantum_rig',
      'printer_3d_industrial',
      'rack_nas_cluster',
      'antenna_sdr_array',
      'holo_city_board',
    ],
    roomTheme: 'slate',
    roomKudos: 42,
    posX: -5.2,
    posZ: 12.6,
    isPublic: true,
    isShowcase: true,
    bio: 'Auditora White Hat · Especialista em defesa de infraestrutura urbana.',
  },
  {
    uid: 'showcase_marcus',
    handle: 'MARCUS_0X',
    hatRank: 'grey',
    level: 19,
    xp: 4520,
    credits: 2180,
    repWhite: 4,
    repGrey: 15,
    repBlack: 1,
    repScript: 0,
    hackedCount: 32,
    roomItems: [
      'pc_workstation_dual',
      'printer_3d_compact',
      'drone_dock_mk2',
      'antenna_sdr_array',
    ],
    roomTheme: 'emerald',
    roomKudos: 27,
    posX: -5.5,
    posZ: 9.2,
    isPublic: true,
    isShowcase: true,
    bio: 'Grey Hat · Reconhecimento silencioso com drones e SDR.',
  },
  {
    uid: 'showcase_jess',
    handle: 'JESS_ZERO',
    hatRank: 'black',
    level: 28,
    xp: 6910,
    credits: 5190,
    repWhite: 0,
    repGrey: 2,
    repBlack: 21,
    repScript: 1,
    hackedCount: 54,
    roomItems: [
      'pc_quantum_rig',
      'printer_3d_industrial',
      'rack_nas_cluster',
      'drone_dock_mk2',
      'holo_city_board',
    ],
    roomTheme: 'crimson',
    roomKudos: 35,
    posX: 11.2,
    posZ: -12.5,
    isPublic: true,
    isShowcase: true,
    bio: 'Black Hat · Invade servidores corporativos de alta recompensa.',
  },
  {
    uid: 'showcase_vex',
    handle: 'VEX_SKID',
    hatRank: 'script_kiddie',
    level: 9,
    xp: 2050,
    credits: 890,
    repWhite: 1,
    repGrey: 0,
    repBlack: 1,
    repScript: 9,
    hackedCount: 14,
    roomItems: ['pc_workstation_dual', 'printer_3d_compact'],
    roomTheme: 'amber',
    roomKudos: 11,
    posX: 4.5,
    posZ: 14.0,
    isPublic: true,
    isShowcase: true,
    bio: 'Colecionador de scripts prontos e kits de automação.',
  },
];

export const STARTER_MISSIONS: OnlineMission[] = [
  {
    id: 'seed_raid_bytepark',
    title: 'RAID BYTEPARK: Infiltrar Sala de Servidores',
    description:
      'Conecte câmeras GridOS e decifre o Mainframe no Distrito BytePark ao norte.',
    category: 'grey',
    sector: 'Distrito BytePark · Norte',
    targetType: 'terminal',
    targetCount: 2,
    progressCount: 0,
    rewardCredits: 520,
    rewardXp: 340,
    status: 'open',
    creatorId: 'showcase_chloe',
    creatorHandle: 'CHLOE_SEC',
    participantCount: 3,
    isPublic: true,
    isLocalSeed: true,
    joinedByMe: true,
  },
  {
    id: 'seed_white_audit',
    title: 'Auditoria Autorizada: Malha de Câmeras',
    description:
      'Assuma e valide 3 câmeras GridOS para iluminar a cidade inteira no radar.',
    category: 'white',
    sector: 'Praça Central · Setor 7',
    targetType: 'camera',
    targetCount: 3,
    progressCount: 0,
    rewardCredits: 400,
    rewardXp: 280,
    status: 'open',
    creatorId: 'showcase_chloe',
    creatorHandle: 'CHLOE_SEC',
    participantCount: 2,
    isPublic: true,
    isLocalSeed: true,
    joinedByMe: false,
  },
  {
    id: 'seed_black_siphon',
    title: 'Operação Blackout: Torretas e Veículos',
    description:
      'Sabote ou assuma o controle remoto de 2 torretas ou carros autônomos nas avenidas.',
    category: 'black',
    sector: 'Avenida Neon & Porto Digital',
    targetType: 'any',
    targetCount: 2,
    progressCount: 0,
    rewardCredits: 580,
    rewardXp: 360,
    status: 'open',
    creatorId: 'showcase_jess',
    creatorHandle: 'JESS_ZERO',
    participantCount: 4,
    isPublic: true,
    isLocalSeed: true,
    joinedByMe: false,
  },
];
