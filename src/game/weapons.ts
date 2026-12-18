import type {
  CameraMode,
  ComputedWeaponStats,
  MagazineModId,
  MuzzleModId,
  OpticModId,
  StockModId,
  UnderbarrelModId,
  WeaponArsenalState,
  WeaponAttachments,
  WeaponFinishId,
  WeaponId,
} from './types';

export interface WeaponDefinition {
  id: WeaponId;
  name: string;
  category: 'Pistola' | 'Arma PEM' | 'Submetralhadora' | 'Escopeta' | 'Fuzil';
  description: string;
  price: number;
  baseDamage: number;
  baseEmpPower: number;
  baseFireRate: number;
  baseAccuracy: number;
  baseStealth: number;
  baseRange: number;
  baseMagSize: number;
  baseReloadTime: number;
  pellets: number;
  isEmp: boolean;
  defaultFinish: WeaponFinishId;
  accentColor: string;
}

export interface ModOption<T extends string> {
  id: T;
  name: string;
  price: number;
  summary: string;
}

export const WEAPON_CATALOG: WeaponDefinition[] = [
  {
    id: 'pistol_9mm',
    name: 'Pistola Tática P-13',
    category: 'Pistola',
    description: 'Arma de fogo semiautomática compacta e precisa. Ideal com silenciador.',
    price: 0,
    baseDamage: 26,
    baseEmpPower: 0,
    baseFireRate: 3.6,
    baseAccuracy: 82,
    baseStealth: 38,
    baseRange: 28,
    baseMagSize: 12,
    baseReloadTime: 1.25,
    pellets: 1,
    isEmp: false,
    defaultFinish: 'carbon',
    accentColor: '#f59e0b',
  },
  {
    id: 'emp_carbine',
    name: 'Arma PEM Volt-Arc',
    category: 'Arma PEM',
    description: 'Dispara pulsos eletromagnéticos que desligam torretas e carros sem alerta letal.',
    price: 0,
    baseDamage: 12,
    baseEmpPower: 78,
    baseFireRate: 2.2,
    baseAccuracy: 88,
    baseStealth: 76,
    baseRange: 30,
    baseMagSize: 8,
    baseReloadTime: 1.6,
    pellets: 1,
    isEmp: true,
    defaultFinish: 'grid_cyan',
    accentColor: '#38bdf8',
  },
  {
    id: 'smg_vector',
    name: 'Submetralhadora K-90',
    category: 'Submetralhadora',
    description: 'Cadência altíssima para combate urbano rápido. Aceita tambor duplo e silenciador.',
    price: 380,
    baseDamage: 17,
    baseEmpPower: 0,
    baseFireRate: 9.2,
    baseAccuracy: 68,
    baseStealth: 28,
    baseRange: 24,
    baseMagSize: 28,
    baseReloadTime: 1.55,
    pellets: 1,
    isEmp: false,
    defaultFinish: 'carbon',
    accentColor: '#fb7185',
  },
  {
    id: 'shotgun_breach',
    name: 'Escopeta Tática M-88',
    category: 'Escopeta',
    description: 'Disparo múltiplo de curto alcance com alto impacto contra torretas blindadas.',
    price: 540,
    baseDamage: 14,
    baseEmpPower: 10,
    baseFireRate: 1.4,
    baseAccuracy: 52,
    baseStealth: 14,
    baseRange: 17,
    baseMagSize: 6,
    baseReloadTime: 2.0,
    pellets: 5,
    isEmp: false,
    defaultFinish: 'olive_ops',
    accentColor: '#f97316',
  },
  {
    id: 'rifle_pulse',
    name: 'Fuzil de Assalto RX-47',
    category: 'Fuzil',
    description: 'Fuzil modular de alta potência e longo alcance com trilho completo para luneta 4x.',
    price: 720,
    baseDamage: 36,
    baseEmpPower: 15,
    baseFireRate: 5.4,
    baseAccuracy: 84,
    baseStealth: 22,
    baseRange: 40,
    baseMagSize: 24,
    baseReloadTime: 1.85,
    pellets: 1,
    isEmp: false,
    defaultFinish: 'crimson',
    accentColor: '#a855f7',
  },
];

export const MUZZLE_MODS: ModOption<MuzzleModId>[] = [
  { id: 'none', name: 'Sem Boca (Desmontado)', price: 0, summary: 'Cano livre padrão' },
  { id: 'silencer', name: 'Silenciador Tático', price: 0, summary: '+52 Furtividade · -70% alerta · +6 Precisão' },
  { id: 'compensator', name: 'Compensador V-Port', price: 140, summary: '+18% Dano · +10 Precisão' },
  { id: 'emp_diffuser', name: 'Difusor PEM de Arco', price: 220, summary: '+45 Potência PEM (derruba torretas/carros)' },
];

export const OPTIC_MODS: ModOption<OpticModId>[] = [
  { id: 'none', name: 'Alça de Ferro (Desmontada)', price: 0, summary: 'Mira metálica original' },
  { id: 'red_dot', name: 'Red Dot Pixel', price: 0, summary: '+8 Precisão · +4m Alcance' },
  { id: 'holo', name: 'Mira Holográfica GridOS', price: 160, summary: '+12 Precisão · +7m Alcance' },
  { id: 'scope_4x', name: 'Luneta Tática 4x', price: 260, summary: '+18 Precisão · +14m Alcance · +15% Dano' },
];

export const MAGAZINE_MODS: ModOption<MagazineModId>[] = [
  { id: 'standard', name: 'Carregador Padrão', price: 0, summary: 'Capacidade de fábrica' },
  { id: 'extended', name: 'Carregador Estendido', price: 120, summary: '+60% Munição' },
  { id: 'drum', name: 'Tambor Duplo Tático', price: 260, summary: '+120% Munição · +0.25s Recarga' },
  { id: 'overclock_cell', name: 'Célula Overclock PEM', price: 240, summary: '+35 Potência PEM · +18% Cadência' },
];

export const UNDERBARREL_MODS: ModOption<UnderbarrelModId>[] = [
  { id: 'none', name: 'Trilho Livre (Desmontado)', price: 0, summary: 'Sem acessório inferior' },
  { id: 'vertical_grip', name: 'Empunhadura Vertical', price: 110, summary: '+12 Precisão · +10% Cadência' },
  { id: 'tactical_laser', name: 'Laser Tático 3D', price: 0, summary: 'Feixe laser visível · +14 Precisão' },
  { id: 'led_light', name: 'Lanterna LED Tática', price: 130, summary: '+4m Alcance · Ilumina o alvo' },
];

export const STOCK_MODS: ModOption<StockModId>[] = [
  { id: 'none', name: 'Sem Coronha (Desmontada)', price: 0, summary: 'Compacta / ultraleve' },
  { id: 'folding', name: 'Coronha Dobrável', price: 100, summary: '+8 Precisão · -10% Tempo Recarga' },
  { id: 'heavy_tactical', name: 'Coronha Tática Pesada', price: 190, summary: '+15 Precisão · +10% Dano' },
];

export const FINISH_MODS: Array<{ id: WeaponFinishId; name: string; price: number; bodyHex: number; trimHex: number; glowHex: number }> = [
  { id: 'carbon', name: 'Carbono Tático', price: 0, bodyHex: 0x263142, trimHex: 0x151c28, glowHex: 0x38bdf8 },
  { id: 'grid_cyan', name: 'Ciano GridOS', price: 0, bodyHex: 0x164e63, trimHex: 0x0e2a3a, glowHex: 0x22d3ee },
  { id: 'olive_ops', name: 'Verde Ops', price: 120, bodyHex: 0x2f4836, trimHex: 0x1b2b20, glowHex: 0x34d399 },
  { id: 'crimson', name: 'Carmesim BlackHat', price: 180, bodyHex: 0x5c1d2e, trimHex: 0x2a0e18, glowHex: 0xf43f5e },
  { id: 'gold_1337', name: 'Ouro 1337', price: 320, bodyHex: 0xb47b1a, trimHex: 0x241d12, glowHex: 0xfde047 },
];

export function getWeaponDefinition(id: WeaponId): WeaponDefinition {
  return WEAPON_CATALOG.find((w) => w.id === id) ?? WEAPON_CATALOG[0];
}

export function getFinishPalette(id: WeaponFinishId) {
  return FINISH_MODS.find((f) => f.id === id) ?? FINISH_MODS[0];
}

export function createDefaultArsenal(): WeaponArsenalState {
  const mkConfig = (finish: WeaponFinishId, muzzle: MuzzleModId = 'none', optic: OpticModId = 'none', underbarrel: UnderbarrelModId = 'none'): WeaponAttachments => ({
    muzzle,
    optic,
    magazine: 'standard',
    underbarrel,
    stock: 'none',
    finish,
  });

  return {
    equippedWeaponId: 'pistol_9mm',
    unlockedWeapons: ['pistol_9mm', 'emp_carbine'],
    unlockedMods: [
      'muzzle:none',
      'muzzle:silencer',
      'optic:none',
      'optic:red_dot',
      'magazine:standard',
      'underbarrel:none',
      'underbarrel:tactical_laser',
      'stock:none',
      'finish:carbon',
      'finish:grid_cyan',
    ],
    configs: {
      pistol_9mm: mkConfig('carbon', 'none', 'red_dot', 'none'),
      emp_carbine: mkConfig('grid_cyan', 'none', 'red_dot', 'tactical_laser'),
      smg_vector: mkConfig('carbon', 'silencer', 'red_dot', 'none'),
      shotgun_breach: mkConfig('olive_ops', 'none', 'none', 'none'),
      rifle_pulse: mkConfig('crimson', 'none', 'red_dot', 'tactical_laser'),
    },
  };
}

export function computeWeaponStats(
  weaponId: WeaponId,
  cfg: WeaponAttachments,
): ComputedWeaponStats {
  const base = getWeaponDefinition(weaponId);

  let damage = base.baseDamage;
  let empPower = base.baseEmpPower;
  let fireRate = base.baseFireRate;
  let accuracy = base.baseAccuracy;
  let stealth = base.baseStealth;
  let range = base.baseRange;
  let magSize = base.baseMagSize;
  let reloadTime = base.baseReloadTime;

  if (cfg.muzzle === 'silencer') {
    stealth += 52;
    accuracy += 6;
    damage *= 0.96;
  } else if (cfg.muzzle === 'compensator') {
    damage *= 1.18;
    accuracy += 10;
    stealth -= 6;
  } else if (cfg.muzzle === 'emp_diffuser') {
    empPower += 45;
    accuracy += 4;
  }

  if (cfg.optic === 'red_dot') {
    accuracy += 8;
    range += 4;
  } else if (cfg.optic === 'holo') {
    accuracy += 12;
    range += 7;
  } else if (cfg.optic === 'scope_4x') {
    accuracy += 18;
    range += 14;
    damage *= 1.15;
  }

  if (cfg.magazine === 'extended') {
    magSize = Math.round(magSize * 1.6);
  } else if (cfg.magazine === 'drum') {
    magSize = Math.round(magSize * 2.2);
    reloadTime += 0.25;
  } else if (cfg.magazine === 'overclock_cell') {
    empPower += 35;
    fireRate *= 1.18;
  }

  if (cfg.underbarrel === 'vertical_grip') {
    accuracy += 12;
    fireRate *= 1.1;
  } else if (cfg.underbarrel === 'tactical_laser') {
    accuracy += 14;
  } else if (cfg.underbarrel === 'led_light') {
    range += 4;
    accuracy += 4;
  }

  if (cfg.stock === 'folding') {
    accuracy += 8;
    reloadTime *= 0.9;
  } else if (cfg.stock === 'heavy_tactical') {
    accuracy += 15;
    damage *= 1.1;
  }

  return {
    damage: Math.round(damage),
    empPower: Math.min(100, Math.round(empPower)),
    fireRate: Number(fireRate.toFixed(1)),
    accuracy: Math.max(20, Math.min(100, Math.round(accuracy))),
    stealth: Math.max(5, Math.min(100, Math.round(stealth))),
    range: Math.round(range),
    magSize: Math.max(1, magSize),
    reloadTime: Number(Math.max(0.65, reloadTime).toFixed(2)),
    pellets: base.pellets,
    isSilenced: cfg.muzzle === 'silencer',
    isEmp: base.isEmp || cfg.muzzle === 'emp_diffuser' || cfg.magazine === 'overclock_cell',
    hasLaser: cfg.underbarrel === 'tactical_laser',
    hasLight: cfg.underbarrel === 'led_light',
  };
}

/**
 * Pure zoom-level -> CameraMode mapper for scroll-wheel camera control:
 * 0.0..0.12  => 'first_person'  (zoomed all the way in)
 * 0.13..0.66 => 'third_person'  (middle range)
 * 0.67..1.0  => 'tactical'      (zoomed out to tactical view)
 */
export function cameraModeFromZoom(zoom: number): CameraMode {
  const z = Math.max(0, Math.min(1, zoom));
  if (z <= 0.12) return 'first_person';
  if (z <= 0.66) return 'third_person';
  return 'tactical';
}

export function defaultZoomForCameraMode(mode: CameraMode): number {
  if (mode === 'first_person') return 0.0;
  if (mode === 'third_person') return 0.42;
  return 0.92;
}
