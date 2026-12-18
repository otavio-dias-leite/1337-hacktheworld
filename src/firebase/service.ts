import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './config';
import type {
  ChatEntry,
  GuestbookEntry,
  OnlineMission,
  PlayerProfile,
} from '../game/types';
import { sanitizeHandle } from '../game/rules';

export async function signInWithGoogleAccount(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

function clampCoord(v: number): number {
  return Math.max(-195, Math.min(195, Number(v.toFixed(2))));
}

function clampNum(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.floor(v)));
}

export async function loadOrCreatePlayerProfile(
  user: User,
  fallbackProfile: PlayerProfile,
): Promise<PlayerProfile> {
  const path = `players/${user.uid}`;
  try {
    const ref = doc(db, 'players', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: String(data.uid || user.uid),
        handle: sanitizeHandle(String(data.handle || user.displayName || fallbackProfile.handle)),
        hatRank: data.hatRank || 'green',
        level: Number(data.level || 1),
        xp: Number(data.xp || 0),
        credits: Number(data.credits || 350),
        repWhite: Number(data.repWhite || 0),
        repGrey: Number(data.repGrey || 0),
        repBlack: Number(data.repBlack || 0),
        repScript: Number(data.repScript || 0),
        hackedCount: Number(data.hackedCount || 0),
        roomItems: Array.isArray(data.roomItems)
          ? data.roomItems.slice(0, 20).map(String)
          : ['pc_laptop_starter'],
        roomTheme: data.roomTheme || 'slate',
        roomKudos: Number(data.roomKudos || 0),
        posX: Number(data.posX || 0),
        posZ: Number(data.posZ || 14),
        isPublic: Boolean(data.isPublic ?? true),
      };
    }

    const handle = sanitizeHandle(user.displayName?.split(' ')[0] || fallbackProfile.handle);
    const initial: PlayerProfile = {
      ...fallbackProfile,
      uid: user.uid,
      handle,
      roomItems: fallbackProfile.roomItems.slice(0, 20),
      roomKudos: 0,
      isPublic: true,
    };

    await setDoc(ref, {
      uid: initial.uid,
      handle: initial.handle,
      hatRank: initial.hatRank,
      level: clampNum(initial.level, 1, 99),
      xp: clampNum(initial.xp, 0, 10000000),
      credits: clampNum(initial.credits, 0, 10000000),
      repWhite: clampNum(initial.repWhite, 0, 100000),
      repGrey: clampNum(initial.repGrey, 0, 100000),
      repBlack: clampNum(initial.repBlack, 0, 100000),
      repScript: clampNum(initial.repScript, 0, 100000),
      hackedCount: clampNum(initial.hackedCount, 0, 100000),
      roomItems: initial.roomItems.slice(0, 20),
      roomTheme: initial.roomTheme,
      roomKudos: 0,
      posX: clampCoord(initial.posX),
      posZ: clampCoord(initial.posZ),
      isPublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return initial;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncPlayerProfile(profile: PlayerProfile): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || uid !== profile.uid) return;
  const path = `players/${uid}`;
  try {
    const ref = doc(db, 'players', uid);
    await updateDoc(ref, {
      handle: sanitizeHandle(profile.handle),
      hatRank: profile.hatRank,
      level: clampNum(profile.level, 1, 99),
      xp: clampNum(profile.xp, 0, 10000000),
      credits: clampNum(profile.credits, 0, 10000000),
      repWhite: clampNum(profile.repWhite, 0, 100000),
      repGrey: clampNum(profile.repGrey, 0, 100000),
      repBlack: clampNum(profile.repBlack, 0, 100000),
      repScript: clampNum(profile.repScript, 0, 100000),
      hackedCount: clampNum(profile.hackedCount, 0, 100000),
      roomItems: profile.roomItems.slice(0, 20),
      roomTheme: profile.roomTheme,
      posX: clampCoord(profile.posX),
      posZ: clampCoord(profile.posZ),
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchPublicPlayers(): Promise<PlayerProfile[]> {
  if (!auth.currentUser) return [];
  const path = 'players';
  try {
    const q = query(collection(db, path), where('isPublic', '==', true), limit(24));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        handle: sanitizeHandle(String(data.handle || 'Netrunner')),
        hatRank: data.hatRank || 'green',
        level: Number(data.level || 1),
        xp: Number(data.xp || 0),
        credits: Number(data.credits || 0),
        repWhite: Number(data.repWhite || 0),
        repGrey: Number(data.repGrey || 0),
        repBlack: Number(data.repBlack || 0),
        repScript: Number(data.repScript || 0),
        hackedCount: Number(data.hackedCount || 0),
        roomItems: Array.isArray(data.roomItems)
          ? data.roomItems.slice(0, 20).map(String)
          : ['pc_laptop_starter'],
        roomTheme: data.roomTheme || 'slate',
        roomKudos: Number(data.roomKudos || 0),
        posX: Number(data.posX || 0),
        posZ: Number(data.posZ || 0),
        isPublic: true,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribePublicPlayers(
  onData: (players: PlayerProfile[]) => void,
): Unsubscribe {
  if (!auth.currentUser) return () => {};
  const path = 'players';
  const q = query(collection(db, path), where('isPublic', '==', true), limit(24));
  return onSnapshot(
    q,
    (snap) => {
      const players: PlayerProfile[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid || d.id),
          handle: sanitizeHandle(String(data.handle || 'Netrunner')),
          hatRank: data.hatRank || 'green',
          level: Number(data.level || 1),
          xp: Number(data.xp || 0),
          credits: Number(data.credits || 0),
          repWhite: Number(data.repWhite || 0),
          repGrey: Number(data.repGrey || 0),
          repBlack: Number(data.repBlack || 0),
          repScript: Number(data.repScript || 0),
          hackedCount: Number(data.hackedCount || 0),
          roomItems: Array.isArray(data.roomItems)
            ? data.roomItems.slice(0, 20).map(String)
            : ['pc_laptop_starter'],
          roomTheme: data.roomTheme || 'slate',
          roomKudos: Number(data.roomKudos || 0),
          posX: Number(data.posX || 0),
          posZ: Number(data.posZ || 0),
          isPublic: true,
        };
      });
      onData(players);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function giveRoomKudos(targetUid: string, currentKudos: number): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid === targetUid) return;
  const path = `players/${targetUid}`;
  try {
    await updateDoc(doc(db, 'players', targetUid), {
      roomKudos: currentKudos + 1,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function postRoomGuestbook(
  roomOwnerId: string,
  visitorProfile: PlayerProfile,
  message: string,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const trimmed = message.trim().slice(0, 140);
  if (!trimmed) return;
  const entryId = `gb_${Date.now()}_${uid.slice(0, 6)}`;
  const path = `roomGuestbook/${entryId}`;
  try {
    await setDoc(doc(db, 'roomGuestbook', entryId), {
      roomOwnerId,
      visitorId: uid,
      visitorHandle: sanitizeHandle(visitorProfile.handle),
      message: trimmed,
      isPublic: true,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchRoomGuestbook(roomOwnerId: string): Promise<GuestbookEntry[]> {
  if (!auth.currentUser) return [];
  const path = 'roomGuestbook';
  try {
    const q = query(
      collection(db, path),
      where('isPublic', '==', true),
      where('roomOwnerId', '==', roomOwnerId),
      limit(15),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        roomOwnerId: String(data.roomOwnerId),
        visitorId: String(data.visitorId),
        visitorHandle: String(data.visitorHandle || 'Operador'),
        message: String(data.message || ''),
        createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeOnlineMissions(
  onData: (missions: OnlineMission[]) => void,
): Unsubscribe {
  if (!auth.currentUser) return () => {};
  const path = 'missions';
  const q = query(collection(db, path), where('isPublic', '==', true), limit(20));
  return onSnapshot(
    q,
    (snap) => {
      const list: OnlineMission[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title),
          description: String(data.description),
          category: data.category || 'grey',
          sector: String(data.sector || 'Praça Central'),
          targetType: data.targetType || 'any',
          targetCount: Number(data.targetCount || 2),
          progressCount: Number(data.progressCount || 0),
          rewardCredits: Number(data.rewardCredits || 350),
          rewardXp: Number(data.rewardXp || 220),
          status: data.status || 'open',
          creatorId: String(data.creatorId),
          creatorHandle: String(data.creatorHandle || 'Operador'),
          participantCount: Number(data.participantCount || 1),
          isPublic: true,
        };
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function createOnlineMission(
  creator: PlayerProfile,
  payload: {
    title: string;
    description: string;
    category: 'white' | 'grey' | 'black';
    targetType: OnlineMission['targetType'];
    targetCount: number;
  },
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Faça login com Google para criar missões online.');
  const missionId = `msn_${Date.now()}_${uid.slice(0, 6)}`;
  const path = `missions/${missionId}`;
  const cleanTitle = payload.title.trim().slice(0, 64);
  const cleanDesc = payload.description.trim().slice(0, 200);
  const targetCount = clampNum(payload.targetCount, 1, 10);

  try {
    const batch = writeBatch(db);
    const missionRef = doc(db, 'missions', missionId);
    const participantRef = doc(db, 'missions', missionId, 'participants', uid);

    batch.set(missionRef, {
      title: cleanTitle,
      description: cleanDesc,
      category: payload.category,
      sector: 'Praça Central · Setor 7',
      targetType: payload.targetType,
      targetCount,
      progressCount: 0,
      rewardCredits: targetCount * 180,
      rewardXp: targetCount * 110,
      status: 'open',
      creatorId: uid,
      creatorHandle: sanitizeHandle(creator.handle),
      participantCount: 1,
      isPublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(participantRef, {
      uid,
      handle: sanitizeHandle(creator.handle),
      hatRank: creator.hatRank,
      joinedAt: serverTimestamp(),
    });

    await batch.commit();
    return missionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function joinOnlineMission(
  mission: OnlineMission,
  player: PlayerProfile,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || mission.isLocalSeed) return;
  const path = `missions/${mission.id}`;
  try {
    const batch = writeBatch(db);
    const participantRef = doc(db, 'missions', mission.id, 'participants', uid);
    const missionRef = doc(db, 'missions', mission.id);

    batch.set(participantRef, {
      uid,
      handle: sanitizeHandle(player.handle),
      hatRank: player.hatRank,
      joinedAt: serverTimestamp(),
    });

    batch.update(missionRef, {
      participantCount: mission.participantCount + 1,
      status: 'active',
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function advanceOnlineMission(
  mission: OnlineMission,
  nextProgress: number,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || mission.isLocalSeed || mission.status === 'completed') return;
  const clamped = Math.min(mission.targetCount, Math.max(mission.progressCount, nextProgress));
  const nextStatus = clamped >= mission.targetCount ? 'completed' : 'active';
  const path = `missions/${mission.id}`;
  try {
    await updateDoc(doc(db, 'missions', mission.id), {
      progressCount: clamped,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeSectorChat(onData: (messages: ChatEntry[]) => void): Unsubscribe {
  if (!auth.currentUser) return () => {};
  const path = 'chatMessages';
  const q = query(
    collection(db, path),
    where('isPublic', '==', true),
    orderBy('createdAt', 'desc'),
    limit(20),
  );
  return onSnapshot(
    q,
    (snap) => {
      const entries: ChatEntry[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            senderId: String(data.senderId),
            senderHandle: String(data.senderHandle || 'Operador'),
            hatRank: data.hatRank || 'green',
            channel: data.channel || 'all',
            text: String(data.text || ''),
            createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
          };
        })
        .reverse();
      onData(entries);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function sendSectorChatMessage(
  player: PlayerProfile,
  channel: 'all' | 'events' | 'squad',
  text: string,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const cleaned = text.trim().slice(0, 180);
  if (!cleaned) return;
  const msgId = `msg_${Date.now()}_${uid.slice(0, 6)}`;
  const path = `chatMessages/${msgId}`;
  try {
    await setDoc(doc(db, 'chatMessages', msgId), {
      senderId: uid,
      senderHandle: sanitizeHandle(player.handle),
      hatRank: player.hatRank,
      channel,
      text: cleaned,
      isPublic: true,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
