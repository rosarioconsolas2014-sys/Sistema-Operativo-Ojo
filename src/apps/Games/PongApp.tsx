import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useOS } from '../../context/OSContext';
import {
  Play,
  Pause,
  RefreshCw,
  Trophy,
  Users,
  User,
  Volume2,
  VolumeX,
  Home,
  Sparkles,
  Keyboard,
} from 'lucide-react';
import { gameAudio, loadGameData, saveGameData, SoundConfig } from './gameUtils';

type GameMode = '1P' | '2P';
type AIDifficulty = 'easy' | 'normal' | 'hard';
type ScreenPhase = 'menu' | 'playing' | 'paused' | 'gameover';
type P1ControlScheme = 'ws' | 'az';
type P2ControlScheme = 'arrows' | 'ik';

interface MatchRecord {
  date: string;
  mode: GameMode;
  score1: number;
  score2: number;
  winner: string;
}

interface PongStats {
  matchesPlayed: number;
  wins1P: number;
  losses1P: number;
  bestRally: number;
  history: MatchRecord[];
  mode: GameMode;
  difficulty: AIDifficulty;
  targetScore: number;
  p1Keys: P1ControlScheme;
  p2Keys: P2ControlScheme;
  sound: SoundConfig;
}

const STORAGE_KEY = 'win11_game_pong_v2';

const DEFAULT_STATS: PongStats = {
  matchesPlayed: 0,
  wins1P: 0,
  losses1P: 0,
  bestRally: 0,
  history: [],
  mode: '1P',
  difficulty: 'normal',
  targetScore: 10,
  p1Keys: 'ws',
  p2Keys: 'arrows',
  sound: { enabled: true, volume: 0.7 },
};

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
}

const COURT_WIDTH = 820;
const COURT_HEIGHT = 480;
const PADDLE_WIDTH = 14;
const PADDLE_HEIGHT = 86;
const BALL_RADIUS = 7;

export const PongApp: React.FC = () => {
  const { addNotification } = useOS();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [stats, setStats] = useState<PongStats>(() => loadGameData(STORAGE_KEY, DEFAULT_STATS));
  const [mode, setMode] = useState<GameMode>(stats.mode);
  const [difficulty, setDifficulty] = useState<AIDifficulty>(stats.difficulty);
  const [targetScore, setTargetScore] = useState<number>(stats.targetScore);
  const [p1Keys, setP1Keys] = useState<P1ControlScheme>(stats.p1Keys);
  const [p2Keys, setP2Keys] = useState<P2ControlScheme>(stats.p2Keys);
  const [sound, setSound] = useState<SoundConfig>(stats.sound);

  const [phase, setPhase] = useState<ScreenPhase>('menu');
  const [score1, setScore1] = useState<number>(0);
  const [score2, setScore2] = useState<number>(0);
  const [winner, setWinner] = useState<string | null>(null);
  const [currentRally, setCurrentRally] = useState<number>(0);
  const [maxMatchRally, setMaxMatchRally] = useState<number>(0);
  const [scoreFlash, setScoreFlash] = useState<1 | 2 | null>(null);

  const phaseRef = useRef<ScreenPhase>(phase);
  const modeRef = useRef<GameMode>(mode);
  const diffRef = useRef<AIDifficulty>(difficulty);
  const targetRef = useRef<number>(targetScore);
  const p1KeysRef = useRef<P1ControlScheme>(p1Keys);
  const p2KeysRef = useRef<P2ControlScheme>(p2Keys);
  const soundRef = useRef<SoundConfig>(sound);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  useEffect(() => {
    diffRef.current = difficulty;
  }, [difficulty]);
  useEffect(() => {
    targetRef.current = targetScore;
  }, [targetScore]);
  useEffect(() => {
    p1KeysRef.current = p1Keys;
  }, [p1Keys]);
  useEffect(() => {
    p2KeysRef.current = p2Keys;
  }, [p2Keys]);
  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);

  useEffect(() => {
    saveGameData(STORAGE_KEY, {
      ...stats,
      mode,
      difficulty,
      targetScore,
      p1Keys,
      p2Keys,
      sound,
    });
  }, [stats, mode, difficulty, targetScore, p1Keys, p2Keys, sound]);

  const simRef = useRef({
    p1Y: COURT_HEIGHT / 2 - PADDLE_HEIGHT / 2,
    p2Y: COURT_HEIGHT / 2 - PADDLE_HEIGHT / 2,
    p1Flash: 0,
    p2Flash: 0,
    ballX: COURT_WIDTH / 2,
    ballY: COURT_HEIGHT / 2,
    ballVx: 6,
    ballVy: 2.5,
    baseSpeed: 6,
    serveFreeze: 0.45,
    rally: 0,
    maxRally: 0,
    score1: 0,
    score2: 0,
    aiAimOffset: 0,
    trail: [] as Array<{ x: number; y: number }>,
    sparks: [] as Spark[],
    keysDown: new Set<string>(),
  });

  const resetBall = useCallback((towardsPlayer: 1 | 2) => {
    const s = simRef.current;
    s.ballX = COURT_WIDTH / 2;
    s.ballY = COURT_HEIGHT / 2;
    s.baseSpeed = 6.2;
    const dir = towardsPlayer === 1 ? -1 : 1;
    const angle = (Math.random() * 0.54 - 0.27) * Math.PI;
    s.ballVx = dir * Math.cos(angle) * s.baseSpeed;
    s.ballVy = Math.sin(angle) * s.baseSpeed;
    s.serveFreeze = 0.45;
    s.rally = 0;
    s.trail = [];
    s.aiAimOffset = (Math.random() - 0.5) * 34;
    setCurrentRally(0);
  }, []);

  const startNewMatch = useCallback(() => {
    const s = simRef.current;
    s.p1Y = COURT_HEIGHT / 2 - PADDLE_HEIGHT / 2;
    s.p2Y = COURT_HEIGHT / 2 - PADDLE_HEIGHT / 2;
    s.p1Flash = 0;
    s.p2Flash = 0;
    s.score1 = 0;
    s.score2 = 0;
    s.maxRally = 0;
    s.sparks = [];
    setScore1(0);
    setScore2(0);
    setWinner(null);
    setMaxMatchRally(0);
    setScoreFlash(null);
    resetBall(Math.random() > 0.5 ? 1 : 2);
    setPhase('playing');
    gameAudio.play('click', soundRef.current);
    containerRef.current?.focus();
  }, [resetBall]);

  // Keyboard listener scoped cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (
        containerRef.current &&
        !containerRef.current.contains(document.activeElement) &&
        document.activeElement !== document.body
      ) {
        return;
      }

      const lower = e.key.toLowerCase();
      simRef.current.keysDown.add(e.key);
      simRef.current.keysDown.add(lower);

      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
      }

      if (lower === 'p') {
        if (phaseRef.current === 'playing' || phaseRef.current === 'paused') {
          e.preventDefault();
          setPhase(phaseRef.current === 'playing' ? 'paused' : 'playing');
        }
      } else if (e.key === ' ' || e.key === 'Enter') {
        if (phaseRef.current === 'menu' || phaseRef.current === 'gameover') {
          e.preventDefault();
          startNewMatch();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      simRef.current.keysDown.delete(e.key);
      simRef.current.keysDown.delete(e.key.toLowerCase());
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [startNewMatch]);

  // 60fps Delta-Time Loop
  useEffect(() => {
    if (phase === 'menu') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();

    const spawnSparks = (x: number, y: number, color: string, count = 12) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 190;
        simRef.current.sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          color,
          life: 0,
          maxLife: 0.35 + Math.random() * 0.25,
        });
      }
    };

    const finishMatch = (winnerLabel: string, p1Won: boolean) => {
      const s = simRef.current;
      setWinner(winnerLabel);
      setPhase('gameover');
      gameAudio.play(p1Won || modeRef.current === '2P' ? 'win' : 'lose', soundRef.current);

      const rec: MatchRecord = {
        date: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        mode: modeRef.current,
        score1: s.score1,
        score2: s.score2,
        winner: winnerLabel,
      };

      setStats((prev) => ({
        ...prev,
        matchesPlayed: prev.matchesPlayed + 1,
        wins1P: modeRef.current === '1P' && p1Won ? prev.wins1P + 1 : prev.wins1P,
        losses1P: modeRef.current === '1P' && !p1Won ? prev.losses1P + 1 : prev.losses1P,
        bestRally: Math.max(prev.bestRally, s.maxRally),
        history: [rec, ...prev.history].slice(0, 6),
      }));

      addNotification('Pong', `Partido finalizado · Ganador: ${winnerLabel}`, 'Pong');
    };

    const loop = (now: number) => {
      const rawDt = (now - lastTs) / 1000;
      lastTs = now;
      const dt = Math.min(0.04, Math.max(0.001, rawDt));
      const dtScale = dt * 60; // normalized to 60fps units

      const s = simRef.current;

      // Decay flashes & sparks even after point/match
      if (s.p1Flash > 0) s.p1Flash = Math.max(0, s.p1Flash - dt * 4);
      if (s.p2Flash > 0) s.p2Flash = Math.max(0, s.p2Flash - dt * 4);
      for (let i = s.sparks.length - 1; i >= 0; i--) {
        const sp = s.sparks[i];
        sp.life += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        if (sp.life >= sp.maxLife) s.sparks.splice(i, 1);
      }

      if (phaseRef.current === 'playing') {
        const paddleSpeed = 7.2 * dtScale;
        const p1Up = p1KeysRef.current === 'ws' ? 'w' : 'a';
        const p1Down = p1KeysRef.current === 'ws' ? 's' : 'z';

        if (s.keysDown.has(p1Up) || (modeRef.current === '1P' && s.keysDown.has('ArrowUp'))) {
          s.p1Y = Math.max(8, s.p1Y - paddleSpeed);
        }
        if (s.keysDown.has(p1Down) || (modeRef.current === '1P' && s.keysDown.has('ArrowDown'))) {
          s.p1Y = Math.min(COURT_HEIGHT - PADDLE_HEIGHT - 8, s.p1Y + paddleSpeed);
        }

        if (modeRef.current === '2P') {
          const p2Up = p2KeysRef.current === 'arrows' ? 'ArrowUp' : 'i';
          const p2Down = p2KeysRef.current === 'arrows' ? 'ArrowDown' : 'k';
          if (s.keysDown.has(p2Up)) s.p2Y = Math.max(8, s.p2Y - paddleSpeed);
          if (s.keysDown.has(p2Down))
            s.p2Y = Math.min(COURT_HEIGHT - PADDLE_HEIGHT - 8, s.p2Y + paddleSpeed);
        } else {
          // Balanced AI: returns toward center when ball goes away, tracks with aim offset when incoming
          const aiSpeedCfg = { easy: 3.9, normal: 5.5, hard: 7.1 }[diffRef.current];
          const aiBuffer = { easy: 24, normal: 14, hard: 7 }[diffRef.current];
          const paddleCenter = s.p2Y + PADDLE_HEIGHT / 2;
          const targetY =
            s.ballVx > 0 ? s.ballY + s.aiAimOffset : COURT_HEIGHT / 2;

          if (paddleCenter < targetY - aiBuffer) {
            s.p2Y = Math.min(COURT_HEIGHT - PADDLE_HEIGHT - 8, s.p2Y + aiSpeedCfg * dtScale);
          } else if (paddleCenter > targetY + aiBuffer) {
            s.p2Y = Math.max(8, s.p2Y - aiSpeedCfg * dtScale);
          }
        }

        if (s.serveFreeze > 0) {
          s.serveFreeze = Math.max(0, s.serveFreeze - dt);
        } else {
          s.trail.push({ x: s.ballX, y: s.ballY });
          if (s.trail.length > 10) s.trail.shift();

          s.ballX += s.ballVx * dtScale;
          s.ballY += s.ballVy * dtScale;

          // Wall bounce
          if (s.ballY - BALL_RADIUS <= 6) {
            s.ballY = 6 + BALL_RADIUS;
            s.ballVy = Math.abs(s.ballVy);
            spawnSparks(s.ballX, s.ballY, '#38bdf8', 6);
            gameAudio.play('wall', soundRef.current);
          } else if (s.ballY + BALL_RADIUS >= COURT_HEIGHT - 6) {
            s.ballY = COURT_HEIGHT - 6 - BALL_RADIUS;
            s.ballVy = -Math.abs(s.ballVy);
            spawnSparks(s.ballX, s.ballY, '#38bdf8', 6);
            gameAudio.play('wall', soundRef.current);
          }

          // P1 Paddle Collision
          const p1Left = 28;
          const p1Right = p1Left + PADDLE_WIDTH;
          if (
            s.ballVx < 0 &&
            s.ballX - BALL_RADIUS <= p1Right &&
            s.ballX + BALL_RADIUS >= p1Left &&
            s.ballY + BALL_RADIUS >= s.p1Y &&
            s.ballY - BALL_RADIUS <= s.p1Y + PADDLE_HEIGHT
          ) {
            const hitNorm = Math.max(
              -1,
              Math.min(1, (s.ballY - (s.p1Y + PADDLE_HEIGHT / 2)) / (PADDLE_HEIGHT / 2))
            );
            const angle = hitNorm * (Math.PI / 3.2);
            s.baseSpeed = Math.min(13.8, s.baseSpeed + 0.35);
            s.ballVx = Math.cos(angle) * s.baseSpeed;
            s.ballVy = Math.sin(angle) * s.baseSpeed;
            s.ballX = p1Right + BALL_RADIUS;
            s.p1Flash = 1;
            s.aiAimOffset =
              (Math.random() - 0.5) *
              (diffRef.current === 'easy' ? 56 : diffRef.current === 'normal' ? 34 : 18);

            s.rally += 1;
            s.maxRally = Math.max(s.maxRally, s.rally);
            setCurrentRally(s.rally);
            setMaxMatchRally(s.maxRally);
            spawnSparks(p1Right, s.ballY, '#38bdf8', 12);
            gameAudio.play('hit', soundRef.current);
          }

          // P2 / AI Paddle Collision
          const p2Right = COURT_WIDTH - 28;
          const p2Left = p2Right - PADDLE_WIDTH;
          if (
            s.ballVx > 0 &&
            s.ballX + BALL_RADIUS >= p2Left &&
            s.ballX - BALL_RADIUS <= p2Right &&
            s.ballY + BALL_RADIUS >= s.p2Y &&
            s.ballY - BALL_RADIUS <= s.p2Y + PADDLE_HEIGHT
          ) {
            const hitNorm = Math.max(
              -1,
              Math.min(1, (s.ballY - (s.p2Y + PADDLE_HEIGHT / 2)) / (PADDLE_HEIGHT / 2))
            );
            const angle = hitNorm * (Math.PI / 3.2);
            s.baseSpeed = Math.min(13.8, s.baseSpeed + 0.35);
            s.ballVx = -Math.cos(angle) * s.baseSpeed;
            s.ballVy = Math.sin(angle) * s.baseSpeed;
            s.ballX = p2Left - BALL_RADIUS;
            s.p2Flash = 1;

            s.rally += 1;
            s.maxRally = Math.max(s.maxRally, s.rally);
            setCurrentRally(s.rally);
            setMaxMatchRally(s.maxRally);
            spawnSparks(p2Left, s.ballY, modeRef.current === '1P' ? '#fb7185' : '#c084fc', 12);
            gameAudio.play('hit', soundRef.current);
          }

          // Goals
          if (s.ballX < -BALL_RADIUS) {
            s.score2 += 1;
            setScore2(s.score2);
            setScoreFlash(2);
            setTimeout(() => setScoreFlash(null), 400);
            spawnSparks(12, s.ballY, '#fb7185', 20);
            gameAudio.play('score', soundRef.current);

            if (s.score2 >= targetRef.current) {
              const wName = modeRef.current === '1P' ? 'Computadora' : 'Jugador 2';
              finishMatch(wName, false);
            } else {
              resetBall(1);
            }
          } else if (s.ballX > COURT_WIDTH + BALL_RADIUS) {
            s.score1 += 1;
            setScore1(s.score1);
            setScoreFlash(1);
            setTimeout(() => setScoreFlash(null), 400);
            spawnSparks(COURT_WIDTH - 12, s.ballY, '#38bdf8', 20);
            gameAudio.play('score', soundRef.current);

            if (s.score1 >= targetRef.current) {
              finishMatch('Jugador 1', true);
            } else {
              resetBall(2);
            }
          }
        }
      }

      // --- Render Modern Court ---
      const bgGrad = ctx.createLinearGradient(0, 0, COURT_WIDTH, COURT_HEIGHT);
      bgGrad.addColorStop(0, '#070b14');
      bgGrad.addColorStop(0.5, '#0b1222');
      bgGrad.addColorStop(1, '#070b14');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, COURT_WIDTH, COURT_HEIGHT);

      // Court outer border
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, COURT_WIDTH - 8, COURT_HEIGHT - 8);

      // Center circle & dashed net
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(COURT_WIDTH / 2, COURT_HEIGHT / 2, 62, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(COURT_WIDTH / 2, 10);
      ctx.lineTo(COURT_WIDTH / 2, COURT_HEIGHT - 10);
      ctx.stroke();
      ctx.setLineDash([]);

      // Motion Trail
      for (let i = 0; i < s.trail.length; i++) {
        const pt = s.trail[i];
        const ratio = (i + 1) / s.trail.length;
        ctx.fillStyle = `rgba(56, 189, 248, ${ratio * 0.28})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, BALL_RADIUS * ratio * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }

      // P1 Paddle
      ctx.save();
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 12 + s.p1Flash * 16;
      ctx.fillStyle = s.p1Flash > 0.2 ? '#e0f2fe' : '#38bdf8';
      ctx.beginPath();
      ctx.roundRect(28, s.p1Y, PADDLE_WIDTH, PADDLE_HEIGHT, 7);
      ctx.fill();
      ctx.restore();

      // P2 / AI Paddle
      const p2Base = modeRef.current === '1P' ? '#fb7185' : '#c084fc';
      ctx.save();
      ctx.shadowColor = p2Base;
      ctx.shadowBlur = 12 + s.p2Flash * 16;
      ctx.fillStyle = s.p2Flash > 0.2 ? '#ffe4e6' : p2Base;
      ctx.beginPath();
      ctx.roundRect(COURT_WIDTH - 28 - PADDLE_WIDTH, s.p2Y, PADDLE_WIDTH, PADDLE_HEIGHT, 7);
      ctx.fill();
      ctx.restore();

      // Ball
      ctx.save();
      const speedGlow = s.baseSpeed > 10 ? '#facc15' : '#ffffff';
      ctx.shadowColor = speedGlow;
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.ballX, s.ballY, BALL_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Sparks
      for (const sp of s.sparks) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - sp.life / sp.maxLife);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [phase, addNotification, resetBall]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'playing' || mode !== '1P') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleY = COURT_HEIGHT / rect.height;
    const y = (e.clientY - rect.top) * scaleY;
    simRef.current.p1Y = Math.max(8, Math.min(COURT_HEIGHT - PADDLE_HEIGHT - 8, y - PADDLE_HEIGHT / 2));
  };

  // --- Screen 1: Main Menu ---
  if (phase === 'menu') {
    return (
      <div className="flex-1 flex flex-col h-full bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950/70 text-white p-4 sm:p-6 overflow-auto select-none">
        <div className="m-auto w-full max-w-xl rounded-2xl bg-slate-900/85 backdrop-blur-xl border border-white/15 shadow-2xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-600 flex items-center justify-center shadow-lg text-white font-black text-xl">
                🏓
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Pong Arena</h1>
                <p className="text-xs text-slate-400">
                  Duelos arcade de reflejos contra la IA equilibrada o un amigo en el mismo teclado.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {sound.enabled && (
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={sound.volume}
                  onChange={(e) => setSound((s) => ({ ...s, volume: Number(e.target.value) }))}
                  className="w-16 accent-sky-400 cursor-pointer"
                  title={`Volumen: ${Math.round(sound.volume * 100)}%`}
                />
              )}
              <button
                type="button"
                onClick={() => setSound((s) => ({ ...s, enabled: !s.enabled }))}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition cursor-pointer"
                title={sound.enabled ? 'Silenciar' : 'Activar sonido'}
              >
                {sound.enabled ? <Volume2 size={16} className="text-sky-400" /> : <VolumeX size={16} className="text-rose-300" />}
              </button>
            </div>
          </div>

          {/* Mode */}
          <div className="grid grid-cols-2 gap-2.5 mb-4">
            <button
              type="button"
              onClick={() => setMode('1P')}
              className={`p-3 rounded-xl border flex items-center gap-2.5 text-left transition cursor-pointer ${
                mode === '1P'
                  ? 'bg-sky-500/20 border-sky-400 ring-2 ring-sky-500/30'
                  : 'bg-white/5 border-white/10 hover:bg-white/10'
              }`}
            >
              <User size={18} className="text-sky-400 shrink-0" />
              <div>
                <div className="font-bold text-xs">1 Jugador vs IA</div>
                <div className="text-[10.5px] text-slate-300">Teclado o ratón</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setMode('2P')}
              className={`p-3 rounded-xl border flex items-center gap-2.5 text-left transition cursor-pointer ${
                mode === '2P'
                  ? 'bg-purple-500/20 border-purple-400 ring-2 ring-purple-500/30'
                  : 'bg-white/5 border-white/10 hover:bg-white/10'
              }`}
            >
              <Users size={18} className="text-purple-400 shrink-0" />
              <div>
                <div className="font-bold text-xs">2 Jugadores Local</div>
                <div className="text-[10.5px] text-slate-300">Mismo teclado</div>
              </div>
            </button>
          </div>

          {/* Difficulty & Target Score */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
            {mode === '1P' && (
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Dificultad de la IA
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['easy', 'normal', 'hard'] as AIDifficulty[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDifficulty(d)}
                      className={`py-2 rounded-lg border text-xs transition cursor-pointer ${
                        difficulty === d
                          ? 'bg-sky-500/20 border-sky-400 font-bold'
                          : 'bg-white/5 border-white/10 hover:bg-white/10 text-slate-300'
                      }`}
                    >
                      {d === 'easy' ? 'Fácil' : d === 'normal' ? 'Normal' : 'Difícil'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className={mode === '2P' ? 'sm:col-span-2' : ''}>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                Puntos para ganar
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {[5, 7, 10, 15].map((pts) => (
                  <button
                    key={pts}
                    type="button"
                    onClick={() => setTargetScore(pts)}
                    className={`py-2 rounded-lg border text-xs font-mono transition cursor-pointer ${
                      targetScore === pts
                        ? 'bg-amber-400/20 border-amber-400 text-amber-300 font-bold'
                        : 'bg-white/5 border-white/10 hover:bg-white/10 text-slate-300'
                    }`}
                  >
                    {pts}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Configurable Controls */}
          <div className="mb-4 p-3 rounded-xl bg-white/5 border border-white/10">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-2">
              <Keyboard size={12} /> Configuración de Controles
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="flex items-center justify-between gap-2 bg-slate-950/50 px-2.5 py-1.5 rounded-lg">
                <span className="text-sky-300 font-semibold">Jugador 1:</span>
                <select
                  value={p1Keys}
                  onChange={(e) => setP1Keys(e.target.value as P1ControlScheme)}
                  className="bg-slate-800 border border-slate-700 rounded px-2 py-0.5 text-xs outline-none cursor-pointer"
                >
                  <option value="ws">W / S {mode === '1P' ? '(o ↑/↓)' : ''}</option>
                  <option value="az">A / Z {mode === '1P' ? '(o ↑/↓)' : ''}</option>
                </select>
              </div>
              {mode === '2P' && (
                <div className="flex items-center justify-between gap-2 bg-slate-950/50 px-2.5 py-1.5 rounded-lg">
                  <span className="text-purple-300 font-semibold">Jugador 2:</span>
                  <select
                    value={p2Keys}
                    onChange={(e) => setP2Keys(e.target.value as P2ControlScheme)}
                    className="bg-slate-800 border border-slate-700 rounded px-2 py-0.5 text-xs outline-none cursor-pointer"
                  >
                    <option value="arrows">Flechas ↑ / ↓</option>
                    <option value="ik">Teclas I / K</option>
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Records */}
          <div className="grid grid-cols-3 gap-2 mb-5">
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-center">
              <div className="text-[10px] uppercase text-slate-400">Partidos</div>
              <div className="font-mono font-bold text-base">{stats.matchesPlayed}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-center">
              <div className="text-[10px] uppercase text-slate-400">Victorias 1P</div>
              <div className="font-mono font-bold text-base text-emerald-300">{stats.wins1P}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-center">
              <div className="text-[10px] uppercase text-slate-400">Mejor Rally</div>
              <div className="font-mono font-bold text-base text-amber-300">{stats.bestRally}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={startNewMatch}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-black text-sm shadow-lg flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Play size={17} className="fill-white" />
            Jugar
          </button>
        </div>
      </div>
    );
  }

  const p1Label = p1Keys === 'ws' ? 'W / S' : 'A / Z';
  const p2Label = p2Keys === 'arrows' ? '↑ / ↓' : 'I / K';

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      className="relative flex-1 flex flex-col h-full bg-slate-950 text-slate-100 select-none outline-none overflow-hidden"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-slate-900/90 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPhase('menu')}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"
            title="Menú principal"
          >
            <Home size={15} />
          </button>
          <span className="font-bold text-sm text-sky-400">Pong</span>
          <span className="px-2 py-0.5 rounded bg-white/10 text-[11px] font-semibold">
            {mode === '1P'
              ? `vs IA (${difficulty === 'easy' ? 'Fácil' : difficulty === 'normal' ? 'Normal' : 'Difícil'})`
              : '2 Jugadores'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPhase(phase === 'paused' ? 'playing' : 'paused')}
            disabled={phase === 'gameover'}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 transition cursor-pointer"
            title="Pausar (P)"
          >
            {phase === 'paused' ? <Play size={14} className="text-emerald-400" /> : <Pause size={14} />}
          </button>
          <button
            type="button"
            onClick={() => setSound((s) => ({ ...s, enabled: !s.enabled }))}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"
            title={sound.enabled ? 'Silenciar' : 'Activar sonido'}
          >
            {sound.enabled ? <Volume2 size={14} /> : <VolumeX size={14} className="text-rose-300" />}
          </button>
          <button
            type="button"
            onClick={startNewMatch}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs transition cursor-pointer"
          >
            <RefreshCw size={12} />
            <span className="hidden sm:inline">Reiniciar</span>
          </button>
        </div>
      </div>

      {/* Animated Scoreboard */}
      <div className="flex items-center justify-around py-2 bg-slate-900/50 border-b border-white/10 shrink-0">
        <div className="flex flex-col items-center">
          <span className="text-[10.5px] font-bold tracking-wider text-sky-400">
            JUGADOR 1 ({p1Label})
          </span>
          <span
            className={`text-3xl font-mono font-black transition-transform duration-200 ${
              scoreFlash === 1 ? 'scale-125 text-sky-300' : 'text-white'
            }`}
          >
            {score1}
          </span>
        </div>

        <div className="text-center">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">
            Objetivo: {targetScore}
          </div>
          <div className="text-xs font-mono text-slate-300 mt-0.5">
            Rally: <strong className="text-amber-400">{currentRally}</strong> · Máx:{' '}
            <strong className="text-yellow-300">{maxMatchRally}</strong>
          </div>
        </div>

        <div className="flex flex-col items-center">
          <span
            className={`text-[10.5px] font-bold tracking-wider ${
              mode === '1P' ? 'text-rose-400' : 'text-purple-400'
            }`}
          >
            {mode === '1P' ? 'COMPUTADORA' : `JUGADOR 2 (${p2Label})`}
          </span>
          <span
            className={`text-3xl font-mono font-black transition-transform duration-200 ${
              scoreFlash === 2 ? 'scale-125 text-rose-300' : 'text-white'
            }`}
          >
            {score2}
          </span>
        </div>
      </div>

      {/* Responsive Arena */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center p-2.5 sm:p-4 overflow-hidden">
        <canvas
          ref={canvasRef}
          width={COURT_WIDTH}
          height={COURT_HEIGHT}
          onPointerMove={handlePointerMove}
          className="w-full h-full max-w-[880px] max-h-full aspect-[820/480] object-contain rounded-2xl shadow-2xl border border-white/15 cursor-crosshair"
        />

        {/* Pause Overlay */}
        {phase === 'paused' && (
          <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center z-20">
            <Pause size={34} className="text-amber-400 mb-2" />
            <h2 className="text-xl font-bold mb-1">Partido en Pausa</h2>
            <p className="text-xs text-slate-300 mb-4">Presiona P para continuar</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setPhase('playing');
                  containerRef.current?.focus();
                }}
                className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-bold text-xs cursor-pointer"
              >
                Reanudar
              </button>
              <button
                type="button"
                onClick={() => setPhase('menu')}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
              >
                Menú
              </button>
            </div>
          </div>
        )}

        {/* Match End Overlay */}
        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center z-20">
            <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-white/15 p-6 shadow-2xl">
              <Trophy size={42} className="mx-auto text-amber-400 mb-2 animate-bounce" />
              {maxMatchRally > 0 && maxMatchRally >= stats.bestRally && (
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black mb-2">
                  <Sparkles size={12} /> ¡Gran Rally: {maxMatchRally} golpes!
                </div>
              )}
              <h2 className="text-xl font-black text-white mb-1">¡Partido Finalizado!</h2>
              <p className="text-sm font-semibold text-sky-400 mb-3">Ganador: {winner}</p>

              <div className="p-3 rounded-xl bg-white/5 border border-white/10 mb-4">
                <div className="text-[10px] uppercase text-slate-400">Resultado</div>
                <div className="text-2xl font-mono font-black text-white mt-0.5">
                  {score1} - {score2}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={startNewMatch}
                  className="py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-bold text-xs cursor-pointer"
                >
                  Volver a jugar
                </button>
                <button
                  type="button"
                  onClick={() => setPhase('menu')}
                  className="py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
                >
                  Menú principal
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Controls Hint */}
      <div className="px-4 py-1.5 bg-slate-900/90 border-t border-white/10 text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <span>
          {mode === '1P'
            ? `Mueve el ratón o usa ${p1Label} / ↑↓ · P: Pausar`
            : `J1: ${p1Label} · J2: ${p2Label} · P: Pausar`}
        </span>
        <span className="font-mono text-slate-300">Récord rally: {stats.bestRally}</span>
      </div>
    </div>
  );
};
