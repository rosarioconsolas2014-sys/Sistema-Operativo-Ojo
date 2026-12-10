import {
  Ban,
  CheckCircle2,
  Globe,
  Laptop,
  Search,
  Send,
  ShieldCheck,
  ShieldOff,
  Star,
  Wifi,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatDeviceId, formatRelativeTime } from '../utils/security.js';

const FILTER_TABS = [
  { id: 'all', label: 'En línea' },
  { id: 'lan', label: 'Red local (LAN)' },
  { id: 'favorites', label: 'Favoritos' },
  { id: 'trusted', label: 'Autorizados' },
  { id: 'blocked', label: 'Bloqueados' },
];

export default function DevicesView({
  peers,
  favorites,
  trustedDevices,
  blockedDevices,
  onToggleFavorite,
  onToggleTrusted,
  onToggleBlocked,
  onConnectPeer,
  onSendToPeer,
  connectedPeer,
}) {
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  const onlineMap = useMemo(() => {
    const map = new Map();
    for (const p of peers) {
      map.set(p.deviceId, p);
    }
    return map;
  }, [peers]);

  const favIds = useMemo(() => new Set(favorites.map((f) => f.deviceId)), [favorites]);
  const trustedIds = useMemo(() => new Set(trustedDevices.map((t) => t.deviceId)), [trustedDevices]);
  const blockedIds = useMemo(() => new Set(blockedDevices.map((b) => b.deviceId)), [blockedDevices]);

  const rows = useMemo(() => {
    let list = [];
    if (filter === 'all') {
      list = peers.map((p) => ({ ...p, online: true }));
    } else if (filter === 'lan') {
      list = peers.filter((p) => p.isLan).map((p) => ({ ...p, online: true }));
    } else if (filter === 'favorites') {
      list = favorites.map((fav) => {
        const live = onlineMap.get(fav.deviceId);
        return live ? { ...fav, ...live, online: true } : { ...fav, online: false };
      });
    } else if (filter === 'trusted') {
      list = trustedDevices.map((t) => {
        const live = onlineMap.get(t.deviceId);
        return live ? { ...t, ...live, online: true } : { ...t, online: false };
      });
    } else if (filter === 'blocked') {
      list = blockedDevices.map((b) => ({ ...b, online: false }));
    }

    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (item) =>
        item.deviceId.includes(q.replace(/\s/g, '')) ||
        (item.deviceName || '').toLowerCase().includes(q) ||
        (item.userName || '').toLowerCase().includes(q) ||
        (item.ip || '').includes(q)
    );
  }, [filter, peers, favorites, trustedDevices, blockedDevices, onlineMap, search]);

  const statusLabel = (item) => {
    if (blockedIds.has(item.deviceId)) return 'Bloqueado';
    if (!item.online) return 'Desconectado';
    if (connectedPeer?.deviceId === item.deviceId) return 'Conectado';
    if (item.status === 'busy') return 'Ocupado';
    if (item.status === 'authorized_only') return 'Solo autorizados';
    return 'Disponible';
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#161B22] sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#0D1117]">
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por ID, nombre o IP..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#D92B3A] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0D1117] dark:text-slate-100"
          />
        </div>
      </div>

      {/* Devices Table / List */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-[#161B22]">
        {rows.length === 0 ? (
          <div className="p-12 text-center">
            <Laptop className="mx-auto h-10 w-10 text-slate-400" />
            <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              No hay dispositivos en esta vista
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {filter === 'lan'
                ? 'No se detectaron otros equipos activos en tu misma subred LAN.'
                : filter === 'favorites'
                  ? 'Marca un equipo con la estrella para guardarlo como favorito.'
                  : 'Cuando otro equipo abra FileDesk aparecerá automáticamente aquí.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-[#0D1117]/60 dark:text-slate-400">
                  <th className="px-4 py-3">Equipo / Usuario</th>
                  <th className="px-4 py-3">ID de 9 dígitos</th>
                  <th className="px-4 py-3">Red / IP</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Última conexión</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {rows.map((item) => {
                  const isFav = favIds.has(item.deviceId);
                  const isTrusted = trustedIds.has(item.deviceId);
                  const isBlocked = blockedIds.has(item.deviceId);
                  const stateText = statusLabel(item);

                  return (
                    <tr
                      key={item.deviceId}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onToggleFavorite(item)}
                            title={isFav ? 'Quitar de favoritos' : 'Guardar en favoritos'}
                            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-amber-500 dark:hover:bg-slate-800"
                          >
                            <Star
                              className={`h-4 w-4 ${
                                isFav ? 'fill-amber-400 text-amber-500' : ''
                              }`}
                            />
                          </button>
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 dark:text-slate-100">
                              {item.deviceName}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {item.userName || 'Usuario'} · {item.os || 'Escritorio'}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 font-mono text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {formatDeviceId(item.deviceId)}
                      </td>

                      <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          {item.isLan ? (
                            <Wifi className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Globe className="h-3.5 w-3.5 text-slate-400" />
                          )}
                          <span className="font-mono tabular-nums">{item.ip || '—'}</span>
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 font-medium ${
                            isBlocked
                              ? 'text-rose-700 dark:text-rose-400'
                              : item.online
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{stateText}</span>
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatRelativeTime(item.lastConnected || item.lastSeen)}
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          {!isBlocked && item.online && (
                            <>
                              <button
                                type="button"
                                onClick={() => onSendToPeer(item)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D92B3A] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#C0202E]"
                              >
                                <Send className="h-3.5 w-3.5" />
                                <span>Enviar archivos</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onConnectPeer({
                                    targetQuery: item.deviceId,
                                    pairingCode: '',
                                    connectionMode: item.isLan ? 'lan' : 'internet',
                                  })
                                }
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                              >
                                Conectar
                              </button>
                            </>
                          )}

                          {!isBlocked && (
                            <button
                              type="button"
                              onClick={() => onToggleTrusted(item)}
                              title={
                                isTrusted
                                  ? 'Quitar de dispositivos autorizados'
                                  : 'Agregar a dispositivos autorizados'
                              }
                              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                                isTrusted
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                            >
                              {isTrusted ? (
                                <span className="inline-flex items-center gap-1">
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                  Autorizado
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1">
                                  <ShieldOff className="h-3.5 w-3.5" />
                                  Autorizar
                                </span>
                              )}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onToggleBlocked(item)}
                            title={isBlocked ? 'Desbloquear dispositivo' : 'Bloquear dispositivo'}
                            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                              isBlocked
                                ? 'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                                : 'border-slate-200 bg-white text-rose-600 hover:bg-rose-50 dark:border-slate-700 dark:bg-slate-800 dark:text-rose-400 dark:hover:bg-rose-950/30'
                            }`}
                          >
                            <span className="inline-flex items-center gap-1">
                              <Ban className="h-3.5 w-3.5" />
                              {isBlocked ? 'Desbloquear' : 'Bloquear'}
                            </span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
