import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  ActiveAbilityCooldowns,
  CameraMode,
  ComputedWeaponStats,
  ControlMode,
  GameMode,
  HackIntent,
  HackableEntity,
  HatRank,
  HudSnapshot,
  PlayerProfile,
  RoomTheme,
  WeaponAttachments,
  WeaponId,
  WorldView,
} from './types';
import {
  computeHardwareBonuses,
  computeWorldReaction,
  getDistrictName,
  isPointInVision,
  SHOWCASE_HACKERS,
  type VisionSource,
} from './rules';
import {
  cameraModeFromZoom,
  computeWeaponStats,
  createDefaultArsenal,
  defaultZoomForCameraMode,
  getWeaponDefinition,
} from './weapons';
import { createWorldTexturePack, type WorldTexturePack } from './worldTextures';
import {
  buildHackerCharacter,
  buildMetroEntrance,
  buildPilotableDrone,
  buildRaidBeacon,
  buildRcJumperCar,
  buildSecurityCamera,
  buildSecurityTurret,
  buildSmartTerminal,
  buildStreetLamp,
  buildStreetTree,
  buildTrafficLight,
  buildUrbanBuilding,
  buildVoxelBench,
  buildVoxelParkFountain,
  buildVoxelVehicle,
  buildVoxelVendingMachine,
  type CharacterRig,
  type VoxelVehicleBuilt,
} from './worldModels';
import { buildModularVoxelWeapon, type ModularWeaponRig } from './weaponModels';
import { buildHackerRoomScene, type RoomDynamicHandles } from './roomScene';
import { soundEngine } from './sound';

export interface ProjectedLabel {
  id: string;
  kind: 'player' | 'mmo_player' | 'hackable' | 'raid' | 'room_door';
  x: number;
  y: number;
  title: string;
  subtitle?: string;
  hatRank?: HatRank;
  hackState?: HackableEntity['hackState'];
  entityKind?: HackableEntity['kind'];
  isSelected?: boolean;
  isNearest?: boolean;
  level?: number;
  isRealOnline?: boolean;
}

export interface GameEngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onProjectedLabels: (labels: ProjectedLabel[]) => void;
  onOpenHackModal: (entity: HackableEntity) => void;
  onEnterRaidBeacon: () => void;
  onEnterRoomDoor: () => void;
  onExitRoomDoor: () => void;
  onOpenRoomPc: () => void;
  onWorldEvent: (msg: string) => void;
  onPlayerDefeated: (stats: { hacked: number; credits: number; heat: number }) => void;
  onPositionBroadcast: (x: number, z: number) => void;
}

interface BuildingCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
}

interface EntityVisual {
  entity: HackableEntity;
  root: THREE.Group;
  hitProxy: THREE.Mesh;
  lensMat?: THREE.MeshStandardMaterial;
  coneMesh?: THREE.Mesh;
  coneMat?: THREE.MeshBasicMaterial;
  turretHead?: THREE.Group;
  turretLaser?: THREE.Mesh;
  turretWindup?: number;
  turretHp?: number;
  vehicle?: VoxelVehicleBuilt;
  carSpeed?: number;
  carSteer?: number;
  carAlarmTimer?: number;
  npcRig?: CharacterRig;
  npcBaseX?: number;
  npcBaseZ?: number;
  npcPhase?: number;
}

interface MmoAvatarEntry {
  profile: PlayerProfile;
  rig: CharacterRig;
  targetX: number;
  targetZ: number;
  phase: number;
  isRealOnline: boolean;
}

interface ActiveProjectile {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  damage: number;
  isEmp: boolean;
}

export const RAID_BEACON_POS = new THREE.Vector3(8.5, 0, -45.5);
export const ROOM_DOOR_POS = new THREE.Vector3(-6.6, 0.18, 16.2);

const _projVec = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _lookCurr = new THREE.Vector3(0, 1.5, 8);
const _moveVec = new THREE.Vector3();
const _rayDir = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: GameEngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: WorldTexturePack;

  private cityGroup: THREE.Group;
  private roomGroup: THREE.Group | null = null;
  private roomHandles: RoomDynamicHandles | null = null;
  private roomPlayerRig: CharacterRig | null = null;
  private roomPlayerPos = new THREE.Vector3(1.1, 0.04, 1.6);
  private roomPlayerVelY = 0;
  private roomPlayerYaw = Math.PI;
  private roomWalkDist = 0;
  private roomOrbitAngle = 0.56;
  private roomOrbitPitch = 0.42;
  private roomDoorProxy!: THREE.Mesh;

  // Pointer drag look
  private isPointerDown = false;
  private pointerDragged = false;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Player state (with Jump & Parkour Climbing!)
  private playerRig: CharacterRig;
  private playerPos = new THREE.Vector3(0, 0.18, 13.5);
  private playerVelY = 0;
  private playerYaw = Math.PI;
  private walkDist = 0;
  private isClimbing = false;
  private hp = 100;
  private maxHp = 100;
  private ram = 100;
  private maxRam = 100;
  private securityHeat = 0;
  private cameraTrauma = 0;

  // Multi-camera + Smooth Scroll Zoom state
  private cameraMode: CameraMode = 'tactical';
  private cameraZoom = defaultZoomForCameraMode('tactical');
  private lookYaw = Math.PI;
  private lookPitch = 0.16;

  // Control mode: on_foot | driving_car | flying_drone | rc_car
  private controlMode: ControlMode = 'on_foot';
  private drivingCarId: string | null = null;
  private pilotDrone!: { root: THREE.Group; rotors: THREE.Mesh[] };
  private dronePos = new THREE.Vector3(0, 4.0, 11.5);
  private droneYaw = Math.PI;
  private rcCar!: { root: THREE.Group; wheels: THREE.Mesh[] };
  private rcPos = new THREE.Vector3(0, 0.18, 11.5);
  private rcVelY = 0;
  private rcYaw = Math.PI;

  // Modular 3D Weapon + Shooting + First-Person Viewmodel
  private equippedWeaponId: WeaponId;
  private equippedAttachments: WeaponAttachments;
  private weaponStats: ComputedWeaponStats;
  private ammo = 12;
  private reloadTimer = 0;
  private fireCooldown = 0;
  private recoilKick = 0;
  private heldWeaponRig: ModularWeaponRig | null = null;
  private fpWeaponHolder = new THREE.Group();
  private fpWeaponRig: ModularWeaponRig | null = null;
  private projectiles: ActiveProjectile[] = [];
  private muzzleFlashMesh!: THREE.Mesh;
  private muzzleFlashTimer = 0;
  private impactSparks: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; life: number }> = [];

  // Atmospheric Rain & Ocean Water
  private rainPoints!: THREE.Points;
  private rainPositions!: Float32Array;
  private waterMesh!: THREE.Mesh;

  private mode: GameMode = 'title';
  private view: WorldView = 'city';
  private profile: PlayerProfile;
  private hackables: HackableEntity[];
  private entityVisuals = new Map<string, EntityVisual>();
  private interactableProxies: THREE.Object3D[] = [];
  private colliders: BuildingCollider[] = [];
  private mmoAvatars = new Map<string, MmoAvatarEntry>();

  private raidBeacon!: { root: THREE.Group; outerRing: THREE.Mesh; marker: THREE.Mesh };
  private fovShroudMat!: THREE.ShaderMaterial;
  private scanWaveMesh!: THREE.Mesh;
  private scanWaveScale = 0;
  private empWaveMesh!: THREE.Mesh;
  private empWaveScale = 0;

  private activeCameraId: string | null = null;
  private selectedTargetId: string | null = null;
  private droneScanTimer = 0;
  private sprintTimer = 0;
  private cooldowns: ActiveAbilityCooldowns = {
    sprint: 0,
    droneScan: 0,
    empPulse: 0,
    patchKit: 0,
  };

  private keys = new Set<string>();
  private joyX = 0;
  private joyZ = 0;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private hudSyncAccum = 0;
  private posBroadcastAccum = 0;
  private lastBroadcastX = 0;
  private lastBroadcastZ = 13.5;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialProfile: PlayerProfile,
    initialHackables: HackableEntity[],
    callbacks: GameEngineCallbacks,
  ) {
    this.container = container;
    this.profile = initialProfile;
    this.hackables = initialHackables.map((e) => ({ ...e }));
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    const defaultArsenal = createDefaultArsenal();
    this.equippedWeaponId = defaultArsenal.equippedWeaponId;
    this.equippedAttachments = { ...defaultArsenal.configs[this.equippedWeaponId] };
    this.weaponStats = computeWeaponStats(this.equippedWeaponId, this.equippedAttachments);
    this.ammo = this.weaponStats.magSize;

    // Crisp 32-bit Pixel-Art WebGL Renderer (no AA + intentional low-res pixel upscale!)
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 0.56 : 0.64);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.imageRendering = 'pixelated';
    container.appendChild(this.renderer.domElement);

    // Dark, heavy neo-noir rainy atmosphere for Tech City Island
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060a12);
    this.scene.fog = new THREE.FogExp2(0x070b14, 0.0108);

    const aspect = (container.clientWidth || 1280) / Math.max(1, container.clientHeight || 720);
    this.camera = new THREE.PerspectiveCamera(50, aspect, 0.12, 260);
    this.camera.position.set(0, 14.5, 29.5);
    this.camera.lookAt(0, 1.5, 6);
    this.scene.add(this.camera);

    // First-person weapon holder mounted to camera
    this.fpWeaponHolder.position.set(0.32, -0.26, -0.56);
    this.fpWeaponHolder.rotation.set(0.02, Math.PI - 0.06, 0);
    this.fpWeaponHolder.visible = false;
    this.camera.add(this.fpWeaponHolder);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.textures = createWorldTexturePack(this.renderer);
    this.setupLighting();

    this.cityGroup = new THREE.Group();
    this.scene.add(this.cityGroup);

    this.buildTechCityIsland();
    this.buildRainSystem();

    this.playerRig = buildHackerCharacter({
      jacketColor: 0x161f2e,
      hairColor: 0x11151d,
      accentColor: 0x38bdf8,
      shadowMap: this.textures.contactShadowMap,
      withTablet: false,
      withDrone: true,
    });
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.cityGroup.add(this.playerRig.root);

    // Pilotable Flying Drone & RC Jumper Car (initially hidden until deployed!)
    this.pilotDrone = buildPilotableDrone();
    this.pilotDrone.root.visible = false;
    this.cityGroup.add(this.pilotDrone.root);

    this.rcCar = buildRcJumperCar(this.textures.contactShadowMap);
    this.rcCar.root.visible = false;
    this.cityGroup.add(this.rcCar.root);

    // 32-bit Pixel Muzzle Flash voxel burst
    this.muzzleFlashMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.46, 0.46),
      new THREE.MeshBasicMaterial({ color: 0xfde047 }),
    );
    this.muzzleFlashMesh.visible = false;
    this.cityGroup.add(this.muzzleFlashMesh);

    this.rebuildWeaponMeshes();
    this.buildHackableEntities();
    this.syncOnlinePlayers(SHOWCASE_HACKERS);
    this.buildFovShroudAndWaves();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.startLoop();
  }

  private setupLighting() {
    // Moody dark neo-noir nocturnal illumination (cool slate moonlight + warm sodium streetlamps)
    const hemi = new THREE.HemisphereLight(0x5b7ea6, 0x0f1520, 0.82);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xa6c8eb, 1.05);
    keyLight.position.set(34, 52, 28);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 6;
      keyLight.shadow.camera.far = 145;
      const d = 56;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0006;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.58);
    rimLight.position.set(-40, 28, -36);
    this.scene.add(rimLight);

    // Warm sodium vapor pools across Praça Central & Apartment Entrance
    for (const [lx, lz, col, intensity] of [
      [-10.5, 10.5, 0xffa84c, 16],
      [10.5, 10.5, 0xffa84c, 16],
      [-10.5, -10.5, 0xffa84c, 16],
      [10.5, -10.5, 0xffa84c, 16],
      [-12.5, 17.5, 0x38bdf8, 12],
    ] as const) {
      const pt = new THREE.PointLight(col, intensity, 26, 1.85);
      pt.position.set(lx, 5.4, lz);
      this.scene.add(pt);
    }
  }

  private buildRainSystem() {
    const count = this.isSoftwareGl ? 140 : 520;
    this.rainPositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 64;
      this.rainPositions[i * 3 + 1] = Math.random() * 24 + 1;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 64;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x94c5f8,
      size: 0.22,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.rainPoints = new THREE.Points(geo, mat);
    this.cityGroup.add(this.rainPoints);
  }

  /**
   * TECH CITY ISLAND: Raised concrete metropolis island (168m x 168m) surrounded
   * 360° by dark animated pixel ocean, seawalls, piers, beacons, and gritty neo-noir districts.
   */
  private buildTechCityIsland() {
    // 1. Dark animated ocean surrounding Tech City Island 360°
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.waterMap,
      roughness: 0.28,
      metalness: 0.35,
      flatShading: true,
    });
    this.waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(540, 540), waterMat);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.y = -1.65;
    this.cityGroup.add(this.waterMesh);

    // 2. Concrete Island Seawall Plinth (168m x 168m, rising out of the dark ocean)
    const seawallMat = new THREE.MeshStandardMaterial({
      color: 0x222b38,
      roughness: 0.85,
      flatShading: true,
    });
    const islandBase = new THREE.Mesh(new THREE.BoxGeometry(168, 2.2, 168), seawallMat);
    islandBase.position.set(0, -1.12, 0);
    this.cityGroup.add(islandBase);

    // Perimeter Harbor Railings / Bollards & 4 Waterfront Piers extending into the ocean
    const pierWoodMat = new THREE.MeshStandardMaterial({ color: 0x3f3126, roughness: 0.88, flatShading: true });
    const harborLedMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.8,
    });
    const redBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xf43f5e,
      emissiveIntensity: 2.0,
    });

    // 4 Coastal Piers (North, South, East, West)
    for (const [px, pz, pw, pd] of [
      [0, -90, 8.5, 16],
      [0, 90, 8.5, 16],
      [90, 0, 16, 8.5],
      [-90, 0, 16, 8.5],
    ]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.55, pd), pierWoodMat);
      pier.position.set(px, -0.35, pz);
      this.cityGroup.add(pier);

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.2, 0.55), seawallMat);
      post.position.set(px + (pw > pd ? (px > 0 ? 7 : -7) : 0), 0.7, pz + (pd > pw ? (pz > 0 ? 7 : -7) : 0));
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.65), redBeaconMat);
      tip.position.set(post.position.x, 1.9, post.position.z);
      this.cityGroup.add(post, tip);
    }

    // Perimeter seawall curb + corner beacon towers
    for (const side of [-83.4, 83.4]) {
      const wallX = new THREE.Mesh(new THREE.BoxGeometry(168, 0.72, 1.1), seawallMat);
      wallX.position.set(0, 0.34, side);
      const wallZ = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.72, 168), seawallMat);
      wallZ.position.set(side, 0.34, 0);
      this.cityGroup.add(wallX, wallZ);

      for (let d = -76; d <= 76; d += 19) {
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.35, 0.42), harborLedMat);
        b1.position.set(d, 0.85, side);
        const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.35, 0.42), harborLedMat);
        b2.position.set(side, 0.85, d);
        this.cityGroup.add(b1, b2);
      }
    }

    // 3. Wet Neo-Noir Pixel Asphalt Surface of the Island (166m x 166m)
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.asphaltMap,
      roughness: 0.34,
      metalness: 0.24,
      flatShading: true,
    });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(166, 166), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    this.cityGroup.add(road);

    const avenues = [-46, 0, 46];
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.62,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xd99b18 });

    const addCrosswalk = (cx: number, cz: number, horizontal: boolean) => {
      for (let i = 0; i < 6; i++) {
        const offset = (i - 2.5) * 1.65;
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(horizontal ? 3.0 : 0.82, 0.025, horizontal ? 0.82 : 3.0),
          stripeMat,
        );
        bar.position.set(horizontal ? cx : cx + offset, 0.02, horizontal ? cz + offset : cz);
        this.cityGroup.add(bar);
      }
    };

    for (const ax of avenues) {
      for (const az of avenues) {
        addCrosswalk(ax, az + 7.6, false);
        addCrosswalk(ax, az - 7.6, false);
        addCrosswalk(ax + 7.6, az, true);
        addCrosswalk(ax - 7.6, az, true);
      }
    }

    for (const a of avenues) {
      for (let d = -76; d <= 76; d += 5.5) {
        if (avenues.some((inter) => Math.abs(d - inter) < 9.5)) continue;
        const dNS = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 2.4), dashMat);
        dNS.position.set(a, 0.02, d);
        const dEW = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.025, 0.24), dashMat);
        dEW.position.set(d, 0.02, a);
        this.cityGroup.add(dNS, dEW);
      }
    }

    // Raised Pixel Sidewalk Blocks
    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.sidewalkMap,
      roughness: 0.72,
      flatShading: true,
    });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82 });
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.grassMap,
      roughness: 0.88,
      flatShading: true,
    });

    const blockCenters = [-67, -23, 23, 67];
    for (const bx of blockCenters) {
      for (const bz of blockCenters) {
        const w = Math.abs(bx) > 50 ? 24 : 30;
        const d = Math.abs(bz) > 50 ? 24 : 30;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, d), sidewalkMat);
        slab.position.set(bx, 0.09, bz);
        slab.receiveShadow = true;
        this.cityGroup.add(slab);

        const curb = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.12, d + 0.35), curbMat);
        curb.position.set(bx, 0.05, bz);
        this.cityGroup.add(curb);
      }
    }

    const spawnApron = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.14, 7.6), sidewalkMat);
    spawnApron.position.set(0, 0.07, 15.2);
    this.cityGroup.add(spawnApron);

    // Park BitVerde (SE inner block)
    const parkLawn = new THREE.Mesh(new THREE.BoxGeometry(24, 0.22, 24), grassMat);
    parkLawn.position.set(23, 0.12, 23);
    parkLawn.receiveShadow = true;
    this.cityGroup.add(parkLawn);

    const fountain = buildVoxelParkFountain();
    fountain.position.set(23, 0.22, 23);
    this.cityGroup.add(fountain);
    this.colliders.push({ minX: 20.2, maxX: 25.8, minZ: 20.2, maxZ: 25.8, topY: 1.95 });

    for (const [bx, bz, rot] of [
      [16.5, 23, Math.PI / 2],
      [29.5, 23, -Math.PI / 2],
      [23, 16.5, 0],
      [23, 29.5, Math.PI],
    ]) {
      const bench = buildVoxelBench();
      bench.position.set(bx, 0.2, bz);
      bench.rotation.y = rot;
      this.cityGroup.add(bench);
    }

    // === ENTERABLE APARTMENT 1337 ENTRANCE PORTAL (near Praça Central!) ===
    const aptGroup = new THREE.Group();
    aptGroup.position.copy(ROOM_DOOR_POS);
    const aptFrame = new THREE.MeshStandardMaterial({ color: 0x161f2e, roughness: 0.5, metalness: 0.45, flatShading: true });
    const aptDoor = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, flatShading: true });
    const aptGlow = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x22d3ee, emissiveIntensity: 2.2 });
    const aptWarm = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.9 });

    const porch = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 2.2), aptFrame);
    porch.position.set(0, 0.12, 0);
    const archLeft = new THREE.Mesh(new THREE.BoxGeometry(0.38, 3.2, 0.6), aptFrame);
    archLeft.position.set(-1.15, 1.6, -0.5);
    const archRight = new THREE.Mesh(new THREE.BoxGeometry(0.38, 3.2, 0.6), aptFrame);
    archRight.position.set(1.15, 1.6, -0.5);
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.55, 0.9), aptFrame);
    archTop.position.set(0, 3.25, -0.45);
    const signBar = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.26, 0.16), aptGlow);
    signBar.position.set(0, 3.28, 0.08);
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.85, 0.28), aptDoor);
    doorLeaf.position.set(0, 1.5, -0.55);
    const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.14), aptWarm);
    doorHandle.position.set(0.68, 1.4, -0.36);
    const doorPad = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.15, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
    );
    doorPad.rotation.x = -Math.PI / 2;
    doorPad.position.set(0, 0.26, 0.45);

    aptGroup.add(porch, archLeft, archRight, archTop, signBar, doorLeaf, doorHandle, doorPad);
    this.roomDoorProxy = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 3.8, 2.4),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.roomDoorProxy.position.set(0, 1.9, 0);
    this.roomDoorProxy.userData.enterRoom = true;
    aptGroup.add(this.roomDoorProxy);
    this.interactableProxies.push(this.roomDoorProxy);
    this.cityGroup.add(aptGroup);

    // === 18 VARIED NEO-NOIR VOXEL BUILDINGS (ALL CLIMBABLE WITH PARKOUR!) ===
    const buildingSpecs: Array<{
      x: number;
      z: number;
      w: number;
      d: number;
      h: number;
      styleIndex: number;
      billboardIndex?: number;
      billboardSide?: 'front' | 'left' | 'right' | 'back';
      accentColor: number;
      hasWaterTower?: boolean;
    }> = [
      // Inner Quadrants (includes lower parkour-friendly rooftops right near spawn!)
      { x: -25.5, z: -24.5, w: 15, d: 14, h: 24, styleIndex: 0, billboardIndex: 0, billboardSide: 'front', accentColor: 0x38bdf8 },
      { x: 25.5, z: -24.5, w: 15, d: 14, h: 28, styleIndex: 2, billboardIndex: 1, billboardSide: 'front', accentColor: 0xf472b6 },
      { x: -24.5, z: 24.5, w: 15, d: 14, h: 18, styleIndex: 1, billboardIndex: 3, billboardSide: 'right', accentColor: 0x34d399, hasWaterTower: true },
      // Mid-block low rooftop parkour stepping buildings right around Praça Central!
      { x: -24, z: -32, w: 9, d: 7, h: 10, styleIndex: 1, accentColor: 0xf59e0b },
      { x: 24, z: -13, w: 8, d: 7, h: 8, styleIndex: 3, accentColor: 0x38bdf8 },
      { x: -15, z: 25, w: 8, d: 7, h: 7, styleIndex: 1, accentColor: 0x34d399 },
      // BytePark North Skyline
      { x: -23, z: -65, w: 18, d: 14, h: 34, styleIndex: 2, billboardIndex: 4, billboardSide: 'front', accentColor: 0x818cf8 },
      { x: 23, z: -65, w: 18, d: 14, h: 36, styleIndex: 0, billboardIndex: 0, billboardSide: 'front', accentColor: 0x38bdf8 },
      { x: -65, z: -65, w: 16, d: 14, h: 30, styleIndex: 3, accentColor: 0x22d3ee, hasWaterTower: true },
      { x: 65, z: -65, w: 16, d: 14, h: 32, styleIndex: 2, accentColor: 0xa855f7 },
      // Avenida Neon West
      { x: -65, z: -23, w: 15, d: 15, h: 22, styleIndex: 1, billboardIndex: 1, billboardSide: 'right', accentColor: 0xf472b6, hasWaterTower: true },
      { x: -65, z: 23, w: 15, d: 15, h: 20, styleIndex: 1, billboardIndex: 3, billboardSide: 'right', accentColor: 0x34d399 },
      { x: -65, z: 65, w: 15, d: 14, h: 24, styleIndex: 3, accentColor: 0xfbbf24 },
      // Porto Digital East
      { x: 65, z: -23, w: 15, d: 15, h: 26, styleIndex: 3, billboardIndex: 2, billboardSide: 'left', accentColor: 0xfbbf24, hasWaterTower: true },
      { x: 65, z: 23, w: 15, d: 15, h: 22, styleIndex: 0, billboardIndex: 4, billboardSide: 'left', accentColor: 0x38bdf8 },
      { x: 65, z: 65, w: 15, d: 14, h: 25, styleIndex: 2, accentColor: 0x38bdf8, hasWaterTower: true },
      // Cais BitVerde South
      { x: -23, z: 65, w: 16, d: 14, h: 21, styleIndex: 1, billboardIndex: 2, billboardSide: 'back', accentColor: 0xf59e0b },
      { x: 23, z: 65, w: 16, d: 14, h: 23, styleIndex: 0, accentColor: 0x10b981 },
    ];

    for (const b of buildingSpecs) {
      const bMesh = buildUrbanBuilding({
        width: b.w,
        depth: b.d,
        height: b.h,
        textures: this.textures,
        styleIndex: b.styleIndex,
        billboardIndex: b.billboardIndex,
        billboardSide: b.billboardSide,
        accentColor: b.accentColor,
        hasWaterTower: b.hasWaterTower,
      });
      bMesh.position.set(b.x, 0.16, b.z);
      this.cityGroup.add(bMesh);

      this.colliders.push({
        minX: b.x - b.w / 2 - 0.55,
        maxX: b.x + b.w / 2 + 0.55,
        minZ: b.z - b.d / 2 - 0.55,
        maxZ: b.z + b.d / 2 + 0.55,
        topY: b.h + 0.55,
      });
    }

    // 2 Metro Stations
    const metro1 = buildMetroEntrance();
    metro1.position.set(-14.2, 0.18, -13.2);
    metro1.rotation.y = Math.PI * 0.25;
    const metro2 = buildMetroEntrance();
    metro2.position.set(-14.5, 0.18, -55.5);
    metro2.rotation.y = Math.PI * 0.25;
    this.cityGroup.add(metro1, metro2);

    // Streetlamps
    for (const [lx, lz, rot] of [
      [-10.2, 10.2, -Math.PI / 4],
      [10.2, 10.2, (Math.PI * 5) / 4],
      [-10.2, -10.2, Math.PI / 4],
      [10.2, -10.2, (Math.PI * 3) / 4],
      [-36.5, -10.2, Math.PI / 4],
      [36.5, 10.2, (Math.PI * 5) / 4],
      [-10.2, -36.5, Math.PI / 4],
      [10.2, 36.5, (Math.PI * 5) / 4],
      [-36.5, 36.5, -Math.PI / 4],
      [36.5, -36.5, (Math.PI * 3) / 4],
    ] as Array<[number, number, number]>) {
      const lamp = buildStreetLamp();
      lamp.position.set(lx, 0.18, lz);
      lamp.rotation.y = rot;
      this.cityGroup.add(lamp);
    }

    // Traffic Lights
    for (const [tx, tz, rot] of [
      [-10.4, -9.2, 0],
      [10.4, 9.2, Math.PI],
      [-10.4, -55.2, 0],
      [35.6, -9.2, 0],
      [-35.6, 9.2, Math.PI],
    ] as Array<[number, number, number]>) {
      const tl = buildTrafficLight();
      tl.position.set(tx, 0.18, tz);
      tl.rotation.y = rot;
      this.cityGroup.add(tl);
    }

    // Trees
    for (const [tx, tz, sc] of [
      [-13.5, 12.2, 1.02],
      [13.8, 13.5, 1.0],
      [-16.8, -10.4, 1.02],
      [14.2, -11.5, 1.08],
      [14.0, 29.0, 1.12],
      [32.0, 14.5, 1.05],
      [31.5, 31.5, 1.15],
      [-33.5, 14.5, 1.0],
      [-13.5, -33.5, 1.04],
      [14.5, -33.5, 1.0],
    ] as Array<[number, number, number]>) {
      const tree = buildStreetTree(this.textures.contactShadowMap, sc);
      tree.position.set(tx, 0.18, tz);
      this.cityGroup.add(tree);
    }

    // Glowing Voxel Vending Machines
    for (const [vx, vz, rot, hex] of [
      [11.4, 15.6, -Math.PI / 2, 0xf472b6],
      [11.4, -15.2, -Math.PI / 2, 0x38bdf8],
      [-36.2, 13.2, 0, 0x34d399],
      [36.2, -13.2, Math.PI, 0xfbbf24],
    ] as Array<[number, number, number, number]>) {
      const vm = buildVoxelVendingMachine(hex);
      vm.position.set(vx, 0.18, vz);
      vm.rotation.y = rot;
      this.cityGroup.add(vm);
    }

    this.raidBeacon = buildRaidBeacon();
    this.raidBeacon.root.position.copy(RAID_BEACON_POS);
    this.cityGroup.add(this.raidBeacon.root);
  }

  private buildHackableEntities() {
    let npcIdx = 0;

    for (const entity of this.hackables) {
      let visual: EntityVisual;

      if (entity.kind === 'camera') {
        const built = buildSecurityCamera(entity.visionRange);
        built.root.position.set(entity.x, 0.18, entity.z);
        built.root.rotation.y = entity.facing;
        this.cityGroup.add(built.root);
        visual = {
          entity,
          root: built.root,
          hitProxy: built.hitProxy,
          lensMat: built.lensMat,
          coneMesh: built.coneMesh,
          coneMat: built.coneMat,
        };
      } else if (entity.kind === 'turret') {
        const built = buildSecurityTurret(this.textures.contactShadowMap);
        built.root.position.set(entity.x, 0.18, entity.z);
        built.head.rotation.y = entity.facing;
        this.cityGroup.add(built.root);
        visual = {
          entity,
          root: built.root,
          hitProxy: built.hitProxy,
          lensMat: built.opticMat,
          turretHead: built.head,
          turretLaser: built.laserBeam,
          turretWindup: 0,
          turretHp: 100,
        };
      } else if (entity.kind === 'car') {
        const built = buildVoxelVehicle(
          entity.carColor ?? 0x38bdf8,
          this.textures,
          entity.carModel ?? 'sport_gt',
        );
        built.root.position.set(entity.x, 0.02, entity.z);
        built.root.rotation.y = entity.facing;
        this.cityGroup.add(built.root);
        visual = {
          entity,
          root: built.root,
          hitProxy: built.hitProxy,
          vehicle: built,
          carSpeed: 0,
          carSteer: 0,
          carAlarmTimer: 0,
        };
      } else if (entity.kind === 'phone') {
        const rig = buildHackerCharacter({
          jacketColor: 0x263244 + ((npcIdx++ * 0x131620) % 0x332828),
          hairColor: 0x1e1917,
          accentColor: 0x38bdf8,
          shadowMap: this.textures.contactShadowMap,
          withPhone: true,
        });
        rig.root.position.set(entity.x, 0.18, entity.z);
        this.cityGroup.add(rig.root);
        visual = {
          entity,
          root: rig.root,
          hitProxy: rig.hitProxy,
          npcRig: rig,
          npcBaseX: entity.x,
          npcBaseZ: entity.z,
          npcPhase: Math.abs(entity.x + entity.z) * 0.7,
        };
      } else {
        const built = buildSmartTerminal(
          this.textures.terminalScreenMap,
          this.textures.contactShadowMap,
        );
        built.root.position.set(entity.x, 0.18, entity.z);
        built.root.rotation.y = entity.facing;
        this.cityGroup.add(built.root);
        visual = {
          entity,
          root: built.root,
          hitProxy: built.hitProxy,
          lensMat: built.ledMat,
        };
      }

      visual.hitProxy.userData.entityId = entity.id;
      this.interactableProxies.push(visual.hitProxy);
      this.entityVisuals.set(entity.id, visual);
    }
  }

  private rebuildWeaponMeshes() {
    if (this.heldWeaponRig) {
      this.playerRig.rightArm.remove(this.heldWeaponRig.root);
      this.heldWeaponRig = null;
    }
    if (this.fpWeaponRig) {
      this.fpWeaponHolder.remove(this.fpWeaponRig.root);
      this.fpWeaponRig = null;
    }

    this.heldWeaponRig = buildModularVoxelWeapon(
      this.equippedWeaponId,
      this.equippedAttachments,
      0.66,
    );
    this.heldWeaponRig.root.position.set(0.02, -0.48, 0.22);
    this.playerRig.rightArm.rotation.x = -1.25;
    this.playerRig.rightArm.add(this.heldWeaponRig.root);

    this.fpWeaponRig = buildModularVoxelWeapon(
      this.equippedWeaponId,
      this.equippedAttachments,
      0.56,
    );
    this.fpWeaponHolder.add(this.fpWeaponRig.root);
  }

  public setWeaponLoadout(weaponId: WeaponId, attachments: WeaponAttachments) {
    const changedWeapon = weaponId !== this.equippedWeaponId;
    this.equippedWeaponId = weaponId;
    this.equippedAttachments = { ...attachments };
    this.weaponStats = computeWeaponStats(weaponId, attachments);
    if (changedWeapon || this.ammo > this.weaponStats.magSize) {
      this.ammo = this.weaponStats.magSize;
    }
    this.reloadTimer = 0;
    this.rebuildWeaponMeshes();
  }

  public fireWeapon() {
    if (this.mode !== 'playing' || this.view !== 'city') return;
    if (this.controlMode !== 'on_foot') return;
    if (this.reloadTimer > 0 || this.fireCooldown > 0) return;

    if (this.ammo <= 0) {
      this.reloadWeapon();
      return;
    }

    this.ammo--;
    this.fireCooldown = 1 / Math.max(0.5, this.weaponStats.fireRate);
    this.recoilKick = Math.min(0.18, this.recoilKick + (this.weaponStats.pellets > 1 ? 0.14 : 0.08));
    this.cameraTrauma = Math.min(1, this.cameraTrauma + (this.weaponStats.pellets > 1 ? 0.26 : 0.12));

    soundEngine.weaponFire({
      silenced: this.weaponStats.isSilenced,
      emp: this.weaponStats.isEmp,
      heavy: this.weaponStats.pellets > 1,
      weaponId: this.equippedWeaponId,
    });

    // Unsilenced firearms raise security heat; silenced & EMP weapons stay stealthy!
    if (!this.weaponStats.isSilenced && !this.weaponStats.isEmp) {
      this.securityHeat = Math.min(100, this.securityHeat + 4);
    }

    const yaw = this.cameraMode === 'first_person' ? this.lookYaw : this.playerYaw;
    const pitch = this.cameraMode === 'first_person' ? this.lookPitch : -0.02;
    const origin = new THREE.Vector3(
      this.playerPos.x + Math.sin(yaw) * 0.95,
      this.playerPos.y + 1.38,
      this.playerPos.z + Math.cos(yaw) * 0.95,
    );

    // Crisp 32-bit voxel muzzle flash burst
    const flashMat = this.muzzleFlashMesh.material as THREE.MeshBasicMaterial;
    flashMat.color.setHex(this.weaponStats.isEmp ? 0x22d3ee : 0xfde047);
    this.muzzleFlashMesh.position.copy(origin);
    this.muzzleFlashMesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    const fScale = this.weaponStats.isSilenced ? 0.42 : this.weaponStats.pellets > 1 ? 1.45 : 0.95;
    this.muzzleFlashMesh.scale.setScalar(fScale);
    this.muzzleFlashMesh.visible = true;
    this.muzzleFlashTimer = 0.065;

    const spreadRad = ((100 - this.weaponStats.accuracy) / 100) * 0.12;
    const boltColor = this.weaponStats.isEmp ? 0x22d3ee : 0xfbbf24;
    const boltMat = new THREE.MeshBasicMaterial({ color: boltColor });

    for (let p = 0; p < this.weaponStats.pellets; p++) {
      const sy = yaw + (Math.random() - 0.5) * spreadRad * (this.weaponStats.pellets > 1 ? 2.1 : 1);
      const sp = pitch + (Math.random() - 0.5) * spreadRad;
      const dir = new THREE.Vector3(
        Math.sin(sy) * Math.cos(sp),
        Math.sin(sp),
        Math.cos(sy) * Math.cos(sp),
      ).normalize();

      const bolt = new THREE.Mesh(
        new THREE.BoxGeometry(
          this.weaponStats.isEmp ? 0.14 : 0.08,
          this.weaponStats.isEmp ? 0.14 : 0.08,
          this.weaponStats.isEmp ? 0.95 : 0.72,
        ),
        boltMat,
      );
      bolt.position.copy(origin);
      bolt.lookAt(origin.clone().add(dir));
      this.cityGroup.add(bolt);

      this.projectiles.push({
        mesh: bolt,
        vel: dir.multiplyScalar(this.weaponStats.isEmp ? 54 : 68),
        life: Math.min(1.4, this.weaponStats.range / 52),
        damage: this.weaponStats.damage,
        isEmp: this.weaponStats.isEmp,
      });
    }

    if (this.ammo === 0) {
      this.reloadWeapon();
    }
  }

  public reloadWeapon() {
    if (this.reloadTimer > 0 || this.ammo >= this.weaponStats.magSize) return;
    this.reloadTimer = this.weaponStats.reloadTime;
    soundEngine.weaponReload();
    this.callbacks.onWorldEvent(`Recarregando ${getWeaponDefinition(this.equippedWeaponId).name}...`);
  }

  public jumpOrClimb() {
    if (this.mode !== 'playing') return;
    if (this.view !== 'city') {
      if (this.roomPlayerPos.y <= 0.08) {
        this.roomPlayerVelY = 7.4;
        soundEngine.rcJump();
      }
      return;
    }

    if (this.controlMode === 'rc_car') {
      if (this.rcPos.y <= 0.22) {
        this.rcVelY = 8.4;
        soundEngine.rcJump();
      }
      return;
    }

    if (this.controlMode !== 'on_foot') return;

    const climbWall = this.findNearbyClimbableWall(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    if (climbWall) {
      this.playerVelY = 8.8;
      this.isClimbing = true;
      soundEngine.rcJump();
      return;
    }

    const groundY = this.getGroundHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    if (this.playerPos.y <= groundY + 0.12) {
      this.playerVelY = 9.4;
      soundEngine.rcJump();
    }
  }

  public toggleEnterExitVehicle() {
    if (this.mode !== 'playing' || this.view !== 'city') return;

    if (this.controlMode === 'driving_car') {
      const carVis = this.drivingCarId ? this.entityVisuals.get(this.drivingCarId) : null;
      if (carVis) {
        carVis.carSpeed = 0;
        const exitYaw = carVis.entity.facing + Math.PI / 2;
        this.playerPos.set(
          carVis.entity.x + Math.sin(exitYaw) * 2.2,
          0.18,
          carVis.entity.z + Math.cos(exitYaw) * 2.2,
        );
      }
      this.drivingCarId = null;
      this.controlMode = 'on_foot';
      soundEngine.vehicleEnter();
      this.callbacks.onWorldEvent('Você saiu do veículo.');
      return;
    }

    if (this.controlMode === 'flying_drone' || this.controlMode === 'rc_car') {
      this.pilotDrone.root.visible = false;
      this.rcCar.root.visible = false;
      this.controlMode = 'on_foot';
      soundEngine.uiClick();
      this.callbacks.onWorldEvent('Controle retornado ao personagem.');
      return;
    }

    const nearestCar = this.findNearestDrivableCar();
    if (!nearestCar) {
      this.callbacks.onWorldEvent('Aproxime-se de um veículo para dirigir [F].');
      return;
    }

    this.drivingCarId = nearestCar.id;
    this.controlMode = 'driving_car';
    this.activeCameraId = null;
    this.lookYaw = nearestCar.facing;
    soundEngine.vehicleEnter();
    this.callbacks.onWorldEvent(
      `Dirigindo ${nearestCar.label} · WASD acelerar/virar · Space drift · [F] sair`,
    );
  }

  public togglePilotDrone() {
    if (this.mode !== 'playing' || this.view !== 'city') return;
    if (this.controlMode === 'flying_drone') {
      this.pilotDrone.root.visible = false;
      this.controlMode = 'on_foot';
      soundEngine.uiClick();
      this.callbacks.onWorldEvent('Drone recolhido.');
      return;
    }
    if (this.controlMode === 'driving_car') this.toggleEnterExitVehicle();
    this.rcCar.root.visible = false;
    this.controlMode = 'flying_drone';
    this.activeCameraId = null;
    this.dronePos.set(
      this.playerPos.x + Math.sin(this.playerYaw) * 1.5,
      Math.max(4.0, this.playerPos.y + 3.2),
      this.playerPos.z + Math.cos(this.playerYaw) * 1.5,
    );
    this.droneYaw = this.playerYaw;
    this.lookYaw = this.droneYaw;
    this.pilotDrone.root.position.copy(this.dronePos);
    this.pilotDrone.root.visible = true;
    soundEngine.droneScan();
    this.callbacks.onWorldEvent(
      'Pilotando Quad-Drone Recon · WASD voar · Space subir · Shift descer · [E] hackear · [6/F] sair',
    );
  }

  public togglePilotRcCar() {
    if (this.mode !== 'playing' || this.view !== 'city') return;
    if (this.controlMode === 'rc_car') {
      this.rcCar.root.visible = false;
      this.controlMode = 'on_foot';
      soundEngine.uiClick();
      this.callbacks.onWorldEvent('Carrinho RC recolhido.');
      return;
    }
    if (this.controlMode === 'driving_car') this.toggleEnterExitVehicle();
    this.pilotDrone.root.visible = false;
    this.controlMode = 'rc_car';
    this.activeCameraId = null;
    this.rcPos.set(
      this.playerPos.x + Math.sin(this.playerYaw) * 1.8,
      0.18,
      this.playerPos.z + Math.cos(this.playerYaw) * 1.8,
    );
    this.rcVelY = 0;
    this.rcYaw = this.playerYaw;
    this.lookYaw = this.rcYaw;
    this.rcCar.root.position.copy(this.rcPos);
    this.rcCar.root.visible = true;
    soundEngine.rcJump();
    this.callbacks.onWorldEvent(
      'Pilotando Carrinho RC Jumper · WASD dirigir · Space pular · [E] hackear · [7/F] sair',
    );
  }

  private findNearestDrivableCar(): HackableEntity | null {
    if (this.controlMode !== 'on_foot') return null;
    let best: HackableEntity | null = null;
    let bestDist = 5.8;
    for (const h of this.hackables) {
      if (h.kind !== 'car') continue;
      const d = Math.hypot(h.x - this.playerPos.x, h.z - this.playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = h;
      }
    }
    return best;
  }

  public syncOnlinePlayers(players: PlayerProfile[]) {
    const palette: Record<HatRank, { jacket: number; hair: number; accent: number }> = {
      white: { jacket: 0x243b55, hair: 0xec4899, accent: 0x38bdf8 },
      grey: { jacket: 0x334155, hair: 0x4b382a, accent: 0x94a3b8 },
      black: { jacket: 0x2d1b2e, hair: 0x8b5cf6, accent: 0xf43f5e },
      script_kiddie: { jacket: 0x42331b, hair: 0x1e293b, accent: 0xf59e0b },
      green: { jacket: 0x1e3a32, hair: 0x1e293b, accent: 0x34d399 },
    };

    const incoming = players.filter((p) => p.uid !== this.profile.uid).slice(0, 14);
    const keepIds = new Set(incoming.map((p) => p.uid));

    for (const [uid, entry] of this.mmoAvatars.entries()) {
      if (!keepIds.has(uid)) {
        this.cityGroup.remove(entry.rig.root);
        this.mmoAvatars.delete(uid);
      }
    }

    incoming.forEach((p, idx) => {
      const existing = this.mmoAvatars.get(p.uid);
      if (existing) {
        existing.profile = p;
        existing.targetX = p.posX;
        existing.targetZ = p.posZ;
        existing.isRealOnline = !p.isShowcase;
      } else {
        const colors = palette[p.hatRank] ?? palette.green;
        const rig = buildHackerCharacter({
          jacketColor: colors.jacket,
          hairColor: colors.hair,
          accentColor: colors.accent,
          shadowMap: this.textures.contactShadowMap,
          withTablet: idx % 2 === 0,
        });
        rig.root.position.set(p.posX, 0.18, p.posZ);
        this.cityGroup.add(rig.root);
        this.mmoAvatars.set(p.uid, {
          profile: p,
          rig,
          targetX: p.posX,
          targetZ: p.posZ,
          phase: idx * 1.6,
          isRealOnline: !p.isShowcase,
        });
      }
    });
  }

  private buildFovShroudAndWaves() {
    const camPosArr = Array.from({ length: 10 }, () => new THREE.Vector2(999, 999));
    const camRadArr = Array.from({ length: 10 }, () => 0);

    this.fovShroudMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uPlayerPos: { value: new THREE.Vector2(this.playerPos.x, this.playerPos.z) },
        uPlayerRad: { value: 38.0 },
        uCamPos: { value: camPosArr },
        uCamRad: { value: camRadArr },
        uDarkOpacity: { value: 0.9 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec2 uPlayerPos;
        uniform float uPlayerRad;
        uniform vec2 uCamPos[10];
        uniform float uCamRad[10];
        uniform float uDarkOpacity;
        varying vec3 vWorldPos;

        void main() {
          vec2 p = vWorldPos.xz;
          float dPlayer = distance(p, uPlayerPos);
          float vis = 1.0 - smoothstep(uPlayerRad - 3.2, uPlayerRad + 1.2, dPlayer);
          float edgeGlow = smoothstep(uPlayerRad - 0.6, uPlayerRad, dPlayer) * (1.0 - smoothstep(uPlayerRad, uPlayerRad + 0.6, dPlayer));

          float camEdge = 0.0;
          for (int i = 0; i < 10; i++) {
            float r = uCamRad[i];
            if (r > 0.5) {
              float dCam = distance(p, uCamPos[i]);
              float cVis = 1.0 - smoothstep(r - 3.0, r + 1.0, dCam);
              vis = max(vis, cVis);
              camEdge = max(camEdge, smoothstep(r - 0.5, r, dCam) * (1.0 - smoothstep(r, r + 0.5, dCam)));
            }
          }

          float darkness = (1.0 - vis) * uDarkOpacity;
          vec3 col = mix(vec3(0.01, 0.016, 0.032), vec3(0.14, 0.74, 0.96), clamp(edgeGlow * 0.4 + camEdge * 0.6, 0.0, 1.0));
          float alpha = clamp(darkness + edgeGlow * 0.14 + camEdge * 0.24, 0.0, 0.94);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    const shroud = new THREE.Mesh(new THREE.PlaneGeometry(176, 176), this.fovShroudMat);
    shroud.rotation.x = -Math.PI / 2;
    shroud.position.y = 0.24;
    shroud.renderOrder = 40;
    this.cityGroup.add(shroud);

    this.scanWaveMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.0, 32),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.scanWaveMesh.rotation.x = -Math.PI / 2;
    this.scanWaveMesh.position.y = 0.3;
    this.scanWaveMesh.visible = false;
    this.cityGroup.add(this.scanWaveMesh);

    this.empWaveMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.0, 32),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.empWaveMesh.rotation.x = -Math.PI / 2;
    this.empWaveMesh.position.y = 0.32;
    this.empWaveMesh.visible = false;
    this.cityGroup.add(this.empWaveMesh);
  }

  public setMode(mode: GameMode) {
    this.mode = mode;
    if (mode !== 'playing') {
      this.keys.clear();
      this.joyX = 0;
      this.joyZ = 0;
    }
  }

  public cycleCameraMode() {
    if (this.view !== 'city') return;
    const order: CameraMode[] = ['tactical', 'third_person', 'first_person'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.setCameraMode(next);
  }

  public setCameraMode(mode: CameraMode, fromWheel = false) {
    const prevMode = this.cameraMode;
    this.cameraMode = mode;
    if (!fromWheel) {
      this.cameraZoom = defaultZoomForCameraMode(mode);
    }
    this.activeCameraId = null;

    if (mode === 'first_person') {
      if (prevMode !== 'first_person') {
        this.lookYaw = this.getActiveYaw();
        this.lookPitch = -0.02;
      }
      this.camera.fov = 68;
      this.camera.updateProjectionMatrix();
      if (!fromWheel) {
        this.callbacks.onWorldEvent('Câmera: 1ª Pessoa (Scroll zoom · Clique do meio troca)');
      }
    } else if (mode === 'third_person') {
      if (prevMode === 'tactical') {
        this.lookYaw = this.getActiveYaw();
        this.lookPitch = 0.2;
      }
      this.camera.fov = 56;
      this.camera.updateProjectionMatrix();
      if (!fromWheel) {
        this.callbacks.onWorldEvent('Câmera: 3ª Pessoa (Scroll zoom · Clique do meio troca)');
      }
    } else {
      this.camera.fov = 50;
      this.camera.updateProjectionMatrix();
      if (!fromWheel) {
        this.callbacks.onWorldEvent('Câmera: Tática Elevada (Scroll aproxima · Clique do meio troca)');
      }
    }
    if (!fromWheel) soundEngine.uiClick();
  }

  private getActiveYaw(): number {
    if (this.controlMode === 'driving_car' && this.drivingCarId) {
      return this.entityVisuals.get(this.drivingCarId)?.entity.facing ?? this.playerYaw;
    }
    if (this.controlMode === 'flying_drone') return this.droneYaw;
    if (this.controlMode === 'rc_car') return this.rcYaw;
    return this.playerYaw;
  }

  private getActiveFocusPos(): THREE.Vector3 {
    if (this.controlMode === 'driving_car' && this.drivingCarId) {
      const car = this.entityVisuals.get(this.drivingCarId)?.entity;
      if (car) return new THREE.Vector3(car.x, 0.4, car.z);
    }
    if (this.controlMode === 'flying_drone') return this.dronePos.clone();
    if (this.controlMode === 'rc_car') return this.rcPos.clone();
    return this.playerPos.clone();
  }

  public updateProfile(profile: PlayerProfile) {
    this.profile = profile;
    const bonuses = computeHardwareBonuses(profile.roomItems);
    this.maxRam = 100 + bonuses.ramBonus;
    this.ram = Math.min(this.maxRam, this.ram);
    if (this.view === 'my_room') {
      this.loadRoomView(profile.roomItems, profile.roomTheme);
    }
  }

  public setView(view: WorldView, roomItems?: string[], roomTheme?: RoomTheme) {
    this.view = view;
    if (view === 'city') {
      this.cityGroup.visible = true;
      if (this.roomGroup) this.roomGroup.visible = false;
      this.scene.fog = new THREE.FogExp2(0x070b14, 0.0108);
      this.scene.background = new THREE.Color(0x060a12);
    } else {
      this.cityGroup.visible = false;
      this.fpWeaponHolder.visible = false;
      this.activeCameraId = null;
      this.loadRoomView(
        roomItems ?? this.profile.roomItems,
        roomTheme ?? this.profile.roomTheme,
      );
      this.scene.fog = new THREE.FogExp2(0x0a101b, 0.022);
      this.scene.background = new THREE.Color(0x0a101b);
    }
  }

  private loadRoomView(items: string[], theme: RoomTheme) {
    if (this.roomGroup) {
      this.scene.remove(this.roomGroup);
      this.roomGroup = null;
      this.roomHandles = null;
      this.roomPlayerRig = null;
    }
    const built = buildHackerRoomScene(items, theme, this.textures);
    this.roomGroup = built.group;
    this.roomHandles = built.handles;

    // Spawn the actual playable 3D voxel hacker inside the room!
    this.roomPlayerRig = buildHackerCharacter({
      jacketColor: 0x161f2e,
      hairColor: 0x11151d,
      accentColor: 0x38bdf8,
      shadowMap: this.textures.contactShadowMap,
      withTablet: true,
      withDrone: false,
    });
    this.roomPlayerPos.set(0.8, 0.04, 1.4);
    this.roomPlayerVelY = 0;
    this.roomPlayerYaw = Math.PI;
    this.roomPlayerRig.root.position.copy(this.roomPlayerPos);
    this.roomPlayerRig.root.rotation.y = this.roomPlayerYaw;
    this.roomGroup.add(this.roomPlayerRig.root);

    this.roomGroup.visible = true;
    this.scene.add(this.roomGroup);
  }

  public setVirtualJoystick(x: number, z: number) {
    this.joyX = Math.max(-1, Math.min(1, x));
    this.joyZ = Math.max(-1, Math.min(1, z));
  }

  public triggerSprint() {
    if (this.cooldowns.sprint > 0 || this.view !== 'city') return;
    this.sprintTimer = 4.5;
    this.cooldowns.sprint = 8.0;
    soundEngine.uiClick();
    this.callbacks.onWorldEvent(
      this.controlMode === 'driving_car'
        ? 'Turbo Nitro ativado!'
        : 'Sprint tático ativado (+55% velocidade).',
    );
  }

  public triggerDroneScan() {
    if (this.cooldowns.droneScan > 0 || this.view !== 'city') return;
    const focus = this.getActiveFocusPos();
    this.droneScanTimer = 7.5;
    this.cooldowns.droneScan = 10.0;
    this.scanWaveScale = 0.5;
    this.scanWaveMesh.position.set(focus.x, 0.3, focus.z);
    this.scanWaveMesh.visible = true;
    soundEngine.droneScan();
    this.callbacks.onWorldEvent('Drone Scan ativado: visão expandida por 7.5s!');
  }

  public triggerEmpPulse() {
    if (this.cooldowns.empPulse > 0 || this.view !== 'city') return;
    if (this.ram < 25) {
      this.callbacks.onWorldEvent('RAM insuficiente para Pulso EMP (requer 25 RAM).');
      return;
    }
    const focus = this.getActiveFocusPos();
    this.ram = Math.max(0, this.ram - 25);
    this.cooldowns.empPulse = 12.0;
    this.empWaveScale = 0.5;
    this.empWaveMesh.position.set(focus.x, 0.32, focus.z);
    this.empWaveMesh.visible = true;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.4);
    soundEngine.empPulse();

    let stunned = 0;
    for (const v of this.entityVisuals.values()) {
      const dist = Math.hypot(v.entity.x - focus.x, v.entity.z - focus.z);
      if (dist <= 18) {
        if (v.entity.kind === 'turret') {
          this.disableTurret(v);
          stunned++;
        } else if (v.entity.kind === 'car') {
          v.carAlarmTimer = 3.5;
        }
      }
    }
    this.callbacks.onWorldEvent(
      stunned > 0
        ? `Pulso EMP neutralizou ${stunned} torreta(s) próxima(s)!`
        : 'Pulso EMP disparado — veículos próximos desorientados.',
    );
  }

  private disableTurret(v: EntityVisual) {
    v.entity.hackState = 'disabled';
    v.entity.hacked = true;
    v.turretWindup = 0;
    v.turretHp = 0;
    if (v.turretLaser) v.turretLaser.visible = false;
    if (v.lensMat) {
      v.lensMat.color.setHex(0x64748b);
      v.lensMat.emissive.setHex(0x64748b);
    }
  }

  public triggerPatchKit() {
    if (this.cooldowns.patchKit > 0) return;
    this.hp = Math.min(this.maxHp, this.hp + 45);
    this.ram = Math.min(this.maxRam, this.ram + 45);
    this.cooldowns.patchKit = 14.0;
    soundEngine.purchaseItem();
    this.callbacks.onWorldEvent('Medkit & Patch de RAM aplicados (+45 HP / +45 RAM).');
  }

  public cycleLinkedCamera() {
    const linked = this.hackables.filter((h) => h.kind === 'camera' && h.hacked);
    if (linked.length === 0) {
      this.activeCameraId = null;
      this.callbacks.onWorldEvent('Hackeie uma Câmera GridOS primeiro para alternar a visão.');
      return;
    }
    if (!this.activeCameraId) {
      this.activeCameraId = linked[0].id;
    } else {
      const idx = linked.findIndex((c) => c.id === this.activeCameraId);
      this.activeCameraId = idx === -1 || idx === linked.length - 1 ? null : linked[idx + 1].id;
    }
    soundEngine.uiClick();
  }

  public exitCameraFeed() {
    this.activeCameraId = null;
  }

  public openSelectedOrNearestHack() {
    if (this.mode !== 'playing') return;

    // Inside the hacker room, pressing [E] uses the PC!
    if (this.view !== 'city') {
      if (this.roomHandles) {
        const distPc = Math.hypot(
          this.roomPlayerPos.x - this.roomHandles.pcPos.x,
          this.roomPlayerPos.z - this.roomHandles.pcPos.z,
        );
        if (distPc < 4.5) {
          this.callbacks.onOpenRoomPc();
          return;
        }
      }
      this.callbacks.onOpenRoomPc();
      return;
    }

    const target = this.getSelectedOrNearestVisibleTarget();
    if (!target) {
      this.callbacks.onWorldEvent('Aproxime-se ou use Drone Scan [2] para localizar um alvo.');
      return;
    }
    this.selectedTargetId = target.id;
    this.callbacks.onOpenHackModal({ ...target });
  }

  public selectEntityById(id: string) {
    const found = this.hackables.find((h) => h.id === id);
    if (!found) return;
    this.selectedTargetId = id;
    this.callbacks.onOpenHackModal({ ...found });
  }

  public applyHackOutcome(entityId: string, intent: HackIntent): HackableEntity | null {
    const visual = this.entityVisuals.get(entityId);
    if (!visual) return null;
    const e = visual.entity;
    e.hacked = true;

    if (e.kind === 'camera') {
      e.hackState = 'linked';
      if (visual.lensMat) {
        visual.lensMat.color.setHex(0x22d3ee);
        visual.lensMat.emissive.setHex(0x06b6d4);
      }
      if (visual.coneMat) {
        visual.coneMat.color.setHex(0x22d3ee);
        visual.coneMat.opacity = 0.22;
      }
      soundEngine.cameraLink();
    } else if (e.kind === 'turret') {
      if (intent === 'white' || intent === 'grey') {
        e.hackState = 'friendly';
        if (visual.lensMat) {
          visual.lensMat.color.setHex(0x38bdf8);
          visual.lensMat.emissive.setHex(0x0ea5e9);
        }
      } else {
        e.hackState = 'overloaded';
        if (visual.lensMat) {
          visual.lensMat.color.setHex(0x64748b);
          visual.lensMat.emissive.setHex(0x334155);
        }
      }
      if (visual.turretLaser) visual.turretLaser.visible = false;
      soundEngine.hackSuccess(intent);
    } else if (e.kind === 'car') {
      e.hackState = intent === 'black' ? 'hijacked' : 'linked';
      visual.carSpeed = intent === 'black' ? 9.0 : 4.5;
      visual.carAlarmTimer = 3.0;
      soundEngine.hackSuccess(intent);
    } else if (e.kind === 'phone') {
      e.hackState = intent === 'black' ? 'drained' : 'patched';
      soundEngine.hackSuccess(intent);
    } else {
      e.hackState = intent === 'black' ? 'drained' : 'patched';
      if (visual.lensMat) {
        const hex = intent === 'black' ? 0xf43f5e : intent === 'white' ? 0x34d399 : 0x38bdf8;
        visual.lensMat.color.setHex(hex);
        visual.lensMat.emissive.setHex(hex);
      }
      soundEngine.hackSuccess(intent);
    }

    if (intent === 'black') {
      this.securityHeat = Math.min(100, this.securityHeat + 26);
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.25);
    } else if (intent === 'script') {
      this.securityHeat = Math.min(100, this.securityHeat + 14);
    } else if (intent === 'white') {
      this.securityHeat = Math.max(0, this.securityHeat - 20);
    } else {
      this.securityHeat = Math.max(0, this.securityHeat - 4);
    }
    return { ...e };
  }

  public resetAfterDefeat() {
    this.hp = this.maxHp;
    this.ram = this.maxRam;
    this.securityHeat = 15;
    this.controlMode = 'on_foot';
    this.drivingCarId = null;
    this.pilotDrone.root.visible = false;
    this.rcCar.root.visible = false;
    this.playerPos.set(0, 0.18, 13.5);
    this.playerVelY = 0;
    this.playerYaw = Math.PI;
    this.lookYaw = Math.PI;
    this.activeCameraId = null;
    this.mode = 'playing';
  }

  private getCurrentVisionRadius(): number {
    const bonuses = computeHardwareBonuses(this.profile.roomItems);
    const base = 15.5 + bonuses.visionBonus;
    const droneBoost = this.droneScanTimer > 0 ? 12.5 : 0;
    const controlBoost = this.controlMode === 'flying_drone' ? 8.0 : this.controlMode === 'rc_car' ? 3.5 : 0;
    return base + droneBoost + controlBoost;
  }

  private getActiveCameraVisionSources(): VisionSource[] {
    const list: VisionSource[] = [];
    for (const h of this.hackables) {
      if (h.kind === 'camera' && h.hacked) {
        list.push({ x: h.x, z: h.z, radius: h.visionRange });
      }
    }
    if (this.controlMode === 'flying_drone') {
      list.push({ x: this.dronePos.x, z: this.dronePos.z, radius: 22 });
    } else if (this.controlMode === 'rc_car') {
      list.push({ x: this.rcPos.x, z: this.rcPos.z, radius: 16 });
    }
    return list;
  }

  private getSelectedOrNearestVisibleTarget(): HackableEntity | null {
    if (this.selectedTargetId) {
      const sel = this.hackables.find((h) => h.id === this.selectedTargetId && h.visibleInFov);
      if (sel) return sel;
    }
    let best: HackableEntity | null = null;
    let bestDist = Infinity;
    const focus = this.getActiveFocusPos();
    const originX = this.activeCameraId
      ? (this.hackables.find((h) => h.id === this.activeCameraId)?.x ?? focus.x)
      : focus.x;
    const originZ = this.activeCameraId
      ? (this.hackables.find((h) => h.id === this.activeCameraId)?.z ?? focus.z)
      : focus.z;

    for (const h of this.hackables) {
      if (!h.visibleInFov) continue;
      if (this.controlMode === 'driving_car' && h.id === this.drivingCarId) continue;
      const dist = Math.hypot(h.x - originX, h.z - originZ);
      const maxRange = this.activeCameraId ? 26 : 19;
      if (dist <= maxRange && dist < bestDist) {
        bestDist = dist;
        best = h;
      }
    }
    return best;
  }

  private getGroundHeightAt(x: number, z: number, currentY: number): number {
    let ground = 0.18;
    for (const c of this.colliders) {
      if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) {
        if (currentY >= c.topY - 0.9) {
          ground = Math.max(ground, c.topY);
        }
      }
    }
    // Allow standing on top of parked voxel cars!
    for (const h of this.hackables) {
      if (h.kind !== 'car') continue;
      if (Math.abs(x - h.x) < 1.5 && Math.abs(z - h.z) < 2.6 && currentY >= 1.25) {
        ground = Math.max(ground, 1.82);
      }
    }
    return ground;
  }

  private collidesBuilding(x: number, z: number, y = 0.18, margin = 0): boolean {
    if (Math.abs(x) > 80.5 - margin || Math.abs(z) > 80.5 - margin) return true;
    for (const c of this.colliders) {
      if (
        x >= c.minX - margin &&
        x <= c.maxX + margin &&
        z >= c.minZ - margin &&
        z <= c.maxZ + margin
      ) {
        // If player is above rooftop, they walk freely on the roof!
        if (y >= c.topY - 0.75) continue;
        return true;
      }
    }
    return false;
  }

  private findNearbyClimbableWall(x: number, z: number, y: number): BuildingCollider | null {
    const reach = 1.45;
    for (const c of this.colliders) {
      const nearX = x >= c.minX - reach && x <= c.maxX + reach;
      const nearZ = z >= c.minZ - reach && z <= c.maxZ + reach;
      if (nearX && nearZ && y < c.topY + 0.15) {
        return c;
      }
    }
    return null;
  }

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    dom.addEventListener('auxclick', this.onAuxClick);
    dom.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  private onWheel = (e: WheelEvent) => {
    if (this.mode !== 'playing' || this.view !== 'city' || this.activeCameraId) return;
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.085 : -0.085;
    this.cameraZoom = Math.max(0, Math.min(1, this.cameraZoom + delta));
    const nextMode = cameraModeFromZoom(this.cameraZoom);
    if (nextMode !== this.cameraMode) {
      this.setCameraMode(nextMode, true);
    }
  };

  private onAuxClick = (e: MouseEvent) => {
    if (e.button === 1) e.preventDefault();
  };

  private onContextMenu = (e: MouseEvent) => {
    if (this.mode === 'playing' && this.view === 'city') {
      e.preventDefault();
    }
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const code = e.code;
    this.keys.add(code);

    if (this.mode !== 'playing') return;

    if (code === 'Space' && !e.repeat) {
      e.preventDefault();
      this.jumpOrClimb();
      return;
    }

    if (this.view !== 'city') {
      if ((code === 'KeyE' || code === 'Enter') && !e.repeat) {
        this.openSelectedOrNearestHack();
      }
      return;
    }

    if ((code === 'KeyE' || code === 'KeyQ') && !e.repeat) {
      this.openSelectedOrNearestHack();
    } else if (code === 'KeyF' && !e.repeat) {
      this.toggleEnterExitVehicle();
    } else if (code === 'Digit6' && !e.repeat) {
      this.togglePilotDrone();
    } else if (code === 'Digit7' && !e.repeat) {
      this.togglePilotRcCar();
    } else if (code === 'KeyX' && !e.repeat) {
      this.fireWeapon();
    } else if (code === 'KeyR' && !e.repeat) {
      this.reloadWeapon();
    } else if (code === 'Digit1' && !e.repeat) {
      this.triggerSprint();
    } else if ((code === 'Digit2' || code === 'Tab') && !e.repeat) {
      if (code === 'Tab') e.preventDefault();
      this.triggerDroneScan();
    } else if (code === 'Digit3' && !e.repeat) {
      this.triggerEmpPulse();
    } else if (code === 'Digit4' && !e.repeat) {
      this.triggerPatchKit();
    } else if (code === 'KeyC' && !e.repeat) {
      this.cycleLinkedCamera();
    } else if (code === 'KeyV' && !e.repeat) {
      this.cycleCameraMode();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onWindowBlur = () => {
    this.keys.clear();
    this.joyX = 0;
    this.joyZ = 0;
    this.isPointerDown = false;
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.keys.clear();
      this.joyX = 0;
      this.joyZ = 0;
      this.isPointerDown = false;
      this.pointerDragged = false;
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    // Middle-click cycles camera mode!
    if (e.button === 1) {
      e.preventDefault();
      if (this.mode === 'playing' && this.view === 'city') {
        this.cycleCameraMode();
      }
      return;
    }
    // Right-click fires equipped weapon!
    if (e.button === 2 && this.mode === 'playing' && this.view === 'city') {
      e.preventDefault();
      this.fireWeapon();
      return;
    }

    this.isPointerDown = true;
    this.pointerDragged = false;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isPointerDown) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY) > 6) {
      this.pointerDragged = true;
    }

    if (this.view !== 'city') {
      this.roomOrbitAngle -= dx * 0.008;
      this.roomOrbitPitch = Math.max(0.2, Math.min(0.85, this.roomOrbitPitch + dy * 0.005));
    } else if (this.mode === 'playing' && !this.activeCameraId) {
      if (this.cameraMode === 'first_person') {
        this.lookYaw -= dx * 0.0055;
        this.lookPitch = Math.max(-0.55, Math.min(0.55, this.lookPitch - dy * 0.004));
        if (this.controlMode === 'on_foot') this.playerYaw = this.lookYaw;
      } else if (this.cameraMode === 'third_person') {
        this.lookYaw -= dx * 0.0055;
        this.lookPitch = Math.max(0.05, Math.min(0.65, this.lookPitch + dy * 0.004));
      }
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    const wasClick = this.isPointerDown && !this.pointerDragged;
    this.isPointerDown = false;
    if (!wasClick || this.mode !== 'playing' || e.button !== 0) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // Clickable 3D PC & Exit Door inside the Hacker Room!
    if (this.view !== 'city' && this.roomHandles) {
      const roomHits = this.raycaster.intersectObjects(
        [this.roomHandles.pcHitProxy, this.roomHandles.doorHitProxy],
        false,
      );
      if (roomHits.length > 0) {
        const action = roomHits[0].object.userData.roomAction as string | undefined;
        if (action === 'open_pc') {
          soundEngine.uiClick();
          this.callbacks.onOpenRoomPc();
        } else if (action === 'exit_city') {
          soundEngine.uiClick();
          this.callbacks.onExitRoomDoor();
        }
      }
      return;
    }

    const hits = this.raycaster.intersectObjects(this.interactableProxies, false);
    if (hits.length > 0) {
      const obj = hits[0].object;
      if (obj.userData.enterRoom) {
        soundEngine.uiClick();
        this.callbacks.onEnterRoomDoor();
        return;
      }
      const entityId = obj.userData.entityId as string | undefined;
      if (entityId) {
        const entity = this.hackables.find((h) => h.id === entityId);
        if (entity && entity.visibleInFov) {
          this.selectedTargetId = entity.id;
          soundEngine.uiClick();
          this.callbacks.onOpenHackModal({ ...entity });
          return;
        }
      }
    }

    // In 1st person on foot, clicking open space fires equipped weapon!
    if (this.cameraMode === 'first_person' && this.controlMode === 'on_foot' && !this.activeCameraId) {
      this.fireWeapon();
      return;
    }

    const raidDist = Math.hypot(
      this.playerPos.x - RAID_BEACON_POS.x,
      this.playerPos.z - RAID_BEACON_POS.z,
    );
    if (raidDist < 18) {
      _projVec.copy(RAID_BEACON_POS).add(new THREE.Vector3(0, 2.2, 0)).project(this.camera);
      const sx = ((_projVec.x + 1) / 2) * rect.width;
      const sy = ((-_projVec.y + 1) / 2) * rect.height;
      if (Math.hypot(e.clientX - rect.left - sx, e.clientY - rect.top - sy) < 64) {
        this.callbacks.onEnterRaidBeacon();
      }
    }
  };

  private handleResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;
      this.elapsed += dt;

      this.updateSimulation(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateSimulation(dt: number) {
    if (this.view !== 'city') {
      this.updateRoomSimulation(dt);
      return;
    }

    // Animate ocean water drift & falling neo-noir rain
    this.textures.waterMap.offset.x = (this.elapsed * 0.045) % 1;
    this.textures.waterMap.offset.y = (this.elapsed * 0.03) % 1;
    this.updateRain(dt);

    if (this.mode === 'playing') {
      this.cooldowns.sprint = Math.max(0, this.cooldowns.sprint - dt);
      this.cooldowns.droneScan = Math.max(0, this.cooldowns.droneScan - dt);
      this.cooldowns.empPulse = Math.max(0, this.cooldowns.empPulse - dt);
      this.cooldowns.patchKit = Math.max(0, this.cooldowns.patchKit - dt);
      this.sprintTimer = Math.max(0, this.sprintTimer - dt);
      this.droneScanTimer = Math.max(0, this.droneScanTimer - dt);
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
      this.recoilKick = THREE.MathUtils.damp(this.recoilKick, 0, 14, dt);
      if (this.reloadTimer > 0) {
        this.reloadTimer = Math.max(0, this.reloadTimer - dt);
        if (this.reloadTimer === 0) {
          this.ammo = this.weaponStats.magSize;
        }
      }
      this.ram = Math.min(this.maxRam, this.ram + dt * 4.5);
      this.securityHeat = Math.max(0, this.securityHeat - dt * 0.35);
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.8);
    }

    let inputX = this.joyX;
    let inputZ = this.joyZ;
    if (this.mode === 'playing' && !this.activeCameraId) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputZ -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputZ += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputX -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputX += 1;
    }

    // 1. Movement by Control Mode (On Foot + Parkour | Driving Car | Flying Drone | RC Car)
    if (this.controlMode === 'driving_car') {
      this.updateDrivingCar(dt, inputX, inputZ);
    } else if (this.controlMode === 'flying_drone') {
      this.updateFlyingDrone(dt, inputX, inputZ);
    } else if (this.controlMode === 'rc_car') {
      this.updateRcCar(dt, inputX, inputZ);
    } else {
      this.updateOnFootMovement(dt, inputX, inputZ);
    }

    // Update projectiles & hits
    this.updateProjectiles(dt);

    // 2. Fog-of-War Darkness Shroud centered on active focus + hacked cameras + drone/RC
    const focusPos = this.getActiveFocusPos();
    const visionRadius = this.mode === 'title' ? 42.0 : this.getCurrentVisionRadius();
    const camSources = this.getActiveCameraVisionSources();

    (this.fovShroudMat.uniforms.uPlayerPos.value as THREE.Vector2).set(focusPos.x, focusPos.z);
    this.fovShroudMat.uniforms.uPlayerRad.value = THREE.MathUtils.damp(
      this.fovShroudMat.uniforms.uPlayerRad.value as number,
      visionRadius,
      6,
      dt,
    );
    this.fovShroudMat.uniforms.uDarkOpacity.value = this.mode === 'title' ? 0.36 : 0.89;

    const uCamPos = this.fovShroudMat.uniforms.uCamPos.value as THREE.Vector2[];
    const uCamRad = this.fovShroudMat.uniforms.uCamRad.value as number[];
    for (let i = 0; i < 10; i++) {
      if (i < camSources.length) {
        uCamPos[i].set(camSources[i].x, camSources[i].z);
        uCamRad[i] = camSources[i].radius;
      } else {
        uCamPos[i].set(999, 999);
        uCamRad[i] = 0;
      }
    }

    // 3. Update Hackable Entities (FOV Culling + Turrets + Cars + Sirens + NPCs)
    const reaction = computeWorldReaction(this.profile.hatRank, this.securityHeat);
    const primaryVision: VisionSource = { x: focusPos.x, z: focusPos.z, radius: visionRadius };

    for (const v of this.entityVisuals.values()) {
      const e = v.entity;
      const inVision =
        this.mode === 'title' ||
        (this.controlMode === 'driving_car' && e.id === this.drivingCarId) ||
        isPointInVision(e.x, e.z, primaryVision, camSources);
      const cameraHint =
        e.kind === 'camera' &&
        Math.hypot(e.x - focusPos.x, e.z - focusPos.z) <= visionRadius + 7.5;

      e.visibleInFov = inVision || cameraHint;
      v.root.visible = e.visibleInFov;

      if (e.kind === 'camera' && v.coneMesh) {
        v.coneMesh.rotation.z = this.elapsed * (e.hacked ? 0.45 : 0.15);
      }

      if (e.kind === 'turret' && v.turretHead && v.lensMat) {
        const isFriendly = e.hackState === 'friendly' || reaction.turretPosture === 'friendly';
        const isDisabled = e.hackState === 'disabled' || e.hackState === 'overloaded';
        const isHostile = !isDisabled && !isFriendly && reaction.turretPosture === 'hostile';

        if (!isDisabled) {
          v.lensMat.color.setHex(isFriendly ? 0x38bdf8 : isHostile ? 0xf43f5e : 0xf59e0b);
          v.lensMat.emissive.setHex(isFriendly ? 0x0ea5e9 : isHostile ? 0xf43f5e : 0xf59e0b);
        }

        const distP = Math.hypot(this.playerPos.x - e.x, this.playerPos.z - e.z);
        if (this.mode === 'playing' && isHostile && distP < 13.5 && e.visibleInFov) {
          v.turretHead.rotation.y = Math.atan2(this.playerPos.x - e.x, this.playerPos.z - e.z);
          v.turretWindup = (v.turretWindup ?? 0) + dt;
          if (v.turretLaser) v.turretLaser.visible = true;
          if (v.turretWindup > 0.78) {
            v.turretWindup = 0;
            this.hp = Math.max(0, this.hp - 12);
            this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
            soundEngine.turretAlert();
            if (this.hp <= 0) {
              this.mode = 'gameover';
              this.callbacks.onPlayerDefeated({
                hacked: this.profile.hackedCount,
                credits: this.profile.credits,
                heat: Math.round(this.securityHeat),
              });
            }
          }
        } else {
          v.turretWindup = 0;
          if (v.turretLaser) v.turretLaser.visible = false;
          if (!isDisabled) {
            v.turretHead.rotation.y = e.facing + Math.sin(this.elapsed * 0.9 + e.x) * 0.55;
          }
        }
      }

      if (e.kind === 'car' && v.vehicle) {
        // Animate Police Interceptor flashing red/blue lightbar
        if (v.vehicle.sirenRedMat && v.vehicle.sirenBlueMat) {
          const flash = Math.floor(this.elapsed * 7) % 2 === 0;
          v.vehicle.sirenRedMat.emissiveIntensity = flash ? 2.8 : 0.35;
          v.vehicle.sirenBlueMat.emissiveIntensity = flash ? 0.35 : 2.8;
        }
        // Autonomous hijacked roll when NOT being driven by player
        if (e.id !== this.drivingCarId && v.carSpeed && Math.abs(v.carSpeed) > 0.05) {
          const dx = Math.sin(e.facing) * v.carSpeed * dt;
          const dz = Math.cos(e.facing) * v.carSpeed * dt;
          if (!this.collidesBuilding(e.x + dx, e.z + dz, 0.2, 1.4)) {
            e.x += dx;
            e.z += dz;
            v.root.position.set(e.x, 0.02, e.z);
            for (const w of v.vehicle.allWheelMeshes) w.rotation.x += v.carSpeed * dt * 1.4;
          }
          v.carSpeed *= Math.exp(-1.1 * dt);
        }
        if (v.carAlarmTimer && v.carAlarmTimer > 0) {
          v.carAlarmTimer = Math.max(0, v.carAlarmTimer - dt);
          const blink = Math.floor(this.elapsed * 12) % 2 === 0;
          v.vehicle.headlightMat.emissive.setHex(blink ? 0xf43f5e : 0x7dd3fc);
        }
      }

      if (e.kind === 'phone' && v.npcRig && v.npcBaseX !== undefined && v.npcBaseZ !== undefined) {
        const phase = (v.npcPhase ?? 0) + this.elapsed * 0.55;
        const nx = v.npcBaseX + Math.sin(phase) * 1.4;
        const nz = v.npcBaseZ + Math.cos(phase * 0.8) * 1.1;
        v.npcRig.root.position.set(nx, 0.18, nz);
        v.npcRig.root.rotation.y = Math.atan2(
          Math.cos(phase) * 1.4,
          -Math.sin(phase * 0.8) * 0.88,
        );
        e.x = nx;
        e.z = nz;
        const stride = Math.sin(this.elapsed * 3.8 + phase) * 0.25;
        v.npcRig.leftLeg.rotation.x = stride;
        v.npcRig.rightLeg.rotation.x = -stride;
      }
    }

    // 4. Online MMO Players
    for (const m of this.mmoAvatars.values()) {
      const currX = m.rig.root.position.x;
      const currZ = m.rig.root.position.z;
      m.rig.root.visible =
        this.mode === 'title' || isPointInVision(currX, currZ, primaryVision, camSources);

      if (m.isRealOnline) {
        const dx = m.targetX - currX;
        const dz = m.targetZ - currZ;
        const dist = Math.hypot(dx, dz);
        m.rig.root.position.x = THREE.MathUtils.damp(currX, m.targetX, 5.5, dt);
        m.rig.root.position.z = THREE.MathUtils.damp(currZ, m.targetZ, 5.5, dt);
        if (dist > 0.15) {
          m.rig.root.rotation.y = Math.atan2(dx, dz);
          const stride = Math.sin(this.elapsed * 6.5) * 0.35;
          m.rig.leftLeg.rotation.x = stride;
          m.rig.rightLeg.rotation.x = -stride;
        } else {
          m.rig.leftLeg.rotation.x = 0;
          m.rig.rightLeg.rotation.x = 0;
        }
      } else {
        const t = this.elapsed * 0.45 + m.phase;
        m.rig.root.position.x = m.targetX + Math.sin(t) * 0.85;
        m.rig.root.position.z = m.targetZ + Math.cos(t * 0.7) * 0.65;
        m.rig.root.rotation.y = Math.atan2(Math.cos(t), -Math.sin(t * 0.7));
        const stride = Math.sin(this.elapsed * 3.2 + m.phase) * 0.2;
        m.rig.leftLeg.rotation.x = stride;
        m.rig.rightLeg.rotation.x = -stride;
      }
    }

    // 5. Raid Beacon & Waves
    this.raidBeacon.outerRing.rotation.z = this.elapsed * 0.9;
    this.raidBeacon.marker.rotation.y = this.elapsed * 1.6;
    this.raidBeacon.marker.position.y = 4.3 + Math.sin(this.elapsed * 2.5) * 0.32;

    if (this.scanWaveMesh.visible) {
      this.scanWaveScale += dt * 26;
      this.scanWaveMesh.scale.setScalar(this.scanWaveScale);
      (this.scanWaveMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(
        0,
        0.75 * (1 - this.scanWaveScale / 28),
      );
      if (this.scanWaveScale >= 28) this.scanWaveMesh.visible = false;
    }

    if (this.empWaveMesh.visible) {
      this.empWaveScale += dt * 30;
      this.empWaveMesh.scale.setScalar(this.empWaveScale);
      (this.empWaveMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(
        0,
        0.85 * (1 - this.empWaveScale / 20),
      );
      if (this.empWaveScale >= 20) this.empWaveMesh.visible = false;
    }

    // 6. Camera Choreography with Smooth Scroll-Zoom Interpolation
    this.updateCityCamera(dt, focusPos, inputX !== 0 || inputZ !== 0);

    // 7. Throttled HUD & Projected Labels Sync (~10Hz)
    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.1) {
      this.hudSyncAccum = 0;
      this.emitHudAndLabels(visionRadius, focusPos);
    }

    // 8. Real-time Online Position Broadcast
    this.posBroadcastAccum += dt;
    if (this.mode === 'playing' && this.posBroadcastAccum >= 2.2) {
      this.posBroadcastAccum = 0;
      const moved = Math.hypot(
        this.playerPos.x - this.lastBroadcastX,
        this.playerPos.z - this.lastBroadcastZ,
      );
      if (moved >= 1.4) {
        this.lastBroadcastX = this.playerPos.x;
        this.lastBroadcastZ = this.playerPos.z;
        this.callbacks.onPositionBroadcast(this.playerPos.x, this.playerPos.z);
      }
    }
  }

  private updateRain(dt: number) {
    const focus = this.getActiveFocusPos();
    const posAttr = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i + 1] -= 24 * dt;
      arr[i] += 1.4 * dt;
      if (arr[i + 1] < 0.2) {
        arr[i] = focus.x + (Math.random() - 0.5) * 64;
        arr[i + 1] = 22 + Math.random() * 6;
        arr[i + 2] = focus.z + (Math.random() - 0.5) * 64;
      }
    }
    posAttr.needsUpdate = true;
  }

  private updateOnFootMovement(dt: number, inputX: number, inputZ: number) {
    this.isClimbing = false;
    const moving = inputX !== 0 || inputZ !== 0;

    if (moving) {
      if (this.cameraMode === 'tactical') {
        _moveVec.set(inputX, 0, inputZ).normalize();
      } else {
        const forwardX = Math.sin(this.lookYaw);
        const forwardZ = Math.cos(this.lookYaw);
        const rightX = -forwardZ;
        const rightZ = forwardX;
        const fwd = -inputZ;
        _moveVec
          .set(forwardX * fwd + rightX * inputX, 0, forwardZ * fwd + rightZ * inputX)
          .normalize();
      }

      const speed = this.sprintTimer > 0 ? 12.8 : 8.4;
      const stepX = _moveVec.x * speed * dt;
      const stepZ = _moveVec.z * speed * dt;

      const blockedX = this.collidesBuilding(this.playerPos.x + stepX, this.playerPos.z, this.playerPos.y);
      const blockedZ = this.collidesBuilding(this.playerPos.x, this.playerPos.z + stepZ, this.playerPos.y);

      if (!blockedX) this.playerPos.x += stepX;
      if (!blockedZ) this.playerPos.z += stepZ;

      // Parkour Climbing: holding Space while pressing into a building wall scales right up to the rooftop!
      if ((blockedX || blockedZ) && this.keys.has('Space')) {
        const wall = this.findNearbyClimbableWall(this.playerPos.x, this.playerPos.z, this.playerPos.y);
        if (wall) {
          this.isClimbing = true;
          this.playerVelY = 0;
          this.playerPos.y += 8.6 * dt;
          if (this.playerPos.y >= wall.topY - 0.65) {
            this.playerPos.y = wall.topY + 0.05;
            this.playerPos.x += _moveVec.x * 1.1;
            this.playerPos.z += _moveVec.z * 1.1;
          }
        }
      }

      if (this.cameraMode !== 'first_person') {
        const targetYaw = Math.atan2(_moveVec.x, _moveVec.z);
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * (1 - Math.exp(-12 * dt));
      }
      this.walkDist += speed * dt;
    }

    // Gravity & rooftop landing
    if (!this.isClimbing) {
      this.playerVelY -= 24.0 * dt;
      this.playerPos.y += this.playerVelY * dt;
      const groundY = this.getGroundHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
      if (this.playerPos.y <= groundY) {
        this.playerPos.y = groundY;
        this.playerVelY = 0;
      }
    }

    const isFirstPerson =
      this.mode === 'playing' &&
      this.cameraMode === 'first_person' &&
      !this.activeCameraId &&
      this.controlMode === 'on_foot';

    this.playerRig.root.visible = !isFirstPerson;
    this.playerRig.headGroup.visible = !isFirstPerson;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;

    // First-person weapon viewmodel sway + recoil
    this.fpWeaponHolder.visible = isFirstPerson;
    if (isFirstPerson) {
      const sway = Math.sin(this.walkDist * 2.4) * (moving ? 0.018 : 0.003);
      const bob = Math.abs(Math.cos(this.walkDist * 2.4)) * (moving ? 0.015 : 0.002);
      this.fpWeaponHolder.position.set(0.3 + sway, -0.26 - bob, -0.54 + this.recoilKick);
      this.fpWeaponHolder.rotation.set(0.02 + this.recoilKick * 0.9, Math.PI - 0.06, 0);
    }

    const gait = this.isClimbing
      ? Math.sin(this.elapsed * 14) * 0.65
      : Math.sin(this.walkDist * 2.4) * (moving ? 0.45 : 0);
    this.playerRig.leftLeg.rotation.x = gait;
    this.playerRig.rightLeg.rotation.x = -gait;
    this.playerRig.leftArm.rotation.x = this.isClimbing ? -1.8 + gait : -gait * 0.7;

    if (this.playerRig.drone) {
      this.playerRig.drone.position.y = 2.12 + Math.sin(this.elapsed * 3.4) * 0.16;
      this.playerRig.drone.rotation.y = Math.sin(this.elapsed * 1.4) * 0.35;
      this.playerRig.droneRotors?.forEach((r) => {
        r.rotation.y += dt * 28;
      });
    }
  }

  private updateDrivingCar(dt: number, inputX: number, inputZ: number) {
    this.playerRig.root.visible = false;
    this.fpWeaponHolder.visible = false;

    const carVis = this.drivingCarId ? this.entityVisuals.get(this.drivingCarId) : null;
    if (!carVis || !carVis.vehicle) {
      this.controlMode = 'on_foot';
      return;
    }

    const car = carVis.entity;
    const throttle = -inputZ; // W = +1, S = -1
    const steerInput = -inputX; // A = left (+yaw), D = right (-yaw)
    const turbo = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.sprintTimer > 0;
    const handbrake = this.keys.has('Space');

    const maxFwd = car.carModel === 'sport_gt' || car.carModel === 'jdm_drift'
      ? turbo ? 32 : 25
      : car.carModel === 'police' || car.carModel === 'muscle'
        ? turbo ? 29 : 22
        : turbo ? 23 : 18;
    const accel = handbrake ? 0 : throttle > 0 ? 19 : throttle < 0 ? -15 : 0;

    let speed = carVis.carSpeed ?? 0;
    speed += accel * dt;
    if (handbrake) speed *= Math.exp(-4.5 * dt);
    else if (throttle === 0) speed *= Math.exp(-1.8 * dt);
    speed = Math.max(-10, Math.min(maxFwd, speed));
    carVis.carSpeed = speed;

    const steerTarget = steerInput * 0.45;
    carVis.carSteer = THREE.MathUtils.damp(carVis.carSteer ?? 0, steerTarget, 10, dt);

    if (Math.abs(speed) > 0.25) {
      const turnRate = (handbrake ? 2.5 : 1.95) * (speed >= 0 ? 1 : -1) * Math.min(1, Math.abs(speed) / 6);
      car.facing += carVis.carSteer * turnRate * dt * 2.1;
    }

    const dx = Math.sin(car.facing) * speed * dt;
    const dz = Math.cos(car.facing) * speed * dt;
    if (!this.collidesBuilding(car.x + dx, car.z + dz, 0.2, 1.55)) {
      car.x += dx;
      car.z += dz;
    } else {
      carVis.carSpeed = -speed * 0.25;
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.22);
    }

    carVis.root.position.set(car.x, 0.02, car.z);
    carVis.root.rotation.y = car.facing;
    // Subtle chassis roll when turning!
    carVis.vehicle.bodyGroup.rotation.z = THREE.MathUtils.damp(
      carVis.vehicle.bodyGroup.rotation.z,
      -carVis.carSteer * Math.min(1, Math.abs(speed) / 14) * 0.14,
      8,
      dt,
    );
    for (const fw of carVis.vehicle.frontWheels) {
      fw.rotation.y = carVis.carSteer;
    }
    for (const w of carVis.vehicle.allWheelMeshes) {
      w.rotation.x += speed * dt * 1.45;
    }

    // Keep player synced to car position
    this.playerPos.set(car.x, 0.18, car.z);
    this.playerYaw = car.facing;
    if (!this.isPointerDown) {
      let diff = car.facing - this.lookYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.lookYaw += diff * (1 - Math.exp(-4.5 * dt));
    }
  }

  private updateFlyingDrone(dt: number, inputX: number, inputZ: number) {
    this.playerRig.root.visible = true;
    this.fpWeaponHolder.visible = false;

    const forwardX = Math.sin(this.lookYaw);
    const forwardZ = Math.cos(this.lookYaw);
    const rightX = -forwardZ;
    const rightZ = forwardX;
    const fwd = -inputZ;

    const moveX = this.cameraMode === 'tactical' ? inputX : forwardX * fwd + rightX * inputX;
    const moveZ = this.cameraMode === 'tactical' ? inputZ : forwardZ * fwd + rightZ * inputX;
    const len = Math.hypot(moveX, moveZ);
    const speed = 15.5;

    if (len > 0.05) {
      const nx = moveX / len;
      const nz = moveZ / len;
      const nextX = Math.max(-84, Math.min(84, this.dronePos.x + nx * speed * dt));
      const nextZ = Math.max(-84, Math.min(84, this.dronePos.z + nz * speed * dt));
      this.dronePos.x = nextX;
      this.dronePos.z = nextZ;
      this.droneYaw = Math.atan2(nx, nz);
    }

    if (this.keys.has('Space')) {
      this.dronePos.y = Math.min(28, this.dronePos.y + 9.5 * dt);
    }
    if (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('ControlLeft')) {
      this.dronePos.y = Math.max(1.4, this.dronePos.y - 9.5 * dt);
    }

    this.pilotDrone.root.position.set(
      this.dronePos.x,
      this.dronePos.y + Math.sin(this.elapsed * 4) * 0.1,
      this.dronePos.z,
    );
    this.pilotDrone.root.rotation.y = this.droneYaw;
    this.pilotDrone.root.rotation.x = THREE.MathUtils.damp(
      this.pilotDrone.root.rotation.x,
      len > 0.05 ? 0.18 : 0,
      8,
      dt,
    );
    for (const r of this.pilotDrone.rotors) r.rotation.y += dt * 36;
  }

  private updateRcCar(dt: number, inputX: number, inputZ: number) {
    this.playerRig.root.visible = true;
    this.fpWeaponHolder.visible = false;

    const moving = inputX !== 0 || inputZ !== 0;
    if (moving) {
      if (this.cameraMode === 'tactical') {
        _moveVec.set(inputX, 0, inputZ).normalize();
      } else {
        const fx = Math.sin(this.lookYaw);
        const fz = Math.cos(this.lookYaw);
        const rx = -fz;
        const rz = fx;
        _moveVec.set(fx * -inputZ + rx * inputX, 0, fz * -inputZ + rz * inputX).normalize();
      }
      const speed = 14.5;
      const sx = _moveVec.x * speed * dt;
      const sz = _moveVec.z * speed * dt;
      if (!this.collidesBuilding(this.rcPos.x + sx, this.rcPos.z, this.rcPos.y, 0.2)) {
        this.rcPos.x += sx;
      }
      if (!this.collidesBuilding(this.rcPos.x, this.rcPos.z + sz, this.rcPos.y, 0.2)) {
        this.rcPos.z += sz;
      }
      this.rcYaw = Math.atan2(_moveVec.x, _moveVec.z);
      for (const w of this.rcCar.wheels) w.rotation.x += speed * dt * 2.2;
    }

    this.rcVelY -= 22 * dt;
    this.rcPos.y += this.rcVelY * dt;
    if (this.rcPos.y <= 0.18) {
      this.rcPos.y = 0.18;
      this.rcVelY = 0;
    }

    this.rcCar.root.position.copy(this.rcPos);
    this.rcCar.root.rotation.y = this.rcYaw;
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);

      let hit = p.life <= 0 || this.collidesBuilding(p.mesh.position.x, p.mesh.position.z, p.mesh.position.y);
      if (!hit) {
        for (const v of this.entityVisuals.values()) {
          const e = v.entity;
          if (e.kind !== 'turret' && e.kind !== 'car') continue;
          const dist = Math.hypot(p.mesh.position.x - e.x, p.mesh.position.z - e.z);
          if (dist < (e.kind === 'car' ? 2.2 : 1.45) && p.mesh.position.y < 3.2) {
            hit = true;
            if (e.kind === 'turret') {
              if (p.isEmp) {
                this.disableTurret(v);
                this.callbacks.onWorldEvent(`Disparo PEM desativou ${e.label}!`);
              } else {
                v.turretHp = Math.max(0, (v.turretHp ?? 100) - p.damage);
                if (v.turretHp <= 0) {
                  this.disableTurret(v);
                  this.callbacks.onWorldEvent(`${e.label} destruída por disparo!`);
                }
              }
            } else if (e.kind === 'car') {
              v.carAlarmTimer = 3.0;
              if (p.isEmp) {
                v.carSpeed = 0;
                this.callbacks.onWorldEvent(`Disparo PEM paralisou eletrônica de ${e.label}!`);
              }
            }
            break;
          }
        }
      }

      if (hit) {
        this.spawnImpactSparks(p.mesh.position, p.isEmp ? 0x22d3ee : 0xfbbf24);
        this.cityGroup.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) this.muzzleFlashMesh.visible = false;
    }

    for (let i = this.impactSparks.length - 1; i >= 0; i--) {
      const s = this.impactSparks[i];
      s.life -= dt;
      s.vel.y -= 16 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.scale.setScalar(Math.max(0.05, s.life * 3.5));
      if (s.life <= 0) {
        this.cityGroup.remove(s.mesh);
        this.impactSparks.splice(i, 1);
      }
    }
  }

  private spawnImpactSparks(pos: THREE.Vector3, colorHex: number) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let k = 0; k < 4; k++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), mat);
      m.position.copy(pos);
      this.cityGroup.add(m);
      this.impactSparks.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 8,
          2.5 + Math.random() * 5,
          (Math.random() - 0.5) * 8,
        ),
        life: 0.28,
      });
    }
  }

  private updateCityCamera(dt: number, focus: THREE.Vector3, isMoving: boolean) {
    const shake = this.cameraTrauma * this.cameraTrauma * 0.4;
    const sx = (Math.random() - 0.5) * shake;
    const sy = (Math.random() - 0.5) * shake;

    if (this.mode === 'title') {
      const a = this.elapsed * 0.14;
      _camGoal.set(Math.sin(a) * 18, 14.5, 20.5 + Math.cos(a) * 6.0);
      _lookGoal.set(0, 2.2, -4.5);
    } else if (this.activeCameraId) {
      const camEnt = this.hackables.find((h) => h.id === this.activeCameraId);
      if (camEnt) {
        _camGoal.set(camEnt.x, 8.8, camEnt.z + 4.5);
        _lookGoal.set(
          camEnt.x + Math.sin(camEnt.facing) * 11,
          1.2,
          camEnt.z + Math.cos(camEnt.facing) * 11,
        );
      }
    } else if (this.cameraMode === 'first_person') {
      const eyeH =
        this.controlMode === 'driving_car'
          ? 1.55
          : this.controlMode === 'flying_drone'
            ? focus.y - 0.15
            : this.controlMode === 'rc_car'
              ? focus.y + 0.65
              : focus.y + 1.66;
      const bob =
        this.controlMode === 'on_foot' && isMoving
          ? Math.abs(Math.sin(this.walkDist * 2.4)) * 0.06
          : 0;
      _camGoal.set(focus.x + sx * 0.35, eyeH + bob + sy * 0.35, focus.z);
      _lookGoal.set(
        focus.x + Math.sin(this.lookYaw) * Math.cos(this.lookPitch) * 14,
        eyeH + Math.sin(this.lookPitch) * 14,
        focus.z + Math.cos(this.lookYaw) * Math.cos(this.lookPitch) * 14,
      );
    } else if (this.cameraMode === 'third_person') {
      // Smooth scroll-zoom interpolation across 3rd person range (cameraZoom 0.13..0.66)
      const t = Math.max(0, Math.min(1, (this.cameraZoom - 0.13) / 0.53));
      const baseDist = this.controlMode === 'driving_car' ? 7.2 : 4.2;
      const dist = baseDist + t * 6.2;
      const height = focus.y + 2.1 + t * 3.8 + Math.sin(this.lookPitch) * 2.4;
      _camGoal.set(
        focus.x - Math.sin(this.lookYaw) * dist + sx,
        height + sy,
        focus.z - Math.cos(this.lookYaw) * dist,
      );
      _lookGoal.set(
        focus.x + Math.sin(this.lookYaw) * 4.5,
        focus.y + 1.45,
        focus.z + Math.cos(this.lookYaw) * 4.5,
      );
    } else {
      // Tactical elevated overview smoothly scales height with cameraZoom (0.67..1.0)
      const t = Math.max(0, Math.min(1, (this.cameraZoom - 0.67) / 0.33));
      const h = focus.y + 11.5 + t * 9.5;
      const d = 13.0 + t * 9.5;
      _camGoal.set(focus.x + sx, h + sy, focus.z + d);
      _lookGoal.set(focus.x, focus.y + 1.4, focus.z - 4.8);
    }

    const dampK =
      this.cameraMode === 'first_person' && this.mode === 'playing' && !this.activeCameraId
        ? 1 - Math.exp(-22 * dt)
        : 1 - Math.exp(-6.5 * dt);
    this.camera.position.lerp(_camGoal, dampK);
    _lookCurr.lerp(_lookGoal, dampK);
    this.camera.lookAt(_lookCurr);
  }

  private updateRoomSimulation(dt: number) {
    // Player avatar walks & jumps freely inside the 3D Hacker Room!
    let inputX = this.joyX;
    let inputZ = this.joyZ;
    if (this.mode === 'playing') {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputZ -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputZ += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputX -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputX += 1;
    }

    const moving = inputX !== 0 || inputZ !== 0;
    if (moving && this.roomPlayerRig) {
      const fwdX = -Math.sin(this.roomOrbitAngle);
      const fwdZ = -Math.cos(this.roomOrbitAngle);
      const rightX = Math.cos(this.roomOrbitAngle);
      const rightZ = -Math.sin(this.roomOrbitAngle);
      _rayDir
        .set(fwdX * -inputZ + rightX * inputX, 0, fwdZ * -inputZ + rightZ * inputX)
        .normalize();

      const speed = 4.6;
      const nx = Math.max(-4.5, Math.min(4.6, this.roomPlayerPos.x + _rayDir.x * speed * dt));
      const nz = Math.max(-2.1, Math.min(3.8, this.roomPlayerPos.z + _rayDir.z * speed * dt));
      this.roomPlayerPos.x = nx;
      this.roomPlayerPos.z = nz;
      this.roomPlayerYaw = Math.atan2(_rayDir.x, _rayDir.z);
      this.roomWalkDist += speed * dt;
    }

    if (this.roomPlayerRig) {
      this.roomPlayerVelY -= 20 * dt;
      this.roomPlayerPos.y += this.roomPlayerVelY * dt;
      if (this.roomPlayerPos.y <= 0.04) {
        this.roomPlayerPos.y = 0.04;
        this.roomPlayerVelY = 0;
      }
      this.roomPlayerRig.root.position.copy(this.roomPlayerPos);
      this.roomPlayerRig.root.rotation.y = this.roomPlayerYaw;
      const gait = Math.sin(this.roomWalkDist * 3.0) * (moving ? 0.45 : 0);
      this.roomPlayerRig.leftLeg.rotation.x = gait;
      this.roomPlayerRig.rightLeg.rotation.x = -gait;
      this.roomPlayerRig.leftArm.rotation.x = -gait * 0.6;
    }

    const r = 8.4;
    _camGoal.set(
      this.roomPlayerPos.x * 0.35 + Math.sin(this.roomOrbitAngle) * r * Math.cos(this.roomOrbitPitch),
      2.3 + Math.sin(this.roomOrbitPitch) * 4.8,
      this.roomPlayerPos.z * 0.35 + Math.cos(this.roomOrbitAngle) * r * Math.cos(this.roomOrbitPitch) + 0.4,
    );
    _lookGoal.set(this.roomPlayerPos.x * 0.4, 1.35, this.roomPlayerPos.z * 0.4 - 0.9);
    const k = 1 - Math.exp(-8 * dt);
    this.camera.position.lerp(_camGoal, k);
    _lookCurr.lerp(_lookGoal, k);
    this.camera.lookAt(_lookCurr);

    if (this.roomHandles) {
      if (this.roomHandles.printerHead) {
        this.roomHandles.printerHead.position.x = Math.sin(this.elapsed * 3.2) * 0.24;
        this.roomHandles.printerHead.position.z = Math.cos(this.elapsed * 2.1) * 0.2;
      }
      if (this.roomHandles.roomDrone) {
        this.roomHandles.roomDrone.position.y = 1.08 + Math.sin(this.elapsed * 2.8) * 0.12;
        this.roomHandles.roomDrone.rotation.y += dt * 0.8;
      }
      this.roomHandles.serverLeds.forEach((mat, i) => {
        mat.emissiveIntensity = 1.1 + Math.sin(this.elapsed * 5 + i * 1.4) * 0.7;
      });
    }
  }

  private emitHudAndLabels(visionRadius: number, focusPos: THREE.Vector3) {
    const nearest = this.getSelectedOrNearestVisibleTarget();
    const selected = this.hackables.find((h) => h.id === this.selectedTargetId) ?? null;
    const linkedCams = this.hackables.filter((h) => h.kind === 'camera' && h.hacked);
    const totalCams = this.hackables.filter((h) => h.kind === 'camera').length;
    const activeCam = linkedCams.find((c) => c.id === this.activeCameraId) ?? null;
    const drivingVis = this.drivingCarId ? this.entityVisuals.get(this.drivingCarId) : null;
    const nearestCar = this.findNearestDrivableCar();

    this.callbacks.onHudUpdate({
      hp: Math.round(this.hp),
      maxHp: Math.round(this.maxHp),
      ram: Math.round(this.ram),
      maxRam: Math.round(this.maxRam),
      playerX: focusPos.x,
      playerZ: focusPos.z,
      playerHeading: this.cameraMode === 'first_person' ? this.lookYaw : this.getActiveYaw(),
      visionRadius: Math.round(visionRadius),
      linkedCameras: linkedCams.length,
      totalCameras: totalCams,
      activeCameraId: activeCam?.id ?? null,
      activeCameraLabel: activeCam?.label ?? null,
      cameraMode: this.cameraMode,
      cameraZoom: Number(this.cameraZoom.toFixed(2)),
      controlMode: this.controlMode,
      drivingCarLabel: drivingVis?.entity.label ?? null,
      vehicleSpeedKmh: Math.round(Math.abs(drivingVis?.carSpeed ?? 0) * 4.4),
      droneAltitude: Math.round(this.dronePos.y),
      nearestDrivableCar: nearestCar ? { id: nearestCar.id, label: nearestCar.label } : null,
      equippedWeaponId: this.equippedWeaponId,
      equippedWeaponName: getWeaponDefinition(this.equippedWeaponId).name,
      ammo: this.ammo,
      maxAmmo: this.weaponStats.magSize,
      reloading: this.reloadTimer > 0,
      weaponSilenced: this.weaponStats.isSilenced,
      weaponIsEmp: this.weaponStats.isEmp,
      districtName: getDistrictName(focusPos.x, focusPos.z),
      droneScanRemaining: Number(this.droneScanTimer.toFixed(1)),
      sprintActive: this.sprintTimer > 0,
      securityHeat: Math.round(this.securityHeat),
      nearestTarget: nearest ? { ...nearest } : null,
      selectedTarget: selected ? { ...selected } : null,
      visibleEntities: this.hackables.filter((h) => h.visibleInFov).map((h) => ({ ...h })),
      raidBeaconDist: Math.round(
        Math.hypot(focusPos.x - RAID_BEACON_POS.x, focusPos.z - RAID_BEACON_POS.z),
      ),
      cooldowns: {
        sprint: Number(this.cooldowns.sprint.toFixed(1)),
        droneScan: Number(this.cooldowns.droneScan.toFixed(1)),
        empPulse: Number(this.cooldowns.empPulse.toFixed(1)),
        patchKit: Number(this.cooldowns.patchKit.toFixed(1)),
      },
    });

    if (this.mode !== 'playing') {
      this.callbacks.onProjectedLabels([]);
      return;
    }

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const labels: ProjectedLabel[] = [];

    const project = (x: number, y: number, z: number): { x: number; y: number } | null => {
      _projVec.set(x, y, z).project(this.camera);
      if (_projVec.z < -1 || _projVec.z > 1) return null;
      const sx = ((_projVec.x + 1) / 2) * w;
      const sy = ((-_projVec.y + 1) / 2) * h;
      if (sx < 30 || sx > w - 30 || sy < 50 || sy > h - 80) return null;
      return { x: Math.round(sx), y: Math.round(sy) };
    };

    if ((this.cameraMode !== 'first_person' || this.activeCameraId) && this.controlMode === 'on_foot') {
      const pScreen = project(this.playerPos.x, this.playerPos.y + 2.45, this.playerPos.z);
      if (pScreen) {
        labels.push({
          id: 'self',
          kind: 'player',
          x: pScreen.x,
          y: pScreen.y,
          title: `LVL ${this.profile.level} | ${this.profile.handle}`,
          hatRank: this.profile.hatRank,
          level: this.profile.level,
        });
      }
    }

    // Enterable Apartment 1337 Door label
    if (Math.hypot(focusPos.x - ROOM_DOOR_POS.x, focusPos.z - ROOM_DOOR_POS.z) < 24) {
      const doorScr = project(ROOM_DOOR_POS.x, 3.85, ROOM_DOOR_POS.z);
      if (doorScr) {
        labels.push({
          id: 'room_door',
          kind: 'room_door',
          x: doorScr.x,
          y: doorScr.y,
          title: 'APARTAMENTO 1337 · Entrar [H]',
        });
      }
    }

    if (Math.hypot(focusPos.x - RAID_BEACON_POS.x, focusPos.z - RAID_BEACON_POS.z) < 68) {
      const raidScreen = project(RAID_BEACON_POS.x, 5.4, RAID_BEACON_POS.z);
      if (raidScreen) {
        labels.push({
          id: 'raid_beacon',
          kind: 'raid',
          x: raidScreen.x,
          y: raidScreen.y,
          title: 'RAID EVENT: BYTEPARK',
          subtitle: 'Missão Online Cooperativa',
        });
      }
    }

    for (const m of this.mmoAvatars.values()) {
      if (!m.rig.root.visible) continue;
      const s = project(m.rig.root.position.x, 2.48, m.rig.root.position.z);
      if (s) {
        labels.push({
          id: `mmo_${m.profile.uid}`,
          kind: 'mmo_player',
          x: s.x,
          y: s.y,
          title: `LVL ${m.profile.level} | ${m.profile.handle}`,
          hatRank: m.profile.hatRank,
          level: m.profile.level,
          isRealOnline: m.isRealOnline,
        });
      }
    }

    const sortedVis = this.hackables
      .filter((ent) => ent.visibleInFov && ent.id !== this.drivingCarId)
      .sort(
        (a, b) =>
          Math.hypot(a.x - focusPos.x, a.z - focusPos.z) -
          Math.hypot(b.x - focusPos.x, b.z - focusPos.z),
      )
      .slice(0, 6);

    for (const ent of sortedVis) {
      const yOff = ent.kind === 'camera' ? 5.5 : ent.kind === 'terminal' ? 2.85 : 2.35;
      const s = project(ent.x, yOff, ent.z);
      if (s) {
        labels.push({
          id: ent.id,
          kind: 'hackable',
          x: s.x,
          y: s.y,
          title: ent.label,
          subtitle: ent.ip,
          hackState: ent.hackState,
          entityKind: ent.kind,
          isNearest: nearest?.id === ent.id,
          isSelected: selected?.id === ent.id,
        });
      }
    }

    this.callbacks.onProjectedLabels(labels);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('auxclick', this.onAuxClick);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.textures.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
