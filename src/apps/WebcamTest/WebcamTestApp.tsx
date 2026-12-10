import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Download, Play, RefreshCw, Square, SunMoon } from 'lucide-react';
import './WebcamTestApp.css';

interface VideoDeviceOption {
  deviceId: string;
  label: string;
}

interface StreamMetrics {
  width: number;
  height: number;
  frameRate: number;
  deviceName: string;
}

export const WebcamTestApp: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fpsTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const framesRef = useRef(0);
  const lastFramesRef = useRef(0);

  const [darkTheme, setDarkTheme] = useState(false);
  const [devices, setDevices] = useState<VideoDeviceOption[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [quality, setQuality] = useState<'default' | '640' | '1280' | '1920'>('default');
  const [mirror, setMirror] = useState(true);
  const [isActive, setIsActive] = useState(false);
  const [liveFps, setLiveFps] = useState<number | null>(null);
  const [permissionState, setPermissionState] = useState<string>('Sin consultar');
  const [message, setMessage] = useState('Selecciona una cámara y pulsa Iniciar cámara.');
  const [metrics, setMetrics] = useState<StreamMetrics | null>(null);
  const [photoData, setPhotoData] = useState<string | null>(null);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) {
      setMessage('Este navegador no admite la detección de cámaras.');
      return;
    }

    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const cameras = list
        .filter((d) => d.kind === 'videoinput')
        .map((cam, idx) => ({
          deviceId: cam.deviceId,
          label: cam.label || `Cámara ${idx + 1}`,
        }));

      setDevices(cameras);
      setSelectedDeviceId((prev) => {
        if (prev && cameras.some((c) => c.deviceId === prev)) return prev;
        return cameras[0]?.deviceId || '';
      });
      setMessage(`${cameras.length} cámara(s) detectada(s).`);
    } catch {
      setMessage('No se pudieron consultar los dispositivos.');
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (fpsTimerRef.current !== null) {
      window.clearInterval(fpsTimerRef.current);
      fpsTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsActive(false);
    setLiveFps(null);
    setMetrics(null);
  }, []);

  const startCamera = useCallback(
    async (overrideDeviceId?: string, overrideQuality?: string) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMessage('Este entorno no permite acceder a navigator.mediaDevices.getUserMedia.');
        return;
      }

      stopCamera();
      const targetDevice = overrideDeviceId !== undefined ? overrideDeviceId : selectedDeviceId;
      const targetQuality = overrideQuality !== undefined ? overrideQuality : quality;
      const width = targetQuality === 'default' ? undefined : Number(targetQuality);

      try {
        const constraints: MediaStreamConstraints = {
          audio: false,
          video: {
            ...(targetDevice ? { deviceId: { exact: targetDevice } } : {}),
            ...(width
              ? {
                  width: { ideal: width },
                  height: { ideal: width === 640 ? 480 : width === 1280 ? 720 : 1080 },
                }
              : {}),
          },
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        streamRef.current = stream;

        const videoEl = videoRef.current;
        if (videoEl) {
          videoEl.srcObject = stream;
          await videoEl.play();
        }

        const track = stream.getVideoTracks()[0];
        const settings = track?.getSettings() || {};

        setIsActive(true);
        setPermissionState('Concedido');
        setMetrics({
          width: settings.width || videoEl?.videoWidth || 0,
          height: settings.height || videoEl?.videoHeight || 0,
          frameRate: settings.frameRate ? Math.round(settings.frameRate) : 0,
          deviceName: track?.label || 'Webcam',
        });

        framesRef.current = 0;
        lastFramesRef.current = 0;

        if (videoEl && 'requestVideoFrameCallback' in videoEl) {
          const vWithCb = videoEl as HTMLVideoElement & {
            requestVideoFrameCallback: (cb: () => void) => number;
          };
          const countFrames = () => {
            if (!streamRef.current) return;
            framesRef.current += 1;
            vWithCb.requestVideoFrameCallback(countFrames);
          };
          vWithCb.requestVideoFrameCallback(countFrames);
        } else {
          const countRaf = () => {
            if (!streamRef.current) return;
            framesRef.current += 1;
            rafRef.current = window.requestAnimationFrame(countRaf);
          };
          rafRef.current = window.requestAnimationFrame(countRaf);
        }

        fpsTimerRef.current = window.setInterval(() => {
          const fps = framesRef.current - lastFramesRef.current;
          lastFramesRef.current = framesRef.current;
          setLiveFps(fps);
        }, 1000);

        await refreshDevices();
        setMessage('Cámara iniciada correctamente.');
      } catch (err) {
        stopCamera();
        setPermissionState('Denegado / Error');
        const errMsg = err instanceof Error ? err.message : 'Error desconocido';
        setMessage(
          `No se pudo iniciar la cámara: ${errMsg}. Comprueba los permisos del navegador y que la cámara no esté ocupada.`,
        );
      }
    },
    [quality, refreshDevices, selectedDeviceId, stopCamera],
  );

  useEffect(() => {
    refreshDevices();
    const handleDeviceChange = () => {
      refreshDevices();
    };
    navigator.mediaDevices?.addEventListener?.('devicechange', handleDeviceChange);
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', handleDeviceChange);
      stopCamera();
    };
  }, [refreshDevices, stopCamera]);

  const takePhoto = () => {
    const videoEl = videoRef.current;
    if (!streamRef.current || !videoEl || !videoEl.videoWidth) return;

    const canvas = document.createElement('canvas');
    canvas.width = videoEl.videoWidth;
    canvas.height = videoEl.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (mirror) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }

    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL('image/png');
    setPhotoData(url);
    setMessage('Fotografía capturada correctamente.');
  };

  const downloadPhoto = () => {
    if (!photoData) return;
    const a = document.createElement('a');
    a.href = photoData;
    a.download = 'webcam-test.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const ratioLabel =
    metrics && metrics.height > 0 ? (metrics.width / metrics.height).toFixed(2) : '--';
  const resolutionLabel =
    metrics && metrics.width > 0 ? `${metrics.width} × ${metrics.height}` : '--';

  return (
    <div className={`wtest-root ${darkTheme ? 'dark' : ''}`}>
      <div className="wtest-app">
        <header className="wtest-topbar">
          <div className="wtest-brand">
            <div className="wtest-logo">◉</div>
            <div>
              <h1 className="wtest-title">Webcam Test</h1>
              <div className="wtest-subtitle">Centro de diagnóstico de cámara</div>
            </div>
          </div>
          <div>
            <button
              type="button"
              className="wtest-btn"
              onClick={() => setDarkTheme((prev) => !prev)}
            >
              <SunMoon size={14} />
              Tema
            </button>
          </div>
        </header>

        <div className="wtest-layout">
          <main>
            <section className="wtest-card">
              <div className="wtest-section-title">
                <h2>Vista previa en vivo</h2>
                <div className="wtest-status">
                  <span className={`wtest-dot ${isActive ? 'on' : ''}`} />
                  <span>{isActive ? 'Cámara activa' : 'Cámara desconectada'}</span>
                </div>
              </div>

              <div className="wtest-preview">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={mirror ? 'mirror' : ''}
                  style={{ display: isActive ? 'block' : 'none' }}
                />
                {!isActive && (
                  <div className="wtest-placeholder">
                    <div className="flex justify-center mb-3 text-slate-400">
                      <Camera size={44} />
                    </div>
                    <strong className="block text-sm text-slate-200 mb-1">
                      Vista previa de cámara
                    </strong>
                    <p className="text-xs text-slate-400 m-0">
                      Conecta tu webcam para comenzar el diagnóstico.
                    </p>
                  </div>
                )}
                <div className="wtest-overlay">
                  <span>{isActive ? resolutionLabel : 'SIN SEÑAL'}</span>
                  <span>{isActive ? `${liveFps ?? 0} FPS` : '0 FPS'}</span>
                </div>
              </div>

              <div className="wtest-controls">
                <button
                  type="button"
                  className="wtest-btn primary"
                  disabled={isActive}
                  onClick={() => startCamera()}
                >
                  <Play size={13} />
                  Iniciar cámara
                </button>
                <button
                  type="button"
                  className="wtest-btn danger"
                  disabled={!isActive}
                  onClick={stopCamera}
                >
                  <Square size={13} />
                  Detener
                </button>
                <button
                  type="button"
                  className="wtest-btn"
                  disabled={!isActive}
                  onClick={takePhoto}
                >
                  <Camera size={13} />
                  Capturar
                </button>
                <button
                  type="button"
                  className="wtest-btn"
                  disabled={!photoData}
                  onClick={downloadPhoto}
                >
                  <Download size={13} />
                  Descargar
                </button>
              </div>

              <div className="wtest-info-grid">
                <div className="wtest-info">
                  <small>Resolución</small>
                  <strong>{resolutionLabel}</strong>
                </div>
                <div className="wtest-info">
                  <small>Fotogramas</small>
                  <strong>{isActive && liveFps !== null ? `${liveFps} FPS` : '--'}</strong>
                </div>
                <div className="wtest-info">
                  <small>Relación</small>
                  <strong>{ratioLabel}</strong>
                </div>
              </div>

              {photoData && (
                <div className="mt-5">
                  <div className="text-xs font-semibold mb-2 opacity-75">
                    Fotografía capturada
                  </div>
                  <img
                    src={photoData}
                    alt="Fotografía capturada"
                    className="w-full rounded-xl border border-slate-300/40"
                  />
                </div>
              )}
            </section>
          </main>

          <aside className="space-y-4">
            <section className="wtest-card">
              <h2 className="text-sm font-semibold m-0 mb-4">⚙ Configuración</h2>

              <div className="mb-4">
                <label className="block text-xs mb-1.5" style={{ color: 'var(--muted)' }}>
                  Dispositivo de cámara
                </label>
                <select
                  className="wtest-select"
                  value={selectedDeviceId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedDeviceId(nextId);
                    if (isActive) startCamera(nextId, quality);
                  }}
                >
                  {devices.length === 0 ? (
                    <option value="">No se encontraron cámaras</option>
                  ) : (
                    devices.map((cam) => (
                      <option key={cam.deviceId} value={cam.deviceId}>
                        {cam.label}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="mb-4">
                <label className="block text-xs mb-1.5" style={{ color: 'var(--muted)' }}>
                  Resolución preferida
                </label>
                <select
                  className="wtest-select"
                  value={quality}
                  onChange={(e) => {
                    const nextQ = e.target.value as 'default' | '640' | '1280' | '1920';
                    setQuality(nextQ);
                    if (isActive) startCamera(selectedDeviceId, nextQ);
                  }}
                >
                  <option value="default">Automática</option>
                  <option value="640">640 × 480</option>
                  <option value="1280">1280 × 720 HD</option>
                  <option value="1920">1920 × 1080 Full HD</option>
                </select>
              </div>

              <label className="wtest-switch-row cursor-pointer">
                <span>Modo espejo</span>
                <input
                  type="checkbox"
                  checked={mirror}
                  onChange={(e) => setMirror(e.target.checked)}
                />
              </label>

              <div className="wtest-switch-row">
                <span>Vista previa</span>
                <strong>{isActive ? 'Activa' : 'Inactiva'}</strong>
              </div>

              <div className="text-xs mt-4 leading-relaxed" style={{ color: 'var(--muted)' }}>
                {message}
              </div>
            </section>

            <section className="wtest-card">
              <h2 className="text-sm font-semibold m-0 mb-3">ⓘ Información técnica</h2>
              <div className="wtest-detail">
                <span>Dispositivo</span>
                <strong>{metrics?.deviceName || 'No detectado'}</strong>
              </div>
              <div className="wtest-detail">
                <span>Ancho</span>
                <strong>{metrics ? `${metrics.width} px` : '--'}</strong>
              </div>
              <div className="wtest-detail">
                <span>Alto</span>
                <strong>{metrics ? `${metrics.height} px` : '--'}</strong>
              </div>
              <div className="wtest-detail">
                <span>FPS configurados</span>
                <strong>{metrics ? `${metrics.frameRate} FPS` : '--'}</strong>
              </div>
              <div className="wtest-detail" style={{ borderBottom: 'none' }}>
                <span>Permiso</span>
                <strong>{permissionState}</strong>
              </div>

              <button
                type="button"
                className="wtest-btn w-full justify-center mt-3"
                onClick={refreshDevices}
              >
                <RefreshCw size={13} />
                Detectar dispositivos
              </button>
            </section>
          </aside>
        </div>

        <div className="wtest-footer">
          WEBCAM TEST · Windows Fluent Design · Diagnóstico local
        </div>
      </div>
    </div>
  );
};
