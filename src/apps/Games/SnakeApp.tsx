import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useOS } from '../../context/OSContext';
import {
  Play,
  Pause,
  RefreshCw,
  Trophy,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Volume2,
  VolumeX,
  Home,
  Sparkles,
  Zap,
} from 'lucide-react';
import { gameAudio, loadGameData, saveGameData, SoundConfig } from './gameUtils';

const GRID_SIZE = 20;
const CANVAS_PX = 520;
const CELL_PX = CANVAS_PX / GRID_SIZE;

type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
type ScreenPhase = 'menu' | 'playing' | 'paused' | 'gameover';
type DifficultyId = 'easy' | 'normal' | 'hard';
type SnakeSkinId = 'emerald' | 'cyan' | 'fuchsia' | 'gold';
type ArenaId = 'midnight' | 'neon' | 'forest';

interface Point {
  x: number;
  y: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface FloatingLabel {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface SnakeStats {
  highScore: number;
  gamesPlayed: number;
  bestLength: number;
  difficulty: DifficultyId;
  progressiveSpeed: boolean;
  skin: SnakeSkinId;
  arena: ArenaId;
  sound: SoundConfig;
}

const STORAGE_KEY = 'win11_game_snake_v2';

function getInitialStats(): SnakeStats {
  const legacyBest = Number(localStorage.getItem('win11_snake_highscore') || 0);
  const loaded = loadGameData<SnakeStats>(STORAGE_KEY, {
    highScore: legacyBest,
    gamesPlayed: 0,
    bestLength: 3,
    difficulty: 'normal',
    progressiveSpeed: true,
    skin: 'emerald',
    arena: 'midnight',
    sound: { enabled: true, volume: 0.7 },
  });
  return {
    ...loaded,
    highScore: Math.max(loaded.highScore, legacyBest),
  };
}

const DIFFICULTY_SPEED_MS: Record<DifficultyId, { label: string; baseMs: number; minMs: number }> = {
  easy: { label: 'Lento', baseMs: 145, minMs: 85 },
  normal: { label: 'Normal', baseMs: 108, minMs: 62 },
  hard: { label: 'Rápido', baseMs: 76, minMs: 46 },
};

const SNAKE_SKINS: Record<
  SnakeSkinId,
  { name: string; head: string; bodyStart: string; bodyEnd: string; glow: string }
> = {
  emerald: {
    name: 'Esmeralda',
    head: '#34d399',
    bodyStart: '#10b981',
    bodyEnd: '#047857',
    glow: 'rgba(16, 185, 129, 0.45)',
  },
  cyan: {
    name: 'Cian Neón',
    head: '#38bdf8',
    bodyStart: '#0ea5e9',
    bodyEnd: '#1d4ed8',
    glow: 'rgba(56, 189, 248, 0.45)',
  },
  fuchsia: {
    name: 'Fucsia',
    head: '#f472b6',
    bodyStart: '#ec4899',
    bodyEnd: '#9d174d',
    glow: 'rgba(236, 72, 153, 0.45)',
  },
  gold: {
    name: 'Dorado',
    head: '#fde047',
    bodyStart: '#f59e0b',
    bodyEnd: '#b45309',
    glow: 'rgba(245, 158, 11, 0.45)',
  },
};

const ARENAS: Record<
  ArenaId,
  { name: string; bg: string; cellA: string; cellB: string; gridLine: string }
> = {
  midnight: {
    name: 'Pizarra',
    bg: '#090e1a',
    cellA: '#0d1424',
    cellB: '#0a101d',
    gridLine: 'rgba(148, 163, 184, 0.06)',
  },
  neon: {
    name: 'Cyber',
    bg: '#0a0418',
    cellA: '#120826',
    cellB: '#0d061c',
    gridLine: 'rgba(168, 85, 247, 0.11)',
  },
  forest: {
    name: 'Bosque',
    bg: '#051510',
    cellA: '#081f17',
    cellB: '#061913',
    gridLine: 'rgba(16, 185, 129, 0.08)',
  },
};

function isOpposite(a: Direction, b: Direction): boolean {
  return (
    (a === 'UP' && b === 'DOWN') ||
    (a === 'DOWN' && b === 'UP') ||
    (a === 'LEFT' && b === 'RIGHT') ||
    (a === 'RIGHT' && b === 'LEFT')
  );
}

export const SnakeApp: React.FC = () => {
  const { addNotification, windows, activeWindowId, startMenuOpen, searchFlyoutOpen } = useOS();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [stats, setStats] = useState<SnakeStats>(getInitialStats);
  const [difficulty, setDifficulty] = useState<DifficultyId>(stats.difficulty);
  const [progressiveSpeed, setProgressiveSpeed] = useState<boolean>(stats.progressiveSpeed);
  const [skinId, setSkinId] = useState<SnakeSkinId>(stats.skin);
  const [arenaId, setArenaId] = useState<ArenaId>(stats.arena);
  const [sound, setSound] = useState<SoundConfig>(stats.sound);

  const [phase, setPhase] = useState<ScreenPhase>('menu');
  const [score, setScore] = useState<number>(0);
  const [snakeLen, setSnakeLen] = useState<number>(3);
  const [isNewRecord, setIsNewRecord] = useState<boolean>(false);

  const snakeWin = windows.find((w) => w.appId === 'snake');
  const isWindowFocused =
    (!snakeWin || (activeWindowId === snakeWin.id && snakeWin.state !== 'minimized')) &&
    !startMenuOpen &&
    !searchFlyoutOpen;

  const phaseRef = useRef<ScreenPhase>(phase);
  const soundRef = useRef<SoundConfig>(sound);
  const skinRef = useRef<SnakeSkinId>(skinId);
  const arenaRef = useRef<ArenaId>(arenaId);
  const diffRef = useRef<DifficultyId>(difficulty);
  const progRef = useRef<boolean>(progressiveSpeed);
  const highScoreRef = useRef<number>(stats.highScore);
  const isWindowFocusedRef = useRef<boolean>(isWindowFocused);
  const addNotificationRef = useRef(addNotification);
  const renderDirtyRef = useRef<boolean>(true);

  // Reusable scratch buffers for O(N) food spawning without allocations
  const occupiedGridRef = useRef<Uint8Array>(new Uint8Array(GRID_SIZE * GRID_SIZE));
  const freeIndicesRef = useRef<Int16Array>(new Int16Array(GRID_SIZE * GRID_SIZE));
  const arenaCacheRef = useRef<{ id: ArenaId; canvas: HTMLCanvasElement } | null>(null);

  isWindowFocusedRef.current = isWindowFocused;
  addNotificationRef.current = addNotification;

  const setGamePhase = useCallback((next: ScreenPhase) => {
    phaseRef.current = next;
    renderDirtyRef.current = true;
    setPhase(next);
  }, []);

  useEffect(() => {
    phaseRef.current = phase;
    renderDirtyRef.current = true;
  }, [phase]);
  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);
  useEffect(() => {
    skinRef.current = skinId;
    renderDirtyRef.current = true;
  }, [skinId]);
  useEffect(() => {
    arenaRef.current = arenaId;
    renderDirtyRef.current = true;
  }, [arenaId]);
  useEffect(() => {
    diffRef.current = difficulty;
  }, [difficulty]);
  useEffect(() => {
    progRef.current = progressiveSpeed;
  }, [progressiveSpeed]);
  useEffect(() => {
    highScoreRef.current = stats.highScore;
  }, [stats.highScore]);

  // Auto-pause cleanly if the Snake window loses focus or is minimized
  useEffect(() => {
    if (!isWindowFocused && phaseRef.current === 'playing') {
      setGamePhase('paused');
    }
  }, [isWindowFocused, setGamePhase]);

  // Focus game stage when transitioning into playing
  useEffect(() => {
    if (phase === 'playing') {
      containerRef.current?.focus();
    }
  }, [phase]);

  useEffect(() => {
    saveGameData(STORAGE_KEY, {
      ...stats,
      difficulty,
      progressiveSpeed,
      skin: skinId,
      arena: arenaId,
      sound,
    });
  }, [stats, difficulty, progressiveSpeed, skinId, arenaId, sound]);

  const simRef = useRef({
    snake: [
      { x: 10, y: 10 },
      { x: 10, y: 11 },
      { x: 10, y: 12 },
    ] as Point[],
    prevSnake: [
      { x: 10, y: 10 },
      { x: 10, y: 11 },
      { x: 10, y: 12 },
    ] as Point[],
    dir: 'UP' as Direction,
    inputQueue: [] as Direction[],
    food: { x: 6, y: 6 } as Point,
    bonusFood: null as { pos: Point; ttl: number } | null,
    bonusCooldown: 6,
    score: 0,
    brokeRecordThisRun: false,
    tickAccum: 0,
    pulseTime: 0,
    shakeTime: 0,
    particles: [] as Particle[],
    labels: [] as FloatingLabel[],
  });

  const spawnFreeCell = useCallback((snake: Point[], extra?: Point | null): Point | null => {
    const grid = occupiedGridRef.current;
    const free = freeIndicesRef.current;
    grid.fill(0);

    for (let i = 0; i < snake.length; i++) {
      const p = snake[i];
      if (p.x >= 0 && p.x < GRID_SIZE && p.y >= 0 && p.y < GRID_SIZE) {
        grid[p.y * GRID_SIZE + p.x] = 1;
      }
    }
    if (extra && extra.x >= 0 && extra.x < GRID_SIZE && extra.y >= 0 && extra.y < GRID_SIZE) {
      grid[extra.y * GRID_SIZE + extra.x] = 1;
    }

    let freeCount = 0;
    for (let idx = 0; idx < GRID_SIZE * GRID_SIZE; idx++) {
      if (grid[idx] === 0) {
        free[freeCount++] = idx;
      }
    }
    if (freeCount === 0) return null;

    const chosen = free[Math.floor(Math.random() * freeCount)];
    return {
      x: chosen % GRID_SIZE,
      y: Math.floor(chosen / GRID_SIZE),
    };
  }, []);

  const enqueueDirection = useCallback((nextDir: Direction) => {
    if (phaseRef.current !== 'playing') return;
    const s = simRef.current;
    const lastScheduled =
      s.inputQueue.length > 0 ? s.inputQueue[s.inputQueue.length - 1] : s.dir;
    if (nextDir === lastScheduled || isOpposite(nextDir, lastScheduled)) return;
    if (s.inputQueue.length < 2) {
      s.inputQueue.push(nextDir);
    }
  }, []);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'playing') {
      setGamePhase('paused');
    } else if (phaseRef.current === 'paused') {
      setGamePhase('playing');
    }
  }, [setGamePhase]);

  const startNewGame = useCallback(() => {
    const initial: Point[] = [
      { x: 10, y: 10 },
      { x: 10, y: 11 },
      { x: 10, y: 12 },
    ];
    const s = simRef.current;
    s.snake = initial.map((p) => ({ ...p }));
    s.prevSnake = initial.map((p) => ({ ...p }));
    s.dir = 'UP';
    s.inputQueue = [];
    s.food = spawnFreeCell(initial) || { x: 6, y: 6 };
    s.bonusFood = null;
    s.bonusCooldown = 7;
    s.score = 0;
    s.brokeRecordThisRun = false;
    s.tickAccum = 0;
    s.pulseTime = 0;
    s.shakeTime = 0;
    s.particles = [];
    s.labels = [];

    setScore(0);
    setSnakeLen(3);
    setIsNewRecord(false);
    setGamePhase('playing');
    setStats((prev) => ({ ...prev, gamesPlayed: prev.gamesPlayed + 1 }));
    gameAudio.play('click', soundRef.current);
  }, [setGamePhase, spawnFreeCell]);

  // Keyboard controls strictly scoped to active Snake window
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isWindowFocusedRef.current) return;

      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl) {
        const tag = activeEl.tagName;
        if (tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (tag === 'INPUT') {
          const inputType = (activeEl as HTMLInputElement).type;
          if (inputType !== 'range' && inputType !== 'checkbox' && inputType !== 'button') {
            return;
          }
        }
      }

      if (e.repeat) return;

      if (e.key === ' ' || e.key === 'p' || e.key === 'P') {
        if (phaseRef.current === 'playing' || phaseRef.current === 'paused') {
          e.preventDefault();
          togglePause();
        }
        return;
      }

      if (e.key === 'Enter' && (phaseRef.current === 'menu' || phaseRef.current === 'gameover')) {
        e.preventDefault();
        startNewGame();
        return;
      }

      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        if (phaseRef.current === 'playing') {
          e.preventDefault();
          enqueueDirection('UP');
        }
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        if (phaseRef.current === 'playing') {
          e.preventDefault();
          enqueueDirection('DOWN');
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        if (phaseRef.current === 'playing') {
          e.preventDefault();
          enqueueDirection('LEFT');
        }
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        if (phaseRef.current === 'playing') {
          e.preventDefault();
          enqueueDirection('RIGHT');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enqueueDirection, startNewGame, togglePause]);

  // Single 60fps Canvas Loop active while on game stage (never restarted on pause/restart)
  const isGameScreen = phase !== 'menu';

  useEffect(() => {
    if (!isGameScreen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let active = true;
    let rafId = 0;
    let lastTs = performance.now();
    renderDirtyRef.current = true;

    const getArenaBackgroundCanvas = (id: ArenaId): HTMLCanvasElement => {
      const cached = arenaCacheRef.current;
      if (cached && cached.id === id) return cached.canvas;

      const off = document.createElement('canvas');
      off.width = CANVAS_PX;
      off.height = CANVAS_PX;
      const octx = off.getContext('2d');
      if (octx) {
        const arena = ARENAS[id];
        octx.fillStyle = arena.bg;
        octx.fillRect(0, 0, CANVAS_PX, CANVAS_PX);
        for (let y = 0; y < GRID_SIZE; y++) {
          for (let x = 0; x < GRID_SIZE; x++) {
            octx.fillStyle = (x + y) % 2 === 0 ? arena.cellA : arena.cellB;
            octx.fillRect(x * CELL_PX, y * CELL_PX, CELL_PX, CELL_PX);
          }
        }
        octx.strokeStyle = arena.gridLine;
        octx.lineWidth = 1;
        octx.beginPath();
        for (let i = 1; i < GRID_SIZE; i++) {
          const pos = i * CELL_PX;
          octx.moveTo(pos, 0);
          octx.lineTo(pos, CANVAS_PX);
          octx.moveTo(0, pos);
          octx.lineTo(CANVAS_PX, pos);
        }
        octx.stroke();
      }
      arenaCacheRef.current = { id, canvas: off };
      return off;
    };

    const spawnParticles = (gx: number, gy: number, color: string, count = 14) => {
      const particles = simRef.current.particles;
      if (particles.length >= 80) {
        particles.splice(0, particles.length - 60);
      }
      const cx = (gx + 0.5) * CELL_PX;
      const cy = (gy + 0.5) * CELL_PX;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 60 + Math.random() * 140;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          color,
          size: 2.5 + Math.random() * 3,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.25,
        });
      }
    };

    const pushLabel = (x: number, y: number, text: string, color: string, maxLife: number) => {
      const labels = simRef.current.labels;
      if (labels.length >= 16) {
        labels.shift();
      }
      labels.push({ x, y, text, color, life: 0, maxLife });
    };

    const currentStepMs = () => {
      const cfg = DIFFICULTY_SPEED_MS[diffRef.current];
      if (!progRef.current) return cfg.baseMs;
      const reduction = Math.floor(simRef.current.score / 40) * 3.5;
      return Math.max(cfg.minMs, cfg.baseMs - reduction);
    };

    const endGame = (message: string, particleColor: string) => {
      const s = simRef.current;
      s.shakeTime = 0.35;
      spawnParticles(s.snake[0].x, s.snake[0].y, particleColor, 20);
      setGamePhase('gameover');
      setStats((prev) => ({
        ...prev,
        bestLength: Math.max(prev.bestLength, s.snake.length),
      }));
      addNotificationRef.current('Snake', message, 'Snake');
    };

    const stepGrid = () => {
      const s = simRef.current;
      if (s.inputQueue.length > 0) {
        s.dir = s.inputQueue.shift()!;
      }

      const prevHead = s.snake[0];
      const head: Point = {
        x: prevHead.x + (s.dir === 'RIGHT' ? 1 : s.dir === 'LEFT' ? -1 : 0),
        y: prevHead.y + (s.dir === 'DOWN' ? 1 : s.dir === 'UP' ? -1 : 0),
      };

      const ateFood = head.x === s.food.x && head.y === s.food.y;
      const ateBonus =
        s.bonusFood !== null && head.x === s.bonusFood.pos.x && head.y === s.bonusFood.pos.y;

      const hitWall = head.x < 0 || head.x >= GRID_SIZE || head.y < 0 || head.y >= GRID_SIZE;

      // Tail vacates its cell unless growing on this step
      const checkLen = ateFood || ateBonus ? s.snake.length : s.snake.length - 1;
      let hitSelf = false;
      for (let i = 0; i < checkLen; i++) {
        if (s.snake[i].x === head.x && s.snake[i].y === head.y) {
          hitSelf = true;
          break;
        }
      }

      if (hitWall || hitSelf) {
        s.prevSnake = s.snake;
        s.tickAccum = 0;
        gameAudio.play('lose', soundRef.current);
        endGame(`Partida finalizada con ${s.score} puntos.`, '#f43f5e');
        return;
      }

      s.prevSnake = s.snake;
      const nextSnake = [head, ...s.snake];
      if (!ateFood && !ateBonus) {
        nextSnake.pop();
      }
      s.snake = nextSnake;

      if (ateFood || ateBonus) {
        const pts = ateBonus ? 30 : 10;
        s.score += pts;
        setScore(s.score);
        setSnakeLen(nextSnake.length);

        const labelColor = ateBonus ? '#fde047' : '#34d399';
        spawnParticles(head.x, head.y, ateBonus ? '#facc15' : '#fb7185', ateBonus ? 20 : 12);
        pushLabel((head.x + 0.5) * CELL_PX, (head.y + 0.2) * CELL_PX, `+${pts}`, labelColor, 0.75);

        let boardFull = false;
        if (ateFood) {
          const nextFood = spawnFreeCell(nextSnake, s.bonusFood ? s.bonusFood.pos : null);
          if (nextFood) {
            s.food = nextFood;
          } else {
            boardFull = true;
          }
        }
        if (ateBonus) {
          s.bonusFood = null;
        }

        if (s.score > highScoreRef.current) {
          const firstTimeBreaking = !s.brokeRecordThisRun && highScoreRef.current > 0;
          s.brokeRecordThisRun = true;
          highScoreRef.current = s.score;
          setIsNewRecord(true);
          setStats((prev) => ({
            ...prev,
            highScore: s.score,
            bestLength: Math.max(prev.bestLength, nextSnake.length),
          }));
          if (firstTimeBreaking) {
            gameAudio.play('record', soundRef.current);
            spawnParticles(head.x, head.y, '#fde047', 28);
            pushLabel(CANVAS_PX / 2, 60, '¡NUEVO RÉCORD!', '#fde047', 1.2);
          } else {
            gameAudio.play(ateBonus ? 'bonus' : 'score', soundRef.current);
          }
        } else {
          gameAudio.play(ateBonus ? 'bonus' : 'score', soundRef.current);
        }

        if (boardFull) {
          gameAudio.play('win', soundRef.current);
          endGame(`¡Completaste todo el tablero con ${s.score} puntos!`, '#fde047');
        }
      }
    };

    const draw = (now: number) => {
      if (!active) return;

      const rawDtMs = now - lastTs;
      lastTs = now;
      // Clamp dt to 50ms so tab switches or window drags cannot cause catch-up loops
      const dt = Math.min(0.05, Math.max(0, rawDtMs / 1000));

      const s = simRef.current;
      const currentPhase = phaseRef.current;
      const stepMs = currentStepMs();

      if (currentPhase === 'playing') {
        s.pulseTime = (s.pulseTime + dt) % (Math.PI * 200);
        s.tickAccum += dt * 1000;

        let steps = 0;
        while (s.tickAccum >= stepMs && phaseRef.current === 'playing' && steps < 2) {
          s.tickAccum -= stepMs;
          stepGrid();
          steps++;
        }
        if (s.tickAccum >= stepMs) {
          s.tickAccum %= stepMs;
        }

        // Bonus golden fruit spawning & countdown
        if (phaseRef.current === 'playing') {
          if (s.bonusFood) {
            s.bonusFood.ttl -= dt;
            if (s.bonusFood.ttl <= 0) s.bonusFood = null;
          } else {
            s.bonusCooldown -= dt;
            if (s.bonusCooldown <= 0) {
              s.bonusCooldown = 9 + Math.random() * 6;
              const freePos = spawnFreeCell(s.snake, s.food);
              if (freePos) {
                s.bonusFood = { pos: freePos, ttl: 6.5 };
              }
            }
          }
        }
      }

      if (currentPhase !== 'paused') {
        if (s.shakeTime > 0) s.shakeTime = Math.max(0, s.shakeTime - dt);

        for (let i = s.particles.length - 1; i >= 0; i--) {
          const p = s.particles[i];
          p.life += dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.life >= p.maxLife) s.particles.splice(i, 1);
        }
        for (let i = s.labels.length - 1; i >= 0; i--) {
          const lb = s.labels[i];
          lb.life += dt;
          lb.y -= 28 * dt;
          if (lb.life >= lb.maxLife) s.labels.splice(i, 1);
        }
      }

      const hasActiveFx = s.shakeTime > 0 || s.particles.length > 0 || s.labels.length > 0;
      const shouldDraw = phaseRef.current === 'playing' || hasActiveFx || renderDirtyRef.current;

      if (shouldDraw) {
        renderDirtyRef.current = false;

        const arena = ARENAS[arenaRef.current];
        const skin = SNAKE_SKINS[skinRef.current];
        const interp =
          phaseRef.current === 'gameover' ? 1 : Math.min(1, s.tickAccum / stepMs);

        // Clear outer border cleanly when screen-shake translates the canvas
        ctx.fillStyle = arena.bg;
        ctx.fillRect(0, 0, CANVAS_PX, CANVAS_PX);

        ctx.save();
        if (s.shakeTime > 0) {
          const mag = (s.shakeTime / 0.35) * 6;
          ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
        }

        // 1. Cached Arena Checkerboard Grid (1 blit instead of 438 draw calls)
        ctx.drawImage(getArenaBackgroundCanvas(arenaRef.current), 0, 0);

        // 2. Primary Food (glowing pulsing apple)
        const fPulse = 1 + Math.sin(s.pulseTime * 6) * 0.1;
        const fx = (s.food.x + 0.5) * CELL_PX;
        const fy = (s.food.y + 0.5) * CELL_PX;
        ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
        ctx.beginPath();
        ctx.arc(fx, fy, CELL_PX * 0.52 * fPulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(fx, fy, CELL_PX * 0.36 * fPulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.ellipse(fx + 3, fy - 7, 4, 2, -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath();
        ctx.arc(fx - 3, fy - 3, 2, 0, Math.PI * 2);
        ctx.fill();

        // 3. Golden Bonus Fruit
        if (s.bonusFood) {
          const bx = (s.bonusFood.pos.x + 0.5) * CELL_PX;
          const by = (s.bonusFood.pos.y + 0.5) * CELL_PX;
          const bPulse = 1 + Math.sin(s.pulseTime * 9) * 0.14;
          ctx.fillStyle = 'rgba(250, 204, 21, 0.3)';
          ctx.beginPath();
          ctx.arc(bx, by, CELL_PX * 0.58 * bPulse, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(bx, by, CELL_PX * 0.38 * bPulse, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#713f12';
          ctx.font = 'bold 11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('★', bx, by + 0.5);
        }

        // 4. Interpolated Segmented Snake (tail -> head, minimal state changes)
        const snakeLenLocal = s.snake.length;
        const prevLenLocal = s.prevSnake.length;
        const denom = Math.max(1, snakeLenLocal - 1);

        for (let i = snakeLenLocal - 1; i >= 1; i--) {
          const curr = s.snake[i];
          const prev = s.prevSnake[i < prevLenLocal ? i : prevLenLocal - 1] || curr;
          const ix = prev.x + (curr.x - prev.x) * interp;
          const iy = prev.y + (curr.y - prev.y) * interp;
          const cx = (ix + 0.5) * CELL_PX;
          const cy = (iy + 0.5) * CELL_PX;
          const radius = CELL_PX * (0.42 - (i / denom) * 0.13);

          ctx.fillStyle = i % 2 === 0 ? skin.bodyStart : skin.bodyEnd;
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.fill();
        }

        // Head with glow & eyes
        if (snakeLenLocal > 0) {
          const currHead = s.snake[0];
          const prevHead = s.prevSnake[0] || currHead;
          const hx = (prevHead.x + (currHead.x - prevHead.x) * interp + 0.5) * CELL_PX;
          const hy = (prevHead.y + (currHead.y - prevHead.y) * interp + 0.5) * CELL_PX;

          ctx.shadowColor = skin.glow;
          ctx.shadowBlur = 14;
          ctx.fillStyle = skin.head;
          ctx.beginPath();
          ctx.arc(hx, hy, CELL_PX * 0.46, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;

          let ex1 = hx - 4;
          let ey1 = hy - 4;
          let ex2 = hx + 4;
          let ey2 = hy - 4;
          if (s.dir === 'DOWN') {
            ey1 = hy + 4;
            ey2 = hy + 4;
          } else if (s.dir === 'LEFT') {
            ex1 = hx - 4;
            ey1 = hy - 4;
            ex2 = hx - 4;
            ey2 = hy + 4;
          } else if (s.dir === 'RIGHT') {
            ex1 = hx + 4;
            ey1 = hy - 4;
            ex2 = hx + 4;
            ey2 = hy + 4;
          }
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ex1, ey1, 3, 0, Math.PI * 2);
          ctx.arc(ex2, ey2, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(ex1, ey1, 1.6, 0, Math.PI * 2);
          ctx.arc(ex2, ey2, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }

        // 5. Particles
        if (s.particles.length > 0) {
          for (let i = 0; i < s.particles.length; i++) {
            const p = s.particles[i];
            ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }

        // 6. Floating Score Popups
        if (s.labels.length > 0) {
          ctx.font = '800 15px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';
          ctx.strokeStyle = 'rgba(0,0,0,0.75)';
          ctx.lineWidth = 3.5;
          for (let i = 0; i < s.labels.length; i++) {
            const lb = s.labels[i];
            ctx.globalAlpha = Math.max(0, 1 - lb.life / lb.maxLife);
            ctx.strokeText(lb.text, lb.x, lb.y);
            ctx.fillStyle = lb.color;
            ctx.fillText(lb.text, lb.x, lb.y);
          }
          ctx.globalAlpha = 1;
        }

        ctx.restore();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      active = false;
      cancelAnimationFrame(rafId);
    };
  }, [isGameScreen, spawnFreeCell]);

  // --- Screen 1: Main Menu ---
  if (phase === 'menu') {
    return (
      <div className="flex-1 flex flex-col h-full bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950/60 text-white p-4 sm:p-6 overflow-auto select-none">
        <div className="m-auto w-full max-w-xl rounded-2xl bg-slate-900/85 backdrop-blur-xl border border-white/15 shadow-2xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shadow-lg text-slate-950 font-black text-xl">
                🐍
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Snake Arcade</h1>
                <p className="text-xs text-slate-400">
                  Recoge manzanas y frutas doradas mientras esquivas los bordes y tu propio cuerpo.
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
                  className="w-16 accent-emerald-400 cursor-pointer"
                  title={`Volumen: ${Math.round(sound.volume * 100)}%`}
                />
              )}
              <button
                type="button"
                onClick={() => setSound((s) => ({ ...s, enabled: !s.enabled }))}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition cursor-pointer"
                title={sound.enabled ? 'Silenciar' : 'Activar sonido'}
              >
                {sound.enabled ? <Volume2 size={16} className="text-emerald-400" /> : <VolumeX size={16} className="text-rose-300" />}
              </button>
            </div>
          </div>

          {/* Difficulty & Progressive Speed */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Velocidad inicial
              </label>
              <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={progressiveSpeed}
                  onChange={(e) => setProgressiveSpeed(e.target.checked)}
                  className="accent-emerald-500 rounded"
                />
                <Zap size={12} className="text-amber-400" />
                Aceleración progresiva
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['easy', 'normal', 'hard'] as DifficultyId[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
                    difficulty === d
                      ? 'bg-emerald-500/20 border-emerald-400 ring-2 ring-emerald-500/30 font-bold'
                      : 'bg-white/5 border-white/10 hover:bg-white/10 text-slate-300'
                  }`}
                >
                  <div className="text-xs">{DIFFICULTY_SPEED_MS[d].label}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Snake Skin & Arena Pickers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                Color de serpiente
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(SNAKE_SKINS) as SnakeSkinId[]).map((sid) => (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => setSkinId(sid)}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition cursor-pointer ${
                      skinId === sid
                        ? 'border-white bg-white/15 font-semibold'
                        : 'border-white/10 bg-white/5 hover:bg-white/10 text-slate-300'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: SNAKE_SKINS[sid].head }}
                    />
                    <span className="truncate">{SNAKE_SKINS[sid].name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                Escenario
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(Object.keys(ARENAS) as ArenaId[]).map((aid) => (
                  <button
                    key={aid}
                    type="button"
                    onClick={() => setArenaId(aid)}
                    className={`px-2 py-2 rounded-lg border text-xs transition cursor-pointer ${
                      arenaId === aid
                        ? 'border-emerald-400 bg-emerald-500/15 font-semibold'
                        : 'border-white/10 bg-white/5 hover:bg-white/10 text-slate-300'
                    }`}
                  >
                    {ARENAS[aid].name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-2 mb-5">
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-center">
              <div className="text-[10px] uppercase text-slate-400">Récord</div>
              <div className="font-mono font-bold text-base text-amber-300">{stats.highScore}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-center">
              <div className="text-[10px] uppercase text-slate-400">Longitud máx.</div>
              <div className="font-mono font-bold text-base text-emerald-300">{stats.bestLength}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-center">
              <div className="text-[10px] uppercase text-slate-400">Partidas</div>
              <div className="font-mono font-bold text-base">{stats.gamesPlayed}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={startNewGame}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-sm shadow-lg flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Play size={17} className="fill-slate-950" />
            Jugar
          </button>

          <div className="mt-4 pt-3 border-t border-white/10 text-[11px] text-slate-400 flex flex-wrap justify-between gap-2">
            <span>Controles: Flechas o WASD</span>
            <span>Espacio / P: Pausar</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      className="relative flex-1 flex flex-col h-full bg-slate-950 text-white select-none outline-none overflow-hidden"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-900/90 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setGamePhase('menu')}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"
            title="Menú principal"
          >
            <Home size={15} />
          </button>
          <span className="font-bold text-sm hidden sm:inline">Snake</span>
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 text-[11px] font-semibold">
            Long: {snakeLen}
          </span>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Puntos:</span>
            <span className="font-mono font-bold text-base text-emerald-400">{score}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Trophy size={13} className="text-amber-400" />
            <span className="font-mono font-bold text-sm text-amber-300">{stats.highScore}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={togglePause}
            disabled={phase === 'gameover'}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 transition cursor-pointer"
            title={phase === 'paused' ? 'Reanudar' : 'Pausar (Espacio)'}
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
            onClick={startNewGame}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition cursor-pointer"
          >
            <RefreshCw size={12} />
            <span className="hidden sm:inline">Reiniciar</span>
          </button>
        </div>
      </div>

      {/* Main Responsive Stage */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row items-center justify-center p-3 gap-3 overflow-auto">
        <div className="relative flex items-center justify-center max-h-full aspect-square h-full max-w-[520px] rounded-2xl border-2 border-white/15 shadow-2xl overflow-hidden bg-slate-900">
          <canvas
            ref={canvasRef}
            width={CANVAS_PX}
            height={CANVAS_PX}
            className="w-full h-full object-contain"
          />

          {/* Pause Overlay */}
          {phase === 'paused' && (
            <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center z-20">
              <Pause size={32} className="text-amber-400 mb-2" />
              <h2 className="text-xl font-bold mb-1">Juego en Pausa</h2>
              <p className="text-xs text-slate-300 mb-4">Presiona Espacio o P para reanudar</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setGamePhase('playing');
                    containerRef.current?.focus();
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Reanudar
                </button>
                <button
                  type="button"
                  onClick={() => setGamePhase('menu')}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
                >
                  Menú
                </button>
              </div>
            </div>
          )}

          {/* Game Over Overlay */}
          {phase === 'gameover' && (
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center z-20">
              {isNewRecord && (
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black mb-2 animate-bounce">
                  <Sparkles size={12} /> ¡Nuevo Récord Personal!
                </div>
              )}
              <h3 className="text-2xl font-black text-rose-400 mb-1">¡Juego Terminado!</h3>
              <p className="text-xs text-slate-300 mb-4">
                Puntaje: <strong className="font-mono text-white">{score}</strong> · Longitud:{' '}
                <strong className="font-mono text-emerald-300">{snakeLen}</strong>
              </p>
              <div className="flex flex-col w-48 gap-2">
                <button
                  type="button"
                  onClick={startNewGame}
                  className="py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer"
                >
                  Volver a jugar
                </button>
                <button
                  type="button"
                  onClick={() => setGamePhase('menu')}
                  className="py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
                >
                  Menú principal
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Compact Touch D-Pad (Visible on mobile/touch or compact windows) */}
        <div className="flex lg:hidden flex-col items-center gap-1 shrink-0">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              enqueueDirection('UP');
            }}
            className="w-11 h-11 rounded-xl bg-slate-800 active:bg-emerald-600 flex items-center justify-center border border-white/10 cursor-pointer"
          >
            <ArrowUp size={18} />
          </button>
          <div className="flex gap-1.5">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                enqueueDirection('LEFT');
              }}
              className="w-11 h-11 rounded-xl bg-slate-800 active:bg-emerald-600 flex items-center justify-center border border-white/10 cursor-pointer"
            >
              <ArrowLeft size={18} />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                enqueueDirection('DOWN');
              }}
              className="w-11 h-11 rounded-xl bg-slate-800 active:bg-emerald-600 flex items-center justify-center border border-white/10 cursor-pointer"
            >
              <ArrowDown size={18} />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                enqueueDirection('RIGHT');
              }}
              className="w-11 h-11 rounded-xl bg-slate-800 active:bg-emerald-600 flex items-center justify-center border border-white/10 cursor-pointer"
            >
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </div>

      <div className="px-4 py-1.5 bg-slate-900/90 border-t border-white/10 text-[11px] text-slate-400 flex items-center justify-between shrink-0">
        <span>Flechas o WASD para girar · Espacio / P para pausar</span>
        <span className="hidden sm:inline text-amber-300/90">★ Fruta dorada = +30 pts</span>
      </div>
    </div>
  );
};
