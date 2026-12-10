import {
  ArrowDownToLine,
  Ban,
  Check,
  File as FileIcon,
  FolderOpen,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  formatBytes,
  formatDateTime,
  formatDeviceId,
  formatEta,
  formatSpeed,
} from '../utils/security.js';

export default function ReceiveView({
  directoryHandle,
  directoryLabel,
  supportsDirectoryPicker,
  onPickDirectory,
  incomingRequests,
  activeIncomingTransfers,
  onAcceptTransfer,
  onRejectTransfer,
  onBlockSender,
  onCancelTransfer,
}) {
  return (
    <div className="space-y-6">
      {/* Destination Folder Configuration Card */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-[#161B22] sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <FolderOpen className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
              Carpeta de destino para archivos recibidos
            </h2>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
              Destino actual:{' '}
              <strong className="font-medium text-slate-900 dark:text-slate-100">
                {directoryHandle ? directoryLabel : 'Descargas estándar del navegador'}
              </strong>
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Protección contra sobrescritura activa · Ningún archivo recibido se ejecuta automáticamente.
            </p>
          </div>
        </div>

        <div className="shrink-0">
          {supportsDirectoryPicker ? (
            <button
              type="button"
              onClick={onPickDirectory}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <FolderOpen className="h-4 w-4 text-[#D92B3A]" />
              <span>Cambiar carpeta de destino</span>
            </button>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              El navegador usará tu carpeta de Descargas
            </span>
          )}
        </div>
      </section>

      {/* Pending Incoming Transfer Requests */}
      <section className="space-y-4">
        <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
          Solicitudes entrantes pendientes ({incomingRequests.length})
        </h3>

        {incomingRequests.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-10 text-center shadow-xs dark:border-slate-800 dark:bg-[#161B22]">
            <ArrowDownToLine className="mx-auto h-9 w-9 text-slate-400" />
            <p className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              No hay envíos pendientes de aprobación
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Cuando otro equipo intente enviarte archivos, aparecerá aquí una solicitud con el detalle completo antes de iniciar la descarga.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {incomingRequests.map((req) => (
              <div
                key={req.transferId}
                className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-[#161B22]"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        req.isTrusted
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                          : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                      }`}
                    >
                      {req.isTrusted ? (
                        <ShieldCheck className="h-5 w-5" />
                      ) : (
                        <ShieldAlert className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{req.isTrusted ? 'Equipo autorizado' : 'Requiere tu autorización'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDateTime(req.timestamp)}</span>
                      </div>
                      <h4 className="mt-0.5 font-display text-lg font-bold text-slate-900 dark:text-slate-50">
                        {req.from.deviceName} quiere enviarte {req.filesMeta.length}{' '}
                        {req.filesMeta.length === 1 ? 'archivo' : 'archivos'}
                      </h4>
                      <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                        ID {formatDeviceId(req.from.deviceId)} · IP {req.from.ip} · {req.from.os} · Tamaño total{' '}
                        {formatBytes(req.totalSize)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onAcceptTransfer(req, false)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#D92B3A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#C0202E] whitespace-nowrap"
                    >
                      <Check className="h-4 w-4" />
                      <span>Aceptar</span>
                    </button>

                    {!req.isTrusted && (
                      <button
                        type="button"
                        onClick={() => onAcceptTransfer(req, true)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 whitespace-nowrap"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        <span>Aceptar y confiar</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onRejectTransfer(req)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
                    >
                      <X className="h-4 w-4" />
                      <span>Rechazar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onBlockSender(req)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:border-rose-900/60 dark:bg-slate-800 dark:text-rose-400 whitespace-nowrap"
                    >
                      <Ban className="h-4 w-4" />
                      <span>Bloquear</span>
                    </button>
                  </div>
                </div>

                {/* File Preview List */}
                <div className="mt-4 max-h-48 overflow-y-auto rounded-xl border border-slate-200/80 bg-slate-50/70 divide-y divide-slate-200/60 dark:border-slate-800 dark:bg-[#0D1117]/60 dark:divide-slate-800">
                  {req.filesMeta.map((f, i) => (
                    <div key={i} className="flex items-center justify-between gap-4 px-4 py-2 text-xs">
                      <span className="flex items-center gap-2 truncate text-slate-800 dark:text-slate-200">
                        <FileIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{f.relativePath || f.name}</span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {formatBytes(f.size)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active Downloads Progress */}
      {activeIncomingTransfers.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
            Descargas en curso ({activeIncomingTransfers.length})
          </h3>
          <div className="space-y-3">
            {activeIncomingTransfers.map((tr) => (
              <div
                key={tr.transferId}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#161B22]"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Recibiendo desde {tr.peerName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {tr.currentFileName || 'Preparando flujo de datos'} ·{' '}
                      <span className="font-mono tabular-nums">
                        {formatBytes(tr.transferredBytes)} / {formatBytes(tr.totalSize)}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                      {formatSpeed(tr.speedBps)} · ETA {formatEta(tr.etaSeconds)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCancelTransfer(tr)}
                      className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-[#D92B3A] transition-all duration-150"
                    style={{ width: `${Math.min(100, tr.progress || 0)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
