import React, { useRef, useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useOS } from '../../context/OSContext';
import { gameAudio } from '../../apps/Games/gameUtils';
import {
  Volume2,
  Volume1,
  VolumeX,
  Moon,
  BellOff,
  Bell,
  Palette,
  Monitor,
  Settings,
  Sun,
  Wifi,
  WifiOff,
  Bluetooth,
  Plane,
  Battery,
  BatteryCharging,
  BatteryWarning,
  Maximize2,
  Minimize2,
  ChevronRight,
  ArrowLeft,
  ExternalLink,
} from 'lucide-react';

interface NetworkInfo {
  type?: string;
  effectiveType?: string;
  downlink?: number;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

interface BatteryManagerLike extends EventTarget {
  charging: boolean;
  level: number;
  chargingTime: number;
  dischargingTime: number;
}

interface NavigatorWithDeviceAPIs extends Navigator {
  connection?: NetworkInfo;
  mozConnection?: NetworkInfo;
  webkitConnection?: NetworkInfo;
  bluetooth?: {
    getAvailability?: () => Promise<boolean>;
  };
  getBattery?: () => Promise<BatteryManagerLike>;
}

type PanelView = 'main' | 'display';

export const QuickSettingsFlyout: React.FC = () => {
  const {
    quickSettingsOpen,
    setQuickSettingsOpen,
    settings,
    updateSettings,
    openApp,
  } = useOS();

  const flyoutRef = useRef<HTMLDivElement>(null);
  const prevNonZeroVolRef = useRef<number>(
    settings.soundVolume > 0 ? settings.soundVolume : 80
  );
  const previewCtxRef = useRef<AudioContext | null>(null);

  const [panelView, setPanelView] = useState<PanelView>('main');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(
    typeof document !== 'undefined' && !!document.fullscreenElement
  );
  const [fullscreenError, setFullscreenError] = useState<string | null>(null);
  const [viewportInfo, setViewportInfo] = useState<{ w: number; h: number; dpr: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 0,
    h: typeof window !== 'undefined' ? window.innerHeight : 0,
    dpr: typeof window !== 'undefined' ? Number((window.devicePixelRatio || 1).toFixed(2)) : 1,
  }));

  // Real browser connectivity & battery state
  const [networkState, setNetworkState] = useState<{
    online: boolean;
    label: string;
    detail: string;
  }>({
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    label: 'Red',
    detail: 'Comprobando...',
  });

  const [bluetoothState, setBluetoothState] = useState<{
    supported: boolean;
    available: boolean | null;
    label: string;
  }>({
    supported: false,
    available: null,
    label: 'No disponible',
  });

  const [batteryState, setBatteryState] = useState<{
    supported: boolean;
    level: number | null;
    charging: boolean;
    label: string;
  }>({
    supported: false,
    level: null,
    charging: false,
    label: 'No disponible',
  });

  // Track last non-zero volume and keep shared audio engine synced even when flyout is closed
  useEffect(() => {
    if (settings.soundVolume > 0) {
      prevNonZeroVolRef.current = settings.soundVolume;
    }
    gameAudio.setMasterVolume(settings.soundVolume / 100);
  }, [settings.soundVolume]);

  // Reset subview & transient notices when closing
  useEffect(() => {
    if (!quickSettingsOpen) {
      setPanelView('main');
      setFullscreenError(null);
    }
  }, [quickSettingsOpen]);

  // Close on click outside or Escape key
  useEffect(() => {
    if (!quickSettingsOpen) return;

    const handleOutside = (e: MouseEvent) => {
      if (flyoutRef.current && !flyoutRef.current.contains(e.target as Node)) {
        const trayBtn = document.getElementById('taskbar-system-tray-btn');
        if (trayBtn && trayBtn.contains(e.target as Node)) return;
        setQuickSettingsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setQuickSettingsOpen(false);
      }
    };

    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [quickSettingsOpen, setQuickSettingsOpen]);

  // Track Fullscreen & Viewport resize
  useEffect(() => {
    const syncFullscreen = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    const syncViewport = () => {
      setViewportInfo({
        w: window.innerWidth,
        h: window.innerHeight,
        dpr: Number((window.devicePixelRatio || 1).toFixed(2)),
      });
    };

    document.addEventListener('fullscreenchange', syncFullscreen);
    window.addEventListener('resize', syncViewport);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      window.removeEventListener('resize', syncViewport);
    };
  }, []);

  // Read real Browser Network, Bluetooth, and Battery APIs when available
  useEffect(() => {
    const nav = navigator as NavigatorWithDeviceAPIs;

    const updateNetwork = () => {
      const online = nav.onLine;
      const conn = nav.connection || nav.mozConnection || nav.webkitConnection;
      if (!online) {
        setNetworkState({
          online: false,
          label: 'Sin conexión',
          detail: 'Navegador sin conexión a internet',
        });
        return;
      }

      const rawType = conn?.type;
      const eff = conn?.effectiveType ? conn.effectiveType.toUpperCase() : '';
      if (rawType === 'wifi') {
        setNetworkState({
          online: true,
          label: 'Wi-Fi activo',
          detail: eff ? `En línea · ${eff}` : 'En línea por Wi-Fi',
        });
      } else if (rawType === 'ethernet') {
        setNetworkState({
          online: true,
          label: 'Red cableada',
          detail: eff ? `Ethernet · ${eff}` : 'Conectado por Ethernet',
        });
      } else if (rawType === 'cellular') {
        setNetworkState({
          online: true,
          label: 'Datos móviles',
          detail: eff ? `Red celular · ${eff}` : 'Conectado por red móvil',
        });
      } else {
        // Desktop Chrome/Edge hide connection.type for privacy; be explicit
        setNetworkState({
          online: true,
          label: eff ? `En línea (${eff})` : 'En línea',
          detail: 'El navegador no expone el tipo Wi-Fi',
        });
      }
    };

    updateNetwork();
    window.addEventListener('online', updateNetwork);
    window.addEventListener('offline', updateNetwork);
    const conn = nav.connection || nav.mozConnection || nav.webkitConnection;
    conn?.addEventListener?.('change', updateNetwork);

    // Web Bluetooth availability (read-only)
    let cancelled = false;
    const checkBluetooth = async () => {
      if (!nav.bluetooth || typeof nav.bluetooth.getAvailability !== 'function') {
        if (!cancelled) {
          setBluetoothState({
            supported: false,
            available: null,
            label: 'No disponible',
          });
        }
        return;
      }
      try {
        const avail = await nav.bluetooth.getAvailability();
        if (!cancelled) {
          setBluetoothState({
            supported: true,
            available: avail,
            label: avail ? 'Disponible (solo lectura)' : 'No detectado / apagado',
          });
        }
      } catch {
        if (!cancelled) {
          setBluetoothState({
            supported: false,
            available: null,
            label: 'Restringido por permisos',
          });
        }
      }
    };
    checkBluetooth();

    // Battery Status API
    let batteryObj: BatteryManagerLike | null = null;
    const updateBattery = () => {
      if (!batteryObj) return;
      const pct = Math.round(batteryObj.level * 100);
      setBatteryState({
        supported: true,
        level: pct,
        charging: batteryObj.charging,
        label: batteryObj.charging
          ? pct >= 100
            ? '100% · Cargada'
            : `${pct}% · Cargando`
          : `${pct}% · Batería`,
      });
    };

    if (typeof nav.getBattery === 'function') {
      nav
        .getBattery()
        .then((bat) => {
          if (cancelled) return;
          batteryObj = bat;
          updateBattery();
          bat.addEventListener('levelchange', updateBattery);
          bat.addEventListener('chargingchange', updateBattery);
        })
        .catch(() => {
          if (!cancelled) {
            setBatteryState({
              supported: false,
              level: null,
              charging: false,
              label: 'No disponible',
            });
          }
        });
    } else {
      setBatteryState({
        supported: false,
        level: null,
        charging: false,
        label: 'No disponible',
      });
    }

    return () => {
      cancelled = true;
      window.removeEventListener('online', updateNetwork);
      window.removeEventListener('offline', updateNetwork);
      conn?.removeEventListener?.('change', updateNetwork);
      if (batteryObj) {
        batteryObj.removeEventListener('levelchange', updateBattery);
        batteryObj.removeEventListener('chargingchange', updateBattery);
      }
    };
  }, []);

  // Cleanup preview AudioContext on unmount
  useEffect(() => {
    return () => {
      if (previewCtxRef.current && previewCtxRef.current.state !== 'closed') {
        previewCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const playVolumeFeedback = useCallback((volPercent: number) => {
    if (volPercent <= 0) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!previewCtxRef.current || previewCtxRef.current.state === 'closed') {
        previewCtxRef.current = new AudioCtx();
      }
      const ctx = previewCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const scalar = Math.max(0.01, Math.min(1, volPercent / 100));
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.08 * scalar, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    } catch {
      // Ignore audio feedback restrictions
    }
  }, []);

  const handleToggleSound = () => {
    if (settings.soundVolume > 0) {
      prevNonZeroVolRef.current = settings.soundVolume;
      updateSettings({ soundVolume: 0 });
    } else {
      const restored = prevNonZeroVolRef.current > 0 ? prevNonZeroVolRef.current : 80;
      updateSettings({ soundVolume: restored });
      playVolumeFeedback(restored);
    }
  };

  const handleToggleFullscreen = async () => {
    setFullscreenError(null);
    if (!document.fullscreenEnabled) {
      setFullscreenError('El navegador o entorno actual no permite pantalla completa.');
      return;
    }
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      setFullscreenError('Pantalla completa bloqueada por permisos del navegador.');
    }
  };

  // Visual CSS overlays for Night Light and Brightness (non-blocking, preserves fixed positioning & legibility)
  const clampedBrightness = Math.max(25, Math.min(100, settings.brightness ?? 100));
  const dimOpacity = Number((((100 - clampedBrightness) / 75) * 0.56).toFixed(3));
  const showVisualFilter = settings.nightLight || dimOpacity > 0.002;

  const visualFilterPortal =
    typeof document !== 'undefined' && showVisualFilter
      ? createPortal(
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[999998] transition-all duration-200"
          >
            {/* Warm Night Light filter */}
            <div
              className={`absolute inset-0 transition-opacity duration-300 ${
                settings.nightLight ? 'opacity-100' : 'opacity-0'
              }`}
              style={{
                backgroundColor: 'rgba(255, 145, 42, 0.16)',
                mixBlendMode: 'multiply',
              }}
            />
            {settings.nightLight && (
              <div
                className="absolute inset-0"
                style={{ backgroundColor: 'rgba(255, 168, 76, 0.08)' }}
              />
            )}
            {/* Visual Brightness Dimmer (capped at 0.56 opacity to preserve legibility) */}
            {dimOpacity > 0.002 && (
              <div
                className="absolute inset-0 transition-opacity duration-150"
                style={{ backgroundColor: `rgba(0, 0, 0, ${dimOpacity})` }}
              />
            )}
          </div>,
          document.body
        )
      : null;

  const soundEnabled = settings.soundVolume > 0;

  return (
    <>
      {visualFilterPortal}

      {quickSettingsOpen && (
        <div
          ref={flyoutRef}
          role="dialog"
          aria-label="Centro de control"
          className="fixed z-[999990] bottom-14 right-3 w-[min(22.5rem,calc(100vw-1.5rem))] max-h-[calc(100vh-4.5rem)] overflow-y-auto rounded-2xl shadow-2xl border border-black/10 dark:border-white/15 win-acrylic-light dark:win-acrylic-dark text-slate-800 dark:text-slate-100 flex flex-col animate-in slide-in-from-bottom-2 zoom-in-98 duration-150 text-xs"
          onClick={(e) => e.stopPropagation()}
        >
          {panelView === 'main' ? (
            <>
              {/* Header */}
              <div className="px-4 pt-3.5 pb-2 flex items-center justify-between border-b border-black/5 dark:border-white/10">
                <span className="text-[12.5px] font-semibold tracking-tight text-slate-900 dark:text-white">
                  Centro de control
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {viewportInfo.w}×{viewportInfo.h}
                </span>
              </div>

              <div className="p-4 flex flex-col gap-3.5">
                {/* 6 Core Quick Controls Grid */}
                <div className="grid grid-cols-3 gap-2">
                  {/* 1. Sonido */}
                  <button
                    type="button"
                    onClick={handleToggleSound}
                    aria-pressed={soundEnabled}
                    className={`group flex flex-col items-start justify-between p-2.5 min-h-[68px] rounded-xl border text-left transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      soundEnabled
                        ? 'bg-blue-600 text-white border-blue-500 shadow-sm shadow-blue-600/20 hover:bg-blue-500'
                        : 'bg-black/[0.03] dark:bg-white/[0.06] border-black/10 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-black/[0.07] dark:hover:bg-white/[0.11]'
                    }`}
                    title="Activar o silenciar sonidos del simulador"
                  >
                    {soundEnabled ? (
                      settings.soundVolume < 45 ? (
                        <Volume1 size={18} />
                      ) : (
                        <Volume2 size={18} />
                      )
                    ) : (
                      <VolumeX size={18} className="opacity-80" />
                    )}
                    <div className="w-full mt-2">
                      <div className="text-[11.5px] font-semibold leading-tight truncate">
                        Sonido
                      </div>
                      <div
                        className={`text-[10px] leading-tight truncate mt-0.5 tabular-nums ${
                          soundEnabled ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {soundEnabled ? `${settings.soundVolume}%` : 'Silenciado'}
                      </div>
                    </div>
                  </button>

                  {/* 2. Modo noche */}
                  <button
                    type="button"
                    onClick={() => updateSettings({ nightLight: !settings.nightLight })}
                    aria-pressed={settings.nightLight}
                    className={`group flex flex-col items-start justify-between p-2.5 min-h-[68px] rounded-xl border text-left transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                      settings.nightLight
                        ? 'bg-amber-600 text-white border-amber-500 shadow-sm shadow-amber-600/20 hover:bg-amber-500'
                        : 'bg-black/[0.03] dark:bg-white/[0.06] border-black/10 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-black/[0.07] dark:hover:bg-white/[0.11]'
                    }`}
                    title="Filtro visual cálido sobre la pantalla del simulador"
                  >
                    <Moon size={18} />
                    <div className="w-full mt-2">
                      <div className="text-[11.5px] font-semibold leading-tight truncate">
                        Modo noche
                      </div>
                      <div
                        className={`text-[10px] leading-tight truncate mt-0.5 ${
                          settings.nightLight
                            ? 'text-amber-100'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {settings.nightLight ? 'Activado' : 'Desactivado'}
                      </div>
                    </div>
                  </button>

                  {/* 3. No molestar */}
                  <button
                    type="button"
                    onClick={() => updateSettings({ doNotDisturb: !settings.doNotDisturb })}
                    aria-pressed={settings.doNotDisturb}
                    className={`group flex flex-col items-start justify-between p-2.5 min-h-[68px] rounded-xl border text-left transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      settings.doNotDisturb
                        ? 'bg-blue-600 text-white border-blue-500 shadow-sm shadow-blue-600/20 hover:bg-blue-500'
                        : 'bg-black/[0.03] dark:bg-white/[0.06] border-black/10 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-black/[0.07] dark:hover:bg-white/[0.11]'
                    }`}
                    title="Suspender alertas emergentes internas del simulador"
                  >
                    {settings.doNotDisturb ? <BellOff size={18} /> : <Bell size={18} />}
                    <div className="w-full mt-2">
                      <div className="text-[11.5px] font-semibold leading-tight truncate">
                        No molestar
                      </div>
                      <div
                        className={`text-[10px] leading-tight truncate mt-0.5 ${
                          settings.doNotDisturb
                            ? 'text-blue-100'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {settings.doNotDisturb ? 'Activado' : 'Desactivado'}
                      </div>
                    </div>
                  </button>

                  {/* 4. Temas */}
                  <button
                    type="button"
                    onClick={() => {
                      openApp('settings', { tab: 'personalization' });
                      setQuickSettingsOpen(false);
                    }}
                    className="group flex flex-col items-start justify-between p-2.5 min-h-[68px] rounded-xl border text-left transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 bg-black/[0.03] dark:bg-white/[0.06] border-black/10 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-black/[0.07] dark:hover:bg-white/[0.11]"
                    title="Abrir el selector de temas del simulador"
                  >
                    <div className="w-full flex items-center justify-between">
                      <Palette size={18} />
                      <ExternalLink size={12} className="opacity-45 group-hover:opacity-80" />
                    </div>
                    <div className="w-full mt-2">
                      <div className="text-[11.5px] font-semibold leading-tight truncate">
                        Temas
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight truncate mt-0.5">
                        Personalizar
                      </div>
                    </div>
                  </button>

                  {/* 5. Pantalla */}
                  <button
                    type="button"
                    onClick={() => setPanelView('display')}
                    aria-pressed={isFullscreen}
                    className={`group flex flex-col items-start justify-between p-2.5 min-h-[68px] rounded-xl border text-left transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      isFullscreen
                        ? 'bg-blue-600 text-white border-blue-500 shadow-sm shadow-blue-600/20 hover:bg-blue-500'
                        : 'bg-black/[0.03] dark:bg-white/[0.06] border-black/10 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-black/[0.07] dark:hover:bg-white/[0.11]'
                    }`}
                    title="Opciones de visualización y pantalla completa"
                  >
                    <div className="w-full flex items-center justify-between">
                      <Monitor size={18} />
                      <ChevronRight
                        size={14}
                        className={`transition-transform group-hover:translate-x-0.5 ${
                          isFullscreen ? 'text-blue-100' : 'opacity-50'
                        }`}
                      />
                    </div>
                    <div className="w-full mt-2">
                      <div className="text-[11.5px] font-semibold leading-tight truncate">
                        Pantalla
                      </div>
                      <div
                        className={`text-[10px] leading-tight truncate mt-0.5 ${
                          isFullscreen ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {isFullscreen ? 'Completa' : 'Opciones'}
                      </div>
                    </div>
                  </button>

                  {/* 6. Configuración */}
                  <button
                    type="button"
                    onClick={() => {
                      openApp('settings');
                      setQuickSettingsOpen(false);
                    }}
                    className="group flex flex-col items-start justify-between p-2.5 min-h-[68px] rounded-xl border text-left transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 bg-black/[0.03] dark:bg-white/[0.06] border-black/10 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-black/[0.07] dark:hover:bg-white/[0.11]"
                    title="Abrir la configuración del simulador"
                  >
                    <div className="w-full flex items-center justify-between">
                      <Settings size={18} />
                      <ExternalLink size={12} className="opacity-45 group-hover:opacity-80" />
                    </div>
                    <div className="w-full mt-2">
                      <div className="text-[11.5px] font-semibold leading-tight truncate">
                        Configuración
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight truncate mt-0.5">
                        Sistema
                      </div>
                    </div>
                  </button>
                </div>

                {/* Compact Sliders: Simulator Volume & Visual Brightness */}
                <div className="space-y-3 pt-1">
                  {/* Volumen del simulador */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        Volumen del simulador
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {settings.soundVolume}%
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleToggleSound}
                        className="p-1.5 -ml-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                        title={soundEnabled ? 'Silenciar sonidos internos' : 'Restaurar volumen'}
                        aria-label={soundEnabled ? 'Silenciar sonidos internos' : 'Restaurar volumen'}
                      >
                        {soundEnabled ? (
                          settings.soundVolume < 45 ? (
                            <Volume1 size={16} />
                          ) : (
                            <Volume2 size={16} />
                          )
                        ) : (
                          <VolumeX size={16} className="text-slate-400" />
                        )}
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={settings.soundVolume}
                        aria-label="Volumen del simulador"
                        onChange={(e) =>
                          updateSettings({ soundVolume: parseInt(e.target.value, 10) })
                        }
                        onPointerUp={() => playVolumeFeedback(settings.soundVolume)}
                        onKeyUp={() => playVolumeFeedback(settings.soundVolume)}
                        className="flex-1 h-1.5 bg-black/15 dark:bg-white/20 rounded-lg appearance-none cursor-pointer accent-blue-600"
                      />
                    </div>
                  </div>

                  {/* Brillo visual */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        Brillo visual
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {clampedBrightness}%
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateSettings({ brightness: clampedBrightness === 100 ? 70 : 100 })
                        }
                        className="p-1.5 -ml-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                        title="Alternar brillo visual (70% / 100%)"
                        aria-label="Alternar brillo visual"
                      >
                        <Sun size={16} />
                      </button>
                      <input
                        type="range"
                        min={25}
                        max={100}
                        step={1}
                        value={clampedBrightness}
                        aria-label="Brillo visual"
                        onChange={(e) =>
                          updateSettings({ brightness: parseInt(e.target.value, 10) })
                        }
                        className="flex-1 h-1.5 bg-black/15 dark:bg-white/20 rounded-lg appearance-none cursor-pointer accent-blue-600"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Honest Browser Connectivity & Device Indicators Footer */}
              <div className="px-4 py-2.5 bg-black/[0.03] dark:bg-white/[0.04] border-t border-black/5 dark:border-white/10 grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]">
                {/* Wi-Fi / Red */}
                <div className="flex items-center gap-2 min-w-0" title={networkState.detail}>
                  {networkState.online ? (
                    <Wifi size={14} className="text-blue-600 dark:text-blue-400 shrink-0" />
                  ) : (
                    <WifiOff size={14} className="text-rose-500 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-none">
                      Wi-Fi / Red
                    </div>
                    <div className="font-medium text-slate-700 dark:text-slate-200 truncate mt-0.5">
                      {networkState.label}
                    </div>
                  </div>
                </div>

                {/* Bluetooth */}
                <div
                  className="flex items-center gap-2 min-w-0"
                  title="El navegador no permite emparejar ni encender Bluetooth desde aquí"
                >
                  <Bluetooth
                    size={14}
                    className={`shrink-0 ${
                      bluetoothState.available
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-none">
                      Bluetooth
                    </div>
                    <div className="font-medium text-slate-700 dark:text-slate-200 truncate mt-0.5">
                      {bluetoothState.label}
                    </div>
                  </div>
                </div>

                {/* Modo avión */}
                <div
                  className="flex items-center gap-2 min-w-0"
                  title="Los navegadores web no permiten leer ni controlar el modo avión del sistema"
                >
                  <Plane size={14} className="text-slate-400 dark:text-slate-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-none">
                      Modo avión
                    </div>
                    <div className="font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      No disponible
                    </div>
                  </div>
                </div>

                {/* Batería */}
                <div
                  className="flex items-center gap-2 min-w-0"
                  title="Información obtenida mediante Battery Status API cuando está disponible"
                >
                  {!batteryState.supported ? (
                    <BatteryWarning
                      size={14}
                      className="text-slate-400 dark:text-slate-500 shrink-0"
                    />
                  ) : batteryState.charging ? (
                    <BatteryCharging size={14} className="text-emerald-500 shrink-0" />
                  ) : (
                    <Battery size={14} className="text-slate-700 dark:text-slate-200 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-none">
                      Batería
                    </div>
                    <div className="font-medium text-slate-700 dark:text-slate-200 truncate tabular-nums mt-0.5">
                      {batteryState.label}
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            /* Sub-view: Display & Fullscreen Options */
            <>
              <div className="px-3.5 py-3 flex items-center gap-2 border-b border-black/5 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setPanelView('main')}
                  className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 transition-colors"
                  title="Volver al Centro de control"
                  aria-label="Volver al Centro de control"
                >
                  <ArrowLeft size={16} />
                </button>
                <span className="text-[12.5px] font-semibold text-slate-900 dark:text-white">
                  Pantalla y visualización
                </span>
              </div>

              <div className="p-4 flex flex-col gap-3">
                {/* Fullscreen Action */}
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  disabled={!document.fullscreenEnabled}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border transition-all active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed ${
                    isFullscreen
                      ? 'bg-blue-600 text-white border-blue-500 hover:bg-blue-500'
                      : 'bg-black/[0.03] dark:bg-white/[0.06] border-black/10 dark:border-white/10 hover:bg-black/[0.07] dark:hover:bg-white/[0.11]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                    <div className="text-left">
                      <div className="font-semibold text-[11.5px]">
                        {isFullscreen ? 'Salir de pantalla completa' : 'Activar pantalla completa'}
                      </div>
                      <div
                        className={`text-[10px] ${
                          isFullscreen ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {document.fullscreenEnabled
                          ? 'Permitido por el navegador'
                          : 'No permitido por este navegador'}
                      </div>
                    </div>
                  </div>
                </button>

                {fullscreenError && (
                  <div className="px-3 py-2 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-[11px]">
                    {fullscreenError}
                  </div>
                )}

                {/* Wallpaper Fit Option */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Ajuste del escritorio
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'cover', label: 'Rellenar' },
                        { id: 'contain', label: 'Ajustar' },
                        { id: 'tile', label: 'Mosaico' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          updateSettings({
                            wallpaper: { ...settings.wallpaper, fit: opt.id },
                          })
                        }
                        className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium transition-colors ${
                          (settings.wallpaper.fit || 'cover') === opt.id
                            ? 'bg-blue-600 text-white border-blue-500'
                            : 'bg-black/[0.03] dark:bg-white/[0.06] border-black/10 dark:border-white/10 hover:bg-black/[0.07] dark:hover:bg-white/[0.11]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Real Viewport & Screen Details */}
                <div className="pt-2 border-t border-black/5 dark:border-white/10 space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Área visible</span>
                    <span className="font-mono tabular-nums">
                      {viewportInfo.w} × {viewportInfo.h} px
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Escala de píxeles</span>
                    <span className="font-mono tabular-nums">{viewportInfo.dpr}x</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    openApp('settings', { tab: 'display' });
                    setQuickSettingsOpen(false);
                  }}
                  className="mt-1 w-full py-2 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.08] hover:bg-black/[0.08] dark:hover:bg-white/[0.14] border border-black/10 dark:border-white/10 font-medium text-[11px] flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Settings size={13} />
                  <span>Más opciones de pantalla</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
};
