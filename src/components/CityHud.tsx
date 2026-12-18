import React, { useState } from 'react';
import {
  ArrowUp,
  Camera,
  Car,
  Crosshair,
  Eye,
  Gamepad2,
  Globe,
  HeartPulse,
  Home,
  LogIn,
  MessageSquare,
  Music,
  Pause,
  Plane,
  Radar,
  RefreshCw,
  Send,
  Terminal,
  Users,
  Video,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  CameraMode,
  ChatEntry,
  HudSnapshot,
  OnlineMission,
  PlayerProfile,
} from '../game/types';
import type { ProjectedLabel } from '../game/GameEngine';
import { computeLevelFromXp, computeWorldReaction, HAT_META } from '../game/rules';
import { TacticalMinimap } from './TacticalMinimap';

interface CityHudProps {
  profile: PlayerProfile;
  user: User | null;
  hud: HudSnapshot;
  labels: ProjectedLabel[];
  partyMembers: PlayerProfile[];
  realOnlineCount: number;
  activeMission: OnlineMission | null;
  chatMessages: ChatEntry[];
  soundEnabled: boolean;
  musicEnabled: boolean;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onPause: () => void;
  onSprint: () => void;
  onDroneScan: () => void;
  onEmpPulse: () => void;
  onPatchKit: () => void;
  onHackNearest: () => void;
  onClickLabelEntity: (id: string) => void;
  onCycleCamera: () => void;
  onCycleCameraMode: () => void;
  onExitCameraFeed: () => void;
  onToggleVehicle: () => void;
  onToggleDrone: () => void;
  onToggleRcCar: () => void;
  onFireWeapon: () => void;
  onReloadWeapon: () => void;
  onJumpOrClimb: () => void;
  onOpenWorkbench: () => void;
  onOpenMyRoom: () => void;
  onVisitPlayerRoom: (player: PlayerProfile) => void;
  onOpenMissions: () => void;
  onGoogleLogin: () => void;
  onSendChat: (channel: 'all' | 'events' | 'squad', text: string) => void;
}

const CAMERA_MODE_LABEL: Record<CameraMode, string> = {
  tactical: 'Tática',
  third_person: '3ª Pessoa',
  first_person: '1ª Pessoa',
};

export const CityHud: React.FC<CityHudProps> = ({
  profile,
  user,
  hud,
  labels,
  partyMembers,
  realOnlineCount,
  activeMission,
  chatMessages,
  soundEnabled,
  musicEnabled,
  onToggleSound,
  onToggleMusic,
  onPause,
  onSprint,
  onDroneScan,
  onEmpPulse,
  onPatchKit,
  onHackNearest,
  onClickLabelEntity,
  onCycleCamera,
  onCycleCameraMode,
  onExitCameraFeed,
  onToggleVehicle,
  onToggleDrone,
  onToggleRcCar,
  onFireWeapon,
  onReloadWeapon,
  onJumpOrClimb,
  onOpenWorkbench,
  onOpenMyRoom,
  onVisitPlayerRoom,
  onOpenMissions,
  onGoogleLogin,
  onSendChat,
}) => {
  const [chatChannel, setChatChannel] = useState<'all' | 'events' | 'squad'>('all');
  const [chatText, setChatText] = useState('');
  const [showMobileChat, setShowMobileChat] = useState(false);

  const hat = HAT_META[profile.hatRank];
  const levelInfo = computeLevelFromXp(profile.xp);
  const reaction = computeWorldReaction(profile.hatRank, hud.securityHeat);

  const filteredChat = chatMessages
    .filter((m) => chatChannel === 'all' || m.channel === chatChannel)
    .slice(-5);

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    onSendChat(chatChannel, chatText.trim());
    setChatText('');
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* First-Person 32-Bit Pixel Crosshair */}
      {hud.cameraMode === 'first_person' && !hud.activeCameraId && (
        <div className="fixed inset-0 pointer-events-none flex items-center justify-center">
          <div className="relative w-8 h-8">
            <span className="absolute top-1/2 left-0 w-2.5 h-0.5 bg-sky-400/90 -translate-y-1/2" />
            <span className="absolute top-1/2 right-0 w-2.5 h-0.5 bg-sky-400/90 -translate-y-1/2" />
            <span className="absolute left-1/2 top-0 w-0.5 h-2.5 bg-sky-400/90 -translate-x-1/2" />
            <span className="absolute left-1/2 bottom-0 w-0.5 h-2.5 bg-sky-400/90 -translate-x-1/2" />
            <span className="absolute left-1/2 top-1/2 w-1.5 h-1.5 bg-amber-300 -translate-x-1/2 -translate-y-1/2" />
          </div>
        </div>
      )}

      {/* 1. Projected 3D Floating Nameplates & Target Prompts */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        {labels.map((lbl) => {
          if (lbl.kind === 'player' || lbl.kind === 'mmo_player') {
            const lHat = HAT_META[lbl.hatRank ?? 'green'];
            return (
              <div
                key={lbl.id}
                className="absolute -translate-x-1/2 -translate-y-full text-center pointer-events-none"
                style={{ left: lbl.x, top: lbl.y }}
              >
                <div className="text-[11px] font-display font-bold text-white hud-text-shadow whitespace-nowrap">
                  {lbl.isRealOnline ? '● ' : ''}
                  {lbl.title}
                </div>
                <div
                  className="text-[10px] font-mono-tech font-bold hud-text-shadow whitespace-nowrap"
                  style={{ color: lHat.color }}
                >
                  &lt;{lHat.shortTag}&gt;
                </div>
              </div>
            );
          }

          if (lbl.kind === 'room_door') {
            return (
              <button
                key={lbl.id}
                type="button"
                onClick={onOpenMyRoom}
                className="absolute -translate-x-1/2 -translate-y-full pointer-events-auto cursor-pointer"
                style={{ left: `clamp(124px, ${lbl.x}px, calc(100vw - 124px))`, top: lbl.y }}
              >
                <div className="px-2.5 py-1 bg-slate-950/95 border-2 border-sky-400 text-sky-200 font-display font-bold text-[10px] shadow-lg whitespace-nowrap hover:bg-sky-400 hover:text-slate-950 transition-colors">
                  {lbl.title}
                </div>
              </button>
            );
          }

          if (lbl.kind === 'raid') {
            return (
              <button
                key={lbl.id}
                type="button"
                onClick={onOpenMissions}
                className="absolute -translate-x-1/2 -translate-y-full pointer-events-auto cursor-pointer group"
                style={{ left: `clamp(108px, ${lbl.x}px, calc(100vw - 108px))`, top: lbl.y }}
              >
                <div className="px-2.5 py-1 bg-slate-950/92 border-2 border-amber-400 text-amber-300 font-display font-bold text-[10px] tracking-wide shadow-lg whitespace-nowrap group-hover:bg-amber-400 group-hover:text-slate-950 transition-colors">
                  ! {lbl.title}
                </div>
              </button>
            );
          }

          const isHacked = lbl.hackState && lbl.hackState !== 'normal';
          return (
            <button
              key={lbl.id}
              type="button"
              onClick={() => onClickLabelEntity(lbl.id)}
              className={`absolute -translate-x-1/2 -translate-y-full pointer-events-auto cursor-pointer px-2 py-0.5 text-[10px] font-mono-tech border transition-transform hover:scale-105 whitespace-nowrap ${
                lbl.isNearest
                  ? 'bg-slate-950/95 border-amber-400 text-amber-200 shadow-lg'
                  : isHacked
                    ? 'bg-slate-950/85 border-cyan-400/70 text-cyan-300'
                    : 'bg-slate-950/85 border-slate-500/70 text-slate-200'
              }`}
              style={{ left: `clamp(88px, ${lbl.x}px, calc(100vw - 88px))`, top: lbl.y }}
            >
              <span className="font-bold">
                {lbl.isNearest ? '[E] ' : ''}
                {lbl.title}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active CCTV Feed / Driving / Drone / RC Status Banner */}
      {hud.activeCameraId && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-4 py-2 bg-cyan-950/95 border-2 border-cyan-400 text-cyan-100 text-xs font-mono-tech pointer-events-auto shadow-xl">
          <Camera className="w-4 h-4 text-cyan-300 shrink-0" />
          <span className="font-bold whitespace-nowrap">
            FEED: {hud.activeCameraLabel}
          </span>
          <button
            type="button"
            onClick={onCycleCamera}
            className="px-2.5 py-1 bg-cyan-500/25 hover:bg-cyan-500/40 text-cyan-100 cursor-pointer whitespace-nowrap"
          >
            Próxima [C]
          </button>
          <button
            type="button"
            onClick={onExitCameraFeed}
            className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-slate-200 cursor-pointer whitespace-nowrap"
          >
            Sair
          </button>
        </div>
      )}

      {!hud.activeCameraId && hud.controlMode !== 'on_foot' && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 px-3.5 py-1.5 hud-surface border-amber-400/80 text-xs font-mono-tech pointer-events-auto shadow-xl">
          {hud.controlMode === 'driving_car' && (
            <>
              <Car className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="font-display font-bold text-amber-200 whitespace-nowrap">
                {hud.drivingCarLabel}
              </span>
              <span className="text-sky-300 font-bold whitespace-nowrap">
                {hud.vehicleSpeedKmh} KM/H
              </span>
              <span className="hidden md:inline text-slate-400">
                WASD Dirigir · Space Drift · Shift Turbo
              </span>
            </>
          )}
          {hud.controlMode === 'flying_drone' && (
            <>
              <Plane className="w-4 h-4 text-cyan-300 shrink-0" />
              <span className="font-display font-bold text-cyan-200 whitespace-nowrap">
                QUAD-DRONE · ALT {hud.droneAltitude}m
              </span>
              <span className="hidden md:inline text-slate-400">
                WASD Voar · Space ↑ · Shift ↓ · E Hackear
              </span>
            </>
          )}
          {hud.controlMode === 'rc_car' && (
            <>
              <Gamepad2 className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="font-display font-bold text-amber-200 whitespace-nowrap">
                CARRINHO RC JUMPER
              </span>
              <span className="hidden md:inline text-slate-400">
                WASD Dirigir · Space Pular · E Hackear
              </span>
            </>
          )}
          <button
            type="button"
            onClick={onToggleVehicle}
            className="px-2.5 py-1 bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/70 text-rose-100 font-bold cursor-pointer whitespace-nowrap"
          >
            Sair [F]
          </button>
        </div>
      )}

      {/* Contextual Drive Prompt when near a parked car on foot */}
      {hud.controlMode === 'on_foot' && hud.nearestDrivableCar && !hud.activeCameraId && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
          <button
            type="button"
            onClick={onToggleVehicle}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 pixel-btn bg-amber-400 hover:bg-amber-300 border-amber-200 text-slate-950 font-display font-bold text-xs shadow-xl cursor-pointer whitespace-nowrap"
          >
            <Car className="w-4 h-4" />
            [F] Dirigir {hud.nearestDrivableCar.label}
          </button>
        </div>
      )}

      {/* 2. TOP-LEFT: Player Portrait, Level, Hat Rank, HP & RAM Bars */}
      <div className="fixed top-3 left-3 sm:top-4 sm:left-4 flex items-start gap-2 sm:gap-2.5 px-2 py-1.5 sm:px-2.5 sm:py-2 hud-surface pointer-events-auto">
        <div className="relative w-10 h-10 sm:w-13 sm:h-13 border-2 border-sky-400/80 bg-slate-900 flex items-center justify-center shrink-0">
          <svg viewBox="0 0 40 40" className="w-7 h-7 sm:w-8 sm:h-8" aria-hidden="true">
            <rect x="13" y="8" width="14" height="12" fill="#e5b795" />
            <rect x="12" y="6" width="16" height="5" fill="#1e293b" />
            <rect x="14" y="12" width="12" height="3.5" fill="#0f172a" stroke={hat.color} strokeWidth="1" />
            <rect x="10" y="21" width="20" height="13" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.2" />
          </svg>
          <span className="absolute -bottom-1 -left-1 w-5 h-5 bg-slate-950 border border-sky-400 text-white font-mono-tech font-bold text-[10px] flex items-center justify-center">
            {levelInfo.level}
          </span>
        </div>

        <div className="space-y-1 min-w-[140px] sm:min-w-[215px]">
          <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs hud-text-shadow">
            <span className="font-display font-bold text-slate-50 truncate max-w-[82px] sm:max-w-[125px]">
              {profile.handle}
            </span>
            <span
              className="font-mono-tech font-bold text-[10px] sm:text-[11px] whitespace-nowrap"
              style={{ color: hat.color }}
            >
              {hat.label}
            </span>
          </div>

          <div className="relative h-4 bg-slate-950 border border-slate-700 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-200"
              style={{ width: `${Math.max(0, (hud.hp / hud.maxHp) * 100)}%` }}
            />
            <div className="absolute inset-0 flex items-center justify-between px-1.5 text-[10px] font-mono-tech font-bold text-white hud-text-shadow">
              <span>HP</span>
              <span>
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
          </div>

          <div className="relative h-3.5 bg-slate-950 border border-slate-700 overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-all duration-200"
              style={{ width: `${Math.max(0, (hud.ram / hud.maxRam) * 100)}%` }}
            />
            <div className="absolute inset-0 flex items-center justify-between px-1.5 text-[10px] font-mono-tech font-bold text-white hud-text-shadow">
              <span>RAM</span>
              <span>
                {hud.ram}/{hud.maxRam}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono-tech hud-text-shadow">
            <span className="text-amber-300 font-bold">
              {profile.credits.toLocaleString('pt-BR')} CR
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-cyan-300 inline-flex items-center gap-1">
              <Eye className="w-3 h-3" />
              {hud.visionRadius}m · {hud.linkedCameras}/{hud.totalCameras}
            </span>
          </div>
          <div className="hidden sm:block text-[10px] text-slate-300 hud-text-shadow truncate max-w-[245px]">
            {reaction.statusLabel}
          </div>
        </div>
      </div>

      {/* 3. MID-LEFT (Desktop): Equipped Weapon Module + MMO Squad */}
      <div className="hidden lg:flex flex-col gap-2 fixed left-4 top-40 w-56 pointer-events-auto">
        <div className="hud-surface p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-1 text-[10px] font-display font-bold text-slate-200">
            <span className="truncate">{hud.equippedWeaponName}</span>
            <span className="font-mono-tech text-amber-300 shrink-0">
              {hud.reloading ? 'REC...' : `${hud.ammo}/${hud.maxAmmo}`}
            </span>
          </div>
          <div className="flex items-center gap-1 text-[9px] font-mono-tech">
            {hud.weaponSilenced && (
              <span className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-400/50 text-emerald-300">
                SILENCIADA
              </span>
            )}
            {hud.weaponIsEmp && (
              <span className="px-1.5 py-0.5 bg-cyan-500/20 border border-cyan-400/50 text-cyan-300">
                PEM
              </span>
            )}
            {!hud.weaponSilenced && !hud.weaponIsEmp && (
              <span className="px-1.5 py-0.5 bg-amber-500/15 border border-amber-400/40 text-amber-300">
                FOGO
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-1">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onFireWeapon();
              }}
              className="py-1 text-[10px] font-display font-bold bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/60 text-amber-200 cursor-pointer"
              title="Atirar [X / Botão Direito]"
            >
              TIRO [X]
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onReloadWeapon();
              }}
              className="py-1 text-[10px] font-mono-tech font-bold bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer inline-flex items-center justify-center gap-0.5"
              title="Recarregar [R]"
            >
              <RefreshCw className="w-3 h-3" />R
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenWorkbench();
              }}
              className="py-1 text-[10px] font-display font-bold bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/60 text-sky-200 cursor-pointer inline-flex items-center justify-center gap-0.5"
              title="Bancada de Armas 3D [B]"
            >
              <Wrench className="w-3 h-3" />B
            </button>
          </div>
        </div>

        <div className="hud-surface p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-display font-bold text-slate-300 border-b border-slate-800 pb-1">
            <span>{user ? 'MMO LIVE' : 'SQUAD'}</span>
            <span className="font-mono-tech text-emerald-400">
              {user ? `${realOnlineCount + 1} ON` : `${partyMembers.length} ATIVOS`}
            </span>
          </div>
          {partyMembers.slice(0, 3).map((m) => {
            const mHat = HAT_META[m.hatRank];
            return (
              <button
                key={m.uid}
                type="button"
                onClick={() => onVisitPlayerRoom(m)}
                className="w-full text-left flex items-center gap-2 p-1 hover:bg-slate-800/70 transition-colors cursor-pointer"
                title={`Visitar quarto 3D de ${m.handle}`}
              >
                <div
                  className="w-6 h-6 border flex items-center justify-center text-[10px] font-mono-tech font-bold shrink-0 bg-slate-900"
                  style={{ borderColor: mHat.color, color: mHat.color }}
                >
                  {m.level}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-display font-bold text-slate-100 truncate">
                      {!m.isShowcase ? '● ' : ''}
                      {m.handle}
                    </span>
                    <span className="text-[9px] font-mono-tech" style={{ color: mHat.color }}>
                      {mHat.shortTag.split(' ')[0]}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
          {!user && (
            <button
              type="button"
              onClick={onGoogleLogin}
              className="w-full py-1 bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 text-[10px] font-medium cursor-pointer"
            >
              Google p/ MMO Real
            </button>
          )}
        </div>
      </div>

      {/* 4. TOP-RIGHT: District, Camera Mode, 32-Bit Music, SFX, Pause, Radar & Mission */}
      <div className="fixed top-3 right-3 sm:top-4 sm:right-4 flex flex-col items-end gap-2 pointer-events-auto">
        <div className="flex items-center gap-1.5">
          <span className="hidden sm:inline text-[10px] font-display font-bold tracking-wider text-slate-200 hud-text-shadow mr-1">
            {hud.districtName}
          </span>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleCameraMode();
            }}
            aria-label={`Trocar câmera: atual ${CAMERA_MODE_LABEL[hud.cameraMode]}`}
            title="Alternar Câmera [V / Clique do Meio / Scroll Zoom]"
            className="h-8 px-2 sm:px-2.5 hud-surface hover:border-sky-400 text-sky-200 inline-flex items-center gap-1 text-[10px] font-mono-tech font-bold cursor-pointer whitespace-nowrap"
          >
            <Video className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="sm:hidden">
              {hud.cameraMode === 'first_person' ? '1ª' : hud.cameraMode === 'third_person' ? '3ª' : 'T'}
            </span>
            <span className="hidden sm:inline">{CAMERA_MODE_LABEL[hud.cameraMode]}</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMusic();
            }}
            aria-label={musicEnabled ? 'Pausar música 32-bit' : 'Tocar música 32-bit'}
            title="Trilha Sonora 32-bit"
            className={`w-8 h-8 hud-surface flex items-center justify-center cursor-pointer ${
              musicEnabled && soundEnabled ? 'text-amber-300 border-amber-400/60' : 'text-slate-500'
            }`}
          >
            <Music className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleSound();
            }}
            aria-label={soundEnabled ? 'Silenciar áudio' : 'Ativar áudio'}
            className="w-8 h-8 hud-surface hover:border-sky-400 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pausar jogo"
            className="w-8 h-8 hud-surface hover:border-sky-400 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>

        <div className="hidden sm:block">
          <TacticalMinimap
            playerX={hud.playerX}
            playerZ={hud.playerZ}
            playerHeading={hud.playerHeading}
            visionRadius={hud.visionRadius}
            entities={hud.visibleEntities}
            onlinePlayers={partyMembers}
          />
        </div>

        {activeMission && (
          <button
            type="button"
            onClick={onOpenMissions}
            className="hidden sm:block text-left hud-surface px-3 py-2 w-56 hover:border-amber-400/60 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-[10px] font-mono-tech text-amber-400 font-bold">
              <span>[MISSÃO ONLINE]</span>
              <span>
                {activeMission.progressCount}/{activeMission.targetCount}
              </span>
            </div>
            <div className="text-xs font-semibold text-slate-100 truncate mt-0.5">
              {activeMission.title}
            </div>
          </button>
        )}
      </div>

      {/* 5. BOTTOM-LEFT: MMO Sector Chat Panel */}
      <div
        className={`${
          showMobileChat ? 'block' : 'hidden md:block'
        } fixed left-3 bottom-20 md:bottom-4 w-72 sm:w-80 pointer-events-auto`}
      >
        <div className="hud-surface overflow-hidden">
          <div className="flex items-center gap-1 px-2 py-1 border-b border-slate-800 bg-slate-950/60 text-[10px] font-medium">
            {(['all', 'events', 'squad'] as const).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setChatChannel(ch)}
                className={`px-2 py-0.5 cursor-pointer ${
                  chatChannel === ch
                    ? 'bg-sky-500/25 text-sky-300 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {ch === 'all' ? 'Todos' : ch === 'events' ? 'Eventos' : 'Squad'}
              </button>
            ))}
          </div>

          <div className="px-2.5 py-1.5 h-20 overflow-y-auto slim-scroll space-y-1 text-[11px] leading-snug">
            {filteredChat.map((m) => (
              <div key={m.id} className="break-words">
                <span
                  className="font-mono-tech font-bold mr-1"
                  style={{
                    color:
                      m.channel === 'events'
                        ? '#fbbf24'
                        : HAT_META[m.hatRank]?.color || '#38bdf8',
                  }}
                >
                  [{m.senderHandle}]:
                </span>
                <span className="text-slate-200">{m.text}</span>
              </div>
            ))}
          </div>

          <form onSubmit={handleChatSubmit} className="flex border-t border-slate-800">
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              maxLength={180}
              placeholder="Mensagem em Tech City..."
              className="flex-1 bg-slate-950/80 px-2.5 py-1 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Enviar mensagem no chat"
              className="px-2.5 bg-slate-900 hover:bg-slate-800 text-sky-400 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>

      {/* 6. BOTTOM-CENTER: Desktop Full Tactical Action Hotbar */}
      <div className="hidden md:flex fixed bottom-3 left-1/2 -translate-x-1/2 flex-col items-center gap-1.5 pointer-events-auto max-w-[96vw]">
        <div className="flex items-center gap-2 w-full max-w-[520px]">
          <div className="flex-1 h-1.5 bg-slate-950 border border-slate-700 overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-all duration-300"
              style={{ width: `${levelInfo.progressPct}%` }}
            />
          </div>
          <span className="text-[10px] font-mono-tech text-slate-300 hud-text-shadow whitespace-nowrap">
            XP {levelInfo.currentLevelXp}/{levelInfo.nextLevelXp}
          </span>
        </div>

        <div className="flex items-center gap-1 p-1.5 hud-surface">
          {[
            { key: '1', label: 'Sprint', icon: Wind, cd: hud.cooldowns.sprint, active: hud.sprintActive, onClick: onSprint, accent: 'text-sky-300' },
            { key: '2', label: 'Scan', icon: Radar, cd: hud.cooldowns.droneScan, active: hud.droneScanRemaining > 0, onClick: onDroneScan, accent: 'text-cyan-300' },
            { key: '3', label: 'EMP', icon: Zap, cd: hud.cooldowns.empPulse, active: false, onClick: onEmpPulse, accent: 'text-purple-300' },
            { key: '4', label: 'Patch HP', icon: HeartPulse, cd: hud.cooldowns.patchKit, active: false, onClick: onPatchKit, accent: 'text-emerald-300' },
            { key: '6', label: 'Pilotar Drone', icon: Plane, cd: 0, active: hud.controlMode === 'flying_drone', onClick: onToggleDrone, accent: 'text-cyan-300' },
            { key: '7', label: 'Carrinho RC', icon: Gamepad2, cd: 0, active: hud.controlMode === 'rc_car', onClick: onToggleRcCar, accent: 'text-amber-300' },
            { key: 'E', label: 'Hackear', icon: Terminal, cd: 0, active: Boolean(hud.nearestTarget), onClick: onHackNearest, accent: 'text-amber-300' },
            { key: 'X', label: 'Atirar', icon: Crosshair, cd: 0, active: false, onClick: onFireWeapon, accent: 'text-rose-300' },
            { key: 'SPC', label: 'Pular / Escalar', icon: ArrowUp, cd: 0, active: false, onClick: onJumpOrClimb, accent: 'text-emerald-300' },
            { key: 'C', label: 'CCTV', icon: Camera, cd: 0, active: Boolean(hud.activeCameraId), onClick: onCycleCamera, accent: 'text-sky-300' },
          ].map((slot) => {
            const Icon = slot.icon;
            return (
              <button
                key={slot.key}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  slot.onClick();
                }}
                title={`${slot.label} [${slot.key}]`}
                aria-label={`${slot.label} [${slot.key}]`}
                className={`relative w-10 h-10 lg:w-11 lg:h-11 border flex flex-col items-center justify-center transition-colors cursor-pointer ${
                  slot.active
                    ? 'bg-sky-500/25 border-sky-400 text-white'
                    : 'bg-slate-900/90 border-slate-700 hover:border-slate-500 text-slate-200'
                }`}
              >
                <Icon className={`w-4 h-4 ${slot.accent}`} />
                <span className="absolute bottom-0.5 right-0.5 text-[8px] font-mono-tech font-bold text-slate-400">
                  {slot.key}
                </span>
                {slot.cd > 0 && (
                  <span className="absolute inset-0 bg-slate-950/85 flex items-center justify-center text-[10px] font-mono-tech font-bold text-amber-300">
                    {slot.cd.toFixed(0)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 7. BOTTOM-RIGHT (Centered on mobile): Quick Menu Icon Strip */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 md:left-auto md:translate-x-0 md:bottom-4 md:right-4 flex items-center gap-1.5 pointer-events-auto">
        <button
          type="button"
          onClick={() => setShowMobileChat((v) => !v)}
          aria-label="Abrir chat do setor"
          className="md:hidden w-10 h-10 hud-surface text-slate-200 flex items-center justify-center cursor-pointer"
        >
          <MessageSquare className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenWorkbench}
          aria-label="Abrir Bancada de Armas 3D"
          title="Bancada de Armas 3D [B]"
          className="h-10 px-2.5 hud-surface hover:border-amber-400 text-amber-300 inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer whitespace-nowrap"
        >
          <Wrench className="w-4 h-4" />
          <span className="hidden 2xl:inline">Armas</span>
        </button>

        <button
          type="button"
          onClick={onOpenMyRoom}
          aria-label="Entrar no Meu Quarto 3D"
          title="Meu Quarto 3D & PC [H]"
          className="h-10 px-2.5 hud-surface hover:border-sky-400 text-slate-100 inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer whitespace-nowrap"
        >
          <Home className="w-4 h-4 text-sky-400" />
          <span className="hidden 2xl:inline">Quarto</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (partyMembers[0]) onVisitPlayerRoom(partyMembers[0]);
            else onOpenMyRoom();
          }}
          aria-label="Visitar Quartos de Outros Jogadores"
          title="Visitar Quartos"
          className="h-10 px-2.5 hud-surface hover:border-emerald-400 text-slate-100 inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer whitespace-nowrap"
        >
          <Users className="w-4 h-4 text-emerald-400" />
          <span className="hidden 2xl:inline">Visitar</span>
        </button>

        <button
          type="button"
          onClick={onOpenMissions}
          aria-label="Missões Online"
          title="Missões Online & Raids [M]"
          className="h-10 px-2.5 hud-surface hover:border-amber-400 text-slate-100 inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer whitespace-nowrap"
        >
          <Globe className="w-4 h-4 text-amber-400" />
          <span className="hidden 2xl:inline">Missões</span>
        </button>

        {!user && (
          <button
            type="button"
            onClick={onGoogleLogin}
            aria-label="Entrar com Conta Google"
            title="Sincronizar Conta Google"
            className="h-10 px-2.5 bg-sky-500/20 border-2 border-sky-400/60 hover:bg-sky-500/30 text-sky-200 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <LogIn className="w-4 h-4" />
            <span className="hidden 2xl:inline">Google</span>
          </button>
        )}
      </div>

      {hud.hp <= 35 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px rgba(244, 63, 94, 0.55)',
          }}
        />
      )}
    </div>
  );
};
