import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Download,
  Gauge,
  Globe,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';

const DOWNLOAD_BYTES = 10 * 1024 * 1024;
const UPLOAD_BYTES = 2 * 1024 * 1024;

interface NetworkInfoItem {
  label: string;
  value: string | number;
}

interface IpWhoData {
  success?: boolean;
  message?: string;
  ip?: string;
  type?: string;
  country?: string;
  city?: string;
  security?: {
    proxy?: boolean;
    vpn?: boolean;
    tor?: boolean;
    hosting?: boolean;
  };
  connection?: {
    isp?: string;
    org?: string;
    asn?: number | string;
  };
}

interface ProxyState {
  status: 'idle' | 'loading' | 'success' | 'error';
  data: IpWhoData | null;
  error: string;
}

interface SpeedState {
  status: 'idle' | 'loading' | 'success' | 'error';
  download: string;
  upload: string;
  ping: string | number;
  message: string;
}

const readNetworkInfo = (): NetworkInfoItem[] => {
  const nav = navigator as Navigator & {
    connection?: {
      type?: string;
      effectiveType?: string;
      downlink?: number;
      rtt?: number;
      saveData?: boolean;
    };
    mozConnection?: {
      type?: string;
      effectiveType?: string;
      downlink?: number;
      rtt?: number;
      saveData?: boolean;
    };
    webkitConnection?: {
      type?: string;
      effectiveType?: string;
      downlink?: number;
      rtt?: number;
      saveData?: boolean;
    };
  };
  const connection = nav.connection || nav.mozConnection || nav.webkitConnection;

  return [
    { label: 'Estado', value: navigator.onLine ? 'Conectado' : 'Sin conexión' },
    { label: 'Tipo de conexión', value: connection?.type || 'No informado por el navegador' },
    { label: 'Tipo efectivo', value: connection?.effectiveType || 'No disponible' },
    {
      label: 'Velocidad estimada',
      value: connection?.downlink ? `${connection.downlink} Mbps` : 'No disponible',
    },
    {
      label: 'Latencia estimada',
      value: connection?.rtt ? `${connection.rtt} ms` : 'No disponible',
    },
    {
      label: 'Ahorro de datos',
      value: connection?.saveData ? 'Activado' : 'Desactivado / no informado',
    },
    {
      label: 'Núcleos lógicos',
      value: navigator.hardwareConcurrency || 'No informado',
    },
    { label: 'Idioma', value: navigator.language || 'No disponible' },
  ];
};

const describeIndicator = (value: boolean | undefined) => {
  if (value === true) return 'Indicio detectado';
  if (value === false) return 'No detectado';
  return 'Sin información';
};

const formatError = (error: unknown) =>
  error instanceof Error ? error.message : 'Ocurrió un error inesperado.';

export const TestRedApp: React.FC = () => {
  const [networkInfo, setNetworkInfo] = useState<NetworkInfoItem[]>([]);
  const [proxyState, setProxyState] = useState<ProxyState>({
    status: 'idle',
    data: null,
    error: '',
  });
  const [speedState, setSpeedState] = useState<SpeedState>({
    status: 'idle',
    download: '--',
    upload: '--',
    ping: '--',
    message: 'Esperando prueba',
  });
  const activeRequests = useRef<Set<AbortController>>(new Set());

  useEffect(() => {
    const updateNetworkInfo = () => setNetworkInfo(readNetworkInfo());
    updateNetworkInfo();
    window.addEventListener('online', updateNetworkInfo);
    window.addEventListener('offline', updateNetworkInfo);

    return () => {
      window.removeEventListener('online', updateNetworkInfo);
      window.removeEventListener('offline', updateNetworkInfo);
      activeRequests.current.forEach((controller) => controller.abort());
    };
  }, []);

  const createRequestController = () => {
    const controller = new AbortController();
    activeRequests.current.add(controller);
    return controller;
  };

  const finishRequest = (controller: AbortController) => {
    activeRequests.current.delete(controller);
  };

  const checkProxy = async () => {
    const controller = createRequestController();
    setProxyState({ status: 'loading', data: null, error: '' });

    try {
      const response = await fetch('https://ipwho.is/', {
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!response.ok) throw new Error('El proveedor de IP no respondió correctamente.');

      const data: IpWhoData = await response.json();
      if (!data.success) {
        throw new Error(data.message || 'No se pudo consultar el proveedor de IP.');
      }

      setProxyState({ status: 'success', data, error: '' });
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) {
        setProxyState({ status: 'error', data: null, error: formatError(error) });
      }
    } finally {
      finishRequest(controller);
    }
  };

  const runInternetTest = async () => {
    const controller = createRequestController();
    setSpeedState({
      status: 'loading',
      download: '--',
      upload: '--',
      ping: '--',
      message: 'Midiendo conexión...',
    });

    try {
      const pingTimes: number[] = [];
      for (let index = 0; index < 5; index += 1) {
        const start = performance.now();
        const response = await fetch(
          `https://speed.cloudflare.com/__down?bytes=0&t=${Date.now()}-${index}`,
          { cache: 'no-store', signal: controller.signal },
        );
        if (!response.ok) throw new Error('Una solicitud de latencia no respondió.');
        pingTimes.push(performance.now() - start);
      }

      const ping = Math.round(pingTimes.reduce((sum, value) => sum + value, 0) / pingTimes.length);
      setSpeedState((current) => ({ ...current, ping }));

      const downloadStart = performance.now();
      const downloadResponse = await fetch(
        `https://speed.cloudflare.com/__down?bytes=${DOWNLOAD_BYTES}`,
        { cache: 'no-store', signal: controller.signal },
      );
      if (!downloadResponse.ok) throw new Error('Falló la prueba de descarga.');

      const downloadBlob = await downloadResponse.blob();
      const downloadSeconds = (performance.now() - downloadStart) / 1000;
      const download = ((downloadBlob.size * 8) / downloadSeconds / 1_000_000).toFixed(2);
      setSpeedState((current) => ({ ...current, download }));

      const uploadData = new Blob([new Uint8Array(UPLOAD_BYTES)]);
      const uploadStart = performance.now();
      const uploadResponse = await fetch('https://speed.cloudflare.com/__up', {
        method: 'POST',
        body: uploadData,
        signal: controller.signal,
      });
      if (!uploadResponse.ok) throw new Error('La prueba de subida fue rechazada.');

      const uploadSeconds = (performance.now() - uploadStart) / 1000;
      const upload = ((uploadData.size * 8) / uploadSeconds / 1_000_000).toFixed(2);
      setSpeedState((current) => ({
        ...current,
        upload,
        status: 'success',
        message: 'Prueba finalizada. Resultados estimados.',
      }));
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) {
        setSpeedState((current) => ({
          ...current,
          status: 'error',
          message: `Prueba parcial: ${formatError(error)}. Puede existir un bloqueo CORS, del navegador o de la red.`,
        }));
      }
    } finally {
      finishRequest(controller);
    }
  };

  const security = proxyState.data?.security || {};
  const connection = proxyState.data?.connection || {};
  const securityIndicators = [
    { label: 'Proxy', value: security.proxy },
    { label: 'VPN', value: security.vpn },
    { label: 'Tor', value: security.tor },
    { label: 'Hosting / centro de datos', value: security.hosting },
  ];
  const ipDetails = [
    { label: 'IP pública', value: proxyState.data?.ip },
    { label: 'Tipo', value: proxyState.data?.type },
    { label: 'Proveedor', value: connection.isp },
    { label: 'Organización', value: connection.org },
    { label: 'ASN', value: connection.asn },
    { label: 'País', value: proxyState.data?.country },
    { label: 'Ciudad', value: proxyState.data?.city },
  ];

  return (
    <div className="network-diagnostics-app h-full min-h-0 overflow-auto bg-[#f4f7fb] px-4 py-5 text-slate-800 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-lg shadow-blue-900/15">
              <Activity size={25} strokeWidth={2.2} />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">
                Conectividad
              </p>
              <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                Test Red
              </h1>
              <p className="mt-0.5 text-sm text-slate-500">
                Diagnóstico de Internet, seguridad y rendimiento.
              </p>
            </div>
          </div>
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${
              navigator.onLine
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {navigator.onLine ? <Wifi size={14} /> : <WifiOff size={14} />}
            {navigator.onLine ? 'En línea' : 'Sin conexión'}
          </div>
        </header>

        <main
          className="grid gap-4"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))' }}
        >
          <section className="flex min-w-0 flex-col rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm shadow-slate-900/5">
            <div className="mb-4 flex items-start gap-3">
              <div className="rounded-xl bg-violet-50 p-2.5 text-violet-700">
                <ShieldCheck size={19} />
              </div>
              <div>
                <h2 className="font-semibold text-slate-900">Proxy, VPN y seguridad</h2>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Consulta indicadores asociados a la conexión pública.
                </p>
              </div>
            </div>

            <div
              className="mb-4 rounded-xl bg-slate-50 px-3.5 py-3 text-sm text-slate-600"
              aria-live="polite"
            >
              {proxyState.status === 'loading' ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 size={15} className="animate-spin text-blue-600" />
                  Analizando conexión...
                </span>
              ) : proxyState.status === 'success' ? (
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 size={15} className="text-emerald-600" />
                  Análisis completado. Los resultados son orientativos.
                </span>
              ) : proxyState.status === 'error' ? (
                <span className="inline-flex items-center gap-2 text-rose-700">
                  <CircleAlert size={15} />
                  {proxyState.error}
                </span>
              ) : (
                'Pendiente de análisis'
              )}
            </div>

            {proxyState.data && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  {securityIndicators.map((item) => (
                    <div
                      className="rounded-xl border border-slate-100 bg-white px-3 py-2.5"
                      key={item.label}
                    >
                      <p className="text-[11px] text-slate-500">{item.label}</p>
                      <p
                        className={`mt-1 text-xs font-semibold ${
                          item.value === true ? 'text-amber-700' : 'text-slate-700'
                        }`}
                      >
                        {describeIndicator(item.value)}
                      </p>
                    </div>
                  ))}
                </div>
                <dl className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
                  {ipDetails.map((item) => (
                    <div className="min-w-0" key={item.label}>
                      <dt className="text-[11px] text-slate-500">{item.label}</dt>
                      <dd className="break-words text-xs font-medium text-slate-800">
                        {item.value || 'No disponible'}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            <div className="mt-auto pt-5">
              <p className="mb-3 text-[11px] leading-4 text-slate-500">
                Al iniciar el análisis, tu IP pública se consulta en ipwho.is para obtener estos
                indicadores.
              </p>
              <button
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-700/15 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 active:scale-[0.99] disabled:cursor-wait disabled:opacity-60"
                disabled={proxyState.status === 'loading'}
                onClick={checkProxy}
                type="button"
              >
                {proxyState.status === 'loading' ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <ShieldCheck size={16} />
                )}
                Analizar conexión
              </button>
            </div>
          </section>

          <section className="flex min-w-0 flex-col rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm shadow-slate-900/5">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="rounded-xl bg-sky-50 p-2.5 text-sky-700">
                  <Globe size={19} />
                </div>
                <div>
                  <h2 className="font-semibold text-slate-900">Información de red</h2>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    Datos informados localmente por el navegador.
                  </p>
                </div>
              </div>
              <button
                aria-label="Actualizar información de red"
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                onClick={() => setNetworkInfo(readNetworkInfo())}
                title="Actualizar información"
                type="button"
              >
                <RefreshCw size={16} />
              </button>
            </div>

            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {networkInfo.map((item) => (
                <div className="rounded-xl bg-slate-50 px-3 py-2.5" key={item.label}>
                  <dt className="text-[11px] text-slate-500">{item.label}</dt>
                  <dd className="mt-1 break-words text-xs font-semibold text-slate-800">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="flex min-w-0 flex-col rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm shadow-slate-900/5">
            <div className="mb-4 flex items-start gap-3">
              <div className="rounded-xl bg-cyan-50 p-2.5 text-cyan-700">
                <Gauge size={19} />
              </div>
              <div>
                <h2 className="font-semibold text-slate-900">Test de velocidad</h2>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Mide latencia y velocidades aproximadas de descarga y subida.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'Descarga', value: speedState.download, unit: 'Mbps', Icon: Download },
                { label: 'Subida', value: speedState.upload, unit: 'Mbps', Icon: Upload },
                { label: 'Latencia', value: speedState.ping, unit: 'ms', Icon: Clock3 },
              ].map(({ label, value, unit, Icon }) => (
                <div
                  className="min-w-0 rounded-xl border border-slate-100 bg-slate-50 px-2 py-3 text-center"
                  key={label}
                >
                  <Icon className="mx-auto mb-2 text-slate-400" size={15} />
                  <p className="truncate text-base font-semibold tabular-nums text-slate-900">
                    {value}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-500">{unit}</p>
                  <p className="mt-1 truncate text-[10px] text-slate-500">{label}</p>
                </div>
              ))}
            </div>

            <p
              aria-live="polite"
              className={`mt-3 min-h-10 rounded-xl px-3 py-2.5 text-xs leading-5 ${
                speedState.status === 'error'
                  ? 'bg-amber-50 text-amber-800'
                  : 'bg-slate-50 text-slate-600'
              }`}
            >
              {speedState.status === 'loading' && (
                <Loader2 size={14} className="mr-1.5 inline animate-spin" />
              )}
              {speedState.message}
            </p>

            <div className="mt-auto pt-4">
              <p className="mb-3 text-[11px] leading-4 text-slate-500">
                Usa Cloudflare y transfiere hasta 10 MB de descarga y 2 MB de subida.
              </p>
              <button
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 focus-visible:ring-offset-2 active:scale-[0.99] disabled:cursor-wait disabled:opacity-60"
                disabled={speedState.status === 'loading'}
                onClick={runInternetTest}
                type="button"
              >
                {speedState.status === 'loading' ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Activity size={16} />
                )}
                Iniciar test de Internet
              </button>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
};
