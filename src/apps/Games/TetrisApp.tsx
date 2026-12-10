import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useOS } from '../../context/OSContext';
import {
  Play,
  Pause,
  RefreshCw,
  Trophy,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  RotateCw,
  ArrowDownToLine,
  Shield,
  Volume2,
  VolumeX,
  Home,
  Sparkles,
} from 'lucide-react';
import { gameAudio, loadGameData, saveGameData, SoundConfig } from './gameUtils';

const COLS = 10;
const ROWS = 20;

type TetrominoType = 'I' | 'J' | 'L' | 'O' | 'S' | 'T' | 'Z';
type ScreenPhase = 'menu' | 'playing' | 'paused' | 'won' | 'gameover';
type GameMode = 'marathon' | 'sprint40';
type StartDifficulty = 'easy' | 'normal' | 'hard';

interface TetrominoDef {
  shape: number[][];
  fill: string;
  hi: string;
  lo: string;
  glow: string;
}

const TETROMINOES: Record<TetrominoType, TetrominoDef> = {
  I: {
    shape: [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    fill: '#06b6d4',
    hi: '#67e8f9',
    lo: '#0e7490',
    glow: 'rgba(6, 182, 212, 0.35)',
  },
  J: {
    shape: [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    fill: '#2563eb',
    hi: '#60a5fa',
    lo: '#1e3a8a',
    glow: 'rgba(37, 99, 235, 0.35)',
  },
  L: {
    shape: [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0],
    ],
    fill: '#f97316',
    hi: '#fdba74',
    lo: '#9a3412',
    glow: 'rgba(249, 115, 22, 0.35)',
  },
  O: {
    shape: [
      [1, 1],
      [1, 1],
    ],
    fill: '#eab308',
    hi: '#fef08a',
    lo: '#854d0e',
    glow: 'rgba(234, 179, 8, 0.35)',
  },
  S: {
    shape: [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0],
    ],
    fill: '#10b981',
    hi: '#6ee7b7',
    lo: '#065f46',
    glow: 'rgba(16, 185, 129, 0.35)',
  },
  T: {
    shape: [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    fill: '#9333ea',
    hi: '#d8b4fe',
    lo: '#581c87',
    glow: 'rgba(147, 51, 234, 0.35)',
  },
  Z: {
    shape: [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0],
    ],
    fill: '#e11d48',
    hi: '#fda4af',
    lo: '#881337',
    glow: 'rgba(225, 29, 72, 0.35)',
  },
};

const TETROMINO_KEYS: TetrominoType[] = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'];

function createBag(): TetrominoType[] {
  const bag = [...TETROMINO_KEYS];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

function rotateMatrix(matrix: number[][]): number[][] {
  const n = matrix.length;
  const result: number[][] = [];
  for (let r = 0; r < n; r++) {
    result[r] = [];
    for (let c = 0; c < n; c++) {
      result[r][c] = matrix[n - 1 - c][r];
    }
  }
  return result;
}

interface LineParticle {
  id: number;
  row: number;
  col: number;
  color: string;
}

interface TetrisStats {
  highScore: number;
  bestSprintSec: number | null;
  gamesPlayed: number;
  totalLines: number;
  mode: GameMode;
  difficulty: StartDifficulty;
  sound: SoundConfig;
}

const STORAGE_KEY = 'win11_game_tetris_v2';

function getInitialStats(): TetrisStats {
  const legacyBest = Number(localStorage.getItem('win11_tetris_highscore') || 0);
  const loaded = loadGameData<TetrisStats>(STORAGE_KEY, {
    highScore: legacyBest,
    bestSprintSec: null,
    gamesPlayed: 0,
    totalLines: 0,
    mode: 'marathon',
    difficulty: 'easy',
    sound: { enabled: true, volume: 0.7 },
  });
  return {
    ...loaded,
    highScore: Math.max(loaded.highScore, legacyBest),
  };
}

const START_LEVEL_MAP: Record<StartDifficulty, { label: string; startLevel: number }> = {
  easy: { label: 'Principiante (Nv.1)', startLevel: 1 },
  normal: { label: 'Intermedio (Nv.4)', startLevel: 4 },
  hard: { label: 'Experto (Nv.7)', startLevel: 7 },
};

export const TetrisApp: React.FC = () => {
  const { addNotification } = useOS();
  const containerRef = useRef<HTMLDivElement>(null);

  const [stats, setStats] = useState<TetrisStats>(getInitialStats);
  const [mode, setMode] = useState<GameMode>(stats.mode);
  const [difficulty, setDifficulty] = useState<StartDifficulty>(stats.difficulty);
  const [sound, setSound] = useState<SoundConfig>(stats.sound);

  const [phase, setPhase] = useState<ScreenPhase>('menu');
  const [board, setBoard] = useState<(TetrominoType | null)[][]>(() =>
    Array.from({ length: ROWS }, () => Array(COLS).fill(null))
  );
  const [currentPiece, setCurrentPiece] = useState<TetrominoType>('T');
  const [currentShape, setCurrentShape] = useState<number[][]>(TETROMINOES.T.shape);
  const [pos, setPos] = useState<{ r: number; c: number }>({ r: 0, c: 3 });
  const [queue, setQueue] = useState<TetrominoType[]>(['I', 'O', 'L']);
  const [holdPiece, setHoldPiece] = useState<TetrominoType | null>(null);
  const [canHold, setCanHold] = useState<boolean>(true);
  const [score, setScore] = useState<number>(0);
  const [lines, setLines] = useState<number>(0);
  const [level, setLevel] = useState<number>(1);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [clearingRows, setClearingRows] = useState<number[]>([]);
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [particles, setParticles] = useState<LineParticle[]>([]);
  const [isNewRecord, setIsNewRecord] = useState<boolean>(false);

  // Authoritative mutable engine ref to prevent stale closures in rapid moves & line clears
  const engineRef = useRef({
    board: Array.from({ length: ROWS }, () => Array<TetrominoType | null>(COLS).fill(null)),
    piece: 'T' as TetrominoType,
    shape: TETROMINOES.T.shape,
    pos: { r: 0, c: 3 },
    bag: createBag(),
    queue: [] as TetrominoType[],
    hold: null as TetrominoType | null,
    canHold: true,
    score: 0,
    lines: 0,
    level: 1,
    combo: 0,
    elapsedSec: 0,
    clearing: false,
  });

  const phaseRef = useRef<ScreenPhase>(phase);
  const modeRef = useRef<GameMode>(mode);
  const diffRef = useRef<StartDifficulty>(difficulty);
  const soundRef = useRef<SoundConfig>(sound);
  const highScoreRef = useRef<number>(stats.highScore);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    soundRef.current = sound;
  }, [sound]);
  useEffect(() => {
    highScoreRef.current = stats.highScore;
  }, [stats.highScore]);

  useEffect(() => {
    saveGameData(STORAGE_KEY, {
      ...stats,
      mode,
      difficulty,
      sound,
    });
  }, [stats, mode, difficulty, sound]);

  useEffect(() => {
    return () => {
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, []);

  const showBanner = useCallback((msg: string) => {
    setBannerText(msg);
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => setBannerText(null), 1100);
  }, []);

  const drawFromBag = (eng: typeof engineRef.current): TetrominoType => {
    if (eng.bag.length === 0) eng.bag = createBag();
    return eng.bag.pop()!;
  };

  const syncStateFromEngine = useCallback(() => {
    const e = engineRef.current;
    setBoard(e.board.map((row) => [...row]));
    setCurrentPiece(e.piece);
    setCurrentShape(e.shape.map((r) => [...r]));
    setPos({ ...e.pos });
    setQueue([...e.queue]);
    setHoldPiece(e.hold);
    setCanHold(e.canHold);
    setScore(e.score);
    setLines(e.lines);
    setLevel(e.level);
  }, []);

  const checkCollision = (
    shape: number[][],
    offsetR: number,
    offsetC: number,
    grid: (TetrominoType | null)[][]
  ): boolean => {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (shape[r][c] !== 0) {
          const nr = offsetR + r;
          const nc = offsetC + c;
          if (nc < 0 || nc >= COLS || nr >= ROWS) return true;
          if (nr >= 0 && grid[nr][nc] !== null) return true;
        }
      }
    }
    return false;
  };

  const spawnNextPiece = useCallback(() => {
    const e = engineRef.current;
    const next = e.queue.shift() || drawFromBag(e);
    e.queue.push(drawFromBag(e));
    const shape = TETROMINOES[next].shape.map((r) => [...r]);
    const initialR = 0;
    const initialC = Math.floor((COLS - shape[0].length) / 2);

    if (checkCollision(shape, initialR, initialC, e.board)) {
      setPhase('gameover');
      gameAudio.play('lose', soundRef.current);
      setStats((prev) => ({
        ...prev,
        totalLines: prev.totalLines + e.lines,
      }));
      addNotification('Tetris', `Fin del juego · Puntuación: ${e.score}`, 'Tetris');
      syncStateFromEngine();
      return;
    }

    e.piece = next;
    e.shape = shape;
    e.pos = { r: initialR, c: initialC };
    e.canHold = true;
    syncStateFromEngine();
  }, [addNotification, syncStateFromEngine]);

  const startNewGame = useCallback(() => {
    if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
    const e = engineRef.current;
    const baseLv = START_LEVEL_MAP[diffRef.current].startLevel;
    e.board = Array.from({ length: ROWS }, () => Array<TetrominoType | null>(COLS).fill(null));
    e.bag = createBag();
    const first = drawFromBag(e);
    e.queue = [drawFromBag(e), drawFromBag(e), drawFromBag(e)];
    e.piece = first;
    e.shape = TETROMINOES[first].shape.map((r) => [...r]);
    e.pos = { r: 0, c: Math.floor((COLS - e.shape[0].length) / 2) };
    e.hold = null;
    e.canHold = true;
    e.score = 0;
    e.lines = 0;
    e.level = baseLv;
    e.combo = 0;
    e.elapsedSec = 0;
    e.clearing = false;

    setClearingRows([]);
    setParticles([]);
    setElapsedSec(0);
    setIsNewRecord(false);
    setBannerText(null);
    syncStateFromEngine();
    setPhase('playing');
    setStats((prev) => ({ ...prev, gamesPlayed: prev.gamesPlayed + 1 }));
    gameAudio.play('click', soundRef.current);
    containerRef.current?.focus();
  }, [syncStateFromEngine]);

  const commitLockAtRow = useCallback(
    (lockR: number, dropBonus = 0) => {
      const e = engineRef.current;
      for (let r = 0; r < e.shape.length; r++) {
        for (let c = 0; c < e.shape[r].length; c++) {
          if (e.shape[r][c] !== 0) {
            const br = lockR + r;
            const bc = e.pos.c + c;
            if (br >= 0 && br < ROWS && bc >= 0 && bc < COLS) {
              e.board[br][bc] = e.piece;
            }
          }
        }
      }
      e.score += dropBonus;

      const fullRows: number[] = [];
      for (let r = 0; r < ROWS; r++) {
        if (e.board[r].every((cell) => cell !== null)) {
          fullRows.push(r);
        }
      }

      if (fullRows.length > 0) {
        e.clearing = true;
        setClearingRows(fullRows);
        const burst: LineParticle[] = [];
        let pid = 1;
        for (const r of fullRows) {
          for (let c = 0; c < COLS; c++) {
            const t = e.board[r][c];
            if (t) burst.push({ id: pid++, row: r, col: c, color: TETROMINOES[t].hi });
          }
        }
        setParticles(burst);
        gameAudio.play('clear', soundRef.current);

        clearTimerRef.current = setTimeout(() => {
          const remaining = e.board.filter((_, idx) => !fullRows.includes(idx));
          const empty = Array.from({ length: fullRows.length }, () =>
            Array<TetrominoType | null>(COLS).fill(null)
          );
          e.board = [...empty, ...remaining];
          e.clearing = false;
          setClearingRows([]);
          setParticles([]);

          e.combo += 1;
          const basePts = [0, 100, 300, 500, 800][fullRows.length] || 1000;
          const comboBonus = e.combo > 1 ? (e.combo - 1) * 50 * e.level : 0;
          e.score += basePts * e.level + comboBonus;
          e.lines += fullRows.length;

          const startLv = START_LEVEL_MAP[diffRef.current].startLevel;
          e.level = Math.max(startLv, startLv + Math.floor(e.lines / 10));

          if (fullRows.length === 4) showBanner('¡TETRIS! +800');
          else if (fullRows.length === 3) showBanner('¡TRIPLE!');
          else if (e.combo >= 2) showBanner(`¡COMBO x${e.combo}!`);

          if (e.score > highScoreRef.current) {
            highScoreRef.current = e.score;
            setIsNewRecord(true);
            setStats((prev) => ({ ...prev, highScore: e.score }));
          }

          // Sprint 40 victory check
          if (modeRef.current === 'sprint40' && e.lines >= 40) {
            syncStateFromEngine();
            setPhase('won');
            gameAudio.play('win', soundRef.current);
            setStats((prev) => ({
              ...prev,
              totalLines: prev.totalLines + e.lines,
              bestSprintSec:
                prev.bestSprintSec === null
                  ? e.elapsedSec
                  : Math.min(prev.bestSprintSec, e.elapsedSec),
            }));
            addNotification(
              'Tetris Sprint',
              `¡40 líneas completadas en ${e.elapsedSec}s!`,
              'Tetris'
            );
            return;
          }

          spawnNextPiece();
        }, 170);
      } else {
        e.combo = 0;
        gameAudio.play('drop', soundRef.current);
        if (e.score > highScoreRef.current) {
          highScoreRef.current = e.score;
          setIsNewRecord(true);
          setStats((prev) => ({ ...prev, highScore: e.score }));
        }
        spawnNextPiece();
      }
    },
    [addNotification, showBanner, spawnNextPiece, syncStateFromEngine]
  );

  const moveDown = useCallback(
    (isSoftDrop = false) => {
      const e = engineRef.current;
      if (phaseRef.current !== 'playing' || e.clearing) return;
      if (!checkCollision(e.shape, e.pos.r + 1, e.pos.c, e.board)) {
        e.pos.r += 1;
        if (isSoftDrop) e.score += 1;
        syncStateFromEngine();
      } else {
        commitLockAtRow(e.pos.r, 0);
      }
    },
    [commitLockAtRow, syncStateFromEngine]
  );

  const moveHorizontal = useCallback(
    (delta: -1 | 1) => {
      const e = engineRef.current;
      if (phaseRef.current !== 'playing' || e.clearing) return;
      if (!checkCollision(e.shape, e.pos.r, e.pos.c + delta, e.board)) {
        e.pos.c += delta;
        gameAudio.play('move', soundRef.current);
        syncStateFromEngine();
      }
    },
    [syncStateFromEngine]
  );

  const rotatePiece = useCallback(() => {
    const e = engineRef.current;
    if (phaseRef.current !== 'playing' || e.clearing) return;
    if (e.piece === 'O') return;
    const rotated = rotateMatrix(e.shape);
    const kicks = [0, -1, 1, -2, 2];
    for (const offset of kicks) {
      if (!checkCollision(rotated, e.pos.r, e.pos.c + offset, e.board)) {
        e.shape = rotated;
        e.pos.c += offset;
        gameAudio.play('rotate', soundRef.current);
        syncStateFromEngine();
        return;
      }
    }
  }, [syncStateFromEngine]);

  const hardDrop = useCallback(() => {
    const e = engineRef.current;
    if (phaseRef.current !== 'playing' || e.clearing) return;
    let dropR = e.pos.r;
    while (!checkCollision(e.shape, dropR + 1, e.pos.c, e.board)) {
      dropR++;
    }
    const distance = Math.max(0, dropR - e.pos.r);
    commitLockAtRow(dropR, distance * 2);
  }, [commitLockAtRow]);

  const holdCurrent = useCallback(() => {
    const e = engineRef.current;
    if (phaseRef.current !== 'playing' || e.clearing || !e.canHold) return;
    e.canHold = false;
    gameAudio.play('rotate', soundRef.current);

    if (e.hold === null) {
      e.hold = e.piece;
      spawnNextPiece();
    } else {
      const prevHold = e.hold;
      e.hold = e.piece;
      e.piece = prevHold;
      e.shape = TETROMINOES[prevHold].shape.map((r) => [...r]);
      e.pos = { r: 0, c: Math.floor((COLS - e.shape[0].length) / 2) };
      syncStateFromEngine();
    }
  }, [spawnNextPiece, syncStateFromEngine]);

  // Gravity tick & timer
  useEffect(() => {
    if (phase !== 'playing') return;
    const speedMs = Math.max(85, 780 - (level - 1) * 58);
    const dropInt = setInterval(() => moveDown(false), speedMs);
    const secInt = setInterval(() => {
      engineRef.current.elapsedSec += 1;
      setElapsedSec(engineRef.current.elapsedSec);
    }, 1000);
    return () => {
      clearInterval(dropInt);
      clearInterval(secInt);
    };
  }, [phase, level, moveDown]);

  // Keyboard handler scoped cleanly
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (
        containerRef.current &&
        !containerRef.current.contains(document.activeElement) &&
        document.activeElement !== document.body
      ) {
        return;
      }

      if (e.key === 'Enter' && (phaseRef.current === 'menu' || phaseRef.current === 'gameover' || phaseRef.current === 'won')) {
        e.preventDefault();
        startNewGame();
        return;
      }

      if (e.key === 'p' || e.key === 'P') {
        if (phaseRef.current === 'playing' || phaseRef.current === 'paused') {
          e.preventDefault();
          setPhase(phaseRef.current === 'playing' ? 'paused' : 'playing');
        }
        return;
      }

      if (phaseRef.current !== 'playing') return;

      switch (e.key) {
        case 'ArrowLeft':
        case 'a':
        case 'A':
          e.preventDefault();
          moveHorizontal(-1);
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          e.preventDefault();
          moveHorizontal(1);
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          e.preventDefault();
          moveDown(true);
          break;
        case 'ArrowUp':
        case 'w':
        case 'W':
        case 'x':
        case 'X':
          e.preventDefault();
          rotatePiece();
          break;
        case ' ':
          e.preventDefault();
          hardDrop();
          break;
        case 'c':
        case 'C':
        case 'Shift':
          e.preventDefault();
          holdCurrent();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [moveHorizontal, moveDown, rotatePiece, hardDrop, holdCurrent, startNewGame]);

  // Compute ghost drop row
  let ghostR = pos.r;
  while (!checkCollision(currentShape, ghostR + 1, pos.c, board)) {
    ghostR++;
  }

  const renderMiniPiece = (pieceType: TetrominoType | null, small = false) => {
    if (!pieceType) {
      return (
        <div className="h-14 flex items-center justify-center text-[11px] text-slate-500 italic">
          Vacío
        </div>
      );
    }
    const def = TETROMINOES[pieceType];
    const sz = small ? 'w-3 h-3' : 'w-3.5 h-3.5';
    return (
      <div className="flex flex-col items-center justify-center min-h-[48px]">
        {def.shape.map((row, rIdx) => (
          <div key={rIdx} className="flex">
            {row.map((cell, cIdx) => (
              <div
                key={cIdx}
                className={`${sz} m-[1px] rounded-[3px]`}
                style={
                  cell
                    ? {
                        backgroundColor: def.fill,
                        borderTop: `2px solid ${def.hi}`,
                        borderBottom: `2px solid ${def.lo}`,
                      }
                    : { opacity: 0 }
                }
              />
            ))}
          </div>
        ))}
      </div>
    );
  };

  // --- Screen 1: Start Menu ---
  if (phase === 'menu') {
    return (
      <div className="flex-1 flex flex-col h-full bg-gradient-to-br from-slate-950 via-indigo-950/70 to-slate-900 text-white p-4 sm:p-6 overflow-auto select-none">
        <div className="m-auto w-full max-w-xl rounded-2xl bg-slate-900/85 backdrop-blur-xl border border-white/15 shadow-2xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-lg text-slate-950 font-black text-lg">
                ▦
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Tetris Moderno</h1>
                <p className="text-xs text-slate-400">
                  Encaja los bloques, reserva piezas clave y realiza combos de 4 líneas.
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
                  className="w-16 accent-cyan-400 cursor-pointer"
                  title={`Volumen: ${Math.round(sound.volume * 100)}%`}
                />
              )}
              <button
                type="button"
                onClick={() => setSound((s) => ({ ...s, enabled: !s.enabled }))}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition cursor-pointer"
                title={sound.enabled ? 'Silenciar' : 'Activar sonido'}
              >
                {sound.enabled ? <Volume2 size={16} className="text-cyan-400" /> : <VolumeX size={16} className="text-rose-300" />}
              </button>
            </div>
          </div>

          {/* Mode Selection */}
          <div className="mb-4">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-2">
              Modo de Juego
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setMode('marathon')}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  mode === 'marathon'
                    ? 'bg-cyan-500/20 border-cyan-400 ring-2 ring-cyan-500/30'
                    : 'bg-white/5 border-white/10 hover:bg-white/10'
                }`}
              >
                <div className="font-bold text-xs">Maratón Clásico</div>
                <div className="text-[11px] text-slate-300 mt-0.5">
                  Velocidad creciente, máxima puntuación
                </div>
              </button>
              <button
                type="button"
                onClick={() => setMode('sprint40')}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  mode === 'sprint40'
                    ? 'bg-purple-500/20 border-purple-400 ring-2 ring-purple-500/30'
                    : 'bg-white/5 border-white/10 hover:bg-white/10'
                }`}
              >
                <div className="font-bold text-xs">Sprint 40 Líneas</div>
                <div className="text-[11px] text-slate-300 mt-0.5">
                  Despeja 40 líneas en el menor tiempo
                </div>
              </button>
            </div>
          </div>

          {/* Starting Difficulty */}
          <div className="mb-5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-2">
              Dificultad Inicial
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['easy', 'normal', 'hard'] as StartDifficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`p-2.5 rounded-xl border text-center text-xs transition cursor-pointer ${
                    difficulty === d
                      ? 'bg-cyan-500/20 border-cyan-400 font-bold'
                      : 'bg-white/5 border-white/10 hover:bg-white/10 text-slate-300'
                  }`}
                >
                  {START_LEVEL_MAP[d].label}
                </button>
              ))}
            </div>
          </div>

          {/* Records */}
          <div className="grid grid-cols-3 gap-2 mb-5">
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-center">
              <div className="text-[10px] uppercase text-slate-400">Récord</div>
              <div className="font-mono font-bold text-base text-amber-300">{stats.highScore}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-center">
              <div className="text-[10px] uppercase text-slate-400">Sprint 40</div>
              <div className="font-mono font-bold text-base text-purple-300">
                {stats.bestSprintSec !== null ? `${stats.bestSprintSec}s` : '—'}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-center">
              <div className="text-[10px] uppercase text-slate-400">Líneas Totales</div>
              <div className="font-mono font-bold text-base text-cyan-300">{stats.totalLines}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={startNewGame}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-black text-sm shadow-lg flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Play size={17} className="fill-white" />
            Jugar
          </button>

          <div className="mt-4 pt-3 border-t border-white/10 text-[11px] text-slate-400 flex flex-wrap justify-between gap-2">
            <span>←/→ Mover · ↑ Rotar · ↓ Bajar · Espacio Caída</span>
            <span>C Retener · P Pausar</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      className="relative flex-1 flex flex-col h-full bg-slate-950 text-slate-100 select-none outline-none overflow-hidden"
    >
      {/* Top Toolbar */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-slate-900/90 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPhase('menu')}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"
            title="Menú principal"
          >
            <Home size={15} />
          </button>
          <span className="font-bold text-sm text-cyan-300 hidden sm:inline">Tetris</span>
          <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/25 text-cyan-300 font-mono text-[11px] font-bold">
            Nv. {level}
          </span>
          {mode === 'sprint40' && (
            <span className="px-2 py-0.5 rounded bg-purple-500/20 border border-purple-400/30 text-purple-200 font-mono text-[11px]">
              {Math.min(40, lines)}/40 · {elapsedSec}s
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPhase(phase === 'paused' ? 'playing' : 'paused')}
            disabled={phase === 'gameover' || phase === 'won'}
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
            onClick={startNewGame}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition cursor-pointer"
          >
            <RefreshCw size={12} />
            <span className="hidden sm:inline">Reiniciar</span>
          </button>
        </div>
      </div>

      {/* Main Board & Side Panels */}
      <div className="flex-1 min-h-0 flex items-center justify-center p-2 sm:p-3 gap-3 overflow-auto">
        {/* Left Panel: Hold & Controls */}
        <div className="hidden sm:flex flex-col gap-2.5 w-32 shrink-0">
          <div className="rounded-xl bg-slate-900/90 border border-white/10 p-3 text-center shadow-lg">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center justify-center gap-1">
              <Shield size={11} className="text-indigo-400" />
              Reserva (C)
            </div>
            {renderMiniPiece(holdPiece)}
          </div>

          <div className="rounded-xl bg-slate-900/90 border border-white/10 p-3 text-[11px] text-slate-400 space-y-1">
            <div className="text-slate-200 font-semibold border-b border-white/10 pb-1 mb-1">
              Controles
            </div>
            <div>← / → : Mover</div>
            <div>↑ / X : Rotar</div>
            <div>↓ : Bajar</div>
            <div>Espacio : Caída</div>
            <div>C : Reservar</div>
            <div>P : Pausar</div>
          </div>
        </div>

        {/* Center Matrix */}
        <div className="relative p-1.5 rounded-2xl bg-slate-900 border-2 border-white/15 shadow-2xl">
          <div className="grid grid-cols-10 gap-[2px] bg-slate-950 p-1 rounded-xl">
            {board.map((row, r) =>
              row.map((cell, c) => {
                const pr = r - pos.r;
                const pc = c - pos.c;
                const isActive =
                  pr >= 0 &&
                  pr < currentShape.length &&
                  pc >= 0 &&
                  pc < (currentShape[pr]?.length || 0) &&
                  currentShape[pr][pc] !== 0;

                const gr = r - ghostR;
                const isGhost =
                  !isActive &&
                  gr >= 0 &&
                  gr < currentShape.length &&
                  pc >= 0 &&
                  pc < (currentShape[gr]?.length || 0) &&
                  currentShape[gr][pc] !== 0;

                const isClearing = clearingRows.includes(r);
                const def = isActive
                  ? TETROMINOES[currentPiece]
                  : cell
                  ? TETROMINOES[cell]
                  : null;

                return (
                  <div
                    key={`${r}-${c}`}
                    className={`w-[21px] h-[21px] sm:w-[23px] sm:h-[23px] rounded-[4px] transition-transform duration-75 ${
                      isClearing ? 'bg-white scale-105 animate-pulse' : ''
                    }`}
                    style={
                      isClearing
                        ? undefined
                        : def
                        ? {
                            backgroundColor: def.fill,
                            borderTop: `2px solid ${def.hi}`,
                            borderLeft: `2px solid ${def.hi}`,
                            borderBottom: `2px solid ${def.lo}`,
                            borderRight: `2px solid ${def.lo}`,
                            boxShadow: isActive ? `0 0 10px ${def.glow}` : undefined,
                          }
                        : isGhost
                        ? {
                            backgroundColor: 'rgba(255,255,255,0.06)',
                            border: '1px dashed rgba(255,255,255,0.3)',
                          }
                        : {
                            backgroundColor: 'rgba(15, 23, 42, 0.72)',
                          }
                    }
                  />
                );
              })
            )}
          </div>

          {/* Line Clear Particle Burst Overlay */}
          {particles.length > 0 && (
            <div className="pointer-events-none absolute inset-2 grid grid-cols-10 gap-[2px]">
              {particles.map((p) => (
                <span
                  key={p.id}
                  className="rounded-full animate-ping"
                  style={{
                    gridRowStart: p.row + 1,
                    gridColumnStart: p.col + 1,
                    backgroundColor: p.color,
                  }}
                />
              ))}
            </div>
          )}

          {/* Callout Banner */}
          {bannerText && (
            <div className="pointer-events-none absolute top-6 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-xs shadow-lg animate-bounce z-10">
              {bannerText}
            </div>
          )}

          {/* Pause Overlay */}
          {phase === 'paused' && (
            <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center p-5 text-center z-20">
              <Pause size={32} className="text-amber-400 mb-2" />
              <h2 className="text-xl font-bold mb-1">Tetris en Pausa</h2>
              <p className="text-xs text-slate-400 mb-4">Presiona P para continuar</p>
              <div className="flex flex-col w-40 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPhase('playing');
                    containerRef.current?.focus();
                  }}
                  className="py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs cursor-pointer"
                >
                  Reanudar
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
          )}

          {/* Game Over / Sprint Victory Overlay */}
          {(phase === 'gameover' || phase === 'won') && (
            <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center p-5 text-center z-20">
              {phase === 'won' ? (
                <Trophy size={40} className="text-amber-400 mb-2 animate-bounce" />
              ) : null}
              {isNewRecord && (
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black mb-2">
                  <Sparkles size={12} /> ¡Nuevo Récord!
                </div>
              )}
              <h2
                className={`text-xl font-black mb-1 ${
                  phase === 'won' ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {phase === 'won' ? '¡Sprint Completado!' : '¡Fin del Juego!'}
              </h2>
              <p className="text-xs text-slate-300 mb-3">
                Puntaje: <strong className="font-mono text-cyan-300">{score}</strong> · Líneas:{' '}
                <strong className="font-mono text-amber-300">{lines}</strong>
              </p>
              <div className="flex flex-col w-44 gap-2">
                <button
                  type="button"
                  onClick={startNewGame}
                  className="py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-xs cursor-pointer"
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
          )}
        </div>

        {/* Right Panel: Next Queue & Stats */}
        <div className="flex flex-col gap-2.5 w-28 sm:w-32 shrink-0">
          <div className="rounded-xl bg-slate-900/90 border border-white/10 p-2.5 text-center shadow-lg">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Siguientes
            </div>
            <div className="flex flex-col gap-2 items-center">
              {queue.slice(0, 3).map((p, idx) => (
                <div key={`${p}-${idx}`} className={idx > 0 ? 'opacity-70 scale-90' : ''}>
                  {renderMiniPiece(p, idx > 0)}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-slate-900/90 border border-white/10 p-2.5 text-center space-y-2 shadow-lg">
            <div>
              <div className="text-[9.5px] uppercase text-slate-400 font-semibold">Puntos</div>
              <div className="text-base font-mono font-bold text-cyan-400">{score}</div>
            </div>
            <div className="border-t border-white/10 pt-1.5">
              <div className="text-[9.5px] uppercase text-slate-400 font-semibold">Líneas</div>
              <div className="text-sm font-mono font-bold text-amber-400">{lines}</div>
            </div>
            <div className="border-t border-white/10 pt-1.5">
              <div className="text-[9.5px] uppercase text-slate-400 font-semibold flex items-center justify-center gap-1">
                <Trophy size={10} className="text-yellow-400" />
                Récord
              </div>
              <div className="text-xs font-mono font-bold text-yellow-400">{stats.highScore}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Touch / Pointer Action Bar */}
      <div className="bg-slate-900/95 border-t border-white/10 py-1.5 px-3 flex items-center justify-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => moveHorizontal(-1)}
          title="Izquierda"
          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-cyan-600 transition cursor-pointer"
        >
          <ArrowLeft size={16} />
        </button>
        <button
          type="button"
          onClick={rotatePiece}
          title="Rotar"
          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-cyan-600 transition cursor-pointer"
        >
          <RotateCw size={16} />
        </button>
        <button
          type="button"
          onClick={() => moveDown(true)}
          title="Bajar"
          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-cyan-600 transition cursor-pointer"
        >
          <ArrowDown size={16} />
        </button>
        <button
          type="button"
          onClick={() => moveHorizontal(1)}
          title="Derecha"
          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-cyan-600 transition cursor-pointer"
        >
          <ArrowRight size={16} />
        </button>
        <button
          type="button"
          onClick={hardDrop}
          title="Caída instantánea (Espacio)"
          className="flex items-center gap-1 px-2.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-bold transition cursor-pointer"
        >
          <ArrowDownToLine size={15} />
          <span>Caída</span>
        </button>
        <button
          type="button"
          onClick={holdCurrent}
          title="Reservar (C)"
          className="flex items-center gap-1 px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold transition cursor-pointer"
        >
          <Shield size={14} className="text-indigo-400" />
          <span className="hidden sm:inline">Reserva</span>
        </button>
      </div>
    </div>
  );
};
