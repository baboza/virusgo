import {
  ref,
  set,
  get,
  update,
  onValue,
  off,
} from "firebase/database";
import { rtdb } from "@/lib/firebase/config";

export interface RoomAction {
  turnNumber: number;
  actorTeam: number; // slot index 0..3
  unitIndex: number;
  weaponId: string;
  angleDeg: number;
  power: number; // 0..1
  startX: number;
  startY: number;
  wind: number;
  skipped?: boolean;
  timestamp: number;
}

export interface LiveMoveState {
  turnNumber: number;
  actorTeam: number;
  unitIndex: number;
  x: number;
  y: number;
  facing: 1 | -1;
  aimAngleDeg: number;
  weaponId: string;
  timestamp: number;
}

export interface RoomPlayer {
  uid: string;
  name: string;
  slot: number;
  squadId: string;
  customIds?: string[];
  joinedAt: number;
}

export interface RoomData {
  code: string;
  hostId: string;
  maxPlayers: number;
  mapId: string;
  seed: number;
  status: "waiting" | "playing" | "finished";
  players: Record<string, RoomPlayer>;
  lastAction: RoomAction | null;
  createdAt: number;
}

function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `VW${code}`;
}

export async function createOnlineRoom(
  uid: string,
  hostName: string,
  hostSquadId: string,
  mapId: string,
  maxPlayers = 4,
  customIds?: string[]
): Promise<RoomData> {
  if (!uid) throw new Error("กรุณาเข้าสู่ระบบก่อนสร้างห้อง");
  const code = generateRoomCode();
  const hostPlayer: RoomPlayer = {
    uid,
    name: hostName || "Dr. Vet (Host)",
    slot: 0,
    squadId: hostSquadId,
    ...(customIds && customIds.length === 3 ? { customIds } : {}),
    joinedAt: Date.now(),
  };
  const room: RoomData = {
    code,
    hostId: uid,
    maxPlayers: Math.min(4, Math.max(2, maxPlayers)),
    mapId,
    seed: Math.floor(Math.random() * 100000),
    status: "waiting",
    players: { [uid]: hostPlayer },
    lastAction: null,
    createdAt: Date.now(),
  };
  await set(ref(rtdb, `vetworms_rooms/${code}`), room);
  return room;
}

export async function joinOnlineRoom(
  uid: string,
  code: string,
  guestName: string,
  guestSquadId: string,
  customIds?: string[]
): Promise<{ room: RoomData; mySlot: number }> {
  if (!uid) throw new Error("กรุณาเข้าสู่ระบบก่อนเข้าร่วมห้อง");
  const cleanCode = code.trim().toUpperCase();
  const roomRef = ref(rtdb, `vetworms_rooms/${cleanCode}`);
  const snap = await get(roomRef);
  if (!snap.exists()) {
    throw new Error(`ไม่พบห้องรหัส ${cleanCode}`);
  }
  const room = snap.val() as RoomData;
  const players = room.players || {};

  if (players[uid]) {
    return { room, mySlot: players[uid].slot };
  }
  if (room.status !== "waiting") {
    throw new Error("ห้องนี้เริ่มเกมไปแล้ว");
  }

  const count = Object.keys(players).length;
  if (count >= (room.maxPlayers || 4)) {
    throw new Error(`ห้องนี้เต็มแล้ว (${count}/${room.maxPlayers} คน)`);
  }

  const usedSlots = new Set(Object.values(players).map((p) => p.slot));
  let nextSlot = 0;
  while (usedSlots.has(nextSlot)) nextSlot++;

  const newPlayer: RoomPlayer = {
    uid,
    name: guestName || `Player ${nextSlot + 1}`,
    slot: nextSlot,
    squadId: guestSquadId,
    ...(customIds && customIds.length === 3 ? { customIds } : {}),
    joinedAt: Date.now(),
  };

  await set(ref(rtdb, `vetworms_rooms/${cleanCode}/players/${uid}`), newPlayer);

  return {
    room: {
      ...room,
      players: { ...players, [uid]: newPlayer },
    },
    mySlot: nextSlot,
  };
}

export async function startOnlineRoom(code: string): Promise<void> {
  await update(ref(rtdb, `vetworms_rooms/${code}`), { status: "playing" });
}

export async function getOnlineRoomOnce(code: string): Promise<RoomData | null> {
  const snap = await get(ref(rtdb, `vetworms_rooms/${code}`));
  return snap.exists() ? (snap.val() as RoomData) : null;
}

export function subscribeRoom(
  code: string,
  callback: (room: RoomData | null) => void
): () => void {
  const roomRef = ref(rtdb, `vetworms_rooms/${code}`);
  const handler = onValue(roomRef, (snap) => {
    callback(snap.exists() ? (snap.val() as RoomData) : null);
  });
  return () => {
    off(roomRef, "value", handler);
  };
}

export async function pushRoomAction(
  code: string,
  action: RoomAction
): Promise<void> {
  await update(ref(rtdb, `vetworms_rooms/${code}`), {
    lastAction: action,
  });
}

export async function pushLiveMove(
  code: string,
  move: LiveMoveState
): Promise<void> {
  await set(ref(rtdb, `vetworms_rooms/${code}/liveMove`), move);
}

export function subscribeLiveMove(
  code: string,
  callback: (move: LiveMoveState | null) => void
): () => void {
  const moveRef = ref(rtdb, `vetworms_rooms/${code}/liveMove`);
  const handler = onValue(moveRef, (snap) => {
    callback(snap.exists() ? (snap.val() as LiveMoveState) : null);
  });
  return () => {
    off(moveRef, "value", handler);
  };
}
