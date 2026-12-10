import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useOS } from '../../context/OSContext';
import {
  Flag,
  Bomb,
  RefreshCw,
  Trophy,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Home,
  Sliders,
  MousePointerClick,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { gameAudio, loadGameData, saveGameData, SoundConfig } from './gameUtils';

type Difficulty = 'beginner' | 'intermediate' | 'expert' | 'custom';
type ScreenPhase = 'menu' | 'playing' | 'paused' | 'won' | 'lost';

interface DifficultyConfig {
  rows: number;
  cols: number;
  mines: number;
  label: string;
}

const DIFFICULTIES: Record<Exclude<Difficulty, 'custom'>, DifficultyConfig> = {
  beginner: { rows: 9, cols: 9, mines: 10, label: 'Principiante (9×9 · 10)' },
  intermediate: { rows: 16, cols: 16, mines: 40, label: 'Intermedio (16×16 · 40)' },
  expert: { rows: 16, cols: 30, mines: 99, label: 'Experto (30×16 · 99)' },
};

interface CellState {
  r: number;
  c: number;
  isMine: boolean;
  isRevealed: boolean;
  isFlagged: boolean;
  isQuestion: boolean;
  adjacentMines: number;
  exploded?: boolean;
  wrongFlag?: boolean;
  revealDelay?: number;
}

interface MinesweeperStats {
  gamesPlayed: number;
  wins: number;
  losses: number;
  bestTimes: Partial<Record<Exclude<Difficulty, 'custom'>, number>>;
  difficulty: Difficulty;
  customRows: number;
  customCols: number;
  customMines: number;
  sound: SoundConfig;
}

const STORAGE_KEY = 'win11_game_minesweeper_v2';

const DEFAULT_STATS: MinesweeperStats = {
  gamesPlayed: 0,
  wins: 0,
  losses: 0,
  bestTimes: {},
  difficulty: 'beginner',
  customRows: 12,
  customCols: 12,
  customMines: 22,
  sound: { enabled: true, volume: 0.7 },
};

const NUMBER_COLORS = [
  '',
  'text-sky-600 dark:text-sky-400',
  'text-emerald-600 dark:text-emerald-400',
  'text-rose-600 dark:text-rose-400',
  'text-indigo-700 dark:text-indigo-400',
  'text-amber-700 dark:text-amber-400',
  'text-teal-600 dark:text-teal-400',
  'text-slate-800 dark:text-slate-100',
  'text-slate-500 dark:text-slate-400',
];

export const MinesweeperApp: React.FC = () => {
  const { addNotification } = useOS();

  const [stats, setStats] = useState<MinesweeperStats>(() => loadGameData(STORAGE_KEY, DEFAULT_STATS));
  const [difficulty, setDifficulty] = useState<Difficulty>(stats.difficulty);
  const [customRows, setCustomRows] = useState<number>(stats.customRows);
  const [customCols, setCustomCols] = useState<number>(stats.customCols);
  const [customMines, setCustomMines] = useState<number>(stats.customMines);
  const [sound, setSound] = useState<SoundConfig>(stats.sound);

  const [phase, setPhase] = useState<ScreenPhase>('menu');
  const [hasStartedClick, setHasStartedClick] = useState<boolean>(false);
  const [grid, setGrid] = useState<CellState[][]>([]);
  const [minesLeft, setMinesLeft] = useState<number>(10);
  const [timer, setTimer] = useState<number>(0);
  const [flagMode, setFlagMode] = useState<boolean>(false);
  const [confirmRestartOpen, setConfirmRestartOpen] = useState<boolean>(false);
  const [pendingAction, setPendingAction] = useState<'restart' | 'menu' | null>(null);
  const [isNewRecord, setIsNewRecord] = useState<boolean>(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timerValueRef = useRef<number>(0);
  const longPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFiredRef = useRef<boolean>(false);

  useEffect(() => {
    timerValueRef.current = timer;
  }, [timer]);

  // Persist settings & stats
  useEffect(() => {
    const updated: MinesweeperStats = {
      ...stats,
      difficulty,
      customRows,
      customCols,
      customMines,
      sound,
    };
    saveGameData(STORAGE_KEY, updated);
  }, [stats, difficulty, customRows, customCols, customMines, sound]);

  const getActiveConfig = useCallback((): DifficultyConfig => {
    if (difficulty === 'custom') {
      const safeR = Math.max(5, Math.min(22, customRows));
      const safeC = Math.max(5, Math.min(30, customCols));
      const maxM = Math.max(1, safeR * safeC - 9);
      const safeM = Math.max(1, Math.min(maxM, customMines));
      return {
        rows: safeR,
        cols: safeC,
        mines: safeM,
        label: `Personalizado (${safeC}×${safeR} · ${safeM})`,
      };
    }
    return DIFFICULTIES[difficulty];
  }, [difficulty, customRows, customCols, customMines]);

  const config = getActiveConfig();

  const createEmptyGrid = useCallback((cfg: DifficultyConfig): CellState[][] => {
    const newGrid: CellState[][] = [];
    for (let r = 0; r < cfg.rows; r++) {
      const row: CellState[] = [];
      for (let c = 0; c < cfg.cols; c++) {
        row.push({
          r,
          c,
          isMine: false,
          isRevealed: false,
          isFlagged: false,
          isQuestion: false,
          adjacentMines: 0,
        });
      }
      newGrid.push(row);
    }
    return newGrid;
  }, []);

  const startFreshGame = useCallback(() => {
    const cfg = getActiveConfig();
    if (timerRef.current) clearInterval(timerRef.current);
    setGrid(createEmptyGrid(cfg));
    setMinesLeft(cfg.mines);
    setTimer(0);
    timerValueRef.current = 0;
    setHasStartedClick(false);
    setIsNewRecord(false);
    setConfirmRestartOpen(false);
    setPendingAction(null);
    setPhase('playing');
    gameAudio.play('click', sound);
  }, [getActiveConfig, createEmptyGrid, sound]);

  // Active game timer
  useEffect(() => {
    if (phase === 'playing' && hasStartedClick) {
      timerRef.current = setInterval(() => {
        setTimer((prev) => (prev < 999 ? prev + 1 : 999));
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [phase, hasStartedClick]);

  const placeMines = (startR: number, startC: number, currentGrid: CellState[][], cfg: DifficultyConfig) => {
    const newGrid = currentGrid.map((row) => row.map((cell) => ({ ...cell })));
    let placed = 0;

    const forbidden = new Set<string>();
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = startR + dr;
        const nc = startC + dc;
        if (nr >= 0 && nr < cfg.rows && nc >= 0 && nc < cfg.cols) {
          forbidden.add(`${nr},${nc}`);
        }
      }
    }

    let attempts = 0;
    while (placed < cfg.mines && attempts < cfg.rows * cfg.cols * 20) {
      attempts++;
      const r = Math.floor(Math.random() * cfg.rows);
      const c = Math.floor(Math.random() * cfg.cols);
      if (!newGrid[r][c].isMine && !forbidden.has(`${r},${c}`)) {
        newGrid[r][c].isMine = true;
        placed++;
      }
    }

    if (placed < cfg.mines) {
      for (let r = 0; r < cfg.rows && placed < cfg.mines; r++) {
        for (let c = 0; c < cfg.cols && placed < cfg.mines; c++) {
          if (!newGrid[r][c].isMine && !(r === startR && c === startC)) {
            newGrid[r][c].isMine = true;
            placed++;
          }
        }
      }
    }

    for (let r = 0; r < cfg.rows; r++) {
      for (let c = 0; c < cfg.cols; c++) {
        if (!newGrid[r][c].isMine) {
          let count = 0;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const nr = r + dr;
              const nc = c + dc;
              if (nr >= 0 && nr < cfg.rows && nc >= 0 && nc < cfg.cols && newGrid[nr][nc].isMine) {
                count++;
              }
            }
          }
          newGrid[r][c].adjacentMines = count;
        }
      }
    }
    return newGrid;
  };

  const toggleFlagCell = useCallback(
    (r: number, c: number) => {
      if (phase !== 'playing') return;
      setGrid((prev) => {
        if (!prev[r]?.[c] || prev[r][c].isRevealed) return prev;
        const next = prev.map((row) => row.map((cell) => ({ ...cell })));
        const target = next[r][c];
        if (!target.isFlagged && !target.isQuestion) {
          target.isFlagged = true;
          setMinesLeft((m) => m - 1);
          gameAudio.play('flag', sound);
        } else if (target.isFlagged) {
          target.isFlagged = false;
          target.isQuestion = true;
          setMinesLeft((m) => m + 1);
          gameAudio.play('click', sound);
        } else {
          target.isQuestion = false;
          gameAudio.play('click', sound);
        }
        return next;
      });
    },
    [phase, sound]
  );

  const revealCell = useCallback(
    (r: number, c: number, workingGrid?: CellState[][]) => {
      if (phase !== 'playing') return;
      const cfg = getActiveConfig();
      let activeGrid = workingGrid || grid;
      let startedNow = hasStartedClick;

      if (!hasStartedClick && !workingGrid) {
        activeGrid = placeMines(r, c, activeGrid, cfg);
        setHasStartedClick(true);
        startedNow = true;
      }

      const cell = activeGrid[r]?.[c];
      if (!cell || cell.isRevealed || cell.isFlagged) return;

      if (cell.isMine) {
        const lostGrid = activeGrid.map((row) =>
          row.map((cl) => {
            if (cl.r === r && cl.c === c) {
              return { ...cl, isRevealed: true, exploded: true };
            }
            if (cl.isMine && !cl.isFlagged) {
              return { ...cl, isRevealed: true };
            }
            if (!cl.isMine && cl.isFlagged) {
              return { ...cl, isRevealed: true, wrongFlag: true };
            }
            return cl;
          })
        );
        setGrid(lostGrid);
        setPhase('lost');
        gameAudio.play('lose', sound);
        setStats((prev) => ({
          ...prev,
          gamesPlayed: prev.gamesPlayed + 1,
          losses: prev.losses + 1,
        }));
        addNotification('Buscaminas', '¡Boom! Has activado una mina.', 'Buscaminas');
        return;
      }

      const newGrid = activeGrid.map((row) => row.map((cl) => ({ ...cl })));
      const queue: Array<[number, number, number]> = [[r, c, 0]];
      newGrid[r][c].isRevealed = true;
      newGrid[r][c].isQuestion = false;
      newGrid[r][c].revealDelay = 0;

      while (queue.length > 0) {
        const [currR, currC, dist] = queue.shift()!;
        const current = newGrid[currR][currC];
        if (current.adjacentMines === 0) {
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const nr = currR + dr;
              const nc = currC + dc;
              if (
                nr >= 0 &&
                nr < cfg.rows &&
                nc >= 0 &&
                nc < cfg.cols &&
                !newGrid[nr][nc].isRevealed &&
                !newGrid[nr][nc].isFlagged
              ) {
                newGrid[nr][nc].isRevealed = true;
                newGrid[nr][nc].isQuestion = false;
                newGrid[nr][nc].revealDelay = Math.min(180, (dist + 1) * 14);
                if (newGrid[nr][nc].adjacentMines === 0) {
                  queue.push([nr, nc, dist + 1]);
                }
              }
            }
          }
        }
      }

      let unrevealedNonMines = 0;
      for (let row = 0; row < cfg.rows; row++) {
        for (let col = 0; col < cfg.cols; col++) {
          if (!newGrid[row][col].isMine && !newGrid[row][col].isRevealed) {
            unrevealedNonMines++;
          }
        }
      }

      if (unrevealedNonMines === 0) {
        const elapsed = startedNow ? timerValueRef.current : 0;
        // Auto-flag remaining mines on victory
        for (let row = 0; row < cfg.rows; row++) {
          for (let col = 0; col < cfg.cols; col++) {
            if (newGrid[row][col].isMine) newGrid[row][col].isFlagged = true;
          }
        }
        setGrid(newGrid);
        setMinesLeft(0);
        setPhase('won');

        let beatRecord = false;
        setStats((prev) => {
          const nextBest = { ...prev.bestTimes };
          if (difficulty !== 'custom') {
            const currentBest = nextBest[difficulty];
            if (currentBest === undefined || elapsed < currentBest) {
              nextBest[difficulty] = elapsed;
              beatRecord = true;
            }
          }
          return {
            ...prev,
            gamesPlayed: prev.gamesPlayed + 1,
            wins: prev.wins + 1,
            bestTimes: nextBest,
          };
        });
        setIsNewRecord(beatRecord);
        gameAudio.play(beatRecord ? 'record' : 'win', sound);
        addNotification('Buscaminas', `¡Tablero despejado en ${elapsed} segundos!`, 'Buscaminas');
        return;
      }

      gameAudio.play('reveal', sound);
      setGrid(newGrid);
    },
    [phase, getActiveConfig, grid, hasStartedClick, sound, difficulty, addNotification]
  );

  const handleChordClick = useCallback(
    (r: number, c: number) => {
      if (phase !== 'playing') return;
      const cell = grid[r]?.[c];
      if (!cell || !cell.isRevealed || cell.adjacentMines === 0) return;

      const cfg = getActiveConfig();
      let flagCount = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < cfg.rows && nc >= 0 && nc < cfg.cols && grid[nr][nc].isFlagged) {
            flagCount++;
          }
        }
      }

      if (flagCount === cell.adjacentMines) {
        let tempGrid = grid.map((row) => row.map((cl) => ({ ...cl })));
        let hitMine = false;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (
              nr >= 0 &&
              nr < cfg.rows &&
              nc >= 0 &&
              nc < cfg.cols &&
              !tempGrid[nr][nc].isRevealed &&
              !tempGrid[nr][nc].isFlagged
            ) {
              if (tempGrid[nr][nc].isMine) {
                revealCell(nr, nc, tempGrid);
                hitMine = true;
                break;
              }
              // Cascade into tempGrid directly
              const queue: Array<[number, number]> = [[nr, nc]];
              tempGrid[nr][nc].isRevealed = true;
              while (queue.length > 0) {
                const [cr, cc] = queue.shift()!;
                if (tempGrid[cr][cc].adjacentMines === 0) {
                  for (let ar = -1; ar <= 1; ar++) {
                    for (let ac = -1; ac <= 1; ac++) {
                      const ar2 = cr + ar;
                      const ac2 = cc + ac;
                      if (
                        ar2 >= 0 &&
                        ar2 < cfg.rows &&
                        ac2 >= 0 &&
                        ac2 < cfg.cols &&
                        !tempGrid[ar2][ac2].isRevealed &&
                        !tempGrid[ar2][ac2].isFlagged
                      ) {
                        tempGrid[ar2][ac2].isRevealed = true;
                        if (tempGrid[ar2][ac2].adjacentMines === 0) queue.push([ar2, ac2]);
                      }
                    }
                  }
                }
              }
            }
          }
          if (hitMine) break;
        }
        if (!hitMine) {
          // Check win after chord
          let left = 0;
          for (let row = 0; row < cfg.rows; row++) {
            for (let col = 0; col < cfg.cols; col++) {
              if (!tempGrid[row][col].isMine && !tempGrid[row][col].isRevealed) left++;
            }
          }
          if (left === 0) {
            for (let row = 0; row < cfg.rows; row++) {
              for (let col = 0; col < cfg.cols; col++) {
                if (tempGrid[row][col].isMine) tempGrid[row][col].isFlagged = true;
              }
            }
            setGrid(tempGrid);
            setMinesLeft(0);
            setPhase('won');
            gameAudio.play('win', sound);
          } else {
            setGrid(tempGrid);
            gameAudio.play('reveal', sound);
          }
        }
      }
    },
    [phase, grid, getActiveConfig, revealCell, sound]
  );

  const requestActionWithConfirm = (action: 'restart' | 'menu') => {
    if (phase === 'playing' && hasStartedClick) {
      setPendingAction(action);
      setConfirmRestartOpen(true);
    } else if (action === 'restart') {
      startFreshGame();
    } else {
      setPhase('menu');
    }
  };

  const confirmPendingAction = () => {
    setConfirmRestartOpen(false);
    if (pendingAction === 'restart') {
      startFreshGame();
    } else if (pendingAction === 'menu') {
      setPhase('menu');
    }
    setPendingAction(null);
  };

  // Cell sizing adapts smoothly to board columns
  const cellSizePx = config.cols >= 24 ? 24 : config.cols >= 16 ? 28 : 34;

  // --- Screen 1: Main Menu ---
  if (phase === 'menu') {
    const winRate =
      stats.gamesPlayed > 0 ? Math.round((stats.wins / stats.gamesPlayed) * 100) : 0;

    return (
      <div className="flex-1 flex flex-col h-full bg-gradient-to-br from-slate-100 via-sky-50 to-slate-200 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950/70 text-slate-900 dark:text-slate-100 p-4 sm:p-6 overflow-auto select-none">
        <div className="m-auto w-full max-w-xl rounded-2xl bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl border border-slate-200/90 dark:border-white/10 shadow-2xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-sky-500/25 text-white shrink-0">
                <Bomb size={24} />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Buscaminas</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Despeja el campo sin detonar ninguna mina. Primer clic siempre seguro.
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
                  className="w-16 accent-sky-500 cursor-pointer"
                  title={`Volumen: ${Math.round(sound.volume * 100)}%`}
                />
              )}
              <button
                type="button"
                onClick={() => setSound((s) => ({ ...s, enabled: !s.enabled }))}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                title={sound.enabled ? 'Silenciar' : 'Activar sonido'}
              >
                {sound.enabled ? (
                  <Volume2 size={16} className="text-sky-600 dark:text-sky-400" />
                ) : (
                  <VolumeX size={16} className="text-slate-400" />
                )}
              </button>
            </div>
          </div>

          {/* Difficulty Cards */}
          <div className="mb-4">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-2">
              Dificultad
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['beginner', 'intermediate', 'expert', 'custom'] as Difficulty[]).map((d) => {
                const active = difficulty === d;
                const label =
                  d === 'beginner'
                    ? 'Principiante'
                    : d === 'intermediate'
                    ? 'Intermedio'
                    : d === 'expert'
                    ? 'Experto'
                    : 'Personalizado';
                const sub =
                  d === 'beginner'
                    ? '9×9 · 10 minas'
                    : d === 'intermediate'
                    ? '16×16 · 40'
                    : d === 'expert'
                    ? '30×16 · 99'
                    : `${customCols}×${customRows} · ${customMines}`;
                const best = d !== 'custom' ? stats.bestTimes[d] : undefined;

                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setDifficulty(d);
                      gameAudio.play('click', sound);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-sky-500/15 border-sky-500 ring-2 ring-sky-500/25 shadow-xs'
                        : 'bg-slate-50/80 dark:bg-slate-800/60 border-slate-200 dark:border-white/10 hover:border-sky-400/60'
                    }`}
                  >
                    <div className="font-semibold text-xs">{label}</div>
                    <div className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {sub}
                    </div>
                    {best !== undefined && (
                      <div className="mt-1 text-[10px] font-mono font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                        <Trophy size={10} /> {best}s
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Board Config */}
          {difficulty === 'custom' && (
            <div className="mb-4 p-3 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 border border-slate-200 dark:border-white/10 grid grid-cols-3 gap-3">
              <div>
                <label className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 block mb-1">
                  Filas (5-22)
                </label>
                <input
                  type="number"
                  min={5}
                  max={22}
                  value={customRows}
                  onChange={(e) => setCustomRows(Math.max(5, Math.min(22, Number(e.target.value) || 5)))}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-mono"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 block mb-1">
                  Columnas (5-30)
                </label>
                <input
                  type="number"
                  min={5}
                  max={30}
                  value={customCols}
                  onChange={(e) => setCustomCols(Math.max(5, Math.min(30, Number(e.target.value) || 5)))}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-mono"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 block mb-1">
                  Minas (1-{Math.max(1, customRows * customCols - 9)})
                </label>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, customRows * customCols - 9)}
                  value={customMines}
                  onChange={(e) =>
                    setCustomMines(
                      Math.max(1, Math.min(customRows * customCols - 9, Number(e.target.value) || 1))
                    )
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-mono"
                />
              </div>
            </div>
          )}

          {/* Stats & Controls Summary */}
          <div className="grid grid-cols-3 gap-2 mb-5">
            <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/5 text-center">
              <div className="text-[10px] uppercase text-slate-500 dark:text-slate-400 font-semibold">
                Partidas
              </div>
              <div className="text-base font-bold font-mono">{stats.gamesPlayed}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/5 text-center">
              <div className="text-[10px] uppercase text-slate-500 dark:text-slate-400 font-semibold">
                Victorias
              </div>
              <div className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400">
                {stats.wins} ({winRate}%)
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/5 text-center">
              <div className="text-[10px] uppercase text-slate-500 dark:text-slate-400 font-semibold">
                Récord actual
              </div>
              <div className="text-base font-bold font-mono text-amber-600 dark:text-amber-400">
                {difficulty !== 'custom' && stats.bestTimes[difficulty] !== undefined
                  ? `${stats.bestTimes[difficulty]}s`
                  : '—'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={startFreshGame}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 active:scale-[0.99] text-white font-bold text-sm shadow-lg shadow-sky-600/25 flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Play size={17} className="fill-white" />
            Jugar
          </button>

          <div className="mt-4 pt-3 border-t border-slate-200 dark:border-white/10 text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
            <span>Clic izq: Descubrir · Clic der / Pulsación larga: Bandera</span>
            <span>Doble clic en número: Despeje rápido</span>
          </div>
        </div>
      </div>
    );
  }

  // --- Active / Paused / End Screen ---
  const bestForCurrent =
    difficulty !== 'custom' ? stats.bestTimes[difficulty] : undefined;

  return (
    <div className="relative flex-1 flex flex-col h-full bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 select-none overflow-hidden">
      {/* Fluent Top HUD Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-white/85 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-white/10 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => requestActionWithConfirm('menu')}
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
            title="Menú principal"
          >
            <Home size={15} />
          </button>
          <span className="font-bold text-sm hidden sm:inline">Buscaminas</span>
          <span className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20 text-[11px] font-semibold">
            {config.label}
          </span>
        </div>

        {/* Center Counters */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 text-rose-400 font-mono text-sm font-bold shadow-inner border border-slate-700">
            <Flag size={13} className="fill-rose-500 text-rose-500" />
            <span>{String(minesLeft).padStart(3, '0')}</span>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 text-sky-400 font-mono text-sm font-bold shadow-inner border border-slate-700">
            <span>⏱</span>
            <span>{String(timer).padStart(3, '0')}s</span>
          </div>

          {bestForCurrent !== undefined && (
            <div className="hidden md:flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-[11px] font-mono font-bold">
              <Trophy size={12} />
              <span>{bestForCurrent}s</span>
            </div>
          )}
        </div>

        {/* Right Tools */}
        <div className="flex items-center gap-1.5">
          {/* Touch / Trackpad Flag Mode Toggle */}
          <button
            type="button"
            onClick={() => setFlagMode((f) => !f)}
            title="Alternar modo Bandera para clic izquierdo o pantalla táctil"
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
              flagMode
                ? 'bg-rose-500 text-white border-rose-400 shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {flagMode ? <Flag size={13} className="fill-white" /> : <MousePointerClick size={13} />}
            <span className="hidden sm:inline">{flagMode ? 'Modo Bandera' : 'Descubrir'}</span>
          </button>

          {(phase === 'playing' || phase === 'paused') && hasStartedClick && (
            <button
              type="button"
              onClick={() => setPhase(phase === 'paused' ? 'playing' : 'paused')}
              className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
              title={phase === 'paused' ? 'Reanudar' : 'Pausar'}
            >
              {phase === 'paused' ? <Play size={15} className="text-emerald-500" /> : <Pause size={15} />}
            </button>
          )}

          <button
            type="button"
            onClick={() => setSound((s) => ({ ...s, enabled: !s.enabled }))}
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
            title={sound.enabled ? 'Silenciar' : 'Activar sonido'}
          >
            {sound.enabled ? <Volume2 size={15} /> : <VolumeX size={15} className="text-slate-400" />}
          </button>

          <button
            type="button"
            onClick={() => requestActionWithConfirm('restart')}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition cursor-pointer shadow-xs"
          >
            <RefreshCw size={13} />
            <span className="hidden sm:inline">Nueva</span>
          </button>
        </div>
      </div>

      {/* Board Area */}
      <div className="flex-1 overflow-auto flex items-center justify-center p-3 sm:p-5">
        <div
          className="relative p-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/90 border border-slate-200 dark:border-white/10 shadow-xl"
          onContextMenu={(e) => e.preventDefault()}
        >
          <div
            className="grid gap-[3px]"
            style={{
              gridTemplateColumns: `repeat(${config.cols}, ${cellSizePx}px)`,
              gridTemplateRows: `repeat(${config.rows}, ${cellSizePx}px)`,
            }}
          >
            {grid.map((row, r) =>
              row.map((cell, c) => {
                const isPausedHidden = phase === 'paused';
                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    disabled={isPausedHidden}
                    onPointerDown={(e) => {
                      if (e.button === 2) return;
                      longPressFiredRef.current = false;
                      if (longPressRef.current) clearTimeout(longPressRef.current);
                      if (!cell.isRevealed && phase === 'playing') {
                        longPressRef.current = setTimeout(() => {
                          longPressFiredRef.current = true;
                          toggleFlagCell(r, c);
                        }, 380);
                      }
                    }}
                    onPointerUp={() => {
                      if (longPressRef.current) clearTimeout(longPressRef.current);
                    }}
                    onPointerLeave={() => {
                      if (longPressRef.current) clearTimeout(longPressRef.current);
                    }}
                    onClick={() => {
                      if (longPressFiredRef.current) {
                        longPressFiredRef.current = false;
                        return;
                      }
                      if (cell.isRevealed) {
                        handleChordClick(r, c);
                        return;
                      }
                      if (flagMode) {
                        toggleFlagCell(r, c);
                      } else {
                        revealCell(r, c);
                      }
                    }}
                    onDoubleClick={() => handleChordClick(r, c)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      toggleFlagCell(r, c);
                    }}
                    style={{
                      transitionDelay: cell.revealDelay ? `${cell.revealDelay}ms` : '0ms',
                    }}
                    className={`rounded-md flex items-center justify-center font-extrabold text-xs sm:text-sm transition-all duration-150 cursor-pointer ${
                      isPausedHidden
                        ? 'bg-slate-300 dark:bg-slate-800 border border-slate-400/30'
                        : cell.isRevealed
                        ? cell.exploded
                          ? 'bg-rose-600 text-white border border-rose-400 shadow-inner scale-105 animate-pulse'
                          : cell.wrongFlag
                          ? 'bg-amber-500/20 border border-rose-500 text-rose-500'
                          : 'bg-slate-200/75 dark:bg-slate-800/80 border border-slate-300/60 dark:border-slate-700/70'
                        : 'bg-gradient-to-b from-slate-50 to-slate-200 dark:from-slate-700 dark:to-slate-800 hover:from-sky-50 hover:to-sky-100 dark:hover:from-slate-600 dark:hover:to-slate-700 border border-slate-300 dark:border-slate-600 shadow-xs active:scale-95'
                    }`}
                  >
                    {!isPausedHidden &&
                      (cell.isRevealed ? (
                        cell.wrongFlag ? (
                          <span className="text-xs font-black">✕</span>
                        ) : cell.isMine ? (
                          <Bomb size={15} className={cell.exploded ? 'text-white' : 'text-rose-500'} />
                        ) : cell.adjacentMines > 0 ? (
                          <span className={NUMBER_COLORS[cell.adjacentMines]}>
                            {cell.adjacentMines}
                          </span>
                        ) : null
                      ) : cell.isFlagged ? (
                        <Flag size={13} className="text-rose-600 fill-rose-600 dark:text-rose-400 dark:fill-rose-400" />
                      ) : cell.isQuestion ? (
                        <span className="text-sky-600 dark:text-sky-400 font-bold">?</span>
                      ) : null)}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Footer Hints */}
      <div className="px-4 py-1.5 bg-white/75 dark:bg-slate-900/80 border-t border-slate-200/70 dark:border-white/10 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between shrink-0">
        <span>
          {flagMode
            ? 'Modo Bandera activo: clic izquierdo coloca/quita banderas'
            : 'Clic izq: revelar · Clic der o mantener: bandera · Clic en número: despejar vecinos'}
        </span>
        <span className="hidden sm:inline font-mono">
          {stats.wins}V / {stats.losses}D
        </span>
      </div>

      {/* Pause Overlay */}
      {phase === 'paused' && (
        <div className="absolute inset-0 z-30 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xs rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 p-6 text-center shadow-2xl">
            <Pause size={32} className="mx-auto text-sky-500 mb-2" />
            <h2 className="text-lg font-bold mb-1">Juego en Pausa</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              El tablero permanece oculto mientras descansas.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setPhase('playing')}
                className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play size={14} className="fill-white" />
                Reanudar
              </button>
              <button
                type="button"
                onClick={() => setPhase('menu')}
                className="w-full py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer"
              >
                Menú principal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Restart Modal */}
      {confirmRestartOpen && (
        <div className="absolute inset-0 z-40 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-xs rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 p-5 text-center shadow-2xl">
            <AlertTriangle size={28} className="mx-auto text-amber-500 mb-2" />
            <h3 className="font-bold text-sm mb-1">¿Partida en curso?</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Si continúas perderás el progreso de la partida actual.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmRestartOpen(false)}
                className="flex-1 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmPendingAction}
                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Win / Lost Overlay */}
      {(phase === 'won' || phase === 'lost') && (
        <div className="absolute inset-0 z-30 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 p-6 text-center shadow-2xl">
            {phase === 'won' ? (
              <>
                <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center mb-3">
                  <Trophy size={30} className="animate-bounce" />
                </div>
                {isNewRecord && (
                  <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black mb-2">
                    <Sparkles size={12} /> ¡Nuevo Récord!
                  </div>
                )}
                <h2 className="text-xl font-bold mb-1">¡Campo Despejado!</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Completaste <strong>{config.label}</strong> en <strong className="font-mono">{timer}s</strong>.
                </p>
              </>
            ) : (
              <>
                <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center mb-3">
                  <Bomb size={30} />
                </div>
                <h2 className="text-xl font-bold text-rose-500 mb-1">¡Detonaste una mina!</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Tiempo transcurrido: <strong className="font-mono">{timer}s</strong>. ¡Intenta otra estrategia!
                </p>
              </>
            )}

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={startFreshGame}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
              >
                <RefreshCw size={14} />
                Volver a jugar
              </button>
              <button
                type="button"
                onClick={() => setPhase('menu')}
                className="w-full py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sliders size={13} />
                Menú / Dificultad
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
