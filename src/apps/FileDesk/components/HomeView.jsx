import {
  ArrowRight,
  Check,
  Copy,
  Globe,
  KeyRound,
  Laptop,
  Link2,
  RefreshCw,
  Send,
  ShieldCheck,
  Star,
  Unplug,
  Wifi,
} from 'lucide-react';
import { useState } from 'react';
import { formatDeviceId } from '../utils/security.js';

const STATUS_OPTIONS = [
  { value: 'available', label: 'Disponible' },
  { value: 'busy', label: 'Ocupado' },
  { value: 'authorized_only', label: 'Solo autorizados' },
];

export default function HomeView({
  identity,
  localIp,
  pairingCode,
  pairingSecondsLeft,
  onRegeneratePairingCode,
  onChangeStatus,
  settings,
  onConnectPeer,
  onDisconnectPeer,
  connectedPeer,
  connectionFeedback,
  peers,
  favorites,
  onGoToSend,
  onGoToDevices,
}) {
  const [targetInput, setTargetInput] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [connectionMode, setConnectionMode] = useState('auto');
  const [copiedId, setCopiedId] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(identity.deviceId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(pairingCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleTargetChange = (e) => {
    const raw = e.target.value;
    // Auto-space 9-digit numeric input when typing digits only
    if (/^[\d\s]*$/.test(raw)) {
      const digits = raw.replace(/\D/g, '').slice(0, 9);
      const formatted = digits.replace(/(\d{3})(?=\d)/g, '$1 ');
      setTargetInput(formatted);
    } else {
      setTargetInput(raw);
    }
  };

  const handleSubmitConnect = async (e) => {
    e.preventDefault();
    if (!targetInput.trim() || isConnecting) return;
    setIsConnecting(true);
    try {
      await onConnectPeer({
        targetQuery: targetInput.trim(),
        pairingCode: codeInput.trim(),
        connectionMode,
      });
    } finally {
      setIsConnecting(false);
    }
  };

  const lanPeers = peers.filter((p) => p.isLan);
  const favoriteSet = new Set(favorites.map((f) => f.deviceId));
  const quickPeers = peers.slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Main Hero Grid: Left Own ID, Right Connect to Peer */}
      <div className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-12">
        {/* Left Card: This Device Identity */}
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-[#161B22] xl:col-span-5">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Este dispositivo
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-slate-50">
                  {identity.deviceName}
                </h2>
              </div>

              <select
                value={identity.status}
                onChange={(e) => onChangeStatus(e.target.value)}
                aria-label="Estado de disponibilidad"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-[#D92B3A] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* AnyDesk-style Prominent 9-digit Address */}
            <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50/90 p-4 dark:border-slate-800 dark:bg-[#0D1117]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Tu dirección FileDesk
                </span>
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-50 whitespace-nowrap"
                >
                  {copiedId ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copiar ID</span>
                    </>
                  )}
                </button>
              </div>
              <p className="mt-2 font-mono text-3xl font-bold tracking-wider tabular-nums text-[#D92B3A] dark:text-rose-400 sm:text-4xl">
                {formatDeviceId(identity.deviceId)}
              </p>
            </div>

            {/* Device Metadata Table (Unboxed clean rows) */}
            <dl className="mt-5 divide-y divide-slate-100 text-sm dark:divide-slate-800/80">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Usuario</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  {identity.userName}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Sistema operativo</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">{identity.os}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Dirección IP</dt>
                <dd className="font-mono text-xs font-medium tabular-nums text-slate-800 dark:text-slate-200">
                  {localIp}
                </dd>
              </div>
            </dl>
          </div>

          {/* Temporary Pairing Code */}
          <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-slate-400" />
                <div>
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                    Código de vinculación temporal
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {settings.requirePairingCode
                      ? `Renovación en ${pairingSecondsLeft}s`
                      : 'Opcional (desactivado en seguridad)'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-sm font-semibold tabular-nums text-slate-900 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  title="Copiar código temporal"
                >
                  {copiedCode ? 'Copiado' : pairingCode}
                </button>
                <button
                  type="button"
                  onClick={onRegeneratePairingCode}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
                  title="Generar nuevo código"
                  aria-label="Generar nuevo código temporal"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Right Card: Connect to Another Device */}
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-[#161B22] xl:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-50">
                  Conectar con otro dispositivo
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Introduce el ID de 9 dígitos o la IP local del equipo destinatario para iniciar una sesión segura de archivos.
                </p>
              </div>
            </div>

            {connectedPeer ? (
              <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 dark:border-emerald-900/70 dark:bg-emerald-950/25">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white">
                      <ShieldCheck className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                        Conexión autorizada · {connectedPeer.isLan ? 'Red LAN' : 'Internet P2P / Relay'}
                      </p>
                      <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
                        {connectedPeer.deviceName}
                      </h3>
                      <p className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                        {formatDeviceId(connectedPeer.deviceId)} · {connectedPeer.ip} · {connectedPeer.os}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={onGoToSend}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#D92B3A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#C0202E] whitespace-nowrap"
                    >
                      <Send className="h-4 w-4" />
                      <span>Enviar archivos</span>
                    </button>
                    <button
                      type="button"
                      onClick={onDisconnectPeer}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                    >
                      <Unplug className="h-4 w-4" />
                      <span>Desconectar</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitConnect} className="mt-6 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="target-device-input"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                    >
                      ID del equipo o dirección IP
                    </label>
                    <input
                      id="target-device-input"
                      type="text"
                      value={targetInput}
                      onChange={handleTargetChange}
                      placeholder="Ej: 482 917 305 o 192.168.1.40"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 font-mono text-base font-medium text-slate-900 placeholder:font-sans placeholder:text-sm placeholder:text-slate-400 focus:border-[#D92B3A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D92B3A]/20 dark:border-slate-700 dark:bg-[#0D1117] dark:text-slate-50 dark:focus:bg-[#0D1117]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="pairing-code-input"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                    >
                      Código temporal (si aplica)
                    </label>
                    <input
                      id="pairing-code-input"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="6 dígitos"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 font-mono text-base font-medium tabular-nums text-slate-900 placeholder:font-sans placeholder:text-sm placeholder:text-slate-400 focus:border-[#D92B3A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D92B3A]/20 dark:border-slate-700 dark:bg-[#0D1117] dark:text-slate-50 dark:focus:bg-[#0D1117]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  {/* Connection Mode Segmented Buttons */}
                  <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-[#0D1117]">
                    {[
                      { id: 'auto', label: 'Automático', icon: Link2 },
                      { id: 'lan', label: 'Modo LAN', icon: Wifi },
                      { id: 'internet', label: 'Internet P2P', icon: Globe },
                    ].map((mode) => {
                      const ModeIcon = mode.icon;
                      const active = connectionMode === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setConnectionMode(mode.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                          }`}
                        >
                          <ModeIcon className="h-3.5 w-3.5" />
                          <span>{mode.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="submit"
                    disabled={!targetInput.trim() || isConnecting}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#D92B3A] px-6 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#C0202E] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                  >
                    <span>{isConnecting ? 'Solicitando...' : 'Conectar para transferir'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </form>
            )}

            {connectionFeedback && (
              <div
                className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
                  connectionFeedback.type === 'error'
                    ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-200'
                }`}
              >
                {connectionFeedback.message}
              </div>
            )}
          </div>

          {/* Real-time Network Discovery Strip */}
          <div className="mt-6 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                Equipos detectados en red LAN: <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">{lanPeers.length}</strong>
                <span className="mx-2" aria-hidden="true">·</span>
                En línea totales: <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">{peers.length}</strong>
              </span>
              <span>Solo transferencia de archivos · Sin acceso remoto</span>
            </div>
          </div>
        </section>
      </div>

      {/* Quick Connect Grid for Live Online / LAN Peers */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-[#161B22]">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
              Equipos disponibles ahora
            </h3>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Computadoras activas en tu red local o mediante el servidor de señalización.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToDevices}
            className="text-sm font-medium text-[#D92B3A] hover:underline dark:text-rose-400 whitespace-nowrap"
          >
            Ver todos los dispositivos
          </button>
        </div>

        {quickPeers.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center dark:border-slate-800 dark:bg-[#0D1117]/60">
            <Laptop className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2.5 text-sm font-medium text-slate-800 dark:text-slate-200">
              Aún no hay otros equipos conectados en este momento
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Abre FileDesk en otra computadora (o en otra pestaña/navegador para probar) y comparte tu ID de 9 dígitos para conectar al instante.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {quickPeers.map((peer) => {
              const isFav = favoriteSet.has(peer.deviceId);
              return (
                <div
                  key={peer.deviceId}
                  className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-[#0D1117]/70 dark:hover:border-slate-700"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        {peer.isLan ? 'LAN local' : 'Internet'}
                      </span>
                      {isFav && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />}
                    </div>
                    <h4 className="mt-1.5 truncate font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                      {peer.deviceName}
                    </h4>
                    <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                      {formatDeviceId(peer.deviceId)}
                    </p>
                    <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                      {peer.userName} · {peer.ip}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setTargetInput(formatDeviceId(peer.deviceId));
                      onConnectPeer({
                        targetQuery: peer.deviceId,
                        pairingCode: codeInput.trim(),
                        connectionMode: peer.isLan ? 'lan' : 'internet',
                      });
                    }}
                    className="mt-4 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                  >
                    Conectar
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
