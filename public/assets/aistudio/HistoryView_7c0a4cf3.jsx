import { Clock, Download, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatBytes, formatDateTime, formatDeviceId } from '../utils/security.js';

export default function HistoryView({ history, onClearHistory }) {
  const [search, setSearch] = useState('');
  const [direction, setDirection] = useState('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((item) => {
      if (direction !== 'all' && item.direction !== direction) return false;
      if (!q) return true;
      return (
        (item.sourceName || '').toLowerCase().includes(q) ||
        (item.targetName || '').toLowerCase().includes(q) ||
        (item.filesSummary || '').toLowerCase().includes(q) ||
        (item.sourceId || '').includes(q) ||
        (item.targetId || '').includes(q)
      );
    });
  }, [history, search, direction]);

  const handleExportCsv = () => {
    const header = [
      'Fecha',
      'Dirección',
      'Origen',
      'ID Origen',
      'Destino',
      'ID Destino',
      'Archivos',
      'Tamaño (bytes)',
      'Canal',
      'Estado',
    ];
    const rows = filtered.map((r) => [
      r.timestamp,
      r.direction === 'sent' ? 'Enviado' : 'Recibido',
      r.sourceName,
      r.sourceId,
      r.targetName,
      r.targetId,
      `"${(r.filesSummary || '').replace(/"/g, '""')}"`,
      r.totalSize,
      r.transportMode,
      r.status,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `filedesk-historial-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#161B22]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#0D1117]">
            {[
              { id: 'all', label: 'Todos' },
              { id: 'sent', label: 'Enviados' },
              { id: 'received', label: 'Recibidos' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDirection(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  direction === tab.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar por archivo o equipo..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#D92B3A] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0D1117] dark:text-slate-100"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          {filtered.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Exportar CSV</span>
            </button>
          )}
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:bg-slate-800 dark:text-rose-400 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Limpiar</span>
            </button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-[#161B22]">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Clock className="mx-auto h-10 w-10 text-slate-400" />
            <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Sin registros en el historial
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Las transferencias completadas, rechazadas o canceladas quedarán registradas aquí con fecha, origen, destino y tamaño.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-[#0D1117]/60 dark:text-slate-400">
                  <th className="px-4 py-3">Fecha y hora</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Equipo de origen</th>
                  <th className="px-4 py-3">Equipo de destino</th>
                  <th className="px-4 py-3">Archivos</th>
                  <th className="px-4 py-3 text-right">Tamaño</th>
                  <th className="px-4 py-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {formatDateTime(row.timestamp)}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {row.direction === 'sent' ? 'Enviado' : 'Recibido'}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {row.sourceName}
                      </p>
                      <p className="font-mono tabular-nums text-slate-500">
                        {formatDeviceId(row.sourceId)}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {row.targetName}
                      </p>
                      <p className="font-mono tabular-nums text-slate-500">
                        {formatDeviceId(row.targetId)}
                      </p>
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                      {row.filesSummary}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {formatBytes(row.totalSize)}
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          row.status === 'completed'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {row.status === 'completed'
                          ? 'Completada'
                          : row.status === 'rejected'
                            ? 'Rechazada'
                            : 'Cancelada'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
