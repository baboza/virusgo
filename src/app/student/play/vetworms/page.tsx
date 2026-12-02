"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SQUAD_PRESETS, VIRUSES } from "@/lib/vetworms/data/viruses";
import { MAP_THEMES } from "@/lib/vetworms/data/maps";
import {
  createOnlineRoom,
  joinOnlineRoom,
  startOnlineRoom,
  subscribeRoom,
  RoomData,
} from "@/lib/vetworms/multiplayer";
import CodexModal from "@/components/vetworms/CodexModal";
import { useAuth } from "@/contexts/AuthContext";
import { DAILY_EXP_CAPS, getTodayDateString } from "@/lib/dailyExpCap";
import {
  ArrowLeft,
  Swords,
  Users,
  Globe,
  BookOpen,
  Biohazard,
  Copy,
  Check,
  Play,
  Sparkles,
} from "lucide-react";

type PlayTab = "solo" | "hotseat" | "online";

export default function VetWormsLobbyPage() {
  const router = useRouter();
  const { appUser, user } = useAuth();
  const myUid = appUser?.uid || user?.uid || "";
  const defaultName =
    appUser?.fullname || appUser?.displayName || user?.displayName || "VetStudent";

  const [playerName, setPlayerName] = useState(defaultName);
  useEffect(() => {
    if (defaultName && defaultName !== "VetStudent") {
      setPlayerName(defaultName);
    }
  }, [defaultName]);

  // Zero-Read Daily EXP Cap (from AuthContext)
  const capLimit = DAILY_EXP_CAPS["vetworms"] || 240;
  const todayStr = getTodayDateString();
  const earnedToday = useMemo(() => {
    const rec = (appUser as any)?.dailyGameExp;
    if (rec && rec.date === todayStr) return Number(rec["vetworms"]) || 0;
    return 0;
  }, [appUser, todayStr]);
  const isCapped = earnedToday >= capLimit;

  const [mySquad, setMySquad] = useState(SQUAD_PRESETS[0].id);
  const [useCustomSquad, setUseCustomSquad] = useState(false);
  const [customIds, setCustomIds] = useState<string[]>([
    "cpv2",
    "rabies",
    "prion_bse",
  ]);
  const [enemySquad, setEnemySquad] = useState(SQUAD_PRESETS[1].id);
  const [mapId, setMapId] = useState(MAP_THEMES[0].id);
  const [turnSeconds, setTurnSeconds] = useState<15 | 20 | 25>(20);
  const [aiDifficulty, setAiDifficulty] = useState<"easy" | "normal" | "hard">("normal");
  const petCaptainName = appUser?.pet?.nickname || appUser?.pet?.virusName || "";

  const [playTab, setPlayTab] = useState<PlayTab>("solo");
  const [roomInput, setRoomInput] = useState("");
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [waitingRoom, setWaitingRoom] = useState<RoomData | null>(null);
  const [myOnlineSlot, setMyOnlineSlot] = useState(0);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [codexOpen, setCodexOpen] = useState(false);

  useEffect(() => {
    if (!waitingRoom?.code) return;
    const unsub = subscribeRoom(waitingRoom.code, (room) => {
      if (!room) return;
      setWaitingRoom(room);
      if (room.status === "playing") {
        router.push(
          `/student/play/vetworms/arena?mode=online&team=${myOnlineSlot}&room=${room.code}&map=${room.mapId}&seed=${room.seed}&turnSec=${turnSeconds}&name=${encodeURIComponent(
            playerName
          )}`
        );
      }
    });
    return () => unsub();
  }, [waitingRoom?.code, myOnlineSlot, router, playerName, turnSeconds]);

  const startLocalGame = (mode: "solo" | "hotseat") => {
    const seed = Math.floor(Math.random() * 100000);
    const customQuery =
      useCustomSquad && customIds.length === 3
        ? `&c0=${customIds.join(",")}`
        : "";
    router.push(
      `/student/play/vetworms/arena?mode=${mode}&team=0&s0=${mySquad}&s1=${enemySquad}${customQuery}&map=${mapId}&seed=${seed}&turnSec=${turnSeconds}&aiDiff=${aiDifficulty}&name=${encodeURIComponent(
        playerName
      )}`
    );
  };

  const toggleCustomVirus = (id: string) => {
    setCustomIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((v) => v !== id) : prev;
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  const handleCreateRoom = async () => {
    setOnlineError(null);
    try {
      const room = await createOnlineRoom(
        myUid,
        playerName,
        mySquad,
        mapId,
        maxPlayers,
        useCustomSquad ? customIds : undefined
      );
      setMyOnlineSlot(0);
      setWaitingRoom(room);
    } catch (err) {
      setOnlineError(
        err instanceof Error ? err.message : "ไม่สามารถสร้างห้องได้"
      );
    }
  };

  const handleJoinRoom = async () => {
    setOnlineError(null);
    if (!roomInput.trim()) {
      setOnlineError("กรุณากรอกรหัสห้อง เช่น VWABCD");
      return;
    }
    try {
      const { room, mySlot } = await joinOnlineRoom(
        myUid,
        roomInput,
        playerName,
        mySquad,
        useCustomSquad ? customIds : undefined
      );
      setMyOnlineSlot(mySlot);
      setWaitingRoom(room);
    } catch (err) {
      setOnlineError(
        err instanceof Error ? err.message : "ไม่สามารถเข้าห้องได้"
      );
    }
  };

  return (
    <main className="min-h-screen px-3 py-4 pb-24 sm:px-6 sm:py-6">
      <div className="mx-auto max-w-4xl space-y-4">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-500/25 bg-slate-900/85 px-4 py-3 shadow-lg backdrop-blur-md">
          <div className="flex items-center gap-3">
            <Link
              href="/student/play"
              className="rounded-xl border border-slate-700 bg-slate-800/90 p-2 text-slate-300 hover:text-cyan-300 transition"
              title="กลับหน้ารวมด่าน"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950 shadow-md shadow-cyan-500/25">
              <Biohazard className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black tracking-tight text-white">
                VetViro <span className="text-cyan-400">Worms</span>
              </h1>
              <p className="text-[11px] text-slate-400">
                ศึกปืนใหญ่ไวรัส 2D • Phaser Artillery + Quiz Crates
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-1.5 text-xs font-mono">
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              <span className={isCapped ? "font-bold text-emerald-400" : "font-bold text-white"}>
                {earnedToday}/{capLimit} EXP
              </span>
            </div>

            <button
              onClick={() => setCodexOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-300 active:scale-95 cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" /> คัมภีร์ไวรัส
            </button>
          </div>
        </header>

        {/* Main 2-Column Setup */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Left: Squad & Arena */}
          <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-cyan-300">
                  1. เลือกทีมไวรัสของคุณ (3 ตัว)
                </span>
                <button
                  onClick={() => setUseCustomSquad((v) => !v)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                    useCustomSquad
                      ? "bg-amber-400 text-slate-950"
                      : "bg-slate-800 text-cyan-300"
                  }`}
                >
                  {useCustomSquad ? "✓ จัดทีมเอง" : "🧬 จัดทีมเอง"}
                </button>
              </div>

              {useCustomSquad ? (
                <div className="grid max-h-44 grid-cols-2 gap-1.5 overflow-y-auto pr-1">
                  {VIRUSES.map((v) => {
                    const picked = customIds.includes(v.id);
                    return (
                      <button
                        key={v.id}
                        onClick={() => toggleCustomVirus(v.id)}
                        className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-left text-xs cursor-pointer ${
                          picked
                            ? "border-amber-400 bg-amber-950/50 text-white"
                            : "border-slate-800 bg-slate-950/60 text-slate-300"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 truncate">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: v.color }}
                          />
                          <span className="truncate font-bold">{v.shortName}</span>
                        </div>
                        <span className="text-[9px] text-cyan-300">
                          {v.envelope === "enveloped"
                            ? "Env"
                            : v.envelope === "naked"
                            ? "Naked"
                            : "Prion"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {SQUAD_PRESETS.map((sq) => (
                    <button
                      key={sq.id}
                      onClick={() => setMySquad(sq.id)}
                      className={`w-full rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
                        mySquad === sq.id
                          ? "border-cyan-400 bg-cyan-950/50 text-white"
                          : "border-slate-800 bg-slate-950/50 text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <div className="text-xs font-black">{sq.name}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {sq.description}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Map Selector */}
            <div>
              <div className="mb-2 text-xs font-bold text-cyan-300">
                2. เลือกสมรภูมิอวัยวะ (Arena Map)
              </div>
              <div className="grid grid-cols-2 gap-2">
                {MAP_THEMES.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setMapId(m.id)}
                    className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                      mapId === m.id
                        ? "border-emerald-400 bg-emerald-950/40 text-white"
                        : "border-slate-800 bg-slate-950/50 text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    <div className="text-xs font-black truncate">{m.nameThai}</div>
                    <div className="text-[10px] text-slate-400 truncate">{m.name}</div>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Right: Play Mode Tabs */}
          <section className="flex flex-col justify-between space-y-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
            <div className="space-y-4">
              <div>
                <div className="mb-2 text-xs font-bold text-cyan-300">
                  3. เลือกโหมดการเล่น
                </div>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-950 p-1 border border-slate-800">
                  <button
                    onClick={() => setPlayTab("solo")}
                    className={`flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-bold cursor-pointer ${
                      playTab === "solo"
                        ? "bg-cyan-500 text-slate-950"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Swords className="h-3.5 w-3.5" /> Solo AI
                  </button>
                  <button
                    onClick={() => setPlayTab("hotseat")}
                    className={`flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-bold cursor-pointer ${
                      playTab === "hotseat"
                        ? "bg-amber-400 text-slate-950"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" /> 2P จอเดียว
                  </button>
                  <button
                    onClick={() => setPlayTab("online")}
                    className={`flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-bold cursor-pointer ${
                      playTab === "online"
                        ? "bg-emerald-400 text-slate-950"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Globe className="h-3.5 w-3.5" /> Online
                  </button>
                </div>
              </div>

              {playTab !== "online" ? (
                <div className="space-y-3">
                  {/* Virus Pet Captain Synergy Pill */}
                  {petCaptainName && (
                    <div className="flex items-center justify-between rounded-xl border border-amber-400/40 bg-amber-950/35 px-3 py-2 text-xs">
                      <span className="font-bold text-amber-200">
                        👑 กัปตัน Virus Pet: {petCaptainName}
                      </span>
                      <span className="rounded-md bg-amber-400/20 px-2 py-0.5 font-mono text-[10px] font-black text-amber-300">
                        +15% HP & ATK
                      </span>
                    </div>
                  )}

                  {/* Turn Timer & AI Difficulty Controls */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-400">
                        เวลาต่อเทิร์น
                      </label>
                      <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1">
                        {([15, 20, 25] as const).map((sec) => (
                          <button
                            key={sec}
                            onClick={() => setTurnSeconds(sec)}
                            className={`rounded-lg py-1 font-mono text-xs font-bold cursor-pointer ${
                              turnSeconds === sec
                                ? "bg-cyan-500 text-slate-950"
                                : "text-slate-400 hover:text-white"
                            }`}
                          >
                            {sec}s
                          </button>
                        ))}
                      </div>
                    </div>

                    {playTab === "solo" && (
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-400">
                          ความยาก AI Bot
                        </label>
                        <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1">
                          {(
                            [
                              { id: "easy", label: "ง่าย" },
                              { id: "normal", label: "ปกติ" },
                              { id: "hard", label: "โหด" },
                            ] as const
                          ).map((d) => (
                            <button
                              key={d.id}
                              onClick={() => setAiDifficulty(d.id)}
                              className={`rounded-lg py-1 text-xs font-bold cursor-pointer ${
                                aiDifficulty === d.id
                                  ? d.id === "hard"
                                    ? "bg-rose-500 text-white"
                                    : "bg-emerald-400 text-slate-950"
                                  : "text-slate-400 hover:text-white"
                              }`}
                            >
                              {d.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-300">
                      เลือกทีมคู่แข่ง ({playTab === "solo" ? "AI Bot" : "Player 2"})
                    </label>
                    <div className="space-y-1.5">
                      {SQUAD_PRESETS.map((sq) => (
                        <button
                          key={sq.id}
                          onClick={() => setEnemySquad(sq.id)}
                          className={`w-full rounded-xl border px-3 py-2 text-left text-xs transition cursor-pointer ${
                            enemySquad === sq.id
                              ? "border-rose-400 bg-rose-950/40 text-white font-bold"
                              : "border-slate-800 bg-slate-950/50 text-slate-400"
                          }`}
                        >
                          {sq.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : waitingRoom ? (
                <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-slate-950/80 p-4 text-center">
                  <div className="text-[11px] font-mono text-emerald-400 uppercase">
                    ONLINE ROOM CODE
                  </div>
                  <div className="inline-flex items-center gap-2">
                    <span className="font-mono text-3xl font-black tracking-widest text-white">
                      {waitingRoom.code}
                    </span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(waitingRoom.code);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                      }}
                      className="rounded-lg bg-slate-800 p-2 text-emerald-300 cursor-pointer"
                    >
                      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    </button>
                  </div>
                  <div className="space-y-1 text-left">
                    {Object.values(waitingRoom.players || {}).map((p) => (
                      <div
                        key={p.uid}
                        className="flex items-center justify-between rounded-lg bg-slate-900 px-3 py-1.5 text-xs"
                      >
                        <span className="font-bold text-white">
                          P{p.slot + 1}: {p.name}
                        </span>
                        <span className="font-mono text-[10px] text-cyan-300">
                          {p.squadId}
                        </span>
                      </div>
                    ))}
                  </div>
                  {waitingRoom.hostId === myUid ? (
                    <button
                      disabled={Object.keys(waitingRoom.players || {}).length < 2}
                      onClick={() => startOnlineRoom(waitingRoom.code)}
                      className="w-full rounded-xl bg-emerald-400 py-3 text-sm font-black text-slate-950 disabled:opacity-40 cursor-pointer"
                    >
                      เริ่มยิงปืนใหญ่ Online!
                    </button>
                  ) : (
                    <div className="text-xs font-bold text-cyan-300 animate-pulse">
                      รอโฮสต์กดเริ่มเกม...
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {onlineError && (
                    <div className="rounded-xl border border-rose-500/40 bg-rose-950/60 p-2.5 text-xs text-rose-200">
                      {onlineError}
                    </div>
                  )}
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>จำนวนผู้เล่นสูงสุด:</span>
                    <div className="flex gap-1.5">
                      {[2, 3, 4].map((n) => (
                        <button
                          key={n}
                          onClick={() => setMaxPlayers(n)}
                          className={`rounded-lg px-3 py-1 font-mono font-bold cursor-pointer ${
                            maxPlayers === n
                              ? "bg-emerald-400 text-slate-950"
                              : "bg-slate-800 text-slate-300"
                          }`}
                        >
                          {n}P
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={handleCreateRoom}
                    className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 py-3 text-sm font-black text-slate-950 cursor-pointer"
                  >
                    สร้างห้อง Online ใหม่
                  </button>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={roomInput}
                      onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                      placeholder="ใส่รหัสห้อง เช่น VWABCD"
                      maxLength={8}
                      className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 font-mono text-sm font-bold text-white uppercase focus:border-cyan-400 outline-none"
                    />
                    <button
                      onClick={handleJoinRoom}
                      className="rounded-xl bg-cyan-500 hover:bg-cyan-400 px-4 py-2.5 text-xs font-black text-slate-950 cursor-pointer"
                    >
                      เข้าร่วม
                    </button>
                  </div>
                </div>
              )}
            </div>

            {playTab !== "online" && (
              <button
                onClick={() => startLocalGame(playTab)}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 py-4 text-base font-black text-slate-950 shadow-lg shadow-cyan-500/25 active:scale-95 transition cursor-pointer"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>
                  {playTab === "solo"
                    ? "เริ่มศึก Solo vs AI (+EXP)"
                    : "เริ่มศึก 2P จอเดียว (+EXP)"}
                </span>
              </button>
            )}
          </section>
        </div>
      </div>

      {codexOpen && <CodexModal onClose={() => setCodexOpen(false)} />}
    </main>
  );
}
