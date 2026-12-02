"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type * as PhaserType from "phaser";
import type {
  ViroWormsScene,
  HudSnapshot,
  PlayerSlotConfig,
} from "@/lib/vetworms/game/ViroWormsScene";
import { sfx } from "@/lib/vetworms/game/sound";
import { QUIZZES } from "@/lib/vetworms/data/quizzes";
import { QuizQuestion, WeaponDef } from "@/lib/vetworms/data/types";
import {
  pushRoomAction,
  pushLiveMove,
  subscribeRoom,
  subscribeLiveMove,
  getOnlineRoomOnce,
  RoomAction,
  LiveMoveState,
} from "@/lib/vetworms/multiplayer";
import GameHUD from "@/components/vetworms/GameHUD";
import QuizModal from "@/components/vetworms/QuizModal";
import CodexModal from "@/components/vetworms/CodexModal";
import { useAuth } from "@/contexts/AuthContext";
import { useLiveTracking } from "@/hooks/useLiveTracking";
import { awardDailyCappedExp } from "@/lib/dailyExpCap";
import { Trophy, RotateCcw, Home, CheckCircle2, XCircle, BookOpen } from "lucide-react";

const INITIAL_HUD: HudSnapshot = {
  turnTeam: 0,
  turnNumber: 1,
  timeLeft: 30,
  wind: 0,
  activeUnitName: "-",
  activeUnitVirus: null,
  selectedWeaponId: "spike_missile",
  ammoMap: {},
  team0Hp: 300,
  team0MaxHp: 300,
  team1Hp: 300,
  team1MaxHp: 300,
  playerScores: [],
  phase: "aim",
  winner: null,
  isMyTurn: true,
  activeEventBanner: null,
  activeUnitStatuses: [],
  ropeAttached: false,
  parachuteActive: false,
};

function VetWormsArenaContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { appUser, user } = useAuth();
  const myUid = appUser?.uid || user?.uid || "";

  const mode = (params.get("mode") as "solo" | "hotseat" | "online") || "solo";
  const localTeam = Number(params.get("team") || "0") || 0;
  const squad0 = params.get("s0") || "enveloped_strike";
  const squad1 = params.get("s1") || "naked_tanks";
  const custom0Param = params.get("c0");
  const customTeam0Ids = custom0Param ? custom0Param.split(",").filter(Boolean) : undefined;
  const mapId = params.get("map") || "respiratory";
  const initialSeed = Number(params.get("seed") || "42");
  const turnSeconds = Number(params.get("turnSec") || "20") || 20;
  const aiDifficulty = (params.get("aiDiff") as "easy" | "normal" | "hard") || "normal";
  const roomCode = params.get("room") || "";
  const petCaptainName = appUser?.pet?.nickname || appUser?.pet?.virusName || "";

  const [rematchCount, setRematchCount] = useState(0);
  const seed = rematchCount === 0 ? initialSeed : initialSeed + rematchCount * 7919;

  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<ViroWormsScene | null>(null);
  const gameRef = useRef<PhaserType.Game | null>(null);
  const lastRemoteTurnRef = useRef<number>(0);
  const lastRemoteMoveTsRef = useRef<number>(0);
  const rewardSavedRef = useRef<boolean>(false);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [isOverviewZoom, setIsOverviewZoom] = useState(false);
  const [activeQuiz, setActiveQuiz] = useState<QuizQuestion | null>(null);
  const [unlockedWeapon, setUnlockedWeapon] = useState<WeaponDef | null>(null);
  const [killBanner, setKillBanner] = useState<string | null>(null);
  const [codexOpen, setCodexOpen] = useState(false);
  const [awardedExp, setAwardedExp] = useState<number | null>(null);
  const [quizHistory, setQuizHistory] = useState<
    { question: QuizQuestion; correct: boolean }[]
  >([]);
  const quizCorrectCount = quizHistory.filter((q) => q.correct).length;
  const quizCorrectRef = useRef(0);
  quizCorrectRef.current = quizCorrectCount;

  // Quota-conserving 2-phase Live Tracking
  useLiveTracking(
    "vetworms",
    hud.phase === "gameover" ? `จบศึก VetViro Worms (${mode})` : `กำลังสู้ VetViro Worms (${mode})`
  );

  useEffect(() => {
    let destroyed = false;

    async function initPhaser() {
      let playerConfigs: PlayerSlotConfig[] | undefined = undefined;
      if (mode === "online" && roomCode) {
        try {
          const room = await getOnlineRoomOnce(roomCode);
          if (room) {
            playerConfigs = Object.values(room.players || {})
              .sort((a, b) => a.slot - b.slot)
              .map((p) => ({
                name: p.name,
                squadId: p.squadId,
                customIds: p.customIds,
              }));
          }
        } catch {
          // fallback to default 2-team setup
        }
      }

      const Phaser = await import("phaser");
      const { ViroWormsScene } = await import("@/lib/vetworms/game/ViroWormsScene");
      if (destroyed || !containerRef.current) return;

      const scene = new ViroWormsScene();
      sceneRef.current = scene;

      const game = new Phaser.Game({
        type: Phaser.AUTO,
        parent: containerRef.current,
        width: window.innerWidth,
        height: window.innerHeight,
        backgroundColor: "#090d16",
        scale: {
          mode: Phaser.Scale.RESIZE,
          autoCenter: Phaser.Scale.CENTER_BOTH,
        },
        scene: [scene],
      });
      gameRef.current = game;

      game.scene.start("ViroWormsScene", {
        mode,
        localTeam,
        team0SquadId: squad0,
        team1SquadId: squad1,
        customTeam0Ids,
        playerConfigs,
        mapId,
        seed,
        turnSeconds,
        aiDifficulty,
        petCaptainName: petCaptainName || undefined,
        onHudUpdate: (snap: HudSnapshot) => setHud(snap),
        onCrateQuiz: () => {
          const q = QUIZZES[Math.floor(Math.random() * QUIZZES.length)];
          setActiveQuiz(q);
        },
        onWeaponUnlocked: (weapon: WeaponDef) => {
          setUnlockedWeapon(weapon);
          setTimeout(() => setUnlockedWeapon(null), 6500);
        },
        onKillAnnouncement: (label: string) => {
          setKillBanner(label);
          setTimeout(() => setKillBanner(null), 2600);
        },
        onLocalShot: (action: RoomAction) => {
          if (mode === "online" && roomCode) {
            pushRoomAction(roomCode, action).catch(() => {});
          }
        },
        onLocalMove: (move: LiveMoveState) => {
          if (mode === "online" && roomCode) {
            pushLiveMove(roomCode, move).catch(() => {});
          }
        },
        onGameOver: (winner: number) => {
          if (rewardSavedRef.current || !myUid) return;
          rewardSavedRef.current = true;
          const won = mode === "hotseat" ? true : winner === localTeam;
          const correctTotal = quizCorrectRef.current;
          const rawScore = (won ? 500 : 150) + correctTotal * 100;
          const intendedExp = Math.min(150, (won ? 90 : 40) + correctTotal * 20);

          awardDailyCappedExp(
            myUid,
            "vetworms",
            `VetViro Worms (${mode.toUpperCase()})`,
            rawScore,
            intendedExp
          )
            .then((res) => setAwardedExp(res.awardedExp))
            .catch(() => setAwardedExp(0));
        },
      });
    }

    initPhaser();

    const unlockAudio = () => {
      sfx.startBgm();
    };
    window.addEventListener("pointerdown", unlockAudio, { once: true });
    sfx.startBgm();

    return () => {
      destroyed = true;
      window.removeEventListener("pointerdown", unlockAudio);
      sfx.stopBgm();
      gameRef.current?.destroy(true);
      gameRef.current = null;
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rematchCount]);

  // Online RTDB action & real-time movement listeners (0 Firestore reads/writes!)
  useEffect(() => {
    if (mode !== "online" || !roomCode) return;
    const unsubRoom = subscribeRoom(roomCode, (room) => {
      if (!room?.lastAction) return;
      const act = room.lastAction;
      if (
        act.actorTeam !== localTeam &&
        act.turnNumber > lastRemoteTurnRef.current
      ) {
        lastRemoteTurnRef.current = act.turnNumber;
        sceneRef.current?.applyRemoteAction(act);
      }
    });
    const unsubMove = subscribeLiveMove(roomCode, (move) => {
      if (!move || move.timestamp <= lastRemoteMoveTsRef.current) return;
      lastRemoteMoveTsRef.current = move.timestamp;
      if (move.actorTeam !== localTeam) {
        sceneRef.current?.applyRemoteMove(move);
      }
    });
    return () => {
      unsubRoom();
      unsubMove();
    };
  }, [mode, roomCode, localTeam]);

  return (
    <div className="fixed inset-0 z-40 h-screen w-screen overflow-hidden bg-[#090d16]">
      <div ref={containerRef} className="h-full w-full touch-none" />

      <GameHUD
        hud={hud}
        muted={muted}
        isOverviewZoom={isOverviewZoom}
        onToggleMute={() => {
          const next = !muted;
          sfx.setMuted(next);
          setMuted(next);
        }}
        onToggleZoom={() => {
          if (sceneRef.current) {
            setIsOverviewZoom(sceneRef.current.toggleOverviewZoom());
          }
        }}
        onSwitchUnit={() => sceneRef.current?.switchUnit()}
        onSkipTurn={() => sceneRef.current?.skipTurn()}
        onMoveLeft={(down) => {
          if (sceneRef.current) sceneRef.current.moveLeft = down;
        }}
        onMoveRight={(down) => {
          if (sceneRef.current) sceneRef.current.moveRight = down;
        }}
        onJump={() => sceneRef.current?.triggerJump()}
        onAdjustAim={(da, dp) => sceneRef.current?.adjustAim(da, dp)}
        onSetAim={(a, p) => sceneRef.current?.setAim(a, p)}
        onFire={() => sceneRef.current?.fireWeapon()}
        onSelectWeapon={(id) => sceneRef.current?.selectWeapon(id)}
        onOpenCodex={() => setCodexOpen(true)}
        onExit={() => router.push("/student/play/vetworms")}
      />

      {killBanner && (
        <div className="pointer-events-none fixed left-1/2 top-24 z-40 -translate-x-1/2 animate-bounce rounded-2xl border-2 border-rose-500 bg-slate-950/90 px-6 py-2.5 text-center text-2xl font-black tracking-wider text-rose-400 shadow-2xl shadow-rose-500/40 backdrop-blur-md sm:text-3xl">
          {killBanner}
        </div>
      )}

      {unlockedWeapon && (
        <div className="pointer-events-auto fixed left-1/2 top-20 z-40 w-[92%] max-w-md -translate-x-1/2 animate-bounce rounded-2xl border-2 border-amber-400 bg-slate-900/95 p-3 shadow-2xl shadow-amber-500/25 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-3xl">
              {unlockedWeapon.icon}
            </div>
            <div className="flex-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                ปลดล็อกอาวุธใหม่ & สวมใส่ให้แล้ว!
              </div>
              <div className="text-sm font-black text-white">
                {unlockedWeapon.nameThai}
              </div>
              <div className="mt-0.5 text-[11px] text-cyan-200">
                วิธีใช้: ลากนิ้วเล็งที่ตัวไวรัส (หรือกด ▲/▼) แล้วกดปุ่ม{" "}
                <strong className="text-rose-400">&quot;ยิง!&quot;</strong> มุมขวาล่างได้เลย
              </div>
            </div>
            <button
              onClick={() => setUnlockedWeapon(null)}
              className="rounded-lg bg-slate-800 px-2 py-1 text-xs font-bold text-slate-300 cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {activeQuiz && (
        <QuizModal
          question={activeQuiz}
          onComplete={(correct) => {
            setQuizHistory((prev) => [
              ...prev,
              { question: activeQuiz, correct },
            ]);
            setActiveQuiz(null);
            sceneRef.current?.grantQuizReward(correct);
          }}
        />
      )}

      {codexOpen && <CodexModal onClose={() => setCodexOpen(false)} />}

      {hud.phase === "gameover" && hud.winner !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md">
          <div className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-3xl border border-amber-400/40 bg-slate-900 p-4 shadow-2xl">
            <div className="text-center">
              <Trophy className="mx-auto h-12 w-12 text-amber-400" />
              <h2 className="mt-2 text-2xl font-black text-white">
                {hud.playerScores[hud.winner]?.name
                  ? `${hud.playerScores[hud.winner].name} ชนะ!`
                  : hud.winner === 0
                  ? "TEAM A ชนะ!"
                  : "TEAM B ชนะ!"}
              </h2>
              <p className="mt-1 text-xs text-slate-300">
                คะแนน Quiz รวม: {quizCorrectCount} / {quizHistory.length} ข้อ
              </p>

              {/* VirusGO EXP & Empire Biomass Reward Pills */}
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <span className="rounded-xl border border-amber-500/40 bg-amber-950/60 px-3 py-1.5 text-xs font-mono font-black text-amber-300">
                  🎉 {awardedExp !== null ? `+${awardedExp} EXP` : "กำลังบันทึก EXP..."}
                </span>
                {awardedExp !== null && awardedExp > 0 && (
                  <span className="rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-3 py-1.5 text-xs font-mono font-black text-emerald-300">
                    🧬 +{Math.round(awardedExp * 0.8)} Empire Biomass
                  </span>
                )}
              </div>
            </div>

            {/* Post-Match Study Report */}
            <div className="mt-4 flex-1 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-cyan-300">
                <BookOpen className="h-4 w-4" /> สรุปทบทวนความรู้หลังจบเกม (Study Report)
              </div>
              {quizHistory.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  แมตช์นี้ยังไม่ได้เปิดกล่อง Quiz ลองเก็บกล่องเสบียงสีเขียวกลางฉากในรอบหน้าดูนะครับ!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {quizHistory.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5 text-left"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[11px] font-bold text-white">
                          {idx + 1}. [{item.question.chapter}] {item.question.question}
                        </span>
                        {item.correct ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                        ) : (
                          <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                        )}
                      </div>
                      <div className="mt-1 text-[11px] font-semibold text-emerald-300">
                        คำตอบที่ถูก: {item.question.options[item.question.correctIndex]}
                      </div>
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {item.question.explanation}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-3 flex shrink-0 gap-3">
              <button
                onClick={() => {
                  rewardSavedRef.current = false;
                  setAwardedExp(null);
                  setQuizHistory([]);
                  setHud(INITIAL_HUD);
                  setRematchCount((c) => c + 1);
                }}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-cyan-500 py-3 text-sm font-black text-slate-950 active:scale-95 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" /> เล่นอีกครั้ง (ทันที)
              </button>
              <button
                onClick={() => router.push("/student/play/vetworms")}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 py-3 text-sm font-bold text-white active:scale-95 cursor-pointer"
              >
                <Home className="h-4 w-4" /> หน้าล็อบบี้
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function VetWormsArenaPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-[#090d16] text-cyan-400">
          กำลังโหลดสมรภูมิ VetViro Worms...
        </div>
      }
    >
      <VetWormsArenaContent />
    </Suspense>
  );
}
