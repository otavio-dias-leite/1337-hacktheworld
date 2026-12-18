import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  ActiveAbilityCooldowns,
  CameraMode,
  GameMode,
  HackIntent,
  HackableEntity,
  HatRank,
  HudSnapshot,
  PlayerProfile,
  RoomTheme,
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
import { createWorldTexturePack, type WorldTexturePack } from './worldTextures';
import {
  buildAutonomousCar,
  buildHackerCharacter,
  buildMetroEntrance,
  buildRaidBeacon,
  buildSecurityCamera,
  buildSecurityTurret,
  buildSmartTerminal,
  buildStreetLamp,
  buildStreetTree,
  buildTrafficLight,
  buildUrbanBuilding,
  buildVoxelBench,
  buildVoxelParkFountain,
  buildVoxelVendingMachine,
  type CharacterRig,
} from './worldModels';
import { buildHackerRoomScene, type RoomDynamicHandles } from './roomScene';
import { soundEngine } from './sound';

export interface ProjectedLabel {
  id: string;
  kind: 'player' | 'mmo_player' | 'hackable' | 'raid';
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
  onWorldEvent: (msg: string) => void;
  onPlayerDefeated: (stats: { hacked: number; credits: number; heat: number }) => void;
  onPositionBroadcast: (x: number, z: number) => void;
}

interface BuildingCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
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
  carHeadlightMat?: THREE.MeshStandardMaterial;
  carSpeed?: number;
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

export const RAID_BEACON_POS = new THREE.Vector3(8.5, 0, -45.5);
const _projVec = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _lookCurr = new THREE.Vector3(0, 1.5, 8);
const _moveVec = new THREE.Vector3();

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
  private roomOrbitAngle = 0.62;
  private roomOrbitPitch = 0.44;

  // Pointer drag look for both 3D Room & City Camera (especially 1st & 3rd person!)
  private isPointerDown = false;
  private pointerDragged = false;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private playerRig: CharacterRig;
  private playerPos = new THREE.Vector3(0, 0, 13.5);
  private playerYaw = Math.PI;
  private walkDist = 0;
  private hp = 100;
  private maxHp = 100;
  private ram = 100;
  private maxRam = 100;
  private securityHeat = 0;
  private cameraTrauma = 0;

  // Multi-camera mode state (Tactical / 3rd Person / 1st Person)
  private cameraMode: CameraMode = 'tactical';
  private lookYaw = Math.PI; // Facing North (-Z)
  private lookPitch = -0.04;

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

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x131d2c);
    this.scene.fog = new THREE.FogExp2(0x131d2c, 0.0082);

    const aspect = (container.clientWidth || 1280) / Math.max(1, container.clientHeight || 720);
    this.camera = new THREE.PerspectiveCamera(50, aspect, 0.25, 220);
    this.camera.position.set(0, 14.5, 29.5);
    this.camera.lookAt(0, 1.5, 6);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.textures = createWorldTexturePack(this.renderer);
    this.setupLighting();

    this.cityGroup = new THREE.Group();
    this.scene.add(this.cityGroup);

    this.buildExpandedVoxelCity();
    this.playerRig = buildHackerCharacter({
      jacketColor: 0x1e293b,
      hairColor: 0x161a24,
      accentColor: 0x38bdf8,
      shadowMap: this.textures.contactShadowMap,
      withTablet: true,
      withDrone: true,
    });
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.cityGroup.add(this.playerRig.root);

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
    const hemi = new THREE.HemisphereLight(0x8bb6e0, 0x262d3a, 1.0);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe1b5, 1.48);
    keyLight.position.set(34, 48, 32);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 6;
      keyLight.shadow.camera.far = 140;
      const d = 52;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0006;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.65);
    rimLight.position.set(-36, 26, -34);
    this.scene.add(rimLight);

    // 4 warm streetlamp point lights at the central downtown plaza
    for (const [lx, lz] of [
      [-10.5, 10.5],
      [10.5, 10.5],
      [-10.5, -10.5],
      [10.5, -10.5],
    ]) {
      const pt = new THREE.PointLight(0xffcb7d, 15, 24, 1.8);
      pt.position.set(lx, 5.5, lz);
      this.scene.add(pt);
    }
  }

  /**
   * Expanded 180m x 180m 5-District Voxel Metropolis:
   * - 3x3 Avenues Grid (x = -46, 0, +46 and z = -46, 0, +46)
   * - Zebra crosswalks at all 9 intersections
   * - Raised voxel sidewalks, BitVerde voxel park + fountain, Metro hub, vending machines, benches
   * - 24 varied multi-story voxel buildings with parody pixel billboards & rooftop details
   */
  private buildExpandedVoxelCity() {
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.asphaltMap,
      roughness: 0.45,
      metalness: 0.16,
      flatShading: true,
    });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    this.cityGroup.add(road);

    const avenues = [-46, 0, 46];
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.68,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xeab308 });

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

    // Crosswalks at all 9 intersections!
    for (const ax of avenues) {
      for (const az of avenues) {
        addCrosswalk(ax, az + 7.6, false);
        addCrosswalk(ax, az - 7.6, false);
        addCrosswalk(ax + 7.6, az, true);
        addCrosswalk(ax - 7.6, az, true);
      }
    }

    // Yellow lane dashes along all 6 major avenues
    for (const a of avenues) {
      for (let d = -78; d <= 78; d += 5.5) {
        if (avenues.some((inter) => Math.abs(d - inter) < 9.5)) continue;
        const dNS = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 2.4), dashMat);
        dNS.position.set(a, 0.02, d);
        const dEW = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.025, 0.24), dashMat);
        dEW.position.set(d, 0.02, a);
        this.cityGroup.add(dNS, dEW);
      }
    }

    // Raised Voxel Sidewalk Blocks between the 3x3 Avenues
    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.sidewalkMap,
      roughness: 0.78,
      flatShading: true,
    });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.82 });
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.grassMap,
      roughness: 0.9,
      flatShading: true,
    });

    const blockCenters = [-69, -23, 23, 69];
    for (const bx of blockCenters) {
      for (const bz of blockCenters) {
        const w = Math.abs(bx) > 50 ? 28 : 30;
        const d = Math.abs(bz) > 50 ? 28 : 30;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, d), sidewalkMat);
        slab.position.set(bx, 0.09, bz);
        slab.receiveShadow = true;
        this.cityGroup.add(slab);

        const curb = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.12, d + 0.35), curbMat);
        curb.position.set(bx, 0.05, bz);
        this.cityGroup.add(curb);
      }
    }

    // Spawn pedestrian apron right in front of Praça Central
    const spawnApron = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.14, 7.6), sidewalkMat);
    spawnApron.position.set(0, 0.07, 15.2);
    this.cityGroup.add(spawnApron);

    // === PARQUE BITVERDE (South Block: x = -23..+23, z = 23) ===
    // Lush voxel park lawn + fountain at (23, 23) SE Park & (-23, 23) SW Café Plaza
    const parkLawn = new THREE.Mesh(new THREE.BoxGeometry(24, 0.22, 24), grassMat);
    parkLawn.position.set(23, 0.12, 23);
    parkLawn.receiveShadow = true;
    this.cityGroup.add(parkLawn);

    const fountain = buildVoxelParkFountain();
    fountain.position.set(23, 0.22, 23);
    this.cityGroup.add(fountain);
    this.colliders.push({ minX: 20, maxX: 26, minZ: 20, maxZ: 26 });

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

    // === 24 VARIED VOXEL BUILDINGS ACROSS ALL 5 DISTRICTS ===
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
      // Central 4 Inner Quadrants (framing Praça Central!)
      { x: -25.5, z: -24.5, w: 15, d: 14, h: 25, styleIndex: 0, billboardIndex: 0, billboardSide: 'front', accentColor: 0x38bdf8 },
      { x: 25.5, z: -24.5, w: 15, d: 14, h: 30, styleIndex: 2, billboardIndex: 1, billboardSide: 'front', accentColor: 0xf472b6 },
      { x: -24.5, z: 24.5, w: 15, d: 14, h: 20, styleIndex: 1, billboardIndex: 3, billboardSide: 'right', accentColor: 0x34d399, hasWaterTower: true },
      // BytePark North District Towers (behind Raid Beacon!)
      { x: -23, z: -66, w: 18, d: 15, h: 36, styleIndex: 2, billboardIndex: 4, billboardSide: 'front', accentColor: 0x818cf8 },
      { x: 23, z: -66, w: 18, d: 15, h: 38, styleIndex: 0, billboardIndex: 0, billboardSide: 'front', accentColor: 0x38bdf8 },
      { x: -66, z: -66, w: 18, d: 16, h: 32, styleIndex: 3, accentColor: 0x22d3ee, hasWaterTower: true },
      { x: 66, z: -66, w: 18, d: 16, h: 34, styleIndex: 2, accentColor: 0xa855f7 },
      // Avenida Neon West District
      { x: -66, z: -23, w: 16, d: 16, h: 24, styleIndex: 1, billboardIndex: 1, billboardSide: 'right', accentColor: 0xf472b6, hasWaterTower: true },
      { x: -66, z: 23, w: 16, d: 16, h: 22, styleIndex: 1, billboardIndex: 3, billboardSide: 'right', accentColor: 0x34d399 },
      { x: -66, z: 66, w: 16, d: 16, h: 26, styleIndex: 3, accentColor: 0xfbbf24 },
      // Porto Digital East District
      { x: 66, z: -23, w: 16, d: 16, h: 28, styleIndex: 3, billboardIndex: 2, billboardSide: 'left', accentColor: 0xfbbf24, hasWaterTower: true },
      { x: 66, z: 23, w: 16, d: 16, h: 24, styleIndex: 0, billboardIndex: 4, billboardSide: 'left', accentColor: 0x38bdf8 },
      { x: 66, z: 66, w: 16, d: 16, h: 27, styleIndex: 2, accentColor: 0x38bdf8, hasWaterTower: true },
      // BitVerde South Skyline Framing
      { x: -23, z: 66, w: 17, d: 15, h: 23, styleIndex: 1, billboardIndex: 2, billboardSide: 'back', accentColor: 0xf59e0b },
      { x: 23, z: 66, w: 17, d: 15, h: 25, styleIndex: 0, accentColor: 0x10b981 },
      // Extra mid-block boutique towers for rich skyline density
      { x: -24, z: -32, w: 9, d: 7, h: 14, styleIndex: 1, accentColor: 0xf59e0b },
      { x: 25, z: -13, w: 8, d: 7, h: 13, styleIndex: 3, accentColor: 0x38bdf8 },
      { x: -13, z: 25, w: 8, d: 7, h: 12, styleIndex: 1, accentColor: 0x34d399 },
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
        minX: b.x - b.w / 2 - 0.75,
        maxX: b.x + b.w / 2 + 0.75,
        minZ: b.z - b.d / 2 - 0.75,
        maxZ: b.z + b.d / 2 + 0.75,
      });
    }

    // 2 Metro Stations (Praça Central NW + BytePark North)
    const metro1 = buildMetroEntrance();
    metro1.position.set(-14.2, 0.18, -13.2);
    metro1.rotation.y = Math.PI * 0.25;
    const metro2 = buildMetroEntrance();
    metro2.position.set(-14.5, 0.18, -56.5);
    metro2.rotation.y = Math.PI * 0.25;
    this.cityGroup.add(metro1, metro2);

    // Streetlamps across Central & Outer Intersections
    const lampSpots: Array<[number, number, number]> = [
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
    ];
    for (const [lx, lz, rot] of lampSpots) {
      const lamp = buildStreetLamp();
      lamp.position.set(lx, 0.18, lz);
      lamp.rotation.y = rot;
      this.cityGroup.add(lamp);
    }

    // Traffic Lights at Central & BytePark Intersections
    for (const [tx, tz, rot] of [
      [-10.4, -9.2, 0],
      [10.4, 9.2, Math.PI],
      [-10.4, -55.2, 0],
      [35.6, -9.2, 0],
      [-35.6, 9.2, Math.PI],
    ]) {
      const tl = buildTrafficLight();
      tl.position.set(tx, 0.18, tz);
      tl.rotation.y = rot;
      this.cityGroup.add(tl);
    }

    // Stepped Voxel Trees across Praça Central, Parque BitVerde & Avenues
    const treeSpots: Array<[number, number, number]> = [
      [-13.5, 13.5, 1.05],
      [13.8, 13.5, 1.0],
      [-16.8, -10.4, 1.02],
      [14.2, -11.5, 1.08],
      [14.0, 29.0, 1.12],
      [32.0, 14.5, 1.05],
      [31.5, 31.5, 1.15],
      [14.5, 33.0, 0.95],
      [-33.5, 14.5, 1.0],
      [-13.5, -33.5, 1.04],
      [14.5, -33.5, 1.0],
      [35.0, -33.0, 0.96],
    ];
    for (const [tx, tz, sc] of treeSpots) {
      const tree = buildStreetTree(this.textures.contactShadowMap, sc);
      tree.position.set(tx, 0.18, tz);
      this.cityGroup.add(tree);
    }

    // Glowing Voxel ByteCola & Café 404 Vending Machines along sidewalks
    for (const [vx, vz, rot, hex] of [
      [-11.4, 15.8, Math.PI / 2, 0xf472b6],
      [11.4, -15.2, -Math.PI / 2, 0x38bdf8],
      [-36.2, 13.2, 0, 0x34d399],
      [36.2, -13.2, Math.PI, 0xfbbf24],
    ]) {
      const vm = buildVoxelVendingMachine(hex);
      vm.position.set(vx, 0.18, vz);
      vm.rotation.y = rot;
      this.cityGroup.add(vm);
    }

    // Golden Voxel Raid Event Beacon (Distrito BytePark)
    this.raidBeacon = buildRaidBeacon();
    this.raidBeacon.root.position.copy(RAID_BEACON_POS);
    this.cityGroup.add(this.raidBeacon.root);
  }

  private buildHackableEntities() {
    const carColors = [0x475569, 0xf59e0b, 0xec4899, 0x1e293b, 0x38bdf8, 0xeab308, 0x10b981];
    let carIdx = 0;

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
        };
      } else if (entity.kind === 'car') {
        const variant = entity.id.includes('van')
          ? 'van'
          : entity.id.includes('taxi')
            ? 'taxi'
            : 'sedan';
        const built = buildAutonomousCar(
          carColors[carIdx % carColors.length],
          this.textures.contactShadowMap,
          variant,
        );
        carIdx++;
        built.root.position.set(entity.x, 0.02, entity.z);
        built.root.rotation.y = entity.facing;
        this.cityGroup.add(built.root);
        visual = {
          entity,
          root: built.root,
          hitProxy: built.hitProxy,
          carHeadlightMat: built.headlightMat,
          carSpeed: 0,
          carAlarmTimer: 0,
        };
      } else if (entity.kind === 'phone') {
        const rig = buildHackerCharacter({
          jacketColor: 0x334155 + ((carIdx++ * 0x151822) % 0x443333),
          hairColor: 0x261f1b,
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

  /**
   * Real-time Online MMO Player Sync: updates live Firestore players smoothly
   * without destroying/flickering existing rigs!
   */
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
    // 10-Camera Fog-of-War Darkness Shroud covering the entire 210m x 210m metropolis!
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
        uDarkOpacity: { value: 0.85 },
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
          vec3 col = mix(vec3(0.015, 0.025, 0.048), vec3(0.14, 0.74, 0.96), clamp(edgeGlow * 0.45 + camEdge * 0.65, 0.0, 1.0));
          float alpha = clamp(darkness + edgeGlow * 0.16 + camEdge * 0.25, 0.0, 0.93);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    const shroud = new THREE.Mesh(new THREE.PlaneGeometry(210, 210), this.fovShroudMat);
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

  public setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
    this.activeCameraId = null;
    if (mode === 'first_person') {
      this.lookYaw = this.playerYaw;
      this.lookPitch = -0.04;
      this.camera.fov = 68;
      this.camera.updateProjectionMatrix();
      this.callbacks.onWorldEvent(
        'Câmera: 1ª Pessoa (Arraste a tela para olhar ao redor · [V] para alternar)',
      );
    } else if (mode === 'third_person') {
      this.lookYaw = this.playerYaw;
      this.lookPitch = 0.22;
      this.camera.fov = 56;
      this.camera.updateProjectionMatrix();
      this.callbacks.onWorldEvent(
        'Câmera: 3ª Pessoa Sobre o Ombro (Arraste a tela para girar · [V] para alternar)',
      );
    } else {
      this.camera.fov = 50;
      this.camera.updateProjectionMatrix();
      this.callbacks.onWorldEvent('Câmera: Visão Tática Elevada ([V] para alternar)');
    }
    soundEngine.uiClick();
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
      this.scene.fog = new THREE.FogExp2(0x131d2c, 0.0082);
      this.scene.background = new THREE.Color(0x131d2c);
    } else {
      this.cityGroup.visible = false;
      this.activeCameraId = null;
      this.loadRoomView(
        roomItems ?? this.profile.roomItems,
        roomTheme ?? this.profile.roomTheme,
      );
      this.scene.fog = new THREE.FogExp2(0x0d1420, 0.02);
      this.scene.background = new THREE.Color(0x0d1420);
    }
  }

  private loadRoomView(items: string[], theme: RoomTheme) {
    if (this.roomGroup) {
      this.scene.remove(this.roomGroup);
      this.roomGroup = null;
      this.roomHandles = null;
    }
    const built = buildHackerRoomScene(items, theme, this.textures);
    this.roomGroup = built.group;
    this.roomHandles = built.handles;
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
    this.callbacks.onWorldEvent('Sprint tático ativado (+55% velocidade).');
  }

  public triggerDroneScan() {
    if (this.cooldowns.droneScan > 0 || this.view !== 'city') return;
    this.droneScanTimer = 7.5;
    this.cooldowns.droneScan = 10.0;
    this.scanWaveScale = 0.5;
    this.scanWaveMesh.position.set(this.playerPos.x, 0.3, this.playerPos.z);
    this.scanWaveMesh.visible = true;
    soundEngine.droneScan();
    this.callbacks.onWorldEvent('Drone Recon ativado: campo de visão expandido por 7.5s!');
  }

  public triggerEmpPulse() {
    if (this.cooldowns.empPulse > 0 || this.view !== 'city') return;
    if (this.ram < 25) {
      this.callbacks.onWorldEvent('RAM insuficiente para Pulso EMP (requer 25 RAM).');
      return;
    }
    this.ram = Math.max(0, this.ram - 25);
    this.cooldowns.empPulse = 12.0;
    this.empWaveScale = 0.5;
    this.empWaveMesh.position.set(this.playerPos.x, 0.32, this.playerPos.z);
    this.empWaveMesh.visible = true;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.4);
    soundEngine.empPulse();

    let stunned = 0;
    for (const v of this.entityVisuals.values()) {
      const dist = Math.hypot(v.entity.x - this.playerPos.x, v.entity.z - this.playerPos.z);
      if (dist <= 18) {
        if (v.entity.kind === 'turret') {
          v.entity.hackState = 'disabled';
          v.entity.hacked = true;
          v.turretWindup = 0;
          if (v.turretLaser) v.turretLaser.visible = false;
          if (v.lensMat) {
            v.lensMat.color.setHex(0x64748b);
            v.lensMat.emissive.setHex(0x64748b);
          }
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
      if (idx === -1 || idx === linked.length - 1) {
        this.activeCameraId = null;
      } else {
        this.activeCameraId = linked[idx + 1].id;
      }
    }
    soundEngine.uiClick();
  }

  public exitCameraFeed() {
    this.activeCameraId = null;
  }

  public openSelectedOrNearestHack() {
    if (this.view !== 'city' || this.mode !== 'playing') return;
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
      visual.carSpeed = intent === 'black' ? 8.0 : 4.2;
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
    this.playerPos.set(0, 0, 13.5);
    this.playerYaw = Math.PI;
    this.lookYaw = Math.PI;
    this.activeCameraId = null;
    this.mode = 'playing';
  }

  private getCurrentVisionRadius(): number {
    const bonuses = computeHardwareBonuses(this.profile.roomItems);
    const base = 15.5 + bonuses.visionBonus;
    const droneBoost = this.droneScanTimer > 0 ? 12.5 : 0;
    return base + droneBoost;
  }

  private getActiveCameraVisionSources(): VisionSource[] {
    const list: VisionSource[] = [];
    for (const h of this.hackables) {
      if (h.kind === 'camera' && h.hacked) {
        list.push({ x: h.x, z: h.z, radius: h.visionRange });
      }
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
    const originX = this.activeCameraId
      ? (this.hackables.find((h) => h.id === this.activeCameraId)?.x ?? this.playerPos.x)
      : this.playerPos.x;
    const originZ = this.activeCameraId
      ? (this.hackables.find((h) => h.id === this.activeCameraId)?.z ?? this.playerPos.z)
      : this.playerPos.z;

    for (const h of this.hackables) {
      if (!h.visibleInFov) continue;
      const dist = Math.hypot(h.x - originX, h.z - originZ);
      const maxRange = this.activeCameraId ? 26 : 19;
      if (dist <= maxRange && dist < bestDist) {
        bestDist = dist;
        best = h;
      }
    }
    return best;
  }

  private collidesBuilding(x: number, z: number): boolean {
    if (Math.abs(x) > 78 || Math.abs(z) > 78) return true;
    for (const c of this.colliders) {
      if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) {
        return true;
      }
    }
    return false;
  }

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const code = e.code;
    this.keys.add(code);

    if (this.mode !== 'playing') return;
    if ((code === 'KeyE' || code === 'KeyQ') && !e.repeat) {
      this.openSelectedOrNearestHack();
    } else if (code === 'Digit1' && !e.repeat) {
      this.triggerSprint();
    } else if ((code === 'Digit2' || code === 'KeyR' || code === 'Tab') && !e.repeat) {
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
    }
  };

  private onPointerDown = (e: PointerEvent) => {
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
      this.roomOrbitPitch = Math.max(0.22, Math.min(0.85, this.roomOrbitPitch + dy * 0.005));
    } else if (this.mode === 'playing' && !this.activeCameraId) {
      if (this.cameraMode === 'first_person') {
        this.lookYaw -= dx * 0.0055;
        this.lookPitch = Math.max(-0.55, Math.min(0.55, this.lookPitch - dy * 0.004));
        this.playerYaw = this.lookYaw;
      } else if (this.cameraMode === 'third_person') {
        this.lookYaw -= dx * 0.0055;
        this.lookPitch = Math.max(0.05, Math.min(0.65, this.lookPitch + dy * 0.004));
      }
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    const wasClick = this.isPointerDown && !this.pointerDragged;
    this.isPointerDown = false;
    if (!wasClick || this.view !== 'city' || this.mode !== 'playing') return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactableProxies, false);
    if (hits.length > 0) {
      const entityId = hits[0].object.userData.entityId as string | undefined;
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

    const raidDist = Math.hypot(
      this.playerPos.x - RAID_BEACON_POS.x,
      this.playerPos.z - RAID_BEACON_POS.z,
    );
    if (raidDist < 16) {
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

    if (this.mode === 'playing') {
      this.cooldowns.sprint = Math.max(0, this.cooldowns.sprint - dt);
      this.cooldowns.droneScan = Math.max(0, this.cooldowns.droneScan - dt);
      this.cooldowns.empPulse = Math.max(0, this.cooldowns.empPulse - dt);
      this.cooldowns.patchKit = Math.max(0, this.cooldowns.patchKit - dt);
      this.sprintTimer = Math.max(0, this.sprintTimer - dt);
      this.droneScanTimer = Math.max(0, this.droneScanTimer - dt);
      this.ram = Math.min(this.maxRam, this.ram + dt * 4.5);
      this.securityHeat = Math.max(0, this.securityHeat - dt * 0.4);
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.8);
    }

    // 1. Movement (World-space in Tactical; Camera-relative in 1st & 3rd Person!)
    let inputX = this.joyX;
    let inputZ = this.joyZ;
    if (this.mode === 'playing' && !this.activeCameraId) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputZ -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputZ += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputX -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputX += 1;
    }

    if (inputX !== 0 || inputZ !== 0) {
      if (this.cameraMode === 'tactical') {
        _moveVec.set(inputX, 0, inputZ).normalize();
      } else {
        // Forward = (sin(lookYaw), cos(lookYaw)); Right = (-cos(lookYaw), sin(lookYaw))
        const forwardX = Math.sin(this.lookYaw);
        const forwardZ = Math.cos(this.lookYaw);
        const rightX = -forwardZ;
        const rightZ = forwardX;
        const fwd = -inputZ; // W gives inputZ = -1 -> fwd = +1
        _moveVec.set(
          forwardX * fwd + rightX * inputX,
          0,
          forwardZ * fwd + rightZ * inputX,
        ).normalize();
      }

      const speed = this.sprintTimer > 0 ? 12.6 : 8.2;
      const stepX = _moveVec.x * speed * dt;
      const stepZ = _moveVec.z * speed * dt;

      if (!this.collidesBuilding(this.playerPos.x + stepX, this.playerPos.z)) {
        this.playerPos.x += stepX;
      }
      if (!this.collidesBuilding(this.playerPos.x, this.playerPos.z + stepZ)) {
        this.playerPos.z += stepZ;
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

    const isFirstPerson = this.mode === 'playing' && this.cameraMode === 'first_person' && !this.activeCameraId;
    this.playerRig.root.visible = !isFirstPerson;
    this.playerRig.headGroup.visible = !isFirstPerson;
    this.playerRig.root.position.set(this.playerPos.x, 0.18, this.playerPos.z);
    this.playerRig.root.rotation.y = this.playerYaw;

    const gait = Math.sin(this.walkDist * 2.4) * (inputX !== 0 || inputZ !== 0 ? 0.45 : 0);
    this.playerRig.leftLeg.rotation.x = gait;
    this.playerRig.rightLeg.rotation.x = -gait;
    this.playerRig.leftArm.rotation.x = -gait * 0.7;

    if (this.playerRig.drone) {
      this.playerRig.drone.position.y = 2.12 + Math.sin(this.elapsed * 3.4) * 0.16;
      this.playerRig.drone.rotation.y = Math.sin(this.elapsed * 1.4) * 0.35;
      this.playerRig.droneRotors?.forEach((r) => {
        r.rotation.y += dt * 28;
      });
    }

    // 2. Vision & 10-Camera Fog-of-War Darkness Shroud
    const visionRadius = this.mode === 'title' ? 42.0 : this.getCurrentVisionRadius();
    const camSources = this.getActiveCameraVisionSources();

    (this.fovShroudMat.uniforms.uPlayerPos.value as THREE.Vector2).set(
      this.playerPos.x,
      this.playerPos.z,
    );
    this.fovShroudMat.uniforms.uPlayerRad.value = THREE.MathUtils.damp(
      this.fovShroudMat.uniforms.uPlayerRad.value as number,
      visionRadius,
      6,
      dt,
    );
    this.fovShroudMat.uniforms.uDarkOpacity.value = this.mode === 'title' ? 0.32 : 0.85;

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

    // 3. Update Hackable Entities (FOV Culling + Turret Reactivity + Cars + NPCs)
    const reaction = computeWorldReaction(this.profile.hatRank, this.securityHeat);
    const playerVision: VisionSource = {
      x: this.playerPos.x,
      z: this.playerPos.z,
      radius: visionRadius,
    };

    for (const v of this.entityVisuals.values()) {
      const e = v.entity;
      const inVision =
        this.mode === 'title' || isPointInVision(e.x, e.z, playerVision, camSources);
      const cameraHint =
        e.kind === 'camera' &&
        Math.hypot(e.x - this.playerPos.x, e.z - this.playerPos.z) <= visionRadius + 7.5;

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
        if (this.mode === 'playing' && isHostile && distP < 13 && e.visibleInFov) {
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

      if (e.kind === 'car') {
        if (v.carSpeed && v.carSpeed > 0.05) {
          const dx = Math.sin(e.facing) * v.carSpeed * dt;
          const dz = Math.cos(e.facing) * v.carSpeed * dt;
          if (!this.collidesBuilding(e.x + dx, e.z + dz)) {
            e.x += dx;
            e.z += dz;
            v.root.position.set(e.x, 0.02, e.z);
          }
          v.carSpeed *= Math.exp(-1.1 * dt);
        }
        if (v.carAlarmTimer && v.carAlarmTimer > 0 && v.carHeadlightMat) {
          v.carAlarmTimer = Math.max(0, v.carAlarmTimer - dt);
          const blink = Math.floor(this.elapsed * 12) % 2 === 0;
          v.carHeadlightMat.emissive.setHex(blink ? 0xf43f5e : 0x7dd3fc);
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

    // 4. Online MMO Players (Real Firestore Interpolation + Showcase Ambient Walk)
    for (const m of this.mmoAvatars.values()) {
      const currX = m.rig.root.position.x;
      const currZ = m.rig.root.position.z;
      const inVis =
        this.mode === 'title' || isPointInVision(currX, currZ, playerVision, camSources);
      m.rig.root.visible = inVis;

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

    // 5. Golden Raid Beacon & Expanding Pulse Waves
    this.raidBeacon.outerRing.rotation.z = this.elapsed * 0.9;
    this.raidBeacon.marker.rotation.y = this.elapsed * 1.6;
    this.raidBeacon.marker.position.y = 4.3 + Math.sin(this.elapsed * 2.5) * 0.32;

    if (this.scanWaveMesh.visible) {
      this.scanWaveScale += dt * 26;
      this.scanWaveMesh.scale.setScalar(this.scanWaveScale);
      const mat = this.scanWaveMesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, 0.75 * (1 - this.scanWaveScale / 28));
      if (this.scanWaveScale >= 28) this.scanWaveMesh.visible = false;
    }

    if (this.empWaveMesh.visible) {
      this.empWaveScale += dt * 30;
      this.empWaveMesh.scale.setScalar(this.empWaveScale);
      const mat = this.empWaveMesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, 0.85 * (1 - this.empWaveScale / 20));
      if (this.empWaveScale >= 20) this.empWaveMesh.visible = false;
    }

    // 6. Multi-Mode Camera Choreography (Title / Hacked CCTV / Tactical / 3rd Person / 1st Person!)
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
      const bob = Math.abs(Math.sin(this.walkDist * 2.4)) * (inputX !== 0 || inputZ !== 0 ? 0.07 : 0);
      _camGoal.set(this.playerPos.x + sx * 0.4, 1.88 + bob + sy * 0.4, this.playerPos.z);
      _lookGoal.set(
        this.playerPos.x + Math.sin(this.lookYaw) * Math.cos(this.lookPitch) * 14,
        1.88 + Math.sin(this.lookPitch) * 14,
        this.playerPos.z + Math.cos(this.lookYaw) * Math.cos(this.lookPitch) * 14,
      );
    } else if (this.cameraMode === 'third_person') {
      const dist = 6.2;
      const height = 2.8 + Math.sin(this.lookPitch) * 2.6;
      _camGoal.set(
        this.playerPos.x - Math.sin(this.lookYaw) * dist + sx,
        height + sy,
        this.playerPos.z - Math.cos(this.lookYaw) * dist,
      );
      _lookGoal.set(
        this.playerPos.x + Math.sin(this.lookYaw) * 5.0,
        1.7,
        this.playerPos.z + Math.cos(this.lookYaw) * 5.0,
      );
    } else {
      // Tactical elevated overview
      _camGoal.set(this.playerPos.x + sx, 13.8 + sy, this.playerPos.z + 15.6);
      _lookGoal.set(this.playerPos.x, 1.5, this.playerPos.z - 5.2);
    }

    const dampK =
      this.cameraMode === 'first_person' && this.mode === 'playing' && !this.activeCameraId
        ? 1 - Math.exp(-22 * dt)
        : 1 - Math.exp(-6.0 * dt);
    this.camera.position.lerp(_camGoal, dampK);
    _lookCurr.lerp(_lookGoal, dampK);
    this.camera.lookAt(_lookCurr);

    // 7. Throttled HUD & Projected Labels Sync (~10Hz)
    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.1) {
      this.hudSyncAccum = 0;
      this.emitHudAndLabels(visionRadius);
    }

    // 8. Real-time Online Position Broadcast (every 2.2s when moving > 1.4m)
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

  private updateRoomSimulation(dt: number) {
    const r = 9.2;
    _camGoal.set(
      Math.sin(this.roomOrbitAngle) * r * Math.cos(this.roomOrbitPitch),
      2.2 + Math.sin(this.roomOrbitPitch) * 5.2,
      Math.cos(this.roomOrbitAngle) * r * Math.cos(this.roomOrbitPitch) + 0.5,
    );
    _lookGoal.set(0, 1.35, -1.2);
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

  private emitHudAndLabels(visionRadius: number) {
    const nearest = this.getSelectedOrNearestVisibleTarget();
    const selected = this.hackables.find((h) => h.id === this.selectedTargetId) ?? null;
    const linkedCams = this.hackables.filter((h) => h.kind === 'camera' && h.hacked);
    const totalCams = this.hackables.filter((h) => h.kind === 'camera').length;
    const activeCam = linkedCams.find((c) => c.id === this.activeCameraId) ?? null;

    this.callbacks.onHudUpdate({
      hp: Math.round(this.hp),
      maxHp: Math.round(this.maxHp),
      ram: Math.round(this.ram),
      maxRam: Math.round(this.maxRam),
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerHeading: this.cameraMode === 'first_person' ? this.lookYaw : this.playerYaw,
      visionRadius: Math.round(visionRadius),
      linkedCameras: linkedCams.length,
      totalCameras: totalCams,
      activeCameraId: activeCam?.id ?? null,
      activeCameraLabel: activeCam?.label ?? null,
      cameraMode: this.cameraMode,
      districtName: getDistrictName(this.playerPos.x, this.playerPos.z),
      droneScanRemaining: Number(this.droneScanTimer.toFixed(1)),
      sprintActive: this.sprintTimer > 0,
      securityHeat: Math.round(this.securityHeat),
      nearestTarget: nearest ? { ...nearest } : null,
      selectedTarget: selected ? { ...selected } : null,
      visibleEntities: this.hackables.filter((h) => h.visibleInFov).map((h) => ({ ...h })),
      raidBeaconDist: Math.round(
        Math.hypot(this.playerPos.x - RAID_BEACON_POS.x, this.playerPos.z - RAID_BEACON_POS.z),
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

    // Hide self nameplate in First-Person mode!
    if (this.cameraMode !== 'first_person' || this.activeCameraId) {
      const pScreen = project(this.playerPos.x, 2.58, this.playerPos.z);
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

    // Raid Event Beacon Label (when within 68m)
    if (
      Math.hypot(this.playerPos.x - RAID_BEACON_POS.x, this.playerPos.z - RAID_BEACON_POS.z) < 68
    ) {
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

    // Visible Online MMO Hackers Nameplates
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

    // Visible Hackable Devices Markers (top 6 closest)
    const sortedVis = this.hackables
      .filter((ent) => ent.visibleInFov)
      .sort(
        (a, b) =>
          Math.hypot(a.x - this.playerPos.x, a.z - this.playerPos.z) -
          Math.hypot(b.x - this.playerPos.x, b.z - this.playerPos.z),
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
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.textures.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
