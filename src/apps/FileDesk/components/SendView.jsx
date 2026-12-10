import {
  File as FileIcon,
  FolderOpen,
  FolderPlus,
  Send,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import {
  extractFilesFromDataTransfer,
  formatBytes,
  formatDeviceId,
  normalizeFileList,
} from '../utils/security.js';

export default function SendView({
  peers,
  selectedTargetId,
  onSelectTargetId,
  connectedPeer,
  queuedItems,
  onAddItems,
  onRemoveItem,
  onClearQueue,
  onStartSend,
  settings,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const [transportPreference, setTransportPreference] = useState(
    settings.preferP2P ? 'auto' : 'relay'
  );
  const [sendError, setSendError] = useState('');
  const [isStarting, setIsStarting] = useState(false);

  const fileInputRef = useRef(null);
  const folderInputRef = useRef(null);

  const totalSize = useMemo(
    () => queuedItems.reduce((sum, item) => sum + item.file.size, 0),
    [queuedItems]
  );

  const targetOptions = useMemo(() => {
    const map = new Map();
    if (connectedPeer) {
      map.set(connectedPeer.deviceId, connectedPeer);
    }
    for (const p of peers) {
      map.set(p.deviceId, p);
    }
    return Array.from(map.values());
  }, [peers, connectedPeer]);

  const effectiveTargetId = selectedTargetId || connectedPeer?.deviceId || '';

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    setSendError('');
    const items = await extractFilesFromDataTransfer(e.dataTransfer);
    if (items.length > 0) {
      onAddItems(items);
    }
  };

  const handleFileChange = (e) => {
    setSendError('');
    const items = normalizeFileList(e.target.files);
    if (items.length > 0) {
      onAddItems(items);
    }
    e.target.value = '';
  };

  const handleSendClick = async () => {
    setSendError('');
    if (!effectiveTargetId) {
      setSendError('Selecciona un equipo destinatario en línea antes de enviar.');
      return;
    }
    if (queuedItems.length === 0) {
      setSendError('Agrega al menos un archivo o carpeta para transferir.');
      return;
    }

    setIsStarting(true);
    try {
      await onStartSend({
        targetDeviceId: effectiveTargetId,
        items: queuedItems,
        transportPreference,
      });
    } catch (err) {
      setSendError(err?.message || 'No se pudo iniciar la transferencia.');
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Target Selection & Transport Controls */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-[#161B22]">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-6">
            <label
              htmlFor="send-target-select"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Computadora destinataria
            </label>
            <select
              id="send-target-select"
              value={effectiveTargetId}
              onChange={(e) => onSelectTargetId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-900 focus:border-[#D92B3A] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0D1117] dark:text-slate-100"
            >
              <option value="">Selecciona un equipo conectado...</option>
              {targetOptions.map((peer) => (
                <option key={peer.deviceId} value={peer.deviceId}>
                  {peer.deviceName} ({formatDeviceId(peer.deviceId)}) —{' '}
                  {peer.isLan ? 'LAN' : 'Internet'}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <label
              htmlFor="transport-mode-select"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Canal de transferencia
            </label>
            <select
              id="transport-mode-select"
              value={transportPreference}
              onChange={(e) => setTransportPreference(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#D92B3A] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0D1117] dark:text-slate-100"
            >
              <option value="auto">WebRTC P2P (con respaldo Relay)</option>
              <option value="relay">Servidor intermediario (Relay)</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-3 lg:col-span-3">
            <button
              type="button"
              onClick={handleSendClick}
              disabled={isStarting || queuedItems.length === 0 || !effectiveTargetId}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#D92B3A] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#C0202E] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
            >
              <Send className="h-4 w-4" />
              <span>{isStarting ? 'Preparando...' : 'Enviar archivos'}</span>
            </button>
          </div>
        </div>

        {sendError && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
            {sendError}
          </div>
        )}
      </section>

      {/* Drag & Drop Zone */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
          isDragging
            ? 'border-[#D92B3A] bg-rose-50/50 dark:border-rose-500 dark:bg-rose-950/20'
            : 'border-slate-300 bg-white dark:border-slate-700 dark:bg-[#161B22]'
        }`}
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <UploadCloud className="h-6 w-6" />
        </div>
        <h3 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-slate-50">
          Arrastra y suelta archivos o carpetas completas aquí
        </h3>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Los archivos grandes se fragmentan automáticamente en bloques de 64 KB sin saturar la memoria.
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleFileChange}
            className="hidden"
          />
          <input
            ref={folderInputRef}
            type="file"
            webkitdirectory=""
            directory=""
            multiple
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            <FolderOpen className="h-4 w-4 text-[#D92B3A]" />
            <span>Seleccionar archivos</span>
          </button>

          <button
            type="button"
            onClick={() => folderInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            <FolderPlus className="h-4 w-4 text-[#D92B3A]" />
            <span>Seleccionar carpeta completa</span>
          </button>
        </div>
      </section>

      {/* Queued Files List */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-[#161B22]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-6 py-4 dark:border-slate-800">
          <div className="text-sm">
            <span className="font-display font-bold text-slate-900 dark:text-slate-50">
              Archivos preparados
            </span>
            <span className="mx-2 text-slate-300 dark:text-slate-700">·</span>
            <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
              {queuedItems.length} elementos · {formatBytes(totalSize)}
            </span>
          </div>

          {queuedItems.length > 0 && (
            <button
              type="button"
              onClick={onClearQueue}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 hover:text-rose-700 dark:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Vaciar lista</span>
            </button>
          )}
        </div>

        {queuedItems.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No has seleccionado ningún archivo todavía.
          </div>
        ) : (
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
            {queuedItems.map((item, idx) => (
              <div
                key={`${item.relativePath}-${item.file.size}-${idx}`}
                className="flex items-center justify-between gap-4 px-6 py-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FileIcon className="h-4 w-4 shrink-0 text-slate-400" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {item.relativePath}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {item.file.type || 'Archivo binario'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                    {formatBytes(item.file.size)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(idx)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800"
                    aria-label={`Quitar ${item.file.name}`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
