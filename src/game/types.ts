export type HatRank = 'green' | 'script_kiddie' | 'grey' | 'black' | 'white';

export type HackIntent = 'white' | 'grey' | 'black' | 'script';

export type HackableKind = 'camera' | 'turret' | 'car' | 'phone' | 'terminal';

export type PuzzleKind = 'circuit' | 'hex' | 'ports' | 'signal' | 'timing' | 'decrypt';

export type CameraMode = 'tactical' | 'third_person' | 'first_person';

export type ControlMode = 'on_foot' | 'driving_car' | 'flying_drone' | 'rc_car';

export type CarModel =
  | 'sport_gt'
  | 'jdm_drift'
  | 'muscle'
  | 'suv_cyber'
  | 'taxi'
  | 'van'
  | 'police';

export type WeaponId =
  | 'pistol_9mm'
  | 'emp_carbine'
  | 'smg_vector'
  | 'shotgun_breach'
  | 'rifle_pulse';

export type MuzzleModId = 'none' | 'silencer' | 'compensator' | 'emp_diffuser';
export type OpticModId = 'none' | 'red_dot' | 'holo' | 'scope_4x';
export type MagazineModId = 'standard' | 'extended' | 'drum' | 'overclock_cell';
export type UnderbarrelModId = 'none' | 'vertical_grip' | 'tactical_laser' | 'led_light';
export type StockModId = 'none' | 'folding' | 'heavy_tactical';
export type WeaponFinishId = 'carbon' | 'grid_cyan' | 'gold_1337' | 'crimson' | 'olive_ops';

export interface WeaponAttachments {
  muzzle: MuzzleModId;
  optic: OpticModId;
  magazine: MagazineModId;
  underbarrel: UnderbarrelModId;
  stock: StockModId;
  finish: WeaponFinishId;
}

export interface WeaponArsenalState {
  equippedWeaponId: WeaponId;
  unlockedWeapons: WeaponId[];
  unlockedMods: string[];
  configs: Record<WeaponId, WeaponAttachments>;
}

export interface ComputedWeaponStats {
  damage: number;
  empPower: number;
  fireRate: number; // shots/sec
  accuracy: number; // 0..100
  stealth: number; // 0..100 (silencer boosts drastically)
  range: number; // meters
  magSize: number;
  reloadTime: number; // seconds
  pellets: number;
  isSilenced: boolean;
  isEmp: boolean;
  hasLaser: boolean;
  hasLight: boolean;
}

export type GameMode = 'title' | 'playing' | 'paused' | 'gameover';

export type WorldView = 'city' | 'my_room' | 'visit_room';

export type RoomTheme = 'slate' | 'amber' | 'emerald' | 'crimson';

export type HardwareCategory = 'computer' | 'printer3d' | 'network' | 'gadget';

export type HardwareSlot =
  | 'desk'
  | 'printer'
  | 'rack'
  | 'antenna'
  | 'drone_pad'
  | 'wall_display'
  | 'chair';

export interface ReputationCounts {
  repWhite: number;
  repGrey: number;
  repBlack: number;
  repScript: number;
}

export interface RoomHardwareItem {
  id: string;
  name: string;
  category: HardwareCategory;
  slot: HardwareSlot;
  tier: 1 | 2 | 3;
  price: number;
  description: string;
  visionBonus: number;
  puzzleTimeBonus: number;
  ramBonus: number;
  creditMultiplier: number;
  accentColor: string;
}

export interface HackableEntity {
  id: string;
  kind: HackableKind;
  carModel?: CarModel;
  carColor?: number;
  label: string;
  ip: string;
  x: number;
  z: number;
  y: number;
  facing: number;
  visionRange: number;
  visionFov: number;
  hacked: boolean;
  hackState:
    | 'normal'
    | 'linked'
    | 'friendly'
    | 'disabled'
    | 'overloaded'
    | 'hijacked'
    | 'drained'
    | 'patched';
  ownerName: string;
  bounty: number;
  difficulty: 1 | 2 | 3;
  puzzleKind: PuzzleKind;
  visibleInFov: boolean;
}

export interface PlayerProfile extends ReputationCounts {
  uid: string;
  handle: string;
  hatRank: HatRank;
  level: number;
  xp: number;
  credits: number;
  hackedCount: number;
  roomItems: string[];
  roomTheme: RoomTheme;
  roomKudos: number;
  posX: number;
  posZ: number;
  isPublic: boolean;
  isShowcase?: boolean;
  bio?: string;
}

export interface OnlineMission {
  id: string;
  title: string;
  description: string;
  category: 'white' | 'grey' | 'black';
  sector: string;
  targetType: HackableKind | 'any';
  targetCount: number;
  progressCount: number;
  rewardCredits: number;
  rewardXp: number;
  status: 'open' | 'active' | 'completed';
  creatorId: string;
  creatorHandle: string;
  participantCount: number;
  isPublic: boolean;
  isLocalSeed?: boolean;
  joinedByMe?: boolean;
}

export interface ChatEntry {
  id: string;
  senderId: string;
  senderHandle: string;
  hatRank: HatRank;
  channel: 'all' | 'events' | 'squad';
  text: string;
  createdAtMs: number;
}

export interface GuestbookEntry {
  id: string;
  roomOwnerId: string;
  visitorId: string;
  visitorHandle: string;
  message: string;
  createdAtMs: number;
}

export interface WorldReaction {
  turretPosture: 'friendly' | 'neutral' | 'hostile';
  securityLevel: number;
  statusLabel: string;
  npcMood: string;
  payoutMultiplier: number;
  puzzleTimeMultiplier: number;
}

export interface HardwareBonuses {
  visionBonus: number;
  puzzleTimeBonus: number;
  ramBonus: number;
  creditMultiplier: number;
  has3DPrinter: boolean;
  computerTier: number;
}

export interface ActiveAbilityCooldowns {
  sprint: number;
  droneScan: number;
  empPulse: number;
  patchKit: number;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  ram: number;
  maxRam: number;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  visionRadius: number;
  linkedCameras: number;
  totalCameras: number;
  activeCameraId: string | null;
  activeCameraLabel: string | null;
  cameraMode: CameraMode;
  cameraZoom: number;
  controlMode: ControlMode;
  drivingCarLabel: string | null;
  vehicleSpeedKmh: number;
  droneAltitude: number;
  nearestDrivableCar: { id: string; label: string } | null;
  equippedWeaponId: WeaponId;
  equippedWeaponName: string;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  weaponSilenced: boolean;
  weaponIsEmp: boolean;
  districtName: string;
  droneScanRemaining: number;
  sprintActive: boolean;
  securityHeat: number;
  nearestTarget: HackableEntity | null;
  selectedTarget: HackableEntity | null;
  visibleEntities: HackableEntity[];
  raidBeaconDist: number;
  cooldowns: ActiveAbilityCooldowns;
}
