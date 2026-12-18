import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { RotateCcw, Play, Home, LogOut, Wrench } from 'lucide-react';
import { auth } from './firebase/config';
import {
  advanceOnlineMission,
  createOnlineMission,
  fetchRoomGuestbook,
  giveRoomKudos,
  joinOnlineMission,
  loadOrCreatePlayerProfile,
  postRoomGuestbook,
  sendSectorChatMessage,
  signInWithGoogleAccount,
  signOutAccount,
  subscribeOnlineMissions,
  subscribePublicPlayers,
  subscribeSectorChat,
  syncPlayerProfile,
} from './firebase/service';
import { GameEngine, type ProjectedLabel } from './game/GameEngine';
import {
  applyHackReputation,
  computeHardwareBonuses,
  computeLevelFromXp,
  computeWorldReaction,
  createInitialHackables,
  HAT_META,
  SHOWCASE_HACKERS,
  STARTER_MISSIONS,
} from './game/rules';
import { createDefaultArsenal, defaultZoomForCameraMode } from './game/weapons';
import { soundEngine } from './game/sound';
import type {
  ChatEntry,
  GameMode,
  GuestbookEntry,
  HackIntent,
  HackableEntity,
  HudSnapshot,
  OnlineMission,
  PlayerProfile,
  RoomHardwareItem,
  RoomTheme,
  WeaponArsenalState,
  WorldView,
} from './game/types';
import { TitleScreen } from './components/TitleScreen';
import { CityHud } from './components/CityHud';
import { HackTerminalModal } from './components/HackTerminalModal';
import { RoomOverlay } from './components/RoomOverlay';
import { MissionsModal } from './components/MissionsModal';
import { TouchJoystick } from './components/TouchJoystick';
import { WeaponWorkbenchModal } from './components/WeaponWorkbenchModal';
import { RoomPcModal } from './components/RoomPcModal';

const LOCAL_PROFILE_KEY = '1337_htw_guest_profile_v2';
const LOCAL_ARSENAL_KEY = '1337_htw_arsenal_v1';

function loadLocalArsenal(): WeaponArsenalState {
  const fallback = createDefaultArsenal();
  try {
    const raw = localStorage.getItem(LOCAL_ARSENAL_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<WeaponArsenalState>;
    if (!parsed || !parsed.equippedWeaponId || !parsed.configs) return fallback;
    return {
      equippedWeaponId: parsed.equippedWeaponId,
      unlockedWeapons: Array.isArray(parsed.unlockedWeapons)
        ? parsed.unlockedWeapons
        : fallback.unlockedWeapons,
      unlockedMods: Array.isArray(parsed.unlockedMods)
        ? parsed.unlockedMods
        : fallback.unlockedMods,
      configs: { ...fallback.configs, ...parsed.configs },
    };
  } catch {
    return fallback;
  }
}

function createDefaultGuestProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      if (parsed && typeof parsed.handle === 'string') {
        return {
          uid: parsed.uid || 'guest_local',
          handle: parsed.handle,
          hatRank: parsed.hatRank || 'green',
          level: Number(parsed.level || 1),
          xp: Number(parsed.xp || 0),
          credits: Number(parsed.credits ?? 650),
          repWhite: Number(parsed.repWhite || 0),
          repGrey: Number(parsed.repGrey || 0),
          repBlack: Number(parsed.repBlack || 0),
          repScript: Number(parsed.repScript || 0),
          hackedCount: Number(parsed.hackedCount || 0),
          roomItems: Array.isArray(parsed.roomItems)
            ? parsed.roomItems
            : ['pc_laptop_starter'],
          roomTheme: parsed.roomTheme || 'slate',
          roomKudos: Number(parsed.roomKudos || 0),
          posX: 0,
          posZ: 13.5,
          isPublic: true,
        };
      }
    }
  } catch {
    // Ignore malformed local storage
  }
  return {
    uid: 'guest_local',
    handle: 'RENATO_1337',
    hatRank: 'green',
    level: 1,
    xp: 40,
    credits: 650,
    repWhite: 0,
    repGrey: 0,
    repBlack: 0,
    repScript: 0,
    hackedCount: 0,
    roomItems: ['pc_laptop_starter'],
    roomTheme: 'slate',
    roomKudos: 0,
    posX: 0,
    posZ: 13.5,
    isPublic: true,
  };
}

const INITIAL_HUD: HudSnapshot = {
  hp: 100,
  maxHp: 100,
  ram: 100,
  maxRam: 100,
  playerX: 0,
  playerZ: 13.5,
  playerHeading: Math.PI,
  visionRadius: 16,
  linkedCameras: 0,
  totalCameras: 10,
  activeCameraId: null,
  activeCameraLabel: null,
  cameraMode: 'tactical',
  cameraZoom: defaultZoomForCameraMode('tactical'),
  controlMode: 'on_foot',
  drivingCarLabel: null,
  vehicleSpeedKmh: 0,
  droneAltitude: 4,
  nearestDrivableCar: null,
  equippedWeaponId: 'pistol_9mm',
  equippedWeaponName: 'Pistola Tática 9mm',
  ammo: 12,
  maxAmmo: 12,
  reloading: false,
  weaponSilenced: false,
  weaponIsEmp: false,
  districtName: 'TECH CITY · PRAÇA CENTRAL',
  droneScanRemaining: 0,
  sprintActive: false,
  securityHeat: 0,
  nearestTarget: null,
  selectedTarget: null,
  visibleEntities: [],
  raidBeaconDist: 60,
  cooldowns: { sprint: 0, droneScan: 0, empPulse: 0, patchKit: 0 },
};

const INITIAL_CHAT: ChatEntry[] = [
  {
    id: 'sys_welcome',
    senderId: 'system',
    senderHandle: 'Sistema',
    hatRank: 'white',
    channel: 'events',
    text: 'Bem-vindo à Ilha Tech City! [F] dirigir carros, [6] drone, [7] carrinho RC, [Space] pular/escalar, [B] bancada de armas e scroll para zoom.',
    createdAtMs: Date.now() - 5000,
  },
  {
    id: 'squad_1',
    senderId: 'showcase_chloe',
    senderHandle: 'CHLOE_SEC',
    hatRank: 'white',
    channel: 'all',
    text: 'Chuva pesada em Tech City hoje. Pegue o Voltura GT-9 na praça e conecte as câmeras!',
    createdAtMs: Date.now() - 2500,
  },
];

export default function App() {
  const autostart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const syncTimeoutRef = useRef<number | null>(null);

  const [mode, setMode] = useState<GameMode>(autostart ? 'playing' : 'title');
  const [view, setView] = useState<WorldView>('city');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<PlayerProfile>(() => createDefaultGuestProfile());
  const [arsenal, setArsenal] = useState<WeaponArsenalState>(() => loadLocalArsenal());
  const [publicPlayers, setPublicPlayers] = useState<PlayerProfile[]>(SHOWCASE_HACKERS);
  const [realOnlineCount, setRealOnlineCount] = useState(0);
  const [visitingProfile, setVisitingProfile] = useState<PlayerProfile | null>(null);
  const [guestbook, setGuestbook] = useState<GuestbookEntry[]>([]);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const [hackTarget, setHackTarget] = useState<HackableEntity | null>(null);
  const [showMissions, setShowMissions] = useState(false);
  const [showWorkbench, setShowWorkbench] = useState(false);
  const [showRoomPc, setShowRoomPc] = useState(false);

  const [localMissions, setLocalMissions] = useState<OnlineMission[]>(STARTER_MISSIONS);
  const [remoteMissions, setRemoteMissions] = useState<OnlineMission[]>([]);
  const [activeMissionId, setActiveMissionId] = useState<string | null>(STARTER_MISSIONS[0].id);

  const [chatMessages, setChatMessages] = useState<ChatEntry[]>(INITIAL_CHAT);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [defeatSnapshot, setDefeatSnapshot] = useState<{
    hacked: number;
    credits: number;
    heat: number;
  } | null>(null);

  const profileRef = useRef(profile);
  profileRef.current = profile;
  const userRef = useRef(user);
  userRef.current = user;
  const arsenalRef = useRef(arsenal);
  arsenalRef.current = arsenal;

  const allMissions = useMemo(
    () => [...remoteMissions, ...localMissions],
    [remoteMissions, localMissions],
  );

  const activeMission = useMemo(
    () => allMissions.find((m) => m.id === activeMissionId) ?? null,
    [allMissions, activeMissionId],
  );

  const pushToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const appendEventChat = useCallback((text: string) => {
    setChatMessages((prev) => [
      ...prev.slice(-24),
      {
        id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        senderId: 'system',
        senderHandle: 'Sistema',
        hatRank: 'white',
        channel: 'events',
        text,
        createdAtMs: Date.now(),
      },
    ]);
  }, []);

  const persistProfile = useCallback((next: PlayerProfile) => {
    try {
      localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota error
    }
    if (!userRef.current || userRef.current.uid !== next.uid) return;
    if (syncTimeoutRef.current) window.clearTimeout(syncTimeoutRef.current);
    syncTimeoutRef.current = window.setTimeout(() => {
      void syncPlayerProfile(next).catch((err) => {
        console.error('Sync profile error:', err);
      });
    }, 850);
  }, []);

  const handleUpdateArsenal = useCallback(
    (next: WeaponArsenalState, spendCredits: number) => {
      if (spendCredits > 0) {
        const prev = profileRef.current;
        if (prev.credits < spendCredits) {
          pushToast('Créditos insuficientes para essa modificação!');
          return;
        }
        const updated = { ...prev, credits: prev.credits - spendCredits };
        setProfile(updated);
        persistProfile(updated);
      }
      setArsenal(next);
      try {
        localStorage.setItem(LOCAL_ARSENAL_KEY, JSON.stringify(next));
      } catch {
        // ignore quota error
      }
      engineRef.current?.setWeaponLoadout(
        next.equippedWeaponId,
        next.configs[next.equippedWeaponId],
      );
    },
    [persistProfile, pushToast],
  );

  const handleOpenMyRoom = useCallback(() => {
    soundEngine.uiClick();
    setVisitingProfile(null);
    setView('my_room');
    engineRef.current?.setView(
      'my_room',
      profileRef.current.roomItems,
      profileRef.current.roomTheme,
    );
    if (userRef.current) {
      void fetchRoomGuestbook(profileRef.current.uid).then(setGuestbook).catch(console.error);
    }
  }, []);

  const handleReturnToCity = useCallback(() => {
    soundEngine.uiClick();
    setShowRoomPc(false);
    setView('city');
    engineRef.current?.setView('city');
  }, []);

  useEffect(() => {
    document.body.dataset.state = mode;
    engineRef.current?.setMode(mode);
  }, [mode]);

  useEffect(() => {
    engineRef.current?.updateProfile(profile);
  }, [profile]);

  const callbacksRef = useRef({
    pushToast,
    appendEventChat,
    persistProfile,
    handleOpenMyRoom,
    handleReturnToCity,
  });
  callbacksRef.current = {
    pushToast,
    appendEventChat,
    persistProfile,
    handleOpenMyRoom,
    handleReturnToCity,
  };

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const engine = new GameEngine(mount, profileRef.current, createInitialHackables(), {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onProjectedLabels: (nextLabels) => setLabels(nextLabels),
      onOpenHackModal: (entity) => setHackTarget(entity),
      onEnterRaidBeacon: () => setShowMissions(true),
      onEnterRoomDoor: () => callbacksRef.current.handleOpenMyRoom(),
      onExitRoomDoor: () => callbacksRef.current.handleReturnToCity(),
      onOpenRoomPc: () => setShowRoomPc(true),
      onWorldEvent: (msg) => {
        callbacksRef.current.pushToast(msg);
        callbacksRef.current.appendEventChat(msg);
      },
      onPlayerDefeated: (stats) => {
        setDefeatSnapshot(stats);
        setMode('gameover');
      },
      onPositionBroadcast: (x, z) => {
        setProfile((prev) => {
          const updated = { ...prev, posX: x, posZ: z };
          callbacksRef.current.persistProfile(updated);
          return updated;
        });
      },
    });
    engineRef.current = engine;
    engine.setWeaponLoadout(
      arsenalRef.current.equippedWeaponId,
      arsenalRef.current.configs[arsenalRef.current.equippedWeaponId],
    );
    engine.setMode(autostart ? 'playing' : 'title');

    return () => {
      soundEngine.stopMusic();
      engine.dispose();
      engineRef.current = null;
    };
  }, [autostart]);

  // Unlock 32-bit soundtrack gracefully on first user interaction while playing
  useEffect(() => {
    const wakeAudio = () => {
      if (soundEngine.enabled && soundEngine.musicEnabled) {
        soundEngine.startMusic();
      }
    };
    window.addEventListener('pointerdown', wakeAudio, { once: true });
    window.addEventListener('keydown', wakeAudio, { once: true });
    return () => {
      window.removeEventListener('pointerdown', wakeAudio);
      window.removeEventListener('keydown', wakeAudio);
    };
  }, []);

  // Firebase Auth Gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        try {
          const loaded = await loadOrCreatePlayerProfile(fbUser, profileRef.current);
          setProfile(loaded);
          pushToast(`MMO Online conectado via Google: ${loaded.handle}`);
        } catch (err) {
          console.error(err);
          setAuthError('Não foi possível carregar o perfil na nuvem.');
        }
      } else {
        setRealOnlineCount(0);
        setPublicPlayers(SHOWCASE_HACKERS);
        engineRef.current?.syncOnlinePlayers(SHOWCASE_HACKERS);
      }
    });
    return unsub;
  }, [pushToast]);

  // Real-time Online MMO Subscriptions
  useEffect(() => {
    if (!authReady || !user) return;

    const unsubPlayers = subscribePublicPlayers((liveList) => {
      const others = liveList.filter((p) => p.uid !== user.uid);
      setRealOnlineCount(others.length);
      const merged = [...others, ...SHOWCASE_HACKERS];
      setPublicPlayers(merged);
      engineRef.current?.syncOnlinePlayers(merged);
    });

    const unsubMissions = subscribeOnlineMissions((list) => {
      setRemoteMissions(list);
    });

    const unsubChat = subscribeSectorChat((msgs) => {
      if (msgs.length > 0) {
        setChatMessages((prev) => {
          const eventsOnly = prev.filter((m) => m.senderId === 'system').slice(-4);
          return [...eventsOnly, ...msgs].sort((a, b) => a.createdAtMs - b.createdAtMs);
        });
      }
    });

    return () => {
      unsubPlayers();
      unsubMissions();
      unsubChat();
    };
  }, [authReady, user]);

  // Global keyboard shortcuts (Escape / P pause, M missions, H room, B weapon workbench)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Escape') {
        if (showRoomPc) {
          setShowRoomPc(false);
          return;
        }
        if (showWorkbench) {
          setShowWorkbench(false);
          return;
        }
        if (hackTarget) {
          setHackTarget(null);
          return;
        }
        if (showMissions) {
          setShowMissions(false);
          return;
        }
        if (view !== 'city') {
          handleReturnToCity();
          return;
        }
        if (mode === 'playing') setMode('paused');
        else if (mode === 'paused') setMode('playing');
      } else if (e.code === 'KeyB' && mode === 'playing' && !hackTarget && !showMissions && !showRoomPc) {
        soundEngine.uiClick();
        setShowWorkbench((v) => !v);
      } else if (e.code === 'KeyP' && mode === 'playing' && !hackTarget && !showMissions && !showWorkbench && !showRoomPc) {
        setMode('paused');
      } else if (e.code === 'KeyP' && mode === 'paused') {
        setMode('playing');
      } else if (e.code === 'KeyM' && mode === 'playing' && !hackTarget && !showWorkbench && !showRoomPc) {
        setShowMissions((v) => !v);
      } else if (e.code === 'KeyH' && mode === 'playing' && !hackTarget && !showMissions && !showWorkbench && !showRoomPc) {
        if (view === 'city') handleOpenMyRoom();
        else handleReturnToCity();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, view, hackTarget, showMissions, showWorkbench, showRoomPc, handleOpenMyRoom, handleReturnToCity]);

  const handleStartGame = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    soundEngine.uiClick();
    soundEngine.startMusic();
    document.body.dataset.state = 'playing';
    setMode('playing');
  }, []);

  const handleGoogleLogin = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogleAccount();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao entrar com Google.';
      setAuthError(
        msg.includes('popup-closed')
          ? 'Login cancelado pelo usuário.'
          : 'Erro ao conectar conta Google. Tente novamente.',
      );
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleLogout = useCallback(async () => {
    await signOutAccount();
    pushToast('Desconectado da conta Google.');
  }, [pushToast]);

  const handleMineCredits = useCallback(
    (amount: number) => {
      const prev = profileRef.current;
      const updated = { ...prev, credits: prev.credits + amount };
      setProfile(updated);
      persistProfile(updated);
    },
    [persistProfile],
  );

  const handleHackSuccess = useCallback(
    (entity: HackableEntity, intent: HackIntent, usedScript: boolean) => {
      setHackTarget(null);
      engineRef.current?.applyHackOutcome(entity.id, intent);

      const prev = profileRef.current;
      const hw = computeHardwareBonuses(prev.roomItems);
      const repResult = applyHackReputation(prev, intent, 1);
      const reaction = computeWorldReaction(repResult.hatRank, hud.securityHeat);

      const earnedCredits = Math.round(
        entity.bounty * reaction.payoutMultiplier * hw.creditMultiplier * (usedScript ? 0.8 : 1),
      );
      const earnedXp = Math.round(65 * entity.difficulty);
      const nextXp = prev.xp + earnedXp;
      const nextLevel = computeLevelFromXp(nextXp).level;

      const updated: PlayerProfile = {
        ...prev,
        ...repResult.reps,
        hatRank: repResult.hatRank,
        xp: nextXp,
        level: nextLevel,
        credits: prev.credits + earnedCredits,
        hackedCount: prev.hackedCount + 1,
      };
      setProfile(updated);
      persistProfile(updated);

      const hatChanged = repResult.hatRank !== prev.hatRank;
      const hatLabel = HAT_META[repResult.hatRank].label;

      const detail =
        entity.kind === 'camera'
          ? `Câmera vinculada! Campo de visão expandido (+${earnedCredits} CR).`
          : `${entity.label} comprometido (${hatLabel}) +${earnedCredits} CR.`;

      pushToast(hatChanged ? `Nova Reputação: ${hatLabel}! ${detail}` : detail);
      appendEventChat(detail);

      if (
        activeMission &&
        activeMission.status !== 'completed' &&
        (activeMission.targetType === 'any' || activeMission.targetType === entity.kind)
      ) {
        const nextProg = Math.min(activeMission.targetCount, activeMission.progressCount + 1);
        const completedNow = nextProg >= activeMission.targetCount;

        if (activeMission.isLocalSeed) {
          setLocalMissions((list) =>
            list.map((m) =>
              m.id === activeMission.id
                ? {
                    ...m,
                    progressCount: nextProg,
                    status: completedNow ? 'completed' : 'active',
                  }
                : m,
            ),
          );
        } else if (user) {
          void advanceOnlineMission(activeMission, nextProg).catch(console.error);
        }

        if (completedNow) {
          const rewarded: PlayerProfile = {
            ...updated,
            credits: updated.credits + activeMission.rewardCredits,
            xp: updated.xp + activeMission.rewardXp,
            level: computeLevelFromXp(updated.xp + activeMission.rewardXp).level,
          };
          setProfile(rewarded);
          persistProfile(rewarded);
          pushToast(
            `Missão concluída: ${activeMission.title} (+${activeMission.rewardCredits} CR)!`,
          );
          appendEventChat(`Missão concluída: ${activeMission.title}!`);
        }
      }
    },
    [activeMission, appendEventChat, hud.securityHeat, persistProfile, pushToast, user],
  );

  const handleVisitPlayerRoom = useCallback(
    (target: PlayerProfile) => {
      soundEngine.uiClick();
      setVisitingProfile(target);
      setView('visit_room');
      engineRef.current?.setView('visit_room', target.roomItems, target.roomTheme);
      if (user && !target.isShowcase) {
        void fetchRoomGuestbook(target.uid).then(setGuestbook).catch(console.error);
      } else {
        setGuestbook([
          {
            id: `seed_gb_${target.uid}`,
            roomOwnerId: target.uid,
            visitorId: 'showcase_chloe',
            visitorHandle: 'CHLOE_SEC',
            message: `Setup impressionante em Tech City! Ótimo trabalho, ${target.handle}.`,
            createdAtMs: Date.now() - 3600000,
          },
        ]);
      }
    },
    [user],
  );

  const handleBuyHardware = useCallback(
    (item: RoomHardwareItem) => {
      const prev = profileRef.current;
      if (prev.roomItems.includes(item.id)) return;
      if (prev.credits < item.price) {
        pushToast('Créditos insuficientes. Hackeie dispositivos ou use o PC do quarto!');
        return;
      }
      const nextItems = [...prev.roomItems, item.id].slice(0, 20);
      const updated: PlayerProfile = {
        ...prev,
        credits: prev.credits - item.price,
        roomItems: nextItems,
      };
      setProfile(updated);
      persistProfile(updated);
      soundEngine.purchaseItem();
      pushToast(`${item.name} comprado e instalado no seu quarto 3D!`);
      if (view === 'my_room') {
        engineRef.current?.setView('my_room', updated.roomItems, updated.roomTheme);
      }
    },
    [persistProfile, pushToast, view],
  );

  const handleChangeTheme = useCallback(
    (theme: RoomTheme) => {
      soundEngine.uiClick();
      const updated: PlayerProfile = { ...profileRef.current, roomTheme: theme };
      setProfile(updated);
      persistProfile(updated);
      if (view === 'my_room') {
        engineRef.current?.setView('my_room', updated.roomItems, theme);
      }
    },
    [persistProfile, view],
  );

  const handleGiveKudos = useCallback(
    (target: PlayerProfile) => {
      soundEngine.purchaseItem();
      if (user && !target.isShowcase) {
        void giveRoomKudos(target.uid, target.roomKudos).catch(console.error);
      }
      setVisitingProfile((prev) =>
        prev && prev.uid === target.uid ? { ...prev, roomKudos: prev.roomKudos + 1 } : prev,
      );
      setPublicPlayers((list) =>
        list.map((p) => (p.uid === target.uid ? { ...p, roomKudos: p.roomKudos + 1 } : p)),
      );
      pushToast(`Kudos enviado ao quarto de ${target.handle}!`);
    },
    [pushToast, user],
  );

  const handlePostGuestbook = useCallback(
    (roomOwnerId: string, message: string) => {
      const entry: GuestbookEntry = {
        id: `local_gb_${Date.now()}`,
        roomOwnerId,
        visitorId: profileRef.current.uid,
        visitorHandle: profileRef.current.handle,
        message,
        createdAtMs: Date.now(),
      };
      setGuestbook((prev) => [entry, ...prev]);
      const isShowcase = SHOWCASE_HACKERS.some((s) => s.uid === roomOwnerId);
      if (user && !isShowcase) {
        void postRoomGuestbook(roomOwnerId, profileRef.current, message).catch(console.error);
      }
      soundEngine.uiClick();
      pushToast('Recado registrado no livro de visitas!');
    },
    [pushToast, user],
  );

  const handleJoinMission = useCallback(
    (mission: OnlineMission) => {
      soundEngine.uiClick();
      setActiveMissionId(mission.id);
      if (mission.isLocalSeed) {
        setLocalMissions((list) =>
          list.map((m) =>
            m.id === mission.id && !m.joinedByMe
              ? { ...m, participantCount: m.participantCount + 1, joinedByMe: true, status: 'active' }
              : m,
          ),
        );
      } else if (user) {
        void joinOnlineMission(mission, profileRef.current).catch(console.error);
      }
      pushToast(`Você entrou na missão: ${mission.title}`);
      appendEventChat(`Entrou na operação: ${mission.title}`);
      setShowMissions(false);
    },
    [appendEventChat, pushToast, user],
  );

  const handleCreateMission = useCallback(
    async (payload: {
      title: string;
      description: string;
      category: 'white' | 'grey' | 'black';
      targetType: OnlineMission['targetType'];
      targetCount: number;
    }) => {
      if (user) {
        const id = await createOnlineMission(profileRef.current, payload);
        setActiveMissionId(id);
        pushToast(`Missão online publicada: ${payload.title}`);
      } else {
        const localId = `local_msn_${Date.now()}`;
        const created: OnlineMission = {
          id: localId,
          title: payload.title,
          description: payload.description,
          category: payload.category,
          sector: hud.districtName,
          targetType: payload.targetType,
          targetCount: payload.targetCount,
          progressCount: 0,
          rewardCredits: payload.targetCount * 180,
          rewardXp: payload.targetCount * 110,
          status: 'active',
          creatorId: profileRef.current.uid,
          creatorHandle: profileRef.current.handle,
          participantCount: 1,
          isPublic: true,
          isLocalSeed: true,
          joinedByMe: true,
        };
        setLocalMissions((prev) => [created, ...prev]);
        setActiveMissionId(localId);
        pushToast(`Missão criada e ativada: ${payload.title}`);
      }
    },
    [hud.districtName, pushToast, user],
  );

  const handleSendChat = useCallback(
    (channel: 'all' | 'events' | 'squad', text: string) => {
      if (user) {
        void sendSectorChatMessage(profileRef.current, channel, text).catch(console.error);
      } else {
        setChatMessages((prev) => [
          ...prev.slice(-24),
          {
            id: `local_chat_${Date.now()}`,
            senderId: profileRef.current.uid,
            senderHandle: profileRef.current.handle,
            hatRank: profileRef.current.hatRank,
            channel,
            text,
            createdAtMs: Date.now(),
          },
        ]);
      }
      soundEngine.uiClick();
    },
    [user],
  );

  const hardwareBonuses = useMemo(
    () => computeHardwareBonuses(profile.roomItems),
    [profile.roomItems],
  );
  const worldReaction = useMemo(
    () => computeWorldReaction(profile.hatRank, hud.securityHeat),
    [profile.hatRank, hud.securityHeat],
  );

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#060a12]">
      <div
        ref={canvasMountRef}
        data-testid="game-canvas"
        className="fixed inset-0 z-0"
      />

      {toast && mode === 'playing' && (
        <div
          role="status"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 hud-surface border-sky-400/70 text-xs sm:text-sm text-sky-100 font-medium shadow-xl pointer-events-none max-w-[90vw] text-center"
        >
          {toast}
        </div>
      )}

      {mode === 'title' && (
        <TitleScreen
          user={user}
          authLoading={authLoading}
          authError={authError}
          profile={profile}
          onStart={handleStartGame}
          onGoogleLogin={handleGoogleLogin}
          onLogout={handleLogout}
        />
      )}

      {mode === 'playing' && view === 'city' && (
        <>
          <CityHud
            profile={profile}
            user={user}
            hud={hud}
            labels={labels}
            partyMembers={publicPlayers}
            realOnlineCount={realOnlineCount}
            activeMission={activeMission}
            chatMessages={chatMessages}
            soundEnabled={soundEnabled}
            musicEnabled={musicEnabled}
            onToggleSound={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              soundEngine.setEnabled(next);
            }}
            onToggleMusic={() => {
              const next = soundEngine.toggleMusic();
              setMusicEnabled(next);
            }}
            onPause={() => setMode('paused')}
            onSprint={() => engineRef.current?.triggerSprint()}
            onDroneScan={() => engineRef.current?.triggerDroneScan()}
            onEmpPulse={() => engineRef.current?.triggerEmpPulse()}
            onPatchKit={() => engineRef.current?.triggerPatchKit()}
            onHackNearest={() => engineRef.current?.openSelectedOrNearestHack()}
            onClickLabelEntity={(id) => engineRef.current?.selectEntityById(id)}
            onCycleCamera={() => engineRef.current?.cycleLinkedCamera()}
            onCycleCameraMode={() => engineRef.current?.cycleCameraMode()}
            onExitCameraFeed={() => engineRef.current?.exitCameraFeed()}
            onToggleVehicle={() => engineRef.current?.toggleEnterExitVehicle()}
            onToggleDrone={() => engineRef.current?.togglePilotDrone()}
            onToggleRcCar={() => engineRef.current?.togglePilotRcCar()}
            onFireWeapon={() => engineRef.current?.fireWeapon()}
            onReloadWeapon={() => engineRef.current?.reloadWeapon()}
            onJumpOrClimb={() => engineRef.current?.jumpOrClimb()}
            onOpenWorkbench={() => {
              soundEngine.uiClick();
              setShowWorkbench(true);
            }}
            onOpenMyRoom={handleOpenMyRoom}
            onVisitPlayerRoom={handleVisitPlayerRoom}
            onOpenMissions={() => setShowMissions(true)}
            onGoogleLogin={handleGoogleLogin}
            onSendChat={handleSendChat}
          />
          <TouchJoystick
            onMove={(x, z) => engineRef.current?.setVirtualJoystick(x, z)}
            onScan={() => engineRef.current?.triggerDroneScan()}
            onHack={() => engineRef.current?.openSelectedOrNearestHack()}
            onJump={() => engineRef.current?.jumpOrClimb()}
            onFire={() => engineRef.current?.fireWeapon()}
            onToggleVehicle={() => engineRef.current?.toggleEnterExitVehicle()}
            hasTarget={Boolean(hud.nearestTarget)}
            canDrive={Boolean(hud.nearestDrivableCar) || hud.controlMode !== 'on_foot'}
            isPiloting={hud.controlMode !== 'on_foot'}
          />
        </>
      )}

      {mode === 'playing' && view !== 'city' && (
        <>
          <RoomOverlay
            view={view}
            myProfile={profile}
            visitingProfile={visitingProfile}
            allPlayers={publicPlayers}
            guestbook={guestbook}
            isSignedIn={Boolean(user)}
            onReturnToCity={handleReturnToCity}
            onSelectMyRoom={handleOpenMyRoom}
            onVisitPlayerRoom={handleVisitPlayerRoom}
            onBuyHardware={handleBuyHardware}
            onChangeTheme={handleChangeTheme}
            onGiveKudos={handleGiveKudos}
            onPostGuestbook={handlePostGuestbook}
            onOpenRoomPc={() => {
              soundEngine.uiClick();
              setShowRoomPc(true);
            }}
            onOpenWorkbench={() => {
              soundEngine.uiClick();
              setShowWorkbench(true);
            }}
          />
          <TouchJoystick
            onMove={(x, z) => engineRef.current?.setVirtualJoystick(x, z)}
            onScan={() => setShowRoomPc(true)}
            onHack={() => setShowRoomPc(true)}
            onJump={() => engineRef.current?.jumpOrClimb()}
            onFire={() => setShowWorkbench(true)}
            onToggleVehicle={handleReturnToCity}
            hasTarget={true}
            canDrive={false}
            isPiloting={false}
          />
        </>
      )}

      {hackTarget && (
        <HackTerminalModal
          entity={hackTarget}
          puzzleTimeBonus={hardwareBonuses.puzzleTimeBonus}
          timeMultiplier={worldReaction.puzzleTimeMultiplier}
          onSuccess={handleHackSuccess}
          onClose={() => setHackTarget(null)}
        />
      )}

      {showMissions && (
        <MissionsModal
          missions={allMissions}
          activeMissionId={activeMissionId}
          isSignedIn={Boolean(user)}
          onJoinMission={handleJoinMission}
          onCreateMission={handleCreateMission}
          onClose={() => setShowMissions(false)}
        />
      )}

      {showWorkbench && (
        <WeaponWorkbenchModal
          arsenal={arsenal}
          credits={profile.credits}
          onSelectWeapon={(id) => {
            const next: WeaponArsenalState = { ...arsenalRef.current, equippedWeaponId: id };
            handleUpdateArsenal(next, 0);
          }}
          onUnlockWeapon={(id, price) => {
            const cur = arsenalRef.current;
            if (cur.unlockedWeapons.includes(id)) return;
            const next: WeaponArsenalState = {
              ...cur,
              equippedWeaponId: id,
              unlockedWeapons: [...cur.unlockedWeapons, id],
            };
            handleUpdateArsenal(next, price);
            pushToast('Nova arma desbloqueada e equipada!');
          }}
          onUpdateAttachment={(weaponId, slot, value, price) => {
            const cur = arsenalRef.current;
            const modKey = `${slot}:${String(value)}`;
            const alreadyUnlocked = cur.unlockedMods.includes(modKey) || price === 0;
            const spend = alreadyUnlocked ? 0 : price;
            const next: WeaponArsenalState = {
              ...cur,
              unlockedMods: alreadyUnlocked ? cur.unlockedMods : [...cur.unlockedMods, modKey],
              configs: {
                ...cur.configs,
                [weaponId]: {
                  ...cur.configs[weaponId],
                  [slot]: value,
                },
              },
            };
            handleUpdateArsenal(next, spend);
          }}
          onStripAllAttachments={(weaponId) => {
            const cur = arsenalRef.current;
            const next: WeaponArsenalState = {
              ...cur,
              configs: {
                ...cur.configs,
                [weaponId]: {
                  muzzle: 'none',
                  optic: 'none',
                  magazine: 'standard',
                  underbarrel: 'none',
                  stock: 'none',
                  finish: cur.configs[weaponId].finish,
                },
              },
            };
            handleUpdateArsenal(next, 0);
            pushToast('Peças removidas da arma.');
          }}
          onClose={() => setShowWorkbench(false)}
        />
      )}

      {showRoomPc && (
        <RoomPcModal
          profile={view === 'visit_room' && visitingProfile ? visitingProfile : profile}
          isMyRoom={view === 'my_room'}
          onMineCredits={handleMineCredits}
          onOpenWorkbench={() => {
            setShowRoomPc(false);
            setShowWorkbench(true);
          }}
          onOpenMissions={() => {
            setShowRoomPc(false);
            setShowMissions(true);
          }}
          onClose={() => setShowRoomPc(false)}
        />
      )}

      {mode === 'paused' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 pointer-events-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Jogo Pausado"
        >
          <div className="w-full max-w-md hud-surface border-sky-400/50 p-6 space-y-5">
            <div>
              <h2 className="font-display font-bold text-2xl text-slate-50">
                Operação Pausada
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {profile.handle} · {HAT_META[profile.hatRank].label} · Nível {profile.level}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 font-mono-tech text-center">
              <div className="p-3 bg-slate-900/90 border border-slate-800">
                <div className="text-[10px] text-slate-400">HACKS</div>
                <div className="text-lg font-bold text-sky-400">{profile.hackedCount}</div>
              </div>
              <div className="p-3 bg-slate-900/90 border border-slate-800">
                <div className="text-[10px] text-slate-400">CRÉDITOS</div>
                <div className="text-lg font-bold text-amber-400">{profile.credits}</div>
              </div>
              <div className="p-3 bg-slate-900/90 border border-slate-800">
                <div className="text-[10px] text-slate-400">CÂMERAS</div>
                <div className="text-lg font-bold text-cyan-300">
                  {hud.linkedCameras}/{hud.totalCameras}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setMode('playing')}
                className="w-full inline-flex items-center justify-center gap-2 py-3 pixel-btn bg-sky-500 hover:bg-sky-400 border-sky-300 text-slate-950 font-display font-bold text-sm cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Retomar Jogo
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('playing');
                  setShowWorkbench(true);
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 pixel-btn bg-slate-800 hover:bg-slate-700 border-slate-600 text-amber-300 text-sm font-medium cursor-pointer"
              >
                <Wrench className="w-4 h-4" />
                Bancada de Armas 3D
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('playing');
                  handleOpenMyRoom();
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 pixel-btn bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-100 text-sm font-medium cursor-pointer"
              >
                <Home className="w-4 h-4 text-sky-400" />
                Entrar no Meu Quarto 3D
              </button>
              <button
                type="button"
                onClick={() => {
                  handleReturnToCity();
                  setMode('title');
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 pixel-btn bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300 text-sm cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Voltar à Tela Inicial
              </button>
            </div>
          </div>
        </div>
      )}

      {mode === 'gameover' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 pointer-events-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Conexão Interrompida"
        >
          <div className="w-full max-w-md hud-surface border-rose-500/60 p-6 space-y-5">
            <div>
              <h2 className="font-display font-bold text-2xl text-rose-400">
                Neutralizado em Tech City
              </h2>
              <p className="text-sm text-slate-300 mt-1">
                As torretas da rede rastrearam sua posição devido ao alto nível de alerta.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 font-mono-tech text-center">
              <div className="p-3 bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400">INVASÕES</div>
                <div className="text-lg font-bold text-sky-400">
                  {defeatSnapshot?.hacked ?? profile.hackedCount}
                </div>
              </div>
              <div className="p-3 bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400">CRÉDITOS</div>
                <div className="text-lg font-bold text-amber-400">
                  {defeatSnapshot?.credits ?? profile.credits}
                </div>
              </div>
              <div className="p-3 bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400">ALERTA</div>
                <div className="text-lg font-bold text-rose-400">
                  {defeatSnapshot?.heat ?? hud.securityHeat}%
                </div>
              </div>
            </div>

            <button
              type="button"
              data-start="true"
              onClick={() => {
                engineRef.current?.resetAfterDefeat();
                document.body.dataset.state = 'playing';
                setMode('playing');
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-3 pixel-btn bg-sky-500 hover:bg-sky-400 border-sky-300 text-slate-950 font-display font-bold text-sm cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reconectar em Tech City
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
