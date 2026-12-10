// Shared audio & localStorage utilities strictly for the built-in Windows Simulator Games

export interface SoundConfig {
  enabled: boolean;
  volume: number; // 0 to 1
}

type SfxKind =
  | 'click'
  | 'move'
  | 'rotate'
  | 'drop'
  | 'score'
  | 'bonus'
  | 'clear'
  | 'flag'
  | 'reveal'
  | 'hit'
  | 'wall'
  | 'win'
  | 'lose'
  | 'record'
  | 'undo';

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private masterVolume = 0.8;

  constructor() {
    try {
      const raw = localStorage.getItem('win11_os_settings_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed?.soundVolume === 'number') {
          this.masterVolume = Math.max(0, Math.min(1, parsed.soundVolume / 100));
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }

  public setMasterVolume(volume: number) {
    this.masterVolume = Math.max(0, Math.min(1, volume));
  }

  private ensureContext(): AudioContext | null {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx || this.ctx.state === 'closed') {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public play(kind: SfxKind, config: SoundConfig) {
    if (!config.enabled || config.volume <= 0.01 || this.masterVolume <= 0.005) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const vol = Math.max(0.005, Math.min(1, config.volume * this.masterVolume));
    const now = ctx.currentTime;

    const tone = (
      f1: number,
      f2: number,
      dur: number,
      type: OscillatorType,
      gainRatio: number,
      delay = 0
    ) => {
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(Math.max(40, f1), now + delay);
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + delay + dur);

        const peak = 0.22 * vol * gainRatio;
        gain.gain.setValueAtTime(0.0001, now + delay);
        gain.gain.linearRampToValueAtTime(peak, now + delay + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + delay);
        osc.stop(now + delay + dur + 0.02);
      } catch {
        // Ignore oscillator scheduling edge errors
      }
    };

    switch (kind) {
      case 'click':
        tone(540, 420, 0.05, 'sine', 0.45);
        break;
      case 'move':
        tone(280, 320, 0.04, 'triangle', 0.3);
        break;
      case 'rotate':
        tone(380, 520, 0.06, 'triangle', 0.45);
        break;
      case 'drop':
        tone(170, 75, 0.09, 'triangle', 0.7);
        break;
      case 'flag':
        tone(520, 720, 0.07, 'sine', 0.5);
        break;
      case 'reveal':
        tone(420, 560, 0.06, 'sine', 0.35);
        break;
      case 'undo':
        tone(440, 300, 0.08, 'sine', 0.45);
        break;
      case 'hit':
        tone(460, 520, 0.065, 'triangle', 0.75);
        break;
      case 'wall':
        tone(280, 240, 0.045, 'sine', 0.5);
        break;
      case 'score':
        tone(587, 880, 0.12, 'triangle', 0.75);
        break;
      case 'bonus':
        tone(659, 880, 0.09, 'sine', 0.7, 0);
        tone(880, 1175, 0.14, 'triangle', 0.75, 0.07);
        break;
      case 'clear':
        tone(440, 554, 0.08, 'triangle', 0.7, 0);
        tone(554, 659, 0.08, 'triangle', 0.75, 0.06);
        tone(659, 880, 0.16, 'triangle', 0.85, 0.12);
        break;
      case 'record':
        tone(587, 740, 0.1, 'triangle', 0.8, 0);
        tone(740, 880, 0.1, 'triangle', 0.8, 0.08);
        tone(880, 1175, 0.22, 'triangle', 0.9, 0.16);
        break;
      case 'win':
        tone(523, 659, 0.1, 'triangle', 0.8, 0);
        tone(659, 784, 0.1, 'triangle', 0.8, 0.09);
        tone(784, 1046, 0.24, 'triangle', 0.9, 0.18);
        break;
      case 'lose':
        tone(260, 140, 0.18, 'sawtooth', 0.65, 0);
        tone(170, 75, 0.28, 'sawtooth', 0.65, 0.12);
        break;
    }
  }
}

export const gameAudio = new GameAudioEngine();

export function loadGameData<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

export function saveGameData<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}
