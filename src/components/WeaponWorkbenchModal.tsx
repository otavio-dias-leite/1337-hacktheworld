import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Check,
  Crosshair,
  Layers,
  Lock,
  RotateCcw,
  Volume2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import type {
  MagazineModId,
  MuzzleModId,
  OpticModId,
  StockModId,
  UnderbarrelModId,
  WeaponArsenalState,
  WeaponAttachments,
  WeaponFinishId,
  WeaponId,
} from '../game/types';
import {
  computeWeaponStats,
  FINISH_MODS,
  getWeaponDefinition,
  MAGAZINE_MODS,
  MUZZLE_MODS,
  OPTIC_MODS,
  STOCK_MODS,
  UNDERBARREL_MODS,
  WEAPON_CATALOG,
} from '../game/weapons';
import { buildModularVoxelWeapon, type ModularWeaponRig } from '../game/weaponModels';
import { soundEngine } from '../game/sound';

interface WeaponWorkbenchModalProps {
  arsenal: WeaponArsenalState;
  credits: number;
  onSelectWeapon: (id: WeaponId) => void;
  onUnlockWeapon: (id: WeaponId, price: number) => void;
  onUpdateAttachment: <K extends keyof WeaponAttachments>(
    weaponId: WeaponId,
    slot: K,
    value: WeaponAttachments[K],
    price: number,
  ) => void;
  onStripAllAttachments: (weaponId: WeaponId) => void;
  onClose: () => void;
}

type SlotTab = 'muzzle' | 'optic' | 'magazine' | 'underbarrel' | 'stock' | 'finish';

const SLOT_TABS: Array<{ id: SlotTab; label: string }> = [
  { id: 'muzzle', label: 'Boca / Silenciador' },
  { id: 'optic', label: 'Mira' },
  { id: 'magazine', label: 'Carregador' },
  { id: 'underbarrel', label: 'Trilho' },
  { id: 'stock', label: 'Coronha' },
  { id: 'finish', label: 'Pintura' },
];

export const WeaponWorkbenchModal: React.FC<WeaponWorkbenchModalProps> = ({
  arsenal,
  credits,
  onSelectWeapon,
  onUnlockWeapon,
  onUpdateAttachment,
  onStripAllAttachments,
  onClose,
}) => {
  const [selectedWeaponId, setSelectedWeaponId] = useState<WeaponId>(arsenal.equippedWeaponId);
  const [activeSlot, setActiveSlot] = useState<SlotTab>('muzzle');
  const [disassembled, setDisassembled] = useState(false);

  const previewRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<ModularWeaponRig | null>(null);
  const disassembledTargetRef = useRef(0);
  const yawRef = useRef(0.58);
  const pitchRef = useRef(0.18);

  const weaponDef = useMemo(() => getWeaponDefinition(selectedWeaponId), [selectedWeaponId]);
  const weaponCfg = arsenal.configs[selectedWeaponId];
  const stats = useMemo(
    () => computeWeaponStats(selectedWeaponId, weaponCfg),
    [selectedWeaponId, weaponCfg],
  );
  const isWeaponUnlocked = arsenal.unlockedWeapons.includes(selectedWeaponId);

  useEffect(() => {
    disassembledTargetRef.current = disassembled ? 1 : 0;
  }, [disassembled]);

  // Dedicated lightweight 3D Voxel Weapon Preview Canvas inside the Workbench!
  useEffect(() => {
    const mount = previewRef.current;
    if (!mount) return;

    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 0.72));
    renderer.setSize(mount.clientWidth || 440, mount.clientHeight || 260);
    renderer.setClearColor(0x132238, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.32;
    renderer.domElement.style.imageRendering = 'pixelated';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      36,
      (mount.clientWidth || 440) / Math.max(1, mount.clientHeight || 260),
      0.1,
      40,
    );
    camera.position.set(0, 0.34, 2.42);
    camera.lookAt(0, 0.02, 0);

    scene.add(new THREE.HemisphereLight(0xe2f1ff, 0x3b4d66, 2.2));
    const key = new THREE.DirectionalLight(0xffffff, 2.6);
    key.position.set(2.4, 3.8, 4.2);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x38bdf8, 1.8);
    rim.position.set(-3.2, 2.2, -2.5);
    scene.add(rim);
    const fill = new THREE.DirectionalLight(0xfde68a, 0.9);
    fill.position.set(0.6, -1.6, 3.0);
    scene.add(fill);

    // Workbench holographic calibration grid below the weapon
    const grid = new THREE.GridHelper(3.4, 14, 0x38bdf8, 0x264468);
    grid.position.y = -0.52;
    scene.add(grid);

    const pivot = new THREE.Group();
    scene.add(pivot);

    const buildCurrentMesh = () => {
      while (pivot.children.length > 0) pivot.remove(pivot.children[0]);
      const built = buildModularVoxelWeapon(selectedWeaponId, weaponCfg, 1.45);
      built.root.position.set(0, 0.02, -0.18);
      built.setDisassembled(disassembledTargetRef.current);
      pivot.add(built.root);
      rigRef.current = built;
    };
    buildCurrentMesh();

    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      yawRef.current += (e.clientX - lastX) * 0.012;
      pitchRef.current = Math.max(-0.55, Math.min(0.65, pitchRef.current + (e.clientY - lastY) * 0.008));
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onUp = () => {
      dragging = false;
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let disposed = false;
    let currentExplode = disassembledTargetRef.current;
    let frameId = 0;
    let lastT = performance.now();

    const loop = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      if (!dragging) {
        yawRef.current += dt * 0.35;
      }
      pivot.rotation.y = yawRef.current;
      pivot.rotation.x = pitchRef.current;

      currentExplode += (disassembledTargetRef.current - currentExplode) * Math.min(1, dt * 8);
      rigRef.current?.setDisassembled(currentExplode);

      renderer.render(scene, camera);
      frameId = window.setTimeout(loop, 32);
    };
    loop();

    const ro = new ResizeObserver(() => {
      const w = mount.clientWidth || 440;
      const h = Math.max(1, mount.clientHeight || 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(mount);

    return () => {
      disposed = true;
      window.clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.dispose();
    };
  }, [selectedWeaponId, weaponCfg]);

  const isModUnlocked = (slot: SlotTab, modId: string, price: number) => {
    if (price === 0) return true;
    return arsenal.unlockedMods.includes(`${slot}:${modId}`);
  };

  const handlePickMod = (slot: SlotTab, modId: string, price: number) => {
    if (!isWeaponUnlocked) return;
    const unlocked = isModUnlocked(slot, modId, price);
    if (!unlocked && credits < price) return;
    onUpdateAttachment(
      selectedWeaponId,
      slot,
      modId as WeaponAttachments[typeof slot],
      unlocked ? 0 : price,
    );
    soundEngine.workbenchSnap();
  };

  const statRows = [
    { label: 'DANO', value: stats.damage * stats.pellets, max: 90, color: '#f59e0b' },
    { label: 'POTÊNCIA PEM', value: stats.empPower, max: 100, color: '#38bdf8' },
    { label: 'PRECISÃO', value: stats.accuracy, max: 100, color: '#34d399' },
    { label: 'SILÊNCIO', value: stats.stealth, max: 100, color: '#a855f7' },
    { label: 'CADÊNCIA', value: Math.round(stats.fireRate * 10), max: 110, color: '#fb7185' },
  ];

  const renderModList = () => {
    if (activeSlot === 'finish') {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {FINISH_MODS.map((f) => {
            const active = weaponCfg.finish === f.id;
            const unlocked = isModUnlocked('finish', f.id, f.price);
            const canBuy = unlocked || credits >= f.price;
            return (
              <button
                key={f.id}
                type="button"
                disabled={!isWeaponUnlocked || !canBuy}
                onClick={() => handlePickMod('finish', f.id, f.price)}
                className={`p-2.5 text-left border-2 rounded-sm transition-colors cursor-pointer disabled:opacity-45 ${
                  active
                    ? 'bg-sky-500/20 border-sky-400 text-white'
                    : 'bg-slate-900/90 border-slate-700 hover:border-slate-500 text-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-bold">
                    <span
                      className="w-3.5 h-3.5 border border-white/40 inline-block"
                      style={{ backgroundColor: `#${f.bodyHex.toString(16).padStart(6, '0')}` }}
                    />
                    {f.name}
                  </span>
                  <span className="text-[11px] font-mono-tech text-amber-300">
                    {active ? 'ATIVO' : unlocked ? 'USAR' : `${f.price} CR`}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      );
    }

    const listMap: Record<
      Exclude<SlotTab, 'finish'>,
      Array<{ id: string; name: string; price: number; summary: string }>
    > = {
      muzzle: MUZZLE_MODS,
      optic: OPTIC_MODS,
      magazine: MAGAZINE_MODS,
      underbarrel: UNDERBARREL_MODS,
      stock: STOCK_MODS,
    };

    const list = listMap[activeSlot];
    const currentVal = weaponCfg[activeSlot] as
      | MuzzleModId
      | OpticModId
      | MagazineModId
      | UnderbarrelModId
      | StockModId
      | WeaponFinishId;

    return (
      <div className="space-y-2">
        {list.map((m) => {
          const active = currentVal === m.id;
          const unlocked = isModUnlocked(activeSlot, m.id, m.price);
          const canBuy = unlocked || credits >= m.price;
          return (
            <button
              key={m.id}
              type="button"
              disabled={!isWeaponUnlocked || !canBuy}
              onClick={() => handlePickMod(activeSlot, m.id, m.price)}
              className={`w-full p-2.5 text-left border-2 rounded-sm transition-colors cursor-pointer disabled:opacity-45 ${
                active
                  ? 'bg-sky-500/20 border-sky-400 text-white'
                  : 'bg-slate-900/90 border-slate-700 hover:border-slate-500 text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold">{m.name}</span>
                <span
                  className={`text-[11px] font-mono-tech font-bold ${
                    active
                      ? 'text-emerald-300'
                      : unlocked
                        ? 'text-sky-300'
                        : 'text-amber-300'
                  }`}
                >
                  {active ? 'MONTADO' : unlocked ? 'INSTALAR' : `${m.price} CR`}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">{m.summary}</div>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Estação de Customização de Armas"
    >
      <div className="w-full max-w-5xl max-h-[92vh] hud-surface border-sky-400/60 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b-2 border-slate-800 bg-slate-950/85">
          <div className="flex items-center gap-2.5 min-w-0">
            <Wrench className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display font-bold text-sm sm:text-base text-slate-50 truncate">
                ESTAÇÃO DE ARMAS 1337 · BANCADA MODULAR
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Monte, desmonte, instale silenciador, miras, carregadores e módulos PEM em tempo real.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs sm:text-sm font-mono-tech font-bold text-amber-400">
              {credits.toLocaleString('pt-BR')} CR
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar bancada de armas"
              className="w-9 h-9 border-2 border-slate-700 bg-slate-900 hover:border-sky-400 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body: 3 columns on desktop */}
        <div className="flex-1 overflow-y-auto slim-scroll p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LEFT: Weapon Arsenal List */}
          <div className="lg:col-span-3 space-y-2">
            <div className="text-[11px] font-display text-sky-400">ARSENAL DISPONÍVEL</div>
            {WEAPON_CATALOG.map((w) => {
              const unlocked = arsenal.unlockedWeapons.includes(w.id);
              const equipped = arsenal.equippedWeaponId === w.id;
              const selected = selectedWeaponId === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    setSelectedWeaponId(w.id);
                    if (unlocked) onSelectWeapon(w.id);
                    soundEngine.uiClick();
                  }}
                  className={`w-full p-2.5 text-left border-2 rounded-sm transition-colors cursor-pointer ${
                    selected
                      ? 'bg-sky-500/20 border-sky-400'
                      : 'bg-slate-900/80 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-slate-100 truncate">{w.name}</span>
                    {equipped ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : !unlocked ? (
                      <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    ) : null}
                  </div>
                  <div className="flex items-center justify-between text-[10px] mt-0.5">
                    <span style={{ color: w.accentColor }} className="font-bold">
                      {w.category}
                    </span>
                    <span className="text-slate-400 font-mono-tech">
                      {equipped ? 'EQUIPADA' : unlocked ? 'LIBERADA' : `${w.price} CR`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* CENTER: Live 3D Voxel Weapon Preview + Assembly Controls + Stats */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="relative border-2 border-slate-700 bg-[#132238] rounded-sm overflow-hidden">
              <div
                ref={previewRef}
                data-testid="workbench-3d-canvas"
                className="w-full h-[220px] sm:h-[250px] cursor-grab active:cursor-grabbing"
              />
              <div className="absolute top-2 left-2 px-2 py-1 bg-slate-950/85 border border-slate-700 text-[10px] text-sky-300 font-mono-tech">
                ARRASTE PARA GIRAR 360° · {disassembled ? 'VISTA DESMONTADA' : 'ARMA MONTADA'}
              </div>
              <div className="absolute top-2 right-2 flex items-center gap-1.5">
                {stats.isSilenced && (
                  <span className="px-1.5 py-0.5 bg-purple-950/90 border border-purple-400 text-[10px] text-purple-200 font-bold">
                    SILENCIADA
                  </span>
                )}
                {stats.isEmp && (
                  <span className="px-1.5 py-0.5 bg-cyan-950/90 border border-cyan-400 text-[10px] text-cyan-200 font-bold inline-flex items-center gap-0.5">
                    <Zap className="w-3 h-3" /> PEM
                  </span>
                )}
              </div>
            </div>

            {/* Assemble / Disassemble / Test Fire Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDisassembled((v) => !v);
                  soundEngine.workbenchSnap();
                }}
                className={`flex-1 pixel-btn px-3 py-2 text-xs font-display font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  disassembled
                    ? 'bg-amber-400 border-amber-200 text-slate-950'
                    : 'bg-sky-500 border-sky-300 text-slate-950'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                {disassembled ? 'Montar Arma' : 'Desmontar (3D)'}
              </button>

              <button
                type="button"
                disabled={!isWeaponUnlocked}
                onClick={() => {
                  onStripAllAttachments(selectedWeaponId);
                  soundEngine.workbenchSnap();
                }}
                className="pixel-btn px-3 py-2 text-xs font-bold bg-slate-800 border-slate-600 hover:border-rose-400 text-slate-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Remover Peças
              </button>

              <button
                type="button"
                onClick={() =>
                  soundEngine.weaponFire({
                    weaponId: selectedWeaponId,
                    silenced: stats.isSilenced,
                    isEmp: stats.isEmp,
                    isHeavy: selectedWeaponId === 'shotgun_breach' || selectedWeaponId === 'rifle_pulse',
                  })
                }
                className="pixel-btn px-3 py-2 text-xs font-bold bg-slate-800 border-slate-600 hover:border-sky-400 text-sky-300 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Som
              </button>
            </div>

            {/* Unlock / Equip CTA if locked */}
            {!isWeaponUnlocked ? (
              <button
                type="button"
                disabled={credits < weaponDef.price}
                onClick={() => {
                  onUnlockWeapon(selectedWeaponId, weaponDef.price);
                  soundEngine.purchaseItem();
                }}
                className="w-full pixel-btn py-2.5 bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 border-amber-200 text-slate-950 font-display font-bold text-xs cursor-pointer"
              >
                COMPRAR {weaponDef.name.toUpperCase()} ({weaponDef.price} CR)
              </button>
            ) : (
              <div className="p-3 bg-slate-950/75 border-2 border-slate-800 rounded-sm space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-bold">{weaponDef.name}</span>
                  <span className="text-sky-300 font-mono-tech">
                    MUNIÇÃO: {stats.magSize} · ALCANCE: {stats.range}m
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">{weaponDef.description}</p>
                <div className="space-y-1.5 pt-1">
                  {statRows.map((row) => (
                    <div key={row.label} className="flex items-center gap-2 text-[10px]">
                      <span className="w-24 text-slate-400 font-mono-tech">{row.label}</span>
                      <div className="flex-1 h-2.5 bg-slate-900 border border-slate-700 overflow-hidden">
                        <div
                          className="h-full transition-all duration-200"
                          style={{
                            width: `${Math.min(100, Math.round((row.value / row.max) * 100))}%`,
                            backgroundColor: row.color,
                          }}
                        />
                      </div>
                      <span className="w-8 text-right font-mono-tech text-slate-200">
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: Modular Attachment Slots */}
          <div className="lg:col-span-4 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-display text-sky-400">PEÇAS &amp; ACESSÓRIOS</span>
              <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                <Crosshair className="w-3 h-3 text-sky-400" />
                MODULAR
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-1.5">
              {SLOT_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveSlot(t.id)}
                  className={`px-2 py-1.5 text-[11px] font-bold border-2 rounded-sm cursor-pointer transition-colors ${
                    activeSlot === t.id
                      ? 'bg-sky-500 border-sky-300 text-slate-950'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto slim-scroll max-h-[300px] pr-0.5">
              {renderModList()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
