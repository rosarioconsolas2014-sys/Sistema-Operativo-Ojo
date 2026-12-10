import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Pause,
  Play,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  formatBytes,
  formatDateTime,
  formatDeviceId,
  formatEta,
  formatSpeed,
} from '../utils/security.js';

const STATUS_TABS = [
  { id: 'active', label: 'Activas' },
  { id: 'completed', label: 'Completadas' },
  { id: 'cancelled', label: 'Canceladas / Interrumpidas' },
];

const DIRECTION_FILTERS = [
  { id: 'all', label: 'Todas' },
  { id: 'sent', label: 'Enviados' },
  { id: 'received', label: 'Recibidos' },
];

export default function TransfersView({
  transfers,
  onPauseTransfer,
  onResumeTransfer,
  onCancelTransfer,
}) {
  const [statusTab, setStatusTab] = useState('active');
  const [directionFilter, setDirectionFilter] = useState('all');

  const filtered = useMemo(() => {
    return transfers.filter((tr) => {
      if (directionFilter !== 'all' && tr.direction !== directionFilter) return false;

      if (statusTab === 'active') {
        return ['waiting_accept', 'connecting', 'transferring', 'paused'].includes(tr.status);
      }
      if (statusTab === 'completed') {
        return tr.status === 'completed';
      }
      return ['cancelled', 'rejected', 'interrupted', 'error'].includes(tr.status);
    });
  }, [transfers, statusTab, directionFilter]);

  const statusText = (status) => {
    switch (status) {
      case 'waiting_accept':
        return 'Esperando aceptación';
      case 'connecting':
        return 'Estableciendo canal P2P';
      case 'transferring':
        return 'Transfiriendo';
      case 'paused':
        return 'Pausada';
      case 'completed':
        return 'Completada';
      case 'cancelled':
        return 'Cancelada';
      case 'rejected':
        return 'Rechazada';
      case 'interrupted':
        return 'Interrumpida (reanudable)';
      case 'error':
        return 'Error de conexión';
      default:
        return status;
    }
  };

  const transportLabel = (mode) => {
    if (mode === 'webrtc') return 'WebRTC P2P (DTLS)';
    if (mode === 'lan') return 'LAN Directo';
    if (mode === 'relay') return 'Servidor Relay';
    return 'Negociando canal';
  };

  return (
    <div className="space-y-5">
      {/* Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#161B22]">
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#0D1117]">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusTab(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                statusTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#0D1117]">
          {DIRECTION_FILTERS.map((dir) => (
            <button
              key={dir.id}
              type="button"
              onClick={() => setDirectionFilter(dir.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                directionFilter === dir.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {dir.label}
            </button>
          ))}
        </div>
      </div>

      {/* Transfers List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-12 text-center shadow-xs dark:border-slate-800 dark:bg-[#161B22]">
          <ArrowLeftRight className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            No hay transferencias en esta categoría
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Aquí verás el progreso en tiempo real, velocidad MB/s, tiempo restante y controles de pausa o reanudación.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((tr) => {
            const isActive = ['waiting_accept', 'connecting', 'transferring', 'paused'].includes(
              tr.status
            );
            const canResume =
              (tr.status === 'paused' || tr.status === 'interrupted') &&
              tr.direction === 'sent' &&
              tr.resumable;

            return (
              <div
                key={tr.transferId}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#161B22]"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        tr.direction === 'sent'
                          ? 'bg-rose-50 text-[#D92B3A] dark:bg-rose-950/40 dark:text-rose-400'
                          : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                      }`}
                    >
                      {tr.direction === 'sent' ? (
                        <ArrowUpRight className="h-5 w-5" />
                      ) : (
                        <ArrowDownLeft className="h-5 w-5" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{tr.direction === 'sent' ? 'Enviado a' : 'Recibido de'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{transportLabel(tr.transportMode)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDateTime(tr.startedAt)}</span>
                      </div>

                      <h4 className="mt-0.5 font-display text-base font-bold text-slate-900 dark:text-slate-50 truncate">
                        {tr.peerName}{' '}
                        <span className="font-mono text-xs font-normal tabular-nums text-slate-500">
                          ({formatDeviceId(tr.peerId)})
                        </span>
                      </h4>

                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                        {tr.fileCount} {tr.fileCount === 1 ? 'archivo' : 'archivos'} ·{' '}
                        <span className="font-mono tabular-nums">
                          {formatBytes(tr.transferredBytes || 0)} / {formatBytes(tr.totalSize)}
                        </span>
                        {tr.currentFileName ? ` · ${tr.currentFileName}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <div className="text-right">
                      <p
                        className={`text-xs font-semibold ${
                          tr.status === 'completed'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : ['cancelled', 'rejected', 'error'].includes(tr.status)
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {statusText(tr.status)}
                      </p>
                      {tr.status === 'transferring' && (
                        <p className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {formatSpeed(tr.speedBps)} · ETA {formatEta(tr.etaSeconds)}
                        </p>
                      )}
                    </div>

                    {tr.status === 'transferring' && tr.direction === 'sent' && (
                      <button
                        type="button"
                        onClick={() => onPauseTransfer(tr)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <Pause className="h-3.5 w-3.5" />
                        <span>Pausar</span>
                      </button>
                    )}

                    {canResume && (
                      <button
                        type="button"
                        onClick={() => onResumeTransfer(tr)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#D92B3A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#C0202E]"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>Reanudar</span>
                      </button>
                    )}

                    {isActive && (
                      <button
                        type="button"
                        onClick={() => onCancelTransfer(tr)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:bg-slate-800 dark:text-rose-400"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Cancelar</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-4 flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-150 ${
                        tr.status === 'completed'
                          ? 'bg-emerald-600'
                          : ['cancelled', 'rejected', 'error'].includes(tr.status)
                            ? 'bg-rose-500'
                            : 'bg-[#D92B3A]'
                      }`}
                      style={{ width: `${Math.min(100, tr.progress || 0)}%` }}
                    />
                  </div>
                  <span className="w-12 text-right font-mono text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                    {Math.round(tr.progress || 0)}%
                  </span>
                </div>

                {tr.error && (
                  <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{tr.error}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
