import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Play,
  RotateCcw,
  Pause,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
  Award,
  ArrowUp,
  ArrowDown,
  Flame,
} from 'lucide-react';

type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

type ObstacleKind =
  | 'futbol'
  | 'valla'
  | 'basquet'
  | 'voley'
  | 'podio'
  | 'bici'
  | 'pesas'
  | 'arco';

interface Obstacle {
  id: number;
  kind: ObstacleKind;
  x: number;
  y: number;
  width: number;
  height: number;
  passed: boolean;
  phaseOffset: number;
  rotation: number;
}

interface Collectible {
  id: number;
  kind: 'medal' | 'star';
  x: number;
  y: number;
  radius: number;
  collected: boolean;
  bobPhase: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface Cloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
}

const LOGICAL_WIDTH = 920;
const LOGICAL_HEIGHT = 440;
const GROUND_Y = 362;
const PLAYER_X = 112;
const PLAYER_STAND_W = 68;
const PLAYER_STAND_H = 88;
const PLAYER_DUCK_W = 76;
const PLAYER_DUCK_H = 54;
const HIGH_SCORE_KEY = 'win11_vamos_capi_highscore_v1';
const CAPI_IMAGE_SRC = '/assets/aistudio/images_827690c6.jpg';

const BANNER_MESSAGES = [
  'VAMOS CAPI',
  'SANTA FE',
  'JUEGOS SUDAMERICANOS',
  'ATLETISMO',
  'DEPORTE ES SALUD',
];

const FLAG_COLORS = ['#ec4899', '#f97316', '#8b5cf6', '#0ea5e9', '#ffffff'];

function createCleanCapiCanvas(img: HTMLImageElement): HTMLCanvasElement | null {
  try {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return null;

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    // Edge flood-fill to remove pure/near-white studio background while keeping interior whites (sneakers, shirt logo, eyes)
    const visited = new Uint8Array(w * h);
    const stack: number[] = [];

    const isBgCandidate = (idx: number): boolean => {
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      return r > 232 && g > 232 && b > 232 && max - min < 32;
    };

    const pushIfCandidate = (x: number, y: number) => {
      const idx = y * w + x;
      if (!visited[idx] && isBgCandidate(idx)) {
        visited[idx] = 1;
        stack.push(idx);
      }
    };

    for (let x = 0; x < w; x++) {
      pushIfCandidate(x, 0);
      pushIfCandidate(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      pushIfCandidate(0, y);
      pushIfCandidate(w - 1, y);
    }

    while (stack.length > 0) {
      const idx = stack.pop()!;
      const p = idx * 4;
      data[p + 3] = 0;

      const x = idx % w;
      const y = (idx - x) / w;

      if (x > 0) pushIfCandidate(x - 1, y);
      if (x < w - 1) pushIfCandidate(x + 1, y);
      if (y > 0) pushIfCandidate(x, y - 1);
      if (y < h - 1) pushIfCandidate(x, y + 1);
    }

    // Soften 1px halo on boundary pixels bordering transparent background
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (visited[idx]) continue;
        const p = idx * 4;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const nearWhite = r > 205 && g > 205 && b > 205 && Math.max(r, g, b) - Math.min(r, g, b) < 35;
        if (!nearWhite) continue;

        const hasTransparentNeighbor =
          visited[idx - 1] ||
          visited[idx + 1] ||
          visited[idx - w] ||
          visited[idx + w];
        if (hasTransparentNeighbor) {
          const lum = (r + g + b) / 3;
          const alphaFactor = Math.max(0, Math.min(1, (250 - lum) / 48));
          data[p + 3] = Math.round(data[p + 3] * alphaFactor);
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);

    // Compute tight opaque bounding box so feet sit cleanly on the track
    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const a = data[(y * w + x) * 4 + 3];
        if (a > 24) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX <= minX || maxY <= minY) return canvas;

    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;
    const cropped = document.createElement('canvas');
    cropped.width = cropW;
    cropped.height = cropH;
    const cCtx = cropped.getContext('2d');
    if (!cCtx) return canvas;
    cCtx.drawImage(canvas, minX, minY, cropW, cropH, 0, 0, cropW, cropH);
    return cropped;
  } catch {
    return null;
  }
}

export const VamosCapiApp: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const capiSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(HIGH_SCORE_KEY);
      return saved ? Math.max(0, parseInt(saved, 10) || 0) : 0;
    } catch {
      return 0;
    }
  });
  const [obstaclesCleared, setObstaclesCleared] = useState(0);
  const [streak, setStreak] = useState(0);
  const [speedMultiplier, setSpeedMultiplier] = useState(1);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [muted, setMuted] = useState(false);
  const [spriteReady, setSpriteReady] = useState(false);

  const phaseRef = useRef<GamePhase>(phase);
  const mutedRef = useRef<boolean>(muted);
  const highScoreRef = useRef<number>(highScore);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    highScoreRef.current = highScore;
  }, [highScore]);

  // Mutable simulation state inside ref for 60fps loop without React re-render lag
  const simRef = useRef({
    playerY: GROUND_Y,
    playerVy: 0,
    isGrounded: true,
    isDucking: false,
    runCycle: 0,
    landingSquash: 0,
    dizzyAngle: 0,
    flashTimer: 0,
    distance: 0,
    bonusPoints: 0,
    score: 0,
    obstaclesCleared: 0,
    streak: 0,
    speed: 375,
    nextObstacleTimer: 1.05,
    nextCollectibleTimer: 2.2,
    obstacleSeq: 1,
    collectibleSeq: 1,
    lastMilestone: 0,
    obstacles: [] as Obstacle[],
    collectibles: [] as Collectible[],
    particles: [] as Particle[],
    floatingTexts: [] as FloatingText[],
    clouds: [
      { x: 110, y: 58, scale: 1.0, speed: 18 },
      { x: 370, y: 42, scale: 0.78, speed: 14 },
      { x: 640, y: 74, scale: 1.15, speed: 21 },
      { x: 860, y: 50, scale: 0.85, speed: 16 },
    ] as Cloud[],
    bannerScroll: 0,
    crowdBob: 0,
  });

  // Load and process attached Capi mascot image
  useEffect(() => {
    let active = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!active) return;
      const cleaned = createCleanCapiCanvas(img);
      if (cleaned) {
        capiSpriteRef.current = cleaned;
        setSpriteReady(true);
      }
    };
    img.src = CAPI_IMAGE_SRC;
    return () => {
      active = false;
    };
  }, []);

  // Clean up AudioContext on unmount
  useEffect(() => {
    return () => {
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const playSound = useCallback(
    (type: 'jump' | 'duck' | 'bonus' | 'milestone' | 'record' | 'crash' | 'start') => {
      if (mutedRef.current) return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const now = ctx.currentTime;

        const playTone = (
          freqStart: number,
          freqEnd: number,
          duration: number,
          wave: OscillatorType,
          gainPeak: number,
          delay = 0
        ) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = wave;
          osc.frequency.setValueAtTime(freqStart, now + delay);
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + delay + duration);
          gain.gain.setValueAtTime(0.001, now + delay);
          gain.gain.linearRampToValueAtTime(gainPeak, now + delay + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.001, now + delay + duration);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + delay);
          osc.stop(now + delay + duration + 0.02);
        };

        switch (type) {
          case 'jump':
            playTone(320, 680, 0.14, 'triangle', 0.12);
            break;
          case 'duck':
            playTone(260, 140, 0.08, 'sine', 0.07);
            break;
          case 'bonus':
            playTone(660, 880, 0.1, 'sine', 0.1);
            playTone(880, 1180, 0.14, 'triangle', 0.1, 0.07);
            break;
          case 'milestone':
            playTone(523, 659, 0.1, 'triangle', 0.11, 0);
            playTone(659, 784, 0.1, 'triangle', 0.11, 0.08);
            playTone(784, 1046, 0.18, 'triangle', 0.12, 0.16);
            break;
          case 'record':
            playTone(587, 740, 0.11, 'triangle', 0.12, 0);
            playTone(740, 880, 0.11, 'triangle', 0.12, 0.09);
            playTone(880, 1175, 0.24, 'triangle', 0.13, 0.18);
            break;
          case 'start':
            playTone(440, 660, 0.12, 'triangle', 0.1, 0);
            playTone(660, 880, 0.15, 'triangle', 0.1, 0.08);
            break;
          case 'crash':
            playTone(220, 75, 0.28, 'sawtooth', 0.14, 0);
            playTone(150, 55, 0.32, 'square', 0.08, 0.04);
            break;
        }
      } catch {
        // Ignore audio restrictions in locked iframes
      }
    },
    []
  );

  const spawnBurst = useCallback(
    (x: number, y: number, colors: string[], count: number, spreadVy = -180) => {
      const s = simRef.current;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 50 + Math.random() * 190;
        s.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed + spreadVy * 0.45,
          size: 3 + Math.random() * 4.5,
          color: colors[i % colors.length],
          alpha: 1,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.38,
        });
      }
    },
    []
  );

  const resetAndStartGame = useCallback(() => {
    const s = simRef.current;
    s.playerY = GROUND_Y;
    s.playerVy = 0;
    s.isGrounded = true;
    s.isDucking = false;
    s.runCycle = 0;
    s.landingSquash = 0;
    s.dizzyAngle = 0;
    s.flashTimer = 0;
    s.distance = 0;
    s.bonusPoints = 0;
    s.score = 0;
    s.obstaclesCleared = 0;
    s.streak = 0;
    s.speed = 380;
    s.nextObstacleTimer = 0.85;
    s.nextCollectibleTimer = 1.65;
    s.lastMilestone = 0;
    s.obstacles = [];
    s.collectibles = [];
    s.particles = [];
    s.floatingTexts = [];

    setScore(0);
    setObstaclesCleared(0);
    setStreak(0);
    setSpeedMultiplier(1);
    setIsNewRecord(false);
    setPhase('PLAYING');
    playSound('start');
    containerRef.current?.focus();
  }, [playSound]);

  const triggerJump = useCallback(() => {
    if (phaseRef.current === 'TITLE_MENU' || phaseRef.current === 'GAME_OVER') {
      resetAndStartGame();
      return;
    }
    if (phaseRef.current !== 'PLAYING') return;

    const s = simRef.current;
    if (s.isGrounded) {
      s.playerVy = -715;
      s.isGrounded = false;
      s.isDucking = false;
      s.landingSquash = -0.07;
      playSound('jump');
      spawnBurst(
        PLAYER_X + PLAYER_STAND_W * 0.45,
        GROUND_Y - 4,
        ['#f472b6', '#fb923c', '#ffffff', '#c084fc'],
        10,
        -90
      );
    }
  }, [playSound, resetAndStartGame, spawnBurst]);

  const setDuckState = useCallback(
    (ducking: boolean) => {
      if (phaseRef.current !== 'PLAYING') return;
      const s = simRef.current;
      if (ducking && !s.isGrounded && s.playerVy < 320) {
        // Fast fall when pressing down in midair
        s.playerVy = Math.max(s.playerVy + 520, 460);
      }
      if (ducking && !s.isDucking && s.isGrounded) {
        playSound('duck');
      }
      s.isDucking = ducking;
    },
    [playSound]
  );

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'PLAYING') {
      setPhase('PAUSED');
    } else if (phaseRef.current === 'PAUSED') {
      setPhase('PLAYING');
      containerRef.current?.focus();
    }
  }, []);

  // Keyboard controls scoped cleanly when game window is active
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Only intercept keys if this game container or body (when window active) is focused, avoid hijacking inputs in other apps
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
      if (
        containerRef.current &&
        !containerRef.current.contains(document.activeElement) &&
        document.activeElement !== document.body
      ) {
        return;
      }

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (!e.repeat) triggerJump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        setDuckState(true);
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (phaseRef.current === 'PLAYING' || phaseRef.current === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
      } else if (e.code === 'Enter') {
        if (phaseRef.current === 'TITLE_MENU' || phaseRef.current === 'GAME_OVER') {
          e.preventDefault();
          resetAndStartGame();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        setDuckState(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [resetAndStartGame, setDuckState, togglePause, triggerJump]);

  // Focus container on mount so keyboard works right away
  useEffect(() => {
    containerRef.current?.focus();
  }, []);

  // Main 60fps Canvas Loop + Responsive ResizeObserver
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let lastTs = performance.now();
    let uiSyncAccum = 0;

    const syncCanvasResolution = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(LOGICAL_WIDTH * dpr);
      canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
    };

    syncCanvasResolution();
    const ro = new ResizeObserver(syncCanvasResolution);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const spawnObstacle = () => {
      const s = simRef.current;
      const scoreNow = s.score;
      const pool: ObstacleKind[] = ['futbol', 'valla', 'basquet', 'pesas'];
      if (scoreNow >= 80) pool.push('voley', 'podio');
      if (scoreNow >= 180) pool.push('bici', 'arco');

      const kind = pool[Math.floor(Math.random() * pool.length)];
      let width = 44;
      let height = 44;
      let y = GROUND_Y - height;

      switch (kind) {
        case 'futbol':
          width = 40;
          height = 40;
          y = GROUND_Y - height;
          break;
        case 'valla':
          width = 48;
          height = 54;
          y = GROUND_Y - height;
          break;
        case 'basquet':
          width = 42;
          height = 42;
          y = GROUND_Y - height;
          break;
        case 'voley':
          // High obstacle: bottom sits above Capi's ducking height (54px) so ducking passes right under!
          width = 76;
          height = 96;
          y = GROUND_Y - 62 - height;
          break;
        case 'podio':
          width = 68;
          height = 60;
          y = GROUND_Y - height;
          break;
        case 'bici':
          width = 74;
          height = 48;
          y = GROUND_Y - height;
          break;
        case 'pesas':
          width = 56;
          height = 40;
          y = GROUND_Y - height;
          break;
        case 'arco':
          width = 66;
          height = 58;
          y = GROUND_Y - height;
          break;
      }

      s.obstacles.push({
        id: s.obstacleSeq++,
        kind,
        x: LOGICAL_WIDTH + 30,
        y,
        width,
        height,
        passed: false,
        phaseOffset: Math.random() * Math.PI * 2,
        rotation: 0,
      });
    };

    const spawnCollectible = () => {
      const s = simRef.current;
      const isStar = Math.random() < 0.35;
      // Place either at mid jump height or crouch lane
      const heights = [GROUND_Y - 36, GROUND_Y - 115, GROUND_Y - 155];
      const y = heights[Math.floor(Math.random() * heights.length)];
      s.collectibles.push({
        id: s.collectibleSeq++,
        kind: isStar ? 'star' : 'medal',
        x: LOGICAL_WIDTH + 60,
        y,
        radius: 16,
        collected: false,
        bobPhase: Math.random() * Math.PI * 2,
      });
    };

    const handleCrash = () => {
      const s = simRef.current;
      s.flashTimer = 0.25;
      playSound('crash');
      spawnBurst(
        PLAYER_X + PLAYER_STAND_W * 0.5,
        s.playerY - 40,
        ['#ec4899', '#f97316', '#facc15', '#ffffff'],
        24,
        -220
      );

      const finalScore = Math.floor(s.score);
      setScore(finalScore);
      setObstaclesCleared(s.obstaclesCleared);
      setStreak(s.streak);

      if (finalScore > highScoreRef.current) {
        setHighScore(finalScore);
        highScoreRef.current = finalScore;
        setIsNewRecord(true);
        try {
          localStorage.setItem(HIGH_SCORE_KEY, String(finalScore));
        } catch {
          // ignore storage quota errors
        }
        setTimeout(() => playSound('record'), 180);
      } else {
        setIsNewRecord(false);
      }

      setPhase('GAME_OVER');
    };

    const drawStage = (dt: number) => {
      const s = simRef.current;
      const dpr = canvas.width / LOGICAL_WIDTH;
      ctx.save();
      ctx.scale(dpr, dpr);

      // Determine stadium lighting phase based on score
      const curScore = s.score;
      const isNight = curScore >= 1200;
      const isSunset = curScore >= 500 && curScore < 1200;

      // 1. Sky Backdrop
      const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      if (isNight) {
        skyGrad.addColorStop(0, '#1e1b4b');
        skyGrad.addColorStop(0.55, '#4c1d95');
        skyGrad.addColorStop(1, '#9d174d');
      } else if (isSunset) {
        skyGrad.addColorStop(0, '#7c3aed');
        skyGrad.addColorStop(0.5, '#ec4899');
        skyGrad.addColorStop(1, '#fb923c');
      } else {
        skyGrad.addColorStop(0, '#0284c7');
        skyGrad.addColorStop(0.58, '#38bdf8');
        skyGrad.addColorStop(1, '#e0f2fe');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, GROUND_Y);

      // Sun / Floodlight Moon & Stars
      if (isNight) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        for (let i = 0; i < 18; i++) {
          const sx = ((i * 97 + 41) % (LOGICAL_WIDTH - 40)) + 20;
          const sy = ((i * 53 + 17) % 135) + 14;
          const r = i % 3 === 0 ? 1.8 : 1.1;
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fill();
        }
        // Stadium Floodlight Beams
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        for (const lx of [160, 480, 790]) {
          ctx.beginPath();
          ctx.moveTo(lx, 54);
          ctx.lineTo(lx - 90, GROUND_Y);
          ctx.lineTo(lx + 90, GROUND_Y);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        const sunX = 780;
        const sunY = isSunset ? 130 : 72;
        const sunColor = isSunset ? 'rgba(253, 224, 71, 0.92)' : 'rgba(254, 240, 138, 0.95)';
        ctx.fillStyle = isSunset ? 'rgba(249, 115, 22, 0.25)' : 'rgba(255, 255, 255, 0.22)';
        ctx.beginPath();
        ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = sunColor;
        ctx.beginPath();
        ctx.arc(sunX, sunY, 27, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Parallax Clouds
      for (const cl of s.clouds) {
        ctx.save();
        ctx.translate(cl.x, cl.y);
        ctx.scale(cl.scale, cl.scale);
        ctx.fillStyle = isNight ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.78)';
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.arc(18, -6, 22, 0, Math.PI * 2);
        ctx.arc(38, 0, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 3. Distant Stadium Bowl & Floodlight Pylons
      const pylonOffset = (s.distance * 0.18) % 320;
      for (let px = -pylonOffset; px < LOGICAL_WIDTH + 120; px += 320) {
        ctx.fillStyle = isNight ? '#312e81' : '#334155';
        ctx.fillRect(px + 120, 118, 8, 128);
        ctx.fillStyle = isNight ? '#fde047' : '#cbd5e1';
        ctx.fillRect(px + 106, 110, 36, 14);
      }

      // Distant Roof Arch
      ctx.fillStyle = isNight ? 'rgba(30,27,75,0.88)' : isSunset ? 'rgba(131,24,67,0.45)' : 'rgba(30,58,138,0.28)';
      ctx.fillRect(0, 212, LOGICAL_WIDTH, 42);

      // Fluttering Sudamericanos Flags along upper rim
      const flagOffset = (s.distance * 0.32) % 64;
      for (let fx = -flagOffset, idx = 0; fx < LOGICAL_WIDTH + 64; fx += 64, idx++) {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(fx, 186, 2.5, 28);
        const wave = Math.sin(s.crowdBob * 3 + idx) * 2.5;
        ctx.fillStyle = FLAG_COLORS[idx % FLAG_COLORS.length];
        ctx.beginPath();
        ctx.moveTo(fx + 2.5, 187);
        ctx.lineTo(fx + 24, 191 + wave);
        ctx.lineTo(fx + 2.5, 200);
        ctx.closePath();
        ctx.fill();
      }

      // 4. Grandstands & Animated Spectators
      ctx.fillStyle = isNight ? '#1e1b4b' : '#1e293b';
      ctx.fillRect(0, 246, LOGICAL_WIDTH, 76);

      // Bleacher tiers
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(0, 265, LOGICAL_WIDTH, 2);
      ctx.fillRect(0, 286, LOGICAL_WIDTH, 2);
      ctx.fillRect(0, 307, LOGICAL_WIDTH, 2);

      const crowdOffset = (s.distance * 0.45) % 28;
      for (let cx = -crowdOffset, idx = 0; cx < LOGICAL_WIDTH + 28; cx += 28, idx++) {
        const bounce = Math.abs(Math.sin(s.crowdBob * 4 + idx * 0.9)) * 4;
        const shirt = FLAG_COLORS[(idx * 3) % FLAG_COLORS.length];
        // Row 1
        ctx.fillStyle = shirt;
        ctx.beginPath();
        ctx.roundRect(cx + 4, 256 - bounce * 0.7, 12, 11, 3);
        ctx.fill();
        ctx.fillStyle = '#f5d0a9';
        ctx.beginPath();
        ctx.arc(cx + 10, 252 - bounce * 0.7, 4.5, 0, Math.PI * 2);
        ctx.fill();

        // Row 2
        const shirt2 = FLAG_COLORS[(idx + 2) % FLAG_COLORS.length];
        ctx.fillStyle = shirt2;
        ctx.beginPath();
        ctx.roundRect(cx + 14, 282 - bounce, 13, 12, 3);
        ctx.fill();
        ctx.fillStyle = '#e7b888';
        ctx.beginPath();
        ctx.arc(cx + 20.5, 277 - bounce, 4.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Stadium LED Sponsor Boards
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 320, LOGICAL_WIDTH, 28);
      const boardWidth = 230;
      const boardScroll = (s.distance * 0.65) % boardWidth;
      for (let bx = -boardScroll, bIdx = 0; bx < LOGICAL_WIDTH + boardWidth; bx += boardWidth, bIdx++) {
        const msg = BANNER_MESSAGES[bIdx % BANNER_MESSAGES.length];
        const accent = bIdx % 2 === 0 ? '#ec4899' : '#f97316';
        ctx.fillStyle = accent;
        ctx.fillRect(bx + 6, 323, boardWidth - 12, 22);
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 12px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(msg, bx + boardWidth / 2, 334.5);
      }

      // Inner Turf Apron Strip
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(0, 348, LOGICAL_WIDTH, 14);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 360, LOGICAL_WIDTH, 3);

      // 6. Athletics Running Track Surface
      const trackGrad = ctx.createLinearGradient(0, GROUND_Y, 0, LOGICAL_HEIGHT);
      trackGrad.addColorStop(0, '#db2777'); // Signature Santa Fe Fuchsia Track Trim
      trackGrad.addColorStop(0.18, '#c2410c'); // Vibrant Terracotta Track
      trackGrad.addColorStop(1, '#7c2d12');
      ctx.fillStyle = trackGrad;
      ctx.fillRect(0, GROUND_Y, LOGICAL_WIDTH, LOGICAL_HEIGHT - GROUND_Y);

      // Track Lane Lines
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(0, GROUND_Y + 22, LOGICAL_WIDTH, 2.5);
      ctx.fillRect(0, GROUND_Y + 48, LOGICAL_WIDTH, 2.5);

      // Scrolling Distance Dashes & Meter Markers
      const dashSpacing = 120;
      const dashOffset = s.distance % dashSpacing;
      for (let dx = -dashOffset; dx < LOGICAL_WIDTH + dashSpacing; dx += dashSpacing) {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(dx, GROUND_Y + 8, 22, 4);
        ctx.fillRect(dx + 45, GROUND_Y + 34, 18, 3);
      }

      // 7. Collectibles (Medals & Stars)
      for (const col of s.collectibles) {
        if (col.collected) continue;
        const bobY = col.y + Math.sin(s.crowdBob * 5 + col.bobPhase) * 5;
        ctx.save();
        ctx.translate(col.x, bobY);

        // Glow halo
        ctx.fillStyle =
          col.kind === 'star' ? 'rgba(236, 72, 153, 0.28)' : 'rgba(250, 204, 21, 0.28)';
        ctx.beginPath();
        ctx.arc(0, 0, col.radius + 7, 0, Math.PI * 2);
        ctx.fill();

        if (col.kind === 'medal') {
          // Ribbon
          ctx.fillStyle = '#ec4899';
          ctx.fillRect(-5, -18, 10, 9);
          // Gold Medal Disc
          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#ca8a04';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('1', 0, 1);
        } else {
          // Star Bonus
          ctx.fillStyle = '#f43f5e';
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let i = 0; i < 10; i++) {
            const rad = i % 2 === 0 ? 15 : 6.5;
            const ang = (i * Math.PI) / 5 - Math.PI / 2;
            const px = Math.cos(ang) * rad;
            const py = Math.sin(ang) * rad;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // 8. Sports Obstacles
      for (const ob of s.obstacles) {
        drawObstacle(ctx, ob, s.crowdBob);
      }

      // 9. Protagonist: Capi!
      drawCapi(ctx, dt);

      // 10. Particles
      for (const p of s.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 11. Floating Score Popups
      for (const ft of s.floatingTexts) {
        const progress = ft.life / ft.maxLife;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - progress);
        ctx.font = '800 16px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.lineWidth = 4;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      // Collision Flash
      if (s.flashTimer > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.45, s.flashTimer * 1.8)})`;
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      }

      ctx.restore();
    };

    const drawObstacle = (ctx2d: CanvasRenderingContext2D, ob: Obstacle, animTime: number) => {
      const { x, y, width, height, kind } = ob;
      ctx2d.save();

      // Track shadow under obstacle
      ctx2d.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx2d.beginPath();
      ctx2d.ellipse(x + width / 2, GROUND_Y + 4, width * 0.45, 5, 0, 0, Math.PI * 2);
      ctx2d.fill();

      switch (kind) {
        case 'futbol': {
          const cx = x + width / 2;
          const cy = y + height / 2;
          const r = width / 2;
          ctx2d.translate(cx, cy);
          ctx2d.rotate(ob.rotation);
          ctx2d.fillStyle = '#ffffff';
          ctx2d.strokeStyle = '#0f172a';
          ctx2d.lineWidth = 2.5;
          ctx2d.beginPath();
          ctx2d.arc(0, 0, r, 0, Math.PI * 2);
          ctx2d.fill();
          ctx2d.stroke();
          // Pentagons
          ctx2d.fillStyle = '#0f172a';
          ctx2d.beginPath();
          for (let i = 0; i < 5; i++) {
            const a = (i * Math.PI * 2) / 5;
            const px = Math.cos(a) * 7.5;
            const py = Math.sin(a) * 7.5;
            if (i === 0) ctx2d.moveTo(px, py);
            else ctx2d.lineTo(px, py);
          }
          ctx2d.closePath();
          ctx2d.fill();
          for (let i = 0; i < 5; i++) {
            const a = (i * Math.PI * 2) / 5;
            ctx2d.beginPath();
            ctx2d.arc(Math.cos(a) * 14, Math.sin(a) * 14, 3.2, 0, Math.PI * 2);
            ctx2d.fill();
          }
          break;
        }
        case 'basquet': {
          const bounceLift = Math.abs(Math.sin(animTime * 6 + ob.phaseOffset)) * 22;
          const cx = x + width / 2;
          const cy = y + height / 2 - bounceLift;
          const r = width / 2;
          ctx2d.translate(cx, cy);
          ctx2d.rotate(ob.rotation * 0.7);
          ctx2d.fillStyle = '#f97316';
          ctx2d.strokeStyle = '#7c2d12';
          ctx2d.lineWidth = 2.5;
          ctx2d.beginPath();
          ctx2d.arc(0, 0, r, 0, Math.PI * 2);
          ctx2d.fill();
          ctx2d.stroke();
          ctx2d.beginPath();
          ctx2d.moveTo(-r, 0);
          ctx2d.lineTo(r, 0);
          ctx2d.moveTo(0, -r);
          ctx2d.lineTo(0, r);
          ctx2d.stroke();
          break;
        }
        case 'valla': {
          // Hurdle legs
          ctx2d.fillStyle = '#e2e8f0';
          ctx2d.fillRect(x + 8, y + 10, 5, height - 10);
          ctx2d.fillRect(x + width - 13, y + 10, 5, height - 10);
          ctx2d.fillRect(x + 2, GROUND_Y - 5, 18, 5);
          ctx2d.fillRect(x + width - 20, GROUND_Y - 5, 18, 5);
          // Striped top crossbar
          ctx2d.fillStyle = '#ffffff';
          ctx2d.fillRect(x, y, width, 13);
          ctx2d.fillStyle = '#ec4899';
          for (let sx = 0; sx < width; sx += 14) {
            ctx2d.fillRect(x + sx, y, 7, 13);
          }
          ctx2d.strokeStyle = '#9d174d';
          ctx2d.lineWidth = 1.5;
          ctx2d.strokeRect(x, y, width, 13);
          break;
        }
        case 'voley': {
          // High Volleyball Net spanning down to y + height (bottom is ~62px above ground so ducking clears easily!)
          // Side posts going all way to ground on far right/left edges, but safe visual net suspended above
          ctx2d.fillStyle = '#f8fafc';
          ctx2d.fillRect(x + width - 6, y, 6, GROUND_Y - y);
          // Net frame
          ctx2d.fillStyle = 'rgba(255, 255, 255, 0.25)';
          ctx2d.fillRect(x, y + 10, width - 4, height - 16);
          ctx2d.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx2d.lineWidth = 1.5;
          for (let gx = x + 10; gx < x + width - 4; gx += 12) {
            ctx2d.beginPath();
            ctx2d.moveTo(gx, y + 10);
            ctx2d.lineTo(gx, y + height - 6);
            ctx2d.stroke();
          }
          for (let gy = y + 20; gy < y + height - 6; gy += 12) {
            ctx2d.beginPath();
            ctx2d.moveTo(x, gy);
            ctx2d.lineTo(x + width - 4, gy);
            ctx2d.stroke();
          }
          // Fuchsia & Orange Top Band
          ctx2d.fillStyle = '#ec4899';
          ctx2d.fillRect(x - 2, y, width + 2, 12);
          ctx2d.fillStyle = '#f97316';
          ctx2d.fillRect(x - 2, y + height - 10, width + 2, 8);
          // Hint icon arrow down
          ctx2d.fillStyle = '#fde047';
          ctx2d.font = 'bold 11px system-ui, sans-serif';
          ctx2d.textAlign = 'center';
          ctx2d.fillText('↓ AGACHATE', x + width / 2 - 4, y + height + 14);
          break;
        }
        case 'podio': {
          const stepW = width / 3;
          // #2 left
          ctx2d.fillStyle = '#3b82f6';
          ctx2d.fillRect(x, y + 20, stepW, height - 20);
          // #1 center
          ctx2d.fillStyle = '#ec4899';
          ctx2d.fillRect(x + stepW, y, stepW, height);
          // #3 right
          ctx2d.fillStyle = '#f97316';
          ctx2d.fillRect(x + stepW * 2, y + 28, stepW, height - 28);

          ctx2d.fillStyle = '#ffffff';
          ctx2d.font = '800 13px system-ui, sans-serif';
          ctx2d.textAlign = 'center';
          ctx2d.fillText('2', x + stepW * 0.5, y + 36);
          ctx2d.fillText('1', x + stepW * 1.5, y + 20);
          ctx2d.fillText('3', x + stepW * 2.5, y + 44);
          break;
        }
        case 'bici': {
          const wheelR = 14;
          const lwX = x + 15;
          const rwX = x + width - 15;
          const wY = y + height - wheelR;
          // Wheels
          ctx2d.strokeStyle = '#1e293b';
          ctx2d.lineWidth = 4;
          ctx2d.beginPath();
          ctx2d.arc(lwX, wY, wheelR, 0, Math.PI * 2);
          ctx2d.stroke();
          ctx2d.beginPath();
          ctx2d.arc(rwX, wY, wheelR, 0, Math.PI * 2);
          ctx2d.stroke();
          // Frame
          ctx2d.strokeStyle = '#8b5cf6';
          ctx2d.lineWidth = 3.5;
          ctx2d.beginPath();
          ctx2d.moveTo(lwX, wY);
          ctx2d.lineTo(x + 34, y + 14);
          ctx2d.lineTo(rwX - 6, y + 18);
          ctx2d.lineTo(x + 38, wY);
          ctx2d.closePath();
          ctx2d.stroke();
          ctx2d.beginPath();
          ctx2d.moveTo(rwX, wY);
          ctx2d.lineTo(rwX - 8, y + 8);
          ctx2d.stroke();
          // Seat & Handlebars
          ctx2d.strokeStyle = '#f97316';
          ctx2d.lineWidth = 4;
          ctx2d.beginPath();
          ctx2d.moveTo(x + 28, y + 12);
          ctx2d.lineTo(x + 40, y + 12);
          ctx2d.moveTo(rwX - 13, y + 8);
          ctx2d.lineTo(rwX - 3, y + 8);
          ctx2d.stroke();
          break;
        }
        case 'pesas': {
          // Barbell stand + plates
          ctx2d.fillStyle = '#334155';
          ctx2d.fillRect(x + 4, y + 16, width - 8, 6);
          // Plates left & right
          ctx2d.fillStyle = '#8b5cf6';
          ctx2d.fillRect(x + 6, y + 4, 8, 30);
          ctx2d.fillStyle = '#ec4899';
          ctx2d.fillRect(x + 15, y + 8, 6, 22);
          ctx2d.fillStyle = '#8b5cf6';
          ctx2d.fillRect(x + width - 14, y + 4, 8, 30);
          ctx2d.fillStyle = '#ec4899';
          ctx2d.fillRect(x + width - 21, y + 8, 6, 22);
          // Support stands
          ctx2d.fillStyle = '#64748b';
          ctx2d.fillRect(x + 22, y + 22, 4, height - 22);
          ctx2d.fillRect(x + width - 26, y + 22, 4, height - 22);
          break;
        }
        case 'arco': {
          // Mini Goalpost
          ctx2d.fillStyle = 'rgba(255, 255, 255, 0.22)';
          ctx2d.fillRect(x + 6, y + 6, width - 12, height - 6);
          ctx2d.strokeStyle = '#ffffff';
          ctx2d.lineWidth = 4.5;
          ctx2d.beginPath();
          ctx2d.moveTo(x + 4, y + height);
          ctx2d.lineTo(x + 4, y + 4);
          ctx2d.lineTo(x + width - 4, y + 4);
          ctx2d.lineTo(x + width - 4, y + height);
          ctx2d.stroke();
          // Net crosslines
          ctx2d.strokeStyle = 'rgba(255,255,255,0.55)';
          ctx2d.lineWidth = 1.2;
          for (let nx = x + 14; nx < x + width - 6; nx += 10) {
            ctx2d.beginPath();
            ctx2d.moveTo(nx, y + 6);
            ctx2d.lineTo(nx, y + height);
            ctx2d.stroke();
          }
          break;
        }
      }

      ctx2d.restore();
    };

    const drawCapi = (ctx2d: CanvasRenderingContext2D, dt: number) => {
      const s = simRef.current;
      const ducking = s.isDucking && s.isGrounded;
      const targetW = ducking ? PLAYER_DUCK_W : PLAYER_STAND_W;
      const targetH = ducking ? PLAYER_DUCK_H : PLAYER_STAND_H;

      // Ground Shadow scaled by jump height
      const heightOffGround = Math.max(0, GROUND_Y - s.playerY);
      const shadowScale = Math.max(0.35, 1 - heightOffGround / 230);
      ctx2d.fillStyle = `rgba(15, 23, 42, ${0.32 * shadowScale})`;
      ctx2d.beginPath();
      ctx2d.ellipse(
        PLAYER_X + targetW * 0.5,
        GROUND_Y + 4,
        targetW * 0.44 * shadowScale,
        6 * shadowScale,
        0,
        0,
        Math.PI * 2
      );
      ctx2d.fill();

      // Speed trail ribbons while sprinting or sliding
      if (phaseRef.current === 'PLAYING' && (s.isGrounded || s.speed > 440)) {
        const trailColor = ducking ? 'rgba(249, 115, 22, 0.5)' : 'rgba(236, 72, 153, 0.35)';
        ctx2d.strokeStyle = trailColor;
        ctx2d.lineWidth = 3;
        for (let i = 0; i < 3; i++) {
          const ty = s.playerY - targetH * (0.28 + i * 0.24);
          const len = 18 + ((i * 11 + Math.floor(s.runCycle * 30)) % 18);
          ctx2d.beginPath();
          ctx2d.moveTo(PLAYER_X - 6, ty);
          ctx2d.lineTo(PLAYER_X - 6 - len, ty);
          ctx2d.stroke();
        }
      }

      ctx2d.save();
      const pivotX = PLAYER_X + targetW * 0.5;
      const pivotY = s.playerY;

      // Running bounce & squash/stretch
      const runBob = s.isGrounded && !ducking ? Math.abs(Math.sin(s.runCycle * 14)) * 5 : 0;
      const runTilt =
        phaseRef.current === 'GAME_OVER'
          ? -0.22
          : ducking
          ? 0.22
          : !s.isGrounded
          ? Math.max(-0.14, Math.min(0.14, s.playerVy * 0.00018))
          : Math.sin(s.runCycle * 14) * 0.055;

      const squashY = 1 + s.landingSquash;
      const squashX = 1 - s.landingSquash * 0.55;

      ctx2d.translate(pivotX, pivotY - runBob);
      ctx2d.rotate(runTilt);
      ctx2d.scale(squashX, squashY);

      const sprite = capiSpriteRef.current;
      if (sprite) {
        // Maintain original aspect ratio without unnatural distortion
        const aspect = sprite.width / sprite.height;
        const drawH = targetH;
        const drawW = ducking ? drawH * aspect * 1.12 : drawH * aspect;
        ctx2d.drawImage(sprite, -drawW / 2, -drawH, drawW, drawH);
      } else {
        // Crisp vector fallback matching Capi's colors
        ctx2d.fillStyle = '#d49a6a';
        ctx2d.beginPath();
        ctx2d.roundRect(-22, -targetH + 4, 44, targetH - 12, 16);
        ctx2d.fill();
        ctx2d.fillStyle = '#db2777';
        ctx2d.beginPath();
        ctx2d.roundRect(-20, -targetH * 0.58, 40, targetH * 0.42, 10);
        ctx2d.fill();
        ctx2d.fillStyle = '#a855f7';
        ctx2d.beginPath();
        ctx2d.arc(0, -targetH + 3, 7, 0, Math.PI * 2);
        ctx2d.fill();
      }

      // Animated dizzy stars on Game Over
      if (phaseRef.current === 'GAME_OVER') {
        s.dizzyAngle += dt * 4.5;
        for (let i = 0; i < 3; i++) {
          const a = s.dizzyAngle + (i * Math.PI * 2) / 3;
          const sx = Math.cos(a) * 26;
          const sy = -targetH - 10 + Math.sin(a) * 7;
          ctx2d.fillStyle = '#fde047';
          ctx2d.font = 'bold 14px system-ui, sans-serif';
          ctx2d.textAlign = 'center';
          ctx2d.fillText('★', sx, sy);
        }
      }

      ctx2d.restore();
    };

    const stepSimulation = (dt: number) => {
      const s = simRef.current;

      // Ambient clouds even on Title screen
      for (const cl of s.clouds) {
        cl.x -= cl.speed * dt;
        if (cl.x < -70) {
          cl.x = LOGICAL_WIDTH + 60;
        }
      }

      if (s.flashTimer > 0) {
        s.flashTimer = Math.max(0, s.flashTimer - dt);
      }

      // Fade existing particles / floating text
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 420 * dt;
        p.alpha = 1 - p.life / p.maxLife;
        if (p.life >= p.maxLife) s.particles.splice(i, 1);
      }
      for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
        const ft = s.floatingTexts[i];
        ft.life += dt;
        ft.y -= 36 * dt;
        if (ft.life >= ft.maxLife) s.floatingTexts.splice(i, 1);
      }

      if (phaseRef.current !== 'PLAYING') {
        if (phaseRef.current === 'TITLE_MENU') {
          s.runCycle += dt * 0.8;
          s.crowdBob += dt * 0.6;
          s.distance += 90 * dt;
        }
        return;
      }

      // Recover landing squash smoothly
      s.landingSquash += (0 - s.landingSquash) * Math.min(1, dt * 14);

      // Progressive speed curve (from 380 px/s up to ~880 px/s)
      s.speed = Math.min(890, 380 + s.score * 0.28);
      s.distance += s.speed * dt;
      s.runCycle += dt * (s.speed / 380);
      s.crowdBob += dt;

      // Running track dust kicks
      if (s.isGrounded && Math.random() < dt * 16) {
        s.particles.push({
          x: PLAYER_X + 16,
          y: GROUND_Y - 2,
          vx: -s.speed * 0.35 - Math.random() * 40,
          vy: -20 - Math.random() * 45,
          size: 2.5 + Math.random() * 2.5,
          color: s.isDucking ? '#fb923c' : '#fbcfe8',
          alpha: 0.75,
          life: 0,
          maxLife: 0.28,
        });
      }

      // Player vertical physics
      if (!s.isGrounded) {
        const gravity = s.isDucking ? 3400 : 1980;
        s.playerVy += gravity * dt;
        s.playerY += s.playerVy * dt;
        if (s.playerY >= GROUND_Y) {
          s.playerY = GROUND_Y;
          s.playerVy = 0;
          s.isGrounded = true;
          s.landingSquash = -0.09;
          spawnBurst(
            PLAYER_X + PLAYER_STAND_W * 0.5,
            GROUND_Y - 2,
            ['#ffffff', '#fbcfe8', '#fdba74'],
            6,
            -60
          );
        }
      }

      // Spawn obstacles with fair reaction gap scaled by speed
      s.nextObstacleTimer -= dt;
      if (s.nextObstacleTimer <= 0) {
        spawnObstacle();
        const speedFactor = s.speed / 380;
        const minGap = Math.max(0.72, 1.32 / Math.pow(speedFactor, 0.75));
        const maxGap = Math.max(1.25, 2.25 / Math.pow(speedFactor, 0.75));
        s.nextObstacleTimer = minGap + Math.random() * (maxGap - minGap);
      }

      // Spawn collectibles
      s.nextCollectibleTimer -= dt;
      if (s.nextCollectibleTimer <= 0) {
        spawnCollectible();
        s.nextCollectibleTimer = 2.4 + Math.random() * 2.6;
      }

      // Forgiving player hitbox inside visual sprite
      const duckNow = s.isDucking && s.isGrounded;
      const pW = duckNow ? PLAYER_DUCK_W : PLAYER_STAND_W;
      const pH = duckNow ? PLAYER_DUCK_H : PLAYER_STAND_H;
      const pBox = {
        left: PLAYER_X + 14,
        right: PLAYER_X + pW - 14,
        top: s.playerY - pH + 10,
        bottom: s.playerY - 6,
      };

      // Update Obstacles & Collision Check
      for (let i = s.obstacles.length - 1; i >= 0; i--) {
        const ob = s.obstacles[i];
        ob.x -= s.speed * dt;
        if (ob.kind === 'futbol' || ob.kind === 'basquet') {
          ob.rotation -= (s.speed / 22) * dt;
        }

        // Dynamic bounce height for basketball collision box
        let obY = ob.y;
        if (ob.kind === 'basquet') {
          obY -= Math.abs(Math.sin(s.crowdBob * 6 + ob.phaseOffset)) * 22;
        }

        const padX = ob.kind === 'voley' ? 8 : 7;
        const padY = 6;
        const oBox = {
          left: ob.x + padX,
          right: ob.x + ob.width - padX,
          top: obY + padY,
          bottom: obY + ob.height - padY,
        };

        const overlaps =
          pBox.left < oBox.right &&
          pBox.right > oBox.left &&
          pBox.top < oBox.bottom &&
          pBox.bottom > oBox.top;

        if (overlaps) {
          handleCrash();
          return;
        }

        if (!ob.passed && ob.x + ob.width < PLAYER_X) {
          ob.passed = true;
          s.obstaclesCleared += 1;
          s.streak += 1;
          if (s.streak > 0 && s.streak % 5 === 0) {
            const streakBonus = Math.min(100, s.streak * 4);
            s.bonusPoints += streakBonus;
            s.floatingTexts.push({
              x: PLAYER_X + 42,
              y: s.playerY - pH - 12,
              text: `¡RACHA x${s.streak}! +${streakBonus}`,
              color: '#fde047',
              life: 0,
              maxLife: 1.0,
            });
            playSound('bonus');
          }
        }

        if (ob.x + ob.width < -60) {
          s.obstacles.splice(i, 1);
        }
      }

      // Update Collectibles
      for (let i = s.collectibles.length - 1; i >= 0; i--) {
        const col = s.collectibles[i];
        col.x -= s.speed * dt;
        const bobY = col.y + Math.sin(s.crowdBob * 5 + col.bobPhase) * 5;

        if (
          !col.collected &&
          pBox.right > col.x - col.radius &&
          pBox.left < col.x + col.radius &&
          pBox.bottom > bobY - col.radius &&
          pBox.top < bobY + col.radius
        ) {
          col.collected = true;
          const pts = col.kind === 'star' ? 50 : 25;
          s.bonusPoints += pts;
          playSound('bonus');
          spawnBurst(col.x, bobY, ['#facc15', '#ec4899', '#ffffff'], 12, -120);
          s.floatingTexts.push({
            x: col.x,
            y: bobY - 10,
            text: `+${pts}`,
            color: col.kind === 'star' ? '#f472b6' : '#facc15',
            life: 0,
            maxLife: 0.85,
          });
        }

        if (col.collected || col.x < -50) {
          s.collectibles.splice(i, 1);
        }
      }

      // Score computation (distance + bonuses)
      s.score = Math.floor(s.distance * 0.055) + s.bonusPoints;

      // Every 250 points celebration
      const milestoneIdx = Math.floor(s.score / 250);
      if (milestoneIdx > s.lastMilestone && s.score >= 250) {
        s.lastMilestone = milestoneIdx;
        playSound('milestone');
        spawnBurst(
          LOGICAL_WIDTH * 0.5,
          90,
          ['#ec4899', '#f97316', '#facc15', '#38bdf8', '#a855f7'],
          26,
          120
        );
        s.floatingTexts.push({
          x: PLAYER_X + 90,
          y: 120,
          text: `¡${milestoneIdx * 250} PTS!`,
          color: '#ffffff',
          life: 0,
          maxLife: 1.25,
        });
      }

      uiSyncAccum += dt;
      if (uiSyncAccum >= 0.06) {
        uiSyncAccum = 0;
        setScore(s.score);
        setObstaclesCleared(s.obstaclesCleared);
        setStreak(s.streak);
        setSpeedMultiplier(Number((s.speed / 380).toFixed(1)));
      }
    };

    const tick = (now: number) => {
      const rawDt = (now - lastTs) / 1000;
      lastTs = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      stepSimulation(dt);
      drawStage(dt);
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
    };
  }, [playSound, spawnBurst]);

  const currentStageLabel =
    score >= 1200 ? 'Final Nocturna' : score >= 500 ? 'Atardecer Arena' : 'Pista Sudamericana';

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      className="relative flex flex-col w-full h-full select-none outline-none overflow-hidden bg-gradient-to-br from-slate-950 via-purple-950 to-fuchsia-950 text-white"
    >
      {/* Compact Arcade Header HUD */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-slate-950/75 border-b border-fuchsia-500/25 backdrop-blur-md z-20 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg overflow-hidden border-2 border-fuchsia-400 shadow-sm shrink-0 bg-white">
            <img
              src={CAPI_IMAGE_SRC}
              alt="Capi"
              className="w-full h-full object-cover object-top"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-black tracking-wide text-sm bg-gradient-to-r from-fuchsia-400 via-orange-300 to-amber-300 bg-clip-text text-transparent">
                VAMOS CAPI
              </span>
              <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-fuchsia-500/20 text-fuchsia-200 border border-fuchsia-400/30">
                {currentStageLabel}
              </span>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-300">
              <span className="inline-flex items-center gap-1">
                <Zap size={11} className="text-amber-400" />
                {speedMultiplier.toFixed(1)}x
              </span>
              {streak >= 2 && (
                <span className="inline-flex items-center gap-1 text-orange-300 font-semibold">
                  <Flame size={11} className="text-orange-400" />
                  Racha {streak}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Live Score & Record */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-white/10">
            <div className="text-right">
              <div className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold">
                Puntos
              </div>
              <div className="font-mono font-black text-sm sm:text-base leading-tight text-white tabular-nums">
                {String(score).padStart(5, '0')}
              </div>
            </div>
            <div className="w-px h-6 bg-white/10" />
            <div className="text-right">
              <div className="flex items-center justify-end gap-1 text-[9px] uppercase tracking-wider text-amber-300 font-semibold">
                <Trophy size={10} />
                Récord
              </div>
              <div className="font-mono font-black text-sm sm:text-base leading-tight text-amber-300 tabular-nums">
                {String(highScore).padStart(5, '0')}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {(phase === 'PLAYING' || phase === 'PAUSED') && (
              <button
                type="button"
                onClick={togglePause}
                title={phase === 'PAUSED' ? 'Reanudar (P)' : 'Pausar (P)'}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              >
                {phase === 'PAUSED' ? <Play size={16} /> : <Pause size={16} />}
              </button>
            )}
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              title={muted ? 'Activar sonido' : 'Silenciar sonido'}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            >
              {muted ? <VolumeX size={16} className="text-rose-300" /> : <Volume2 size={16} />}
            </button>
          </div>
        </div>
      </div>

      {/* Responsive Game Viewport */}
      <div
        className="relative flex-1 min-h-0 flex items-center justify-center p-2 sm:p-3 overflow-hidden"
        onPointerDown={(e) => {
          // Clicking anywhere on stage during gameplay triggers jump cleanly unless clicking overlay buttons
          if ((e.target as HTMLElement).closest('button')) return;
          if (phaseRef.current === 'PLAYING') {
            triggerJump();
          }
        }}
      >
        <div className="relative w-full h-full max-w-[1060px] flex items-center justify-center">
          <canvas
            ref={canvasRef}
            className="w-full h-full max-h-full aspect-[920/440] object-contain rounded-xl shadow-2xl border border-white/15 bg-sky-400"
          />

          {/* Touch / Mouse Quick Action Controls during Playing */}
          {phase === 'PLAYING' && (
            <div className="absolute bottom-3 right-3 flex items-center gap-2 z-10">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setDuckState(true);
                }}
                onPointerUp={() => setDuckState(false)}
                onPointerLeave={() => setDuckState(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-950/65 hover:bg-slate-950/85 border border-white/20 text-xs font-bold text-white flex items-center gap-1 backdrop-blur-xs active:scale-95 transition cursor-pointer"
              >
                <ArrowDown size={14} className="text-orange-400" />
                Agacharse
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  triggerJump();
                }}
                className="px-3.5 py-1.5 rounded-lg bg-fuchsia-600/85 hover:bg-fuchsia-500 border border-fuchsia-300/40 text-xs font-bold text-white flex items-center gap-1 shadow-lg active:scale-95 transition cursor-pointer"
              >
                <ArrowUp size={14} />
                Saltar
              </button>
            </div>
          )}

          {/* Screen 1: Start Screen */}
          {phase === 'TITLE_MENU' && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/55 backdrop-blur-[3px] rounded-xl p-4 z-20">
              <div className="w-full max-w-md rounded-2xl bg-gradient-to-b from-slate-900/95 to-indigo-950/95 border border-fuchsia-400/40 shadow-2xl p-5 sm:p-6 text-center">
                <div className="mx-auto w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-white p-1 shadow-xl border-4 border-fuchsia-500 relative overflow-hidden mb-3">
                  <img
                    src={CAPI_IMAGE_SRC}
                    alt="Capi protagonista"
                    className="w-full h-full object-contain"
                  />
                  {!spriteReady && (
                    <span className="sr-only">Cargando sprite de Capi</span>
                  )}
                </div>

                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-gradient-to-r from-fuchsia-600 to-orange-500 text-[11px] font-extrabold uppercase tracking-wider text-white mb-1.5">
                  <Award size={12} />
                  Circuito Sudamericano Santa Fe
                </div>

                <h1 className="text-3xl sm:text-4xl font-black tracking-tight bg-gradient-to-r from-white via-fuchsia-200 to-orange-200 bg-clip-text text-transparent">
                  VAMOS CAPI
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 mb-4">
                  Corre por la pista olímpica, esquiva desafíos deportivos y junta medallas para romper el récord.
                </p>

                <button
                  type="button"
                  onClick={resetAndStartGame}
                  className="w-full py-3 px-6 rounded-xl bg-gradient-to-r from-fuchsia-600 via-pink-600 to-orange-500 hover:from-fuchsia-500 hover:to-orange-400 text-white font-black text-base tracking-wide shadow-lg shadow-fuchsia-600/35 flex items-center justify-center gap-2 transition transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                >
                  <Play size={20} className="fill-white" />
                  JUGAR
                </button>

                <div className="mt-4 grid grid-cols-3 gap-2 text-[11px] text-slate-200">
                  <div className="px-2 py-1.5 rounded-lg bg-white/5 border border-white/10">
                    <div className="font-bold text-fuchsia-300">Espacio / ↑</div>
                    <div className="text-slate-400">Saltar</div>
                  </div>
                  <div className="px-2 py-1.5 rounded-lg bg-white/5 border border-white/10">
                    <div className="font-bold text-orange-300">Flecha ↓</div>
                    <div className="text-slate-400">Agacharse</div>
                  </div>
                  <div className="px-2 py-1.5 rounded-lg bg-white/5 border border-white/10">
                    <div className="font-bold text-amber-300">Récord</div>
                    <div className="font-mono font-bold text-white">{highScore} pts</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Paused Overlay */}
          {phase === 'PAUSED' && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs rounded-xl p-4 z-20">
              <div className="w-full max-w-xs rounded-2xl bg-slate-900/95 border border-white/15 p-5 text-center shadow-2xl">
                <h2 className="text-xl font-black text-white mb-1">Juego en Pausa</h2>
                <p className="text-xs text-slate-300 mb-4">
                  Capi está recuperando el aliento en la pista.
                </p>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={togglePause}
                    className="w-full py-2.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Play size={16} className="fill-white" />
                    Reanudar
                  </button>
                  <button
                    type="button"
                    onClick={resetAndStartGame}
                    className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <RotateCcw size={15} />
                    Reiniciar Partida
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Screen 3: Game Over */}
          {phase === 'GAME_OVER' && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/65 backdrop-blur-[3px] rounded-xl p-4 z-20">
              <div className="w-full max-w-sm rounded-2xl bg-gradient-to-b from-slate-900/95 to-purple-950/95 border border-fuchsia-400/40 shadow-2xl p-5 sm:p-6 text-center">
                {isNewRecord ? (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-xs uppercase tracking-wide mb-2 animate-bounce">
                    <Trophy size={14} />
                    ¡Nuevo Récord Personal!
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/40 text-rose-200 font-bold text-xs mb-2">
                    Fin de la Carrera
                  </div>
                )}

                <h2 className="text-2xl font-black text-white">¡Buen Intento, Capi!</h2>

                <div className="my-4 grid grid-cols-3 gap-2">
                  <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                    <div className="text-[10px] uppercase text-slate-400 font-semibold">Puntaje</div>
                    <div className="text-lg font-black text-fuchsia-300 font-mono">{score}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                    <div className="text-[10px] uppercase text-slate-400 font-semibold">Récord</div>
                    <div className="text-lg font-black text-amber-300 font-mono">{highScore}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                    <div className="text-[10px] uppercase text-slate-400 font-semibold">Superados</div>
                    <div className="text-lg font-black text-cyan-300 font-mono">
                      {obstaclesCleared}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={resetAndStartGame}
                  className="w-full py-3 px-6 rounded-xl bg-gradient-to-r from-fuchsia-600 via-pink-600 to-orange-500 hover:from-fuchsia-500 hover:to-orange-400 text-white font-black text-sm tracking-wide shadow-lg shadow-fuchsia-600/35 flex items-center justify-center gap-2 transition transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                >
                  <RotateCcw size={18} />
                  VOLVER A JUGAR
                </button>
                <p className="mt-2.5 text-[11px] text-slate-400">
                  Presioná <span className="text-slate-200 font-semibold">Espacio</span> o{' '}
                  <span className="text-slate-200 font-semibold">Enter</span> para correr de nuevo
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Subtle Bottom Controls Bar */}
      <div className="px-4 py-1.5 bg-slate-950/80 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 shrink-0">
        <div className="flex items-center gap-3">
          <span>
            <strong className="text-slate-200">Espacio / ↑ / Clic:</strong> Saltar
          </span>
          <span>
            <strong className="text-slate-200">↓:</strong> Agacharse / Caída rápida
          </span>
          <span className="hidden sm:inline">
            <strong className="text-slate-200">P:</strong> Pausar
          </span>
        </div>
        <div className="text-fuchsia-300/90 font-semibold">
          Juegos Sudamericanos · Vamos Capi
        </div>
      </div>
    </div>
  );
};
