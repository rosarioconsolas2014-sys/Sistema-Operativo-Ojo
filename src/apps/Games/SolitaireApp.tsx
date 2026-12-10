import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useOS } from '../../context/OSContext';
import {
  RotateCcw,
  Trophy,
  RefreshCw,
  Volume2,
  VolumeX,
  Sparkles,
  Play,
  Pause,
  Home,
  Wand2,
  Palette,
} from 'lucide-react';
import { gameAudio, loadGameData, saveGameData, SoundConfig } from './gameUtils';

type Suit = 'hearts' | 'diamonds' | 'clubs' | 'spades';
type ScreenPhase = 'menu' | 'playing' | 'paused' | 'won';
type TableThemeId = 'emerald' | 'sapphire' | 'burgundy' | 'obsidian';

interface Card {
  id: string;
  suit: Suit;
  value: number;
  faceUp: boolean;
}

interface GameState {
  stock: Card[];
  waste: Card[];
  foundations: Card[][];
  tableau: Card[][];
  score: number;
  moves: number;
}

interface Selection {
  source: 'waste' | 'tableau' | 'foundation';
  colIndex?: number;
  cardIndex?: number;
  foundationIndex?: number;
}

interface SolitaireStats {
  gamesPlayed: number;
  wins: number;
  bestScore: number;
  bestTime: number | null;
  drawCount: 1 | 3;
  theme: TableThemeId;
  sound: SoundConfig;
}

const STORAGE_KEY = 'win11_game_solitaire_v2';

const DEFAULT_STATS: SolitaireStats = {
  gamesPlayed: 0,
  wins: 0,
  bestScore: 0,
  bestTime: null,
  drawCount: 1,
  theme: 'emerald',
  sound: { enabled: true, volume: 0.7 },
};

const TABLE_THEMES: Record<
  TableThemeId,
  { name: string; bg: string; slotBorder: string; accent: string }
> = {
  emerald: {
    name: 'Esmeralda',
    bg: 'bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-950',
    slotBorder: 'border-emerald-300/35 bg-emerald-950/30',
    accent: 'from-emerald-600 to-teal-600',
  },
  sapphire: {
    name: 'Zafiro',
    bg: 'bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950',
    slotBorder: 'border-sky-300/30 bg-blue-950/35',
    accent: 'from-sky-600 to-indigo-600',
  },
  burgundy: {
    name: 'Borgoña',
    bg: 'bg-gradient-to-br from-rose-950 via-red-950 to-slate-950',
    slotBorder: 'border-rose-300/30 bg-rose-950/40',
    accent: 'from-rose-600 to-amber-600',
  },
  obsidian: {
    name: 'Obsidiana',
    bg: 'bg-gradient-to-br from-zinc-900 via-slate-900 to-neutral-950',
    slotBorder: 'border-white/20 bg-black/30',
    accent: 'from-violet-600 to-indigo-600',
  },
};

const SUIT_SYMBOLS: Record<Suit, string> = {
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
  spades: '♠',
};

const SUIT_COLORS: Record<Suit, 'red' | 'black'> = {
  hearts: 'red',
  diamonds: 'red',
  clubs: 'black',
  spades: 'black',
};

const VALUE_LABELS: Record<number, string> = {
  1: 'A',
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: '10',
  11: 'J',
  12: 'Q',
  13: 'K',
};

function cloneState(state: GameState): GameState {
  return {
    stock: state.stock.map((c) => ({ ...c })),
    waste: state.waste.map((c) => ({ ...c })),
    foundations: state.foundations.map((f) => f.map((c) => ({ ...c }))),
    tableau: state.tableau.map((col) => col.map((c) => ({ ...c }))),
    score: state.score,
    moves: state.moves,
  };
}

export const SolitaireApp: React.FC = () => {
  const { addNotification } = useOS();

  const [stats, setStats] = useState<SolitaireStats>(() => loadGameData(STORAGE_KEY, DEFAULT_STATS));
  const [drawCount, setDrawCount] = useState<1 | 3>(stats.drawCount);
  const [themeId, setThemeId] = useState<TableThemeId>(stats.theme);
  const [sound, setSound] = useState<SoundConfig>(stats.sound);

  const [phase, setPhase] = useState<ScreenPhase>('menu');
  const [gameState, setGameState] = useState<GameState>({
    stock: [],
    waste: [],
    foundations: [[], [], [], []],
    tableau: [[], [], [], [], [], [], []],
    score: 0,
    moves: 0,
  });
  const [initialDeal, setInitialDeal] = useState<GameState | null>(null);
  const [history, setHistory] = useState<GameState[]>([]);
  const [selected, setSelected] = useState<Selection | null>(null);
  const [timer, setTimer] = useState<number>(0);
  const [isAutoCompleting, setIsAutoCompleting] = useState<boolean>(false);
  const [isNewRecord, setIsNewRecord] = useState<boolean>(false);
  const [lastMovedId, setLastMovedId] = useState<string | null>(null);

  const timerRef = useRef<number>(0);
  const autoCompleteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    timerRef.current = timer;
  }, [timer]);

  useEffect(() => {
    saveGameData(STORAGE_KEY, {
      ...stats,
      drawCount,
      theme: themeId,
      sound,
    });
  }, [stats, drawCount, themeId, sound]);

  useEffect(() => {
    return () => {
      if (autoCompleteTimerRef.current) clearTimeout(autoCompleteTimerRef.current);
    };
  }, []);

  const createShuffledDeck = (): Card[] => {
    const suits: Suit[] = ['hearts', 'diamonds', 'clubs', 'spades'];
    const deck: Card[] = [];
    suits.forEach((suit) => {
      for (let value = 1; value <= 13; value++) {
        deck.push({ id: `${suit}_${value}`, suit, value, faceUp: false });
      }
    });
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  };

  const startNewGame = useCallback(() => {
    if (autoCompleteTimerRef.current) clearTimeout(autoCompleteTimerRef.current);
    const deck = createShuffledDeck();
    const tableau: Card[][] = [[], [], [], [], [], [], []];
    for (let c = 0; c < 7; c++) {
      for (let r = 0; r <= c; r++) {
        const card = deck.pop()!;
        if (r === c) card.faceUp = true;
        tableau[c].push(card);
      }
    }
    const fresh: GameState = {
      stock: deck,
      waste: [],
      foundations: [[], [], [], []],
      tableau,
      score: 0,
      moves: 0,
    };
    setGameState(fresh);
    setInitialDeal(cloneState(fresh));
    setHistory([]);
    setSelected(null);
    setTimer(0);
    timerRef.current = 0;
    setIsAutoCompleting(false);
    setIsNewRecord(false);
    setPhase('playing');
    setStats((prev) => ({ ...prev, gamesPlayed: prev.gamesPlayed + 1 }));
    gameAudio.play('click', sound);
  }, [sound]);

  const restartCurrentDeal = useCallback(() => {
    if (!initialDeal) {
      startNewGame();
      return;
    }
    if (autoCompleteTimerRef.current) clearTimeout(autoCompleteTimerRef.current);
    setGameState(cloneState(initialDeal));
    setHistory([]);
    setSelected(null);
    setTimer(0);
    timerRef.current = 0;
    setIsAutoCompleting(false);
    setIsNewRecord(false);
    setPhase('playing');
    gameAudio.play('undo', sound);
  }, [initialDeal, startNewGame, sound]);

  // Active timer
  useEffect(() => {
    if (phase !== 'playing') return;
    const interval = setInterval(() => {
      setTimer((t) => t + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [phase]);

  const triggerVictory = useCallback(
    (finalScore: number) => {
      if (autoCompleteTimerRef.current) clearTimeout(autoCompleteTimerRef.current);
      setIsAutoCompleting(false);
      const elapsed = timerRef.current;
      // Time bonus on classic Klondike
      const timeBonus = Math.max(0, Math.round(6000 / Math.max(30, elapsed)));
      const totalScore = finalScore + timeBonus;

      setGameState((prev) => ({ ...prev, score: totalScore }));
      setPhase('won');

      let beat = false;
      setStats((prev) => {
        if (totalScore > prev.bestScore) beat = true;
        return {
          ...prev,
          wins: prev.wins + 1,
          bestScore: Math.max(prev.bestScore, totalScore),
          bestTime: prev.bestTime === null ? elapsed : Math.min(prev.bestTime, elapsed),
        };
      });
      setIsNewRecord(beat);
      gameAudio.play(beat ? 'record' : 'win', sound);
      addNotification('Solitario', `¡Victoria en ${elapsed}s con ${totalScore} puntos!`, 'Solitario');
    },
    [sound, addNotification]
  );

  const checkVictory = useCallback(
    (foundations: Card[][], currentScore: number) => {
      const total = foundations.reduce((acc, f) => acc + f.length, 0);
      if (total === 52) {
        triggerVictory(currentScore);
      }
    },
    [triggerVictory]
  );

  const pushHistory = (state: GameState) => {
    setHistory((prev) => [...prev.slice(-29), cloneState(state)]);
  };

  const handleUndo = () => {
    if (history.length === 0 || isAutoCompleting) return;
    const prev = history[history.length - 1];
    setGameState(prev);
    setHistory((h) => h.slice(0, -1));
    setSelected(null);
    gameAudio.play('undo', sound);
  };

  const handleStockClick = () => {
    if (phase !== 'playing' || isAutoCompleting) return;
    pushHistory(gameState);

    if (gameState.stock.length > 0) {
      const nextStock = [...gameState.stock];
      const count = Math.min(drawCount, nextStock.length);
      const drawn: Card[] = [];
      for (let i = 0; i < count; i++) {
        const card = nextStock.pop()!;
        card.faceUp = true;
        drawn.push(card);
      }
      setGameState((prev) => ({
        ...prev,
        stock: nextStock,
        waste: [...prev.waste, ...drawn],
        moves: prev.moves + 1,
      }));
      gameAudio.play('flip' in gameAudio ? 'click' : 'reveal', sound);
    } else if (gameState.waste.length > 0) {
      const recycled = [...gameState.waste].reverse().map((c) => ({ ...c, faceUp: false }));
      setGameState((prev) => ({
        ...prev,
        stock: recycled,
        waste: [],
        score: Math.max(0, prev.score - (drawCount === 1 ? 20 : 10)),
        moves: prev.moves + 1,
      }));
      gameAudio.play('undo', sound);
    }
    setSelected(null);
  };

  // Helper: get cards currently referenced by a Selection
  const getSelectionCards = useCallback(
    (sel: Selection | null): Card[] => {
      if (!sel) return [];
      if (sel.source === 'waste') {
        const top = gameState.waste[gameState.waste.length - 1];
        return top ? [top] : [];
      }
      if (sel.source === 'tableau' && sel.colIndex !== undefined && sel.cardIndex !== undefined) {
        return gameState.tableau[sel.colIndex]?.slice(sel.cardIndex) || [];
      }
      if (sel.source === 'foundation' && sel.foundationIndex !== undefined) {
        const pile = gameState.foundations[sel.foundationIndex];
        const top = pile?.[pile.length - 1];
        return top ? [top] : [];
      }
      return [];
    },
    [gameState]
  );

  const canPlaceOnTableau = (leadCard: Card, targetColIdx: number): boolean => {
    const col = gameState.tableau[targetColIdx];
    const top = col[col.length - 1];
    if (!top) return leadCard.value === 13;
    if (!top.faceUp) return false;
    return SUIT_COLORS[leadCard.suit] !== SUIT_COLORS[top.suit] && top.value === leadCard.value + 1;
  };

  const canPlaceOnFoundation = (card: Card, fIdx: number): boolean => {
    const pile = gameState.foundations[fIdx];
    const top = pile[pile.length - 1];
    if (!top) return card.value === 1;
    return top.suit === card.suit && card.value === top.value + 1;
  };

  const executeMoveToTableau = useCallback(
    (sel: Selection, targetColIdx: number): boolean => {
      if (sel.source === 'tableau' && sel.colIndex === targetColIdx) return false;
      const cardsToMove = getSelectionCards(sel);
      if (cardsToMove.length === 0) return false;
      if (!canPlaceOnTableau(cardsToMove[0], targetColIdx)) return false;

      pushHistory(gameState);
      const next = cloneState(gameState);

      if (sel.source === 'waste') {
        next.waste.pop();
        next.score += 5;
      } else if (sel.source === 'foundation' && sel.foundationIndex !== undefined) {
        next.foundations[sel.foundationIndex].pop();
        next.score = Math.max(0, next.score - 15);
      } else if (sel.source === 'tableau' && sel.colIndex !== undefined && sel.cardIndex !== undefined) {
        const srcCol = next.tableau[sel.colIndex];
        srcCol.splice(sel.cardIndex, cardsToMove.length);
        if (srcCol.length > 0 && !srcCol[srcCol.length - 1].faceUp) {
          srcCol[srcCol.length - 1].faceUp = true;
          next.score += 5;
        }
      }

      next.tableau[targetColIdx].push(...cardsToMove);
      next.moves += 1;

      setLastMovedId(cardsToMove[0].id);
      setGameState(next);
      setSelected(null);
      gameAudio.play('move', sound);
      return true;
    },
    [gameState, getSelectionCards, sound]
  );

  const executeMoveToFoundation = useCallback(
    (sel: Selection, fIdx: number): boolean => {
      const cardsToMove = getSelectionCards(sel);
      if (cardsToMove.length !== 1) return false;
      const card = cardsToMove[0];
      if (!canPlaceOnFoundation(card, fIdx)) return false;

      pushHistory(gameState);
      const next = cloneState(gameState);

      if (sel.source === 'waste') {
        next.waste.pop();
      } else if (sel.source === 'tableau' && sel.colIndex !== undefined) {
        const srcCol = next.tableau[sel.colIndex];
        srcCol.pop();
        if (srcCol.length > 0 && !srcCol[srcCol.length - 1].faceUp) {
          srcCol[srcCol.length - 1].faceUp = true;
          next.score += 5;
        }
      } else if (sel.source === 'foundation' && sel.foundationIndex !== undefined) {
        next.foundations[sel.foundationIndex].pop();
      }

      next.foundations[fIdx].push(card);
      next.score += 15;
      next.moves += 1;

      setLastMovedId(card.id);
      setGameState(next);
      setSelected(null);
      gameAudio.play('bonus', sound);
      checkVictory(next.foundations, next.score);
      return true;
    },
    [gameState, getSelectionCards, sound, checkVictory]
  );

  const tryAutoMoveToFoundation = (sel: Selection) => {
    const cards = getSelectionCards(sel);
    if (cards.length !== 1) return;
    for (let fIdx = 0; fIdx < 4; fIdx++) {
      if (canPlaceOnFoundation(cards[0], fIdx)) {
        executeMoveToFoundation(sel, fIdx);
        return;
      }
    }
  };

  // Detect whether auto-complete is available (stock & waste empty + all tableau cards faceUp)
  const canAutoComplete =
    phase === 'playing' &&
    !isAutoCompleting &&
    gameState.stock.length === 0 &&
    gameState.waste.length === 0 &&
    gameState.tableau.every((col) => col.every((c) => c.faceUp)) &&
    gameState.foundations.reduce((s, f) => s + f.length, 0) < 52;

  // Step-by-step animated auto-complete
  useEffect(() => {
    if (!isAutoCompleting || phase !== 'playing') return;

    autoCompleteTimerRef.current = setTimeout(() => {
      const next = cloneState(gameState);
      let moved = false;

      // Pick lowest-value movable top card to guarantee valid progression
      let candidate: { colIdx: number; fIdx: number; value: number } | null = null;
      for (let colIdx = 0; colIdx < 7; colIdx++) {
        const col = next.tableau[colIdx];
        if (col.length === 0) continue;
        const top = col[col.length - 1];
        for (let fIdx = 0; fIdx < 4; fIdx++) {
          const fPile = next.foundations[fIdx];
          const fTop = fPile[fPile.length - 1];
          const ok = (!fTop && top.value === 1) || (fTop && fTop.suit === top.suit && top.value === fTop.value + 1);
          if (ok && (!candidate || top.value < candidate.value)) {
            candidate = { colIdx, fIdx, value: top.value };
          }
        }
      }

      if (candidate) {
        const card = next.tableau[candidate.colIdx].pop()!;
        next.foundations[candidate.fIdx].push(card);
        next.score += 15;
        next.moves += 1;
        setLastMovedId(card.id);
        setGameState(next);
        gameAudio.play('bonus', sound);
        moved = true;
        checkVictory(next.foundations, next.score);
      }

      if (!moved) {
        setIsAutoCompleting(false);
      }
    }, 85);

    return () => {
      if (autoCompleteTimerRef.current) clearTimeout(autoCompleteTimerRef.current);
    };
  }, [isAutoCompleting, phase, gameState, sound, checkVictory]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const activeTheme = TABLE_THEMES[themeId];
  const selectedCards = getSelectionCards(selected);
  const leadSelected = selectedCards[0] || null;

  const renderCard = (
    card: Card,
    opts?: {
      isSelected?: boolean;
      draggable?: boolean;
      onDragStart?: (e: React.DragEvent) => void;
      onClick?: (e: React.MouseEvent) => void;
      onDoubleClick?: (e: React.MouseEvent) => void;
    }
  ) => {
    const isFresh = lastMovedId === card.id;
    if (!card.faceUp) {
      return (
        <div
          onClick={opts?.onClick}
          className="w-14 sm:w-[68px] md:w-[76px] h-20 sm:h-24 md:h-[106px] rounded-xl border-2 border-white/85 shadow-md flex items-center justify-center cursor-pointer select-none overflow-hidden"
          style={{
            background:
              'repeating-linear-gradient(135deg, #1e3a8a, #1e3a8a 6px, #2563eb 6px, #2563eb 12px)',
          }}
        >
          <div className="w-[82%] h-[84%] rounded-lg border border-sky-200/40 bg-blue-950/30 flex items-center justify-center">
            <span className="text-white/45 font-black text-sm">✦</span>
          </div>
        </div>
      );
    }

    const isRed = SUIT_COLORS[card.suit] === 'red';
    const symbol = SUIT_SYMBOLS[card.suit];
    const label = VALUE_LABELS[card.value];
    const isCourt = card.value >= 11;

    return (
      <div
        draggable={opts?.draggable}
        onDragStart={opts?.onDragStart}
        onClick={opts?.onClick}
        onDoubleClick={opts?.onDoubleClick}
        className={`w-14 sm:w-[68px] md:w-[76px] h-20 sm:h-24 md:h-[106px] rounded-xl bg-gradient-to-b from-white to-slate-50 border-2 select-none shadow-md flex flex-col justify-between p-1.5 cursor-pointer transition-all duration-150 ${
          opts?.isSelected
            ? 'border-amber-400 ring-4 ring-amber-400/45 -translate-y-1.5 shadow-xl'
            : 'border-slate-300/90 hover:border-sky-400 hover:-translate-y-0.5'
        } ${isFresh ? 'ring-2 ring-emerald-400/60' : ''} ${
          isRed ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        <div className="flex items-center justify-between leading-none font-extrabold text-[11px] sm:text-xs">
          <span>{label}</span>
          <span>{symbol}</span>
        </div>

        <div className="flex flex-col items-center justify-center leading-none">
          <span className={isCourt ? 'text-xl sm:text-2xl font-black' : 'text-2xl sm:text-3xl'}>
            {symbol}
          </span>
          {isCourt && (
            <span className="text-[9px] font-black uppercase tracking-widest opacity-65 mt-0.5">
              {label}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between leading-none font-extrabold text-[11px] sm:text-xs rotate-180">
          <span>{label}</span>
          <span>{symbol}</span>
        </div>
      </div>
    );
  };

  // --- Screen 1: Start Menu ---
  if (phase === 'menu') {
    return (
      <div
        className={`flex-1 flex flex-col h-full ${activeTheme.bg} text-white p-4 sm:p-6 overflow-auto select-none`}
      >
        <div className="m-auto w-full max-w-xl rounded-2xl bg-slate-950/65 backdrop-blur-xl border border-white/15 shadow-2xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div className="flex items-center gap-3.5">
              <div
                className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${activeTheme.accent} flex items-center justify-center shadow-lg text-2xl font-black border border-white/20`}
              >
                ♠
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Solitario Klondike</h1>
                <p className="text-xs text-slate-300">
                  Ordena las cuatro pilas por palo desde el As hasta el Rey.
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
                  className="w-16 accent-amber-400 cursor-pointer"
                  title={`Volumen: ${Math.round(sound.volume * 100)}%`}
                />
              )}
              <button
                type="button"
                onClick={() => setSound((s) => ({ ...s, enabled: !s.enabled }))}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition cursor-pointer"
                title={sound.enabled ? 'Silenciar' : 'Activar sonido'}
              >
                {sound.enabled ? <Volume2 size={16} /> : <VolumeX size={16} className="text-rose-300" />}
              </button>
            </div>
          </div>

          {/* Draw Mode */}
          <div className="mb-4">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-300 block mb-2">
              Modalidad de Robo
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {([1, 3] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => {
                    setDrawCount(cnt);
                    gameAudio.play('click', sound);
                  }}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                    drawCount === cnt
                      ? 'bg-amber-400/20 border-amber-400 ring-2 ring-amber-400/30'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <div className="font-bold text-xs">
                    {cnt === 1 ? 'Robar 1 carta' : 'Robar 3 cartas'}
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5">
                    {cnt === 1 ? 'Clásico accesible' : 'Desafío tradicional'}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Table Theme Picker */}
          <div className="mb-5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5 mb-2">
              <Palette size={12} /> Tapete de Mesa
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(Object.keys(TABLE_THEMES) as TableThemeId[]).map((tid) => (
                <button
                  key={tid}
                  type="button"
                  onClick={() => setThemeId(tid)}
                  className={`px-2.5 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                    themeId === tid
                      ? 'border-white ring-2 ring-white/30 bg-white/15'
                      : 'border-white/10 bg-white/5 hover:bg-white/10 text-slate-300'
                  }`}
                >
                  {TABLE_THEMES[tid].name}
                </button>
              ))}
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-4 gap-2 mb-5">
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-center">
              <div className="text-[10px] text-slate-300 uppercase">Partidas</div>
              <div className="font-mono font-bold text-sm">{stats.gamesPlayed}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-center">
              <div className="text-[10px] text-slate-300 uppercase">Victorias</div>
              <div className="font-mono font-bold text-sm text-emerald-300">{stats.wins}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-center">
              <div className="text-[10px] text-slate-300 uppercase">Récord</div>
              <div className="font-mono font-bold text-sm text-amber-300">{stats.bestScore}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-center">
              <div className="text-[10px] text-slate-300 uppercase">Mejor T.</div>
              <div className="font-mono font-bold text-sm text-sky-300">
                {stats.bestTime !== null ? formatTime(stats.bestTime) : '—'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={startNewGame}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-black text-sm shadow-lg flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Play size={17} className="fill-slate-950" />
            Jugar
          </button>

          <div className="mt-4 pt-3 border-t border-white/10 text-[11px] text-slate-300 flex flex-wrap justify-between gap-2">
            <span>Arrastra cartas o haz clic para seleccionar y colocar</span>
            <span>Doble clic: envía a la base</span>
          </div>
        </div>
      </div>
    );
  }

  const visibleWaste = gameState.waste.slice(-Math.min(drawCount, gameState.waste.length));

  return (
    <div
      className={`relative flex-1 flex flex-col h-full ${activeTheme.bg} text-white select-none overflow-hidden`}
    >
      {/* Top Fluent Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-950/55 backdrop-blur-md border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPhase('menu')}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"
            title="Menú principal"
          >
            <Home size={15} />
          </button>
          <span className="font-bold text-sm hidden sm:inline">Solitario</span>
          <span className="px-2 py-0.5 rounded bg-white/10 text-[11px] font-semibold">
            Robar {drawCount}
          </span>
        </div>

        <div className="flex items-center gap-3 sm:gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-300">Puntos:</span>
            <span className="font-mono font-bold text-amber-300 text-sm">{gameState.score}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-300">Movs:</span>
            <span className="font-mono font-bold">{gameState.moves}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-300">Tiempo:</span>
            <span className="font-mono font-bold text-sky-300">{formatTime(timer)}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {canAutoComplete && (
            <button
              type="button"
              onClick={() => setIsAutoCompleting(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-xs shadow-md animate-pulse cursor-pointer"
            >
              <Wand2 size={13} />
              <span>Completar</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0 || isAutoCompleting}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 text-xs font-semibold transition cursor-pointer"
            title="Deshacer movimiento"
          >
            <RotateCcw size={13} />
            <span className="hidden md:inline">Deshacer</span>
          </button>

          <button
            type="button"
            onClick={() => setPhase(phase === 'paused' ? 'playing' : 'paused')}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"
            title={phase === 'paused' ? 'Reanudar' : 'Pausar'}
          >
            {phase === 'paused' ? <Play size={14} className="text-emerald-300" /> : <Pause size={14} />}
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
            onClick={restartCurrentDeal}
            className="px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold transition cursor-pointer"
            title="Reiniciar misma partida"
          >
            Reiniciar
          </button>

          <button
            type="button"
            onClick={startNewGame}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs transition cursor-pointer"
          >
            <RefreshCw size={13} />
            <span className="hidden sm:inline">Nueva</span>
          </button>
        </div>
      </div>

      {/* Main Felt Board */}
      <div className="flex-1 overflow-auto p-3 sm:p-4 max-w-5xl w-full mx-auto flex flex-col">
        {/* Top Row: Stock/Waste + 4 Foundations */}
        <div className="flex items-start justify-between gap-3 mb-5 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Stock */}
            <div
              onClick={handleStockClick}
              className={`w-14 sm:w-[68px] md:w-[76px] h-20 sm:h-24 md:h-[106px] rounded-xl border-2 border-dashed ${activeTheme.slotBorder} flex items-center justify-center cursor-pointer hover:border-white/60 transition`}
            >
              {gameState.stock.length > 0 ? (
                renderCard(gameState.stock[gameState.stock.length - 1])
              ) : (
                <RefreshCw size={22} className="text-white/50" />
              )}
            </div>

            {/* Waste (fanned for 3-card draw) */}
            <div className="relative h-20 sm:h-24 md:h-[106px] min-w-[60px] sm:min-w-[116px]">
              {visibleWaste.length === 0 ? (
                <div
                  className={`w-14 sm:w-[68px] md:w-[76px] h-full rounded-xl border-2 border-dashed ${activeTheme.slotBorder}`}
                />
              ) : (
                visibleWaste.map((card, idx) => {
                  const isTop = idx === visibleWaste.length - 1;
                  return (
                    <div
                      key={card.id}
                      style={{ left: `${idx * 18}px`, zIndex: idx + 1 }}
                      className="absolute top-0"
                    >
                      {renderCard(card, {
                        isSelected: isTop && selected?.source === 'waste',
                        draggable: isTop,
                        onDragStart: (e) => {
                          if (!isTop) return;
                          const sel: Selection = { source: 'waste' };
                          setSelected(sel);
                          e.dataTransfer.setData('text/plain', JSON.stringify(sel));
                        },
                        onClick: () => {
                          if (!isTop) return;
                          setSelected(
                            selected?.source === 'waste' ? null : { source: 'waste' }
                          );
                        },
                        onDoubleClick: () => {
                          if (!isTop) return;
                          tryAutoMoveToFoundation({ source: 'waste' });
                        },
                      })}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* 4 Foundations */}
          <div className="flex items-center gap-2 sm:gap-3">
            {gameState.foundations.map((pile, fIdx) => {
              const topCard = pile[pile.length - 1];
              const isValidTarget =
                leadSelected &&
                selectedCards.length === 1 &&
                canPlaceOnFoundation(leadSelected, fIdx);
              const defaultIcons = ['♥', '♦', '♣', '♠'];

              return (
                <div
                  key={fIdx}
                  onDragOver={(e) => {
                    if (isValidTarget) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    try {
                      const raw = e.dataTransfer.getData('text/plain');
                      const sel: Selection = raw ? JSON.parse(raw) : selected;
                      if (sel) executeMoveToFoundation(sel, fIdx);
                    } catch {
                      if (selected) executeMoveToFoundation(selected, fIdx);
                    }
                  }}
                  onClick={() => {
                    if (selected) {
                      if (!executeMoveToFoundation(selected, fIdx) && topCard) {
                        setSelected({ source: 'foundation', foundationIndex: fIdx });
                      }
                    } else if (topCard) {
                      setSelected({ source: 'foundation', foundationIndex: fIdx });
                    }
                  }}
                  className={`w-14 sm:w-[68px] md:w-[76px] h-20 sm:h-24 md:h-[106px] rounded-xl border-2 border-dashed ${
                    isValidTarget
                      ? 'border-amber-300 ring-4 ring-amber-400/40 bg-amber-400/15'
                      : activeTheme.slotBorder
                  } flex items-center justify-center cursor-pointer transition-all`}
                >
                  {topCard ? (
                    renderCard(topCard, {
                      isSelected:
                        selected?.source === 'foundation' && selected.foundationIndex === fIdx,
                      draggable: true,
                      onDragStart: (e) => {
                        const sel: Selection = { source: 'foundation', foundationIndex: fIdx };
                        setSelected(sel);
                        e.dataTransfer.setData('text/plain', JSON.stringify(sel));
                      },
                    })
                  ) : (
                    <span className="text-white/30 text-2xl font-bold">{defaultIcons[fIdx]}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 7 Tableau Columns */}
        <div className="flex-1 grid grid-cols-7 gap-2 sm:gap-3 min-h-[340px]">
          {gameState.tableau.map((col, cIdx) => {
            const isValidTarget =
              leadSelected &&
              !(selected?.source === 'tableau' && selected.colIndex === cIdx) &&
              canPlaceOnTableau(leadSelected, cIdx);

            return (
              <div
                key={cIdx}
                onDragOver={(e) => {
                  if (isValidTarget) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  try {
                    const raw = e.dataTransfer.getData('text/plain');
                    const sel: Selection = raw ? JSON.parse(raw) : selected;
                    if (sel) executeMoveToTableau(sel, cIdx);
                  } catch {
                    if (selected) executeMoveToTableau(selected, cIdx);
                  }
                }}
                onClick={() => {
                  if (selected) executeMoveToTableau(selected, cIdx);
                }}
                className={`relative rounded-xl p-0.5 transition-colors ${
                  isValidTarget ? 'bg-amber-400/15 ring-2 ring-amber-300/60' : ''
                }`}
              >
                {col.length === 0 ? (
                  <div
                    className={`w-14 sm:w-[68px] md:w-[76px] h-20 sm:h-24 md:h-[106px] rounded-xl border-2 border-dashed ${
                      isValidTarget ? 'border-amber-300' : activeTheme.slotBorder
                    } flex items-center justify-center text-white/30 text-sm font-bold`}
                  >
                    K
                  </div>
                ) : (
                  col.map((card, rIdx) => {
                    const isPartOfSelected =
                      selected?.source === 'tableau' &&
                      selected.colIndex === cIdx &&
                      selected.cardIndex !== undefined &&
                      rIdx >= selected.cardIndex;
                    const isTopOfCol = rIdx === col.length - 1;
                    const offsetStep = col.length > 10 ? 18 : 22;

                    return (
                      <div
                        key={card.id}
                        style={{
                          position: 'absolute',
                          top: `${rIdx * offsetStep}px`,
                          zIndex: rIdx + 1,
                        }}
                      >
                        {renderCard(card, {
                          isSelected: isPartOfSelected,
                          draggable: card.faceUp,
                          onDragStart: (e) => {
                            if (!card.faceUp) return;
                            const sel: Selection = {
                              source: 'tableau',
                              colIndex: cIdx,
                              cardIndex: rIdx,
                            };
                            setSelected(sel);
                            e.dataTransfer.setData('text/plain', JSON.stringify(sel));
                          },
                          onClick: (e) => {
                            e.stopPropagation();
                            if (!card.faceUp) return;
                            if (selected) {
                              if (
                                selected.source === 'tableau' &&
                                selected.colIndex === cIdx &&
                                selected.cardIndex === rIdx
                              ) {
                                setSelected(null);
                                return;
                              }
                              const moved = executeMoveToTableau(selected, cIdx);
                              if (!moved) {
                                setSelected({ source: 'tableau', colIndex: cIdx, cardIndex: rIdx });
                              }
                            } else {
                              setSelected({ source: 'tableau', colIndex: cIdx, cardIndex: rIdx });
                            }
                          },
                          onDoubleClick: (e) => {
                            e.stopPropagation();
                            if (card.faceUp && isTopOfCol) {
                              tryAutoMoveToFoundation({
                                source: 'tableau',
                                colIndex: cIdx,
                                cardIndex: rIdx,
                              });
                            }
                          },
                        })}
                      </div>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Pause Overlay (Scoped strictly inside window) */}
      {phase === 'paused' && (
        <div className="absolute inset-0 z-30 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-xs rounded-2xl bg-slate-900 border border-white/15 p-6 text-center shadow-2xl">
            <Pause size={30} className="mx-auto text-amber-400 mb-2" />
            <h2 className="text-lg font-bold mb-1">Solitario en Pausa</h2>
            <p className="text-xs text-slate-400 mb-4">
              El tablero se oculta temporalmente.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setPhase('playing')}
                className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play size={14} className="fill-slate-950" />
                Reanudar
              </button>
              <button
                type="button"
                onClick={() => setPhase('menu')}
                className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
              >
                Menú principal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Victory Overlay (Scoped inside window) */}
      {phase === 'won' && (
        <div className="absolute inset-0 z-30 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-amber-400/50 p-6 text-center shadow-2xl">
            <Trophy size={44} className="mx-auto text-amber-400 mb-2 animate-bounce" />
            {isNewRecord && (
              <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black mb-2">
                <Sparkles size={12} /> ¡Nuevo Récord!
              </div>
            )}
            <h2 className="text-xl font-bold text-white mb-1">¡Solitario Completado!</h2>
            <p className="text-xs text-slate-300 mb-4">
              Terminaste en <strong className="font-mono">{formatTime(timer)}</strong> con{' '}
              <strong className="font-mono">{gameState.moves}</strong> movimientos.
            </p>

            <div className="grid grid-cols-2 gap-2 mb-5">
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[10px] uppercase text-slate-400">Puntaje Final</div>
                <div className="text-lg font-mono font-bold text-amber-300">{gameState.score}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[10px] uppercase text-slate-400">Récord</div>
                <div className="text-lg font-mono font-bold text-emerald-300">{stats.bestScore}</div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={startNewGame}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-black text-xs cursor-pointer"
              >
                Volver a jugar
              </button>
              <button
                type="button"
                onClick={() => setPhase('menu')}
                className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
              >
                Menú principal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
