import { ArrowDownToLine, Ban, Check, ShieldCheck, X } from 'lucide-react';
import { formatBytes, formatDeviceId } from '../utils/security.js';

export default function IncomingAlertModal({
  incomingConnection,
  incomingTransferAlert,
  onAcceptConnection,
  onRejectConnection,
  onBlockConnection,
  onGoToReceive,
  onAcceptTransferQuick,
  onRejectTransferQuick,
}) {
  if (!incomingConnection && !incomingTransferAlert) return null;

  return (
    <div className="absolute bottom-5 right-5 z-50 w-full max-w-md space-y-3 px-4 sm:px-0">
      {incomingConnection && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-[#161B22]">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[#D92B3A] dark:bg-rose-950/40 dark:text-rose-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Solicitud de conexión entrante
              </p>
              <h4 className="mt-0.5 truncate font-display text-base font-bold text-slate-900 dark:text-slate-50">
                {incomingConnection.from.deviceName}
              </h4>
              <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                {formatDeviceId(incomingConnection.from.deviceId)} · {incomingConnection.from.ip}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {incomingConnection.from.userName} · {incomingConnection.from.os}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => onBlockConnection(incomingConnection)}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
            >
              <Ban className="h-3.5 w-3.5" />
              <span>Bloquear</span>
            </button>
            <button
              type="button"
              onClick={() => onRejectConnection(incomingConnection)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" />
              <span>Rechazar</span>
            </button>
            <button
              type="button"
              onClick={() => onAcceptConnection(incomingConnection, false)}
              className="inline-flex items-center gap-1 rounded-lg bg-[#D92B3A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#C0202E]"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Aceptar</span>
            </button>
          </div>
        </div>
      )}

      {incomingTransferAlert && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-[#161B22]">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
              <ArrowDownToLine className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Archivo entrante
              </p>
              <h4 className="mt-0.5 truncate font-display text-base font-bold text-slate-900 dark:text-slate-50">
                {incomingTransferAlert.from.deviceName} envía {incomingTransferAlert.filesMeta.length}{' '}
                {incomingTransferAlert.filesMeta.length === 1 ? 'archivo' : 'archivos'}
              </h4>
              <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                {formatBytes(incomingTransferAlert.totalSize)} · {formatDeviceId(incomingTransferAlert.from.deviceId)}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={onGoToReceive}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Ver detalles
            </button>
            <button
              type="button"
              onClick={() => onRejectTransferQuick(incomingTransferAlert)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
            >
              Rechazar
            </button>
            <button
              type="button"
              onClick={() => onAcceptTransferQuick(incomingTransferAlert)}
              className="inline-flex items-center gap-1 rounded-lg bg-[#D92B3A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#C0202E]"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Aceptar</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
