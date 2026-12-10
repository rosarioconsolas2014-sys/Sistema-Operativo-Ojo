import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { FileSystemService } from '../../services/fileSystemService';
import { FileItem } from '../../types/os';
import {
  FolderOpen,
  Upload,
  ZoomIn,
  ZoomOut,
  RotateCw,
  RotateCcw,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  Download,
  X,
  Image as ImageIcon,
  FileText,
  Film,
  Music,
  AlertTriangle,
  PanelLeft,
  Folder,
  Check,
  RefreshCw,
} from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'svg', 'ico', 'avif', 'tif', 'tiff'];
const VIDEO_EXTENSIONS = ['mp4', 'webm', 'ogg', 'mov'];
const AUDIO_EXTENSIONS = ['mp3', 'wav', 'm4a', 'aac', 'flac'];

export interface MediaViewerMeta {
  fileId?: string;
  fileUrl?: string;
  fileName?: string;
  extension?: string;
  folderId?: string | null;
}

interface ViewerItem {
  id: string;
  name: string;
  url: string;
  extension: string;
  kind: 'image' | 'pdf' | 'video' | 'audio' | 'unsupported';
  isObjectUrl?: boolean;
}

function getExtension(name: string, fallback?: string): string {
  if (fallback) return fallback.toLowerCase().replace(/^\./, '');
  const parts = name.split('.');
  return parts.length > 1 ? parts.pop()!.toLowerCase() : '';
}

function detectKind(ext: string, url?: string): ViewerItem['kind'] {
  const lowerUrl = (url || '').toLowerCase();
  if (ext === 'pdf' || lowerUrl.startsWith('data:application/pdf')) return 'pdf';
  if (IMAGE_EXTENSIONS.includes(ext) || lowerUrl.startsWith('data:image/')) return 'image';
  if (VIDEO_EXTENSIONS.includes(ext) || lowerUrl.startsWith('data:video/')) return 'video';
  if (AUDIO_EXTENSIONS.includes(ext) || lowerUrl.startsWith('data:audio/')) return 'audio';
  return 'unsupported';
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64Index = dataUrl.indexOf(',');
  const base64 = base64Index !== -1 ? dataUrl.slice(base64Index + 1) : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export const MediaViewerApp: React.FC<{ meta?: MediaViewerMeta }> = ({ meta }) => {
  const [items, setItems] = useState<ViewerItem[]>([]);
  const [activeIndex, setActiveIndex] = useState<number>(0);

  // Common viewer controls
  const [zoom, setZoom] = useState<number>(1);
  const [fitMode, setFitMode] = useState<'fit' | 'actual'>('fit');
  const [rotation, setRotation] = useState<number>(0);
  const [showSidebar, setShowSidebar] = useState<boolean>(true);
  const [isDraggingOver, setIsDraggingOver] = useState<boolean>(false);

  // Virtual FS Picker modal
  const [showFsPicker, setShowFsPicker] = useState<boolean>(false);
  const [pickerFolderId, setPickerFolderId] = useState<string | null>('folder_pictures');
  const [pickerItems, setPickerItems] = useState<FileItem[]>([]);

  // PDF state
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pdfPage, setPdfPage] = useState<number>(1);
  const [pdfTotalPages, setPdfTotalPages] = useState<number>(0);
  const [pdfLoading, setPdfLoading] = useState<boolean>(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfThumbs, setPdfThumbs] = useState<Record<number, string>>({});
  const [pageInput, setPageInput] = useState<string>('1');

  // Image loading error state
  const [mediaLoadError, setMediaLoadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const pdfCanvasRef = useRef<HTMLCanvasElement>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);
  const loadingTaskRef = useRef<pdfjsLib.PDFDocumentLoadingTask | null>(null);
  const objectUrlsRef = useRef<string[]>([]);

  const activeItem = items[activeIndex] || null;

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      objectUrlsRef.current = [];
    };
  }, []);

  // Load initial file from OS meta (and sibling images from same folder when available)
  useEffect(() => {
    if (!meta?.fileUrl && !meta?.fileId) return;

    let initialUrl = meta.fileUrl || '';
    let initialName = meta.fileName || 'Archivo';
    let initialExt = getExtension(initialName, meta.extension);

    if (meta.fileId && !initialUrl) {
      const found = FileSystemService.getItemById(meta.fileId);
      if (found) {
        initialUrl = found.content || '';
        initialName = found.name;
        initialExt = getExtension(found.name, found.extension);
      }
    }

    if (!initialUrl) return;

    const mainItem: ViewerItem = {
      id: meta.fileId || `open_${Date.now()}`,
      name: initialName,
      url: initialUrl,
      extension: initialExt,
      kind: detectKind(initialExt, initialUrl),
    };

    if (meta.folderId !== undefined && mainItem.kind === 'image') {
      const siblings = FileSystemService.getFolderItems(meta.folderId)
        .filter((f) => {
          if (f.type !== 'file' || !f.content) return false;
          const ext = getExtension(f.name, f.extension);
          return detectKind(ext, f.content) === 'image';
        })
        .map<ViewerItem>((f) => {
          const ext = getExtension(f.name, f.extension);
          return {
            id: f.id,
            name: f.name,
            url: f.content || '',
            extension: ext,
            kind: 'image',
          };
        });

      const foundIdx = siblings.findIndex((s) => s.id === mainItem.id);
      if (foundIdx !== -1) {
        setItems(siblings);
        setActiveIndex(foundIdx);
        setFitMode('fit');
        setZoom(1);
        setRotation(0);
        return;
      }
    }

    setItems([mainItem]);
    setActiveIndex(0);
    setFitMode('fit');
    setZoom(1);
    setRotation(0);
  }, [meta?.fileId, meta?.fileUrl, meta?.fileName, meta?.extension, meta?.folderId]);

  // Reset image/PDF states when activeItem changes
  useEffect(() => {
    setMediaLoadError(null);
    setRotation(0);
    setZoom(1);
    setFitMode('fit');
    setPdfPage(1);
    setPageInput('1');
    setPdfTotalPages(0);
    setPdfThumbs({});
    setPdfError(null);

    if (!activeItem || activeItem.kind !== 'pdf') {
      if (loadingTaskRef.current) {
        loadingTaskRef.current.destroy().catch(() => {});
        loadingTaskRef.current = null;
      }
      setPdfDoc((prev) => {
        if (prev) prev.cleanup().catch(() => {});
        return null;
      });
      return;
    }

    let cancelled = false;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    const loadPdf = async () => {
      setPdfLoading(true);
      try {
        const source: Parameters<typeof pdfjsLib.getDocument>[0] = activeItem.url.startsWith('data:')
          ? { data: dataUrlToUint8Array(activeItem.url) }
          : { url: activeItem.url };

        loadingTask = pdfjsLib.getDocument(source);
        loadingTaskRef.current = loadingTask;
        const doc = await loadingTask.promise;
        if (cancelled) {
          doc.cleanup().catch(() => {});
          return;
        }
        setPdfDoc(doc);
        setPdfTotalPages(doc.numPages);
        setPdfPage(1);
        setPageInput('1');
        setPdfLoading(false);

        // Generate page thumbnails progressively
        const maxThumbs = Math.min(doc.numPages, 40);
        for (let p = 1; p <= maxThumbs; p++) {
          if (cancelled) break;
          try {
            const page = await doc.getPage(p);
            const vp = page.getViewport({ scale: 0.22 });
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.floor(vp.width));
            canvas.height = Math.max(1, Math.floor(vp.height));
            const ctx = canvas.getContext('2d');
            if (ctx) {
              await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
              if (!cancelled) {
                const thumbUrl = canvas.toDataURL('image/png');
                setPdfThumbs((prev) => ({ ...prev, [p]: thumbUrl }));
              }
            }
          } catch {
            // Skip failed thumbnail gracefully
          }
        }
      } catch (err) {
        if (!cancelled) {
          setPdfError(
            err instanceof Error
              ? `No se pudo abrir el documento PDF: ${err.message}`
              : 'No se pudo cargar el documento PDF.'
          );
          setPdfLoading(false);
        }
      }
    };

    loadPdf();

    return () => {
      cancelled = true;
      if (loadingTask) {
        loadingTask.destroy().catch(() => {});
        if (loadingTaskRef.current === loadingTask) {
          loadingTaskRef.current = null;
        }
      }
    };
  }, [activeItem?.id, activeItem?.url, activeItem?.kind]);

  // Render active PDF page onto canvas
  const renderPdfPage = useCallback(async () => {
    if (!pdfDoc || !pdfCanvasRef.current || !viewportRef.current) return;

    if (renderTaskRef.current) {
      try {
        renderTaskRef.current.cancel();
      } catch {
        // ignore
      }
      renderTaskRef.current = null;
    }

    try {
      const page = await pdfDoc.getPage(pdfPage);
      const baseViewport = page.getViewport({ scale: 1, rotation });

      let targetScale = zoom;
      if (fitMode === 'fit') {
        const containerW = Math.max(240, viewportRef.current.clientWidth - 48);
        const containerH = Math.max(240, viewportRef.current.clientHeight - 48);
        targetScale = Math.min(containerW / baseViewport.width, containerH / baseViewport.height, 2.2);
        targetScale = Math.max(0.25, targetScale);
      }

      const dpr = window.devicePixelRatio || 1;
      const viewport = page.getViewport({ scale: targetScale * dpr, rotation });
      const canvas = pdfCanvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
      canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;

      const task = page.render({ canvas, canvasContext: ctx, viewport });
      renderTaskRef.current = task;
      await task.promise;
    } catch (err: unknown) {
      if ((err as { name?: string })?.name !== 'RenderingCancelledException') {
        console.warn('Error rendering PDF page:', err);
      }
    }
  }, [pdfDoc, pdfPage, zoom, fitMode, rotation]);

  useEffect(() => {
    renderPdfPage();
  }, [renderPdfPage]);

  // Re-fit PDF when window/container resizes
  useEffect(() => {
    if (!viewportRef.current || !pdfDoc || fitMode !== 'fit') return;
    const observer = new ResizeObserver(() => {
      renderPdfPage();
    });
    observer.observe(viewportRef.current);
    return () => observer.disconnect();
  }, [pdfDoc, fitMode, renderPdfPage]);

  // Load virtual FS items for picker modal
  useEffect(() => {
    if (!showFsPicker) return;
    setPickerItems(FileSystemService.getFolderItems(pickerFolderId));
  }, [showFsPicker, pickerFolderId]);

  const handleImportLocalFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const newItems: ViewerItem[] = Array.from(fileList).map((file, idx) => {
      const objectUrl = URL.createObjectURL(file);
      objectUrlsRef.current.push(objectUrl);
      const ext = getExtension(file.name);
      return {
        id: `local_${Date.now()}_${idx}`,
        name: file.name,
        url: objectUrl,
        extension: ext,
        kind: detectKind(ext, file.type ? `data:${file.type};` : undefined),
        isObjectUrl: true,
      };
    });

    setItems(newItems);
    setActiveIndex(0);
    setFitMode('fit');
    setZoom(1);
    setRotation(0);
  };

  const handleOpenVirtualFile = (item: FileItem) => {
    const ext = getExtension(item.name, item.extension);
    const kind = detectKind(ext, item.content);
    const entry: ViewerItem = {
      id: item.id,
      name: item.name,
      url: item.content || '',
      extension: ext,
      kind,
    };

    if (kind === 'image') {
      const siblings = FileSystemService.getFolderItems(item.parentId)
        .filter((f) => f.type === 'file' && f.content && detectKind(getExtension(f.name, f.extension), f.content) === 'image')
        .map<ViewerItem>((f) => ({
          id: f.id,
          name: f.name,
          url: f.content || '',
          extension: getExtension(f.name, f.extension),
          kind: 'image',
        }));
      const idx = siblings.findIndex((s) => s.id === entry.id);
      if (idx !== -1) {
        setItems(siblings);
        setActiveIndex(idx);
        setShowFsPicker(false);
        return;
      }
    }

    setItems([entry]);
    setActiveIndex(0);
    setShowFsPicker(false);
  };

  const handleCloseFile = () => {
    objectUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    objectUrlsRef.current = [];
    setItems([]);
    setActiveIndex(0);
    if (loadingTaskRef.current) {
      loadingTaskRef.current.destroy().catch(() => {});
      loadingTaskRef.current = null;
    }
    setPdfDoc((prev) => {
      if (prev) prev.cleanup().catch(() => {});
      return null;
    });
    setPdfThumbs({});
    setPdfTotalPages(0);
    setMediaLoadError(null);
    setPdfError(null);
  };

  const handleDownloadOriginal = () => {
    if (!activeItem) return;
    const a = document.createElement('a');
    a.href = activeItem.url;
    a.download = activeItem.name;
    a.click();
  };

  const handleZoomIn = () => {
    setFitMode('actual');
    setZoom((z) => Math.min(4, Number((z + 0.2).toFixed(2))));
  };

  const handleZoomOut = () => {
    setFitMode('actual');
    setZoom((z) => Math.max(0.2, Number((z - 0.2).toFixed(2))));
  };

  const handleToggleFit = () => {
    if (fitMode === 'fit') {
      setFitMode('actual');
      setZoom(1);
    } else {
      setFitMode('fit');
      setZoom(1);
    }
  };

  const goToPdfPage = (target: number) => {
    if (!pdfTotalPages) return;
    const clamped = Math.max(1, Math.min(pdfTotalPages, target));
    setPdfPage(clamped);
    setPageInput(String(clamped));
  };

  const showThumbnailsSidebar =
    showSidebar &&
    activeItem &&
    ((activeItem.kind === 'pdf' && pdfTotalPages > 1) || (activeItem.kind === 'image' && items.length > 1));

  return (
    <div
      className="flex-1 flex flex-col h-full bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-100 overflow-hidden select-none font-sans text-xs relative"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingOver(true);
      }}
      onDragLeave={() => setIsDraggingOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingOver(false);
        handleImportLocalFiles(e.dataTransfer.files);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,.pdf,audio/*,video/*"
        className="hidden"
        onChange={(e) => {
          handleImportLocalFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Compact Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-white/95 dark:bg-slate-850/95 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium transition-colors shadow-xs cursor-pointer"
            title="Importar archivo desde el equipo"
          >
            <Upload size={14} />
            <span>Importar</span>
          </button>

          <button
            onClick={() => setShowFsPicker(true)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium transition-colors cursor-pointer"
            title="Explorar archivos del simulador"
          >
            <FolderOpen size={14} className="text-amber-500" />
            <span>Explorar</span>
          </button>

          {activeItem && (
            <>
              <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-slate-100/80 dark:bg-slate-800/80 max-w-[260px]">
                {activeItem.kind === 'pdf' ? (
                  <FileText size={13} className="text-rose-500 shrink-0" />
                ) : activeItem.kind === 'image' ? (
                  <ImageIcon size={13} className="text-sky-500 shrink-0" />
                ) : activeItem.kind === 'video' ? (
                  <Film size={13} className="text-purple-500 shrink-0" />
                ) : activeItem.kind === 'audio' ? (
                  <Music size={13} className="text-emerald-500 shrink-0" />
                ) : (
                  <AlertTriangle size={13} className="text-amber-500 shrink-0" />
                )}
                <span className="font-medium truncate" title={activeItem.name}>
                  {activeItem.name}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[10px] font-mono uppercase shrink-0">
                  {activeItem.extension || activeItem.kind}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Viewing Controls */}
        {activeItem && (
          <div className="flex items-center gap-1 flex-wrap">
            {((activeItem.kind === 'pdf' && pdfTotalPages > 1) ||
              (activeItem.kind === 'image' && items.length > 1)) && (
              <button
                onClick={() => setShowSidebar((s) => !s)}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  showSidebar
                    ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title="Mostrar / ocultar miniaturas"
              >
                <PanelLeft size={15} />
              </button>
            )}

            {activeItem.kind === 'pdf' && pdfTotalPages > 0 && (
              <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => goToPdfPage(pdfPage - 1)}
                  disabled={pdfPage <= 1}
                  className="p-1 rounded hover:bg-white dark:hover:bg-slate-700 disabled:opacity-35 cursor-pointer"
                  title="Página anterior"
                >
                  <ChevronLeft size={14} />
                </button>
                <input
                  type="text"
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value)}
                  onBlur={() => goToPdfPage(parseInt(pageInput, 10) || pdfPage)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') goToPdfPage(parseInt(pageInput, 10) || pdfPage);
                  }}
                  className="w-8 text-center bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded px-1 py-0.5 text-[11px] font-mono outline-none"
                />
                <span className="text-[11px] text-slate-500 pr-1">/ {pdfTotalPages}</span>
                <button
                  onClick={() => goToPdfPage(pdfPage + 1)}
                  disabled={pdfPage >= pdfTotalPages}
                  className="p-1 rounded hover:bg-white dark:hover:bg-slate-700 disabled:opacity-35 cursor-pointer"
                  title="Página siguiente"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}

            {(activeItem.kind === 'image' || activeItem.kind === 'pdf') && (
              <>
                <button
                  onClick={handleZoomOut}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Reducir zoom"
                >
                  <ZoomOut size={15} />
                </button>
                <span className="min-w-[44px] text-center font-mono text-[11px] text-slate-600 dark:text-slate-300">
                  {fitMode === 'fit' ? 'Ajuste' : `${Math.round(zoom * 100)}%`}
                </span>
                <button
                  onClick={handleZoomIn}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Ampliar zoom"
                >
                  <ZoomIn size={15} />
                </button>
                <button
                  onClick={handleToggleFit}
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                    fitMode === 'fit'
                      ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400 font-medium'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  title="Ajustar a la ventana"
                >
                  <Maximize2 size={13} />
                  <span className="hidden sm:inline">Ajustar</span>
                </button>
                <button
                  onClick={() => setRotation((r) => (r - 90 + 360) % 360)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Rotar izquierda"
                >
                  <RotateCcw size={15} />
                </button>
                <button
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Rotar derecha"
                >
                  <RotateCw size={15} />
                </button>
              </>
            )}

            <button
              onClick={handleDownloadOriginal}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
              title="Descargar archivo original"
            >
              <Download size={15} />
            </button>

            <button
              onClick={handleCloseFile}
              className="flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 font-medium transition-colors cursor-pointer"
              title="Cerrar archivo actual"
            >
              <X size={14} />
              <span className="hidden md:inline">Cerrar</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Thumbnails Sidebar */}
        {showThumbnailsSidebar && activeItem && (
          <div className="w-36 shrink-0 bg-white/80 dark:bg-slate-900/90 border-r border-slate-200 dark:border-slate-800 p-2 overflow-y-auto space-y-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-1">
              {activeItem.kind === 'pdf' ? 'Páginas' : 'Galería'}
            </div>

            {activeItem.kind === 'pdf' &&
              Array.from({ length: pdfTotalPages }, (_, i) => i + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  onClick={() => goToPdfPage(pageNum)}
                  className={`w-full p-1.5 rounded-lg border transition-all flex flex-col items-center gap-1 cursor-pointer ${
                    pdfPage === pageNum
                      ? 'border-blue-500 bg-blue-500/10 ring-1 ring-blue-500/40'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {pdfThumbs[pageNum] ? (
                    <img
                      src={pdfThumbs[pageNum]}
                      alt={`Página ${pageNum}`}
                      className="w-full rounded shadow-xs bg-white"
                    />
                  ) : (
                    <div className="w-full aspect-[3/4] rounded bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-[10px] text-slate-400">
                      {pageNum}
                    </div>
                  )}
                  <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300">
                    Pág. {pageNum}
                  </span>
                </button>
              ))}

            {activeItem.kind === 'image' &&
              items.map((imgItem, idx) => (
                <button
                  key={imgItem.id}
                  onClick={() => {
                    setActiveIndex(idx);
                    setRotation(0);
                  }}
                  className={`w-full p-1.5 rounded-lg border transition-all flex flex-col items-center gap-1 cursor-pointer ${
                    activeIndex === idx
                      ? 'border-blue-500 bg-blue-500/10 ring-1 ring-blue-500/40'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <img
                    src={imgItem.url}
                    alt={imgItem.name}
                    className="w-full h-16 object-cover rounded bg-slate-200 dark:bg-slate-800"
                  />
                  <span className="text-[10px] truncate w-full text-center text-slate-600 dark:text-slate-300">
                    {imgItem.name}
                  </span>
                </button>
              ))}
          </div>
        )}

        {/* Central Viewport */}
        <div
          ref={viewportRef}
          className={`flex-1 overflow-auto flex items-center justify-center relative p-4 ${
            activeItem?.kind === 'pdf'
              ? 'bg-slate-200/80 dark:bg-slate-950'
              : 'bg-neutral-200/70 dark:bg-slate-950'
          }`}
        >
          {!activeItem ? (
            /* Welcome Dropzone State */
            <div className="max-w-md w-full rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 p-8 text-center shadow-sm space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <ImageIcon size={28} />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-800 dark:text-white">Visor Multimedia</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Abre imágenes (JPG, PNG, WEBP, GIF, BMP, SVG), documentos PDF multipágina o archivos de audio y video.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm transition-colors cursor-pointer"
                >
                  <Upload size={15} />
                  <span>Importar del equipo</span>
                </button>
                <button
                  onClick={() => setShowFsPicker(true)}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold transition-colors cursor-pointer"
                >
                  <FolderOpen size={15} className="text-amber-500" />
                  <span>Explorar simulador</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                También puedes arrastrar y soltar archivos directamente en esta ventana.
              </p>
            </div>
          ) : activeItem.kind === 'image' ? (
            mediaLoadError ? (
              <div className="max-w-sm rounded-2xl bg-white dark:bg-slate-900 p-6 text-center border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                <AlertTriangle size={28} className="mx-auto text-amber-500" />
                <p className="font-semibold text-sm">{mediaLoadError}</p>
                <button
                  onClick={handleCloseFile}
                  className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs font-medium cursor-pointer"
                >
                  Cerrar archivo
                </button>
              </div>
            ) : (
              <div className="relative flex items-center justify-center min-h-full min-w-full">
                {items.length > 1 && (
                  <>
                    <button
                      onClick={() => {
                        setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
                        setRotation(0);
                      }}
                      className="fixed left-4 top-1/2 -translate-y-1/2 z-10 p-2 rounded-full bg-black/40 hover:bg-black/60 text-white backdrop-blur-xs transition-colors cursor-pointer"
                      style={{ position: 'sticky' }}
                      title="Imagen anterior"
                    >
                      <ChevronLeft size={18} />
                    </button>
                  </>
                )}

                <img
                  src={activeItem.url}
                  alt={activeItem.name}
                  onError={() => setMediaLoadError(`No se pudo visualizar la imagen "${activeItem.name}".`)}
                  className="rounded shadow-md transition-transform duration-150 bg-transparent"
                  style={{
                    maxWidth: fitMode === 'fit' ? '100%' : 'none',
                    maxHeight: fitMode === 'fit' ? '100%' : 'none',
                    objectFit: 'contain',
                    transform: `scale(${fitMode === 'fit' ? 1 : zoom}) rotate(${rotation}deg)`,
                    transformOrigin: 'center center',
                  }}
                />

                {items.length > 1 && (
                  <button
                    onClick={() => {
                      setActiveIndex((prev) => (prev + 1) % items.length);
                      setRotation(0);
                    }}
                    className="z-10 p-2 rounded-full bg-black/40 hover:bg-black/60 text-white backdrop-blur-xs transition-colors cursor-pointer"
                    style={{ position: 'sticky' }}
                    title="Imagen siguiente"
                  >
                    <ChevronRight size={18} />
                  </button>
                )}
              </div>
            )
          ) : activeItem.kind === 'pdf' ? (
            pdfLoading ? (
              <div className="flex flex-col items-center gap-2 text-slate-600 dark:text-slate-300">
                <RefreshCw size={24} className="animate-spin text-blue-500" />
                <span className="text-xs font-medium">Cargando documento PDF...</span>
              </div>
            ) : pdfError ? (
              <div className="max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 text-center border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                <AlertTriangle size={30} className="mx-auto text-rose-500" />
                <h3 className="font-semibold text-sm">Error al visualizar PDF</h3>
                <p className="text-xs text-slate-500">{pdfError}</p>
                <div className="flex justify-center gap-2">
                  <button
                    onClick={handleDownloadOriginal}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium cursor-pointer"
                  >
                    Descargar archivo
                  </button>
                  <button
                    onClick={handleCloseFile}
                    className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs font-medium cursor-pointer"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center min-h-full">
                <canvas
                  ref={pdfCanvasRef}
                  className="bg-white shadow-xl rounded-sm"
                />
              </div>
            )
          ) : activeItem.kind === 'video' ? (
            <video
              src={activeItem.url}
              controls
              className="max-w-full max-h-full rounded-xl shadow-xl bg-black"
            />
          ) : activeItem.kind === 'audio' ? (
            <div className="max-w-sm w-full rounded-2xl bg-white dark:bg-slate-900 p-6 border border-slate-200 dark:border-slate-800 shadow-md text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Music size={28} />
              </div>
              <div className="font-semibold text-sm truncate">{activeItem.name}</div>
              <audio src={activeItem.url} controls className="w-full" />
            </div>
          ) : (
            <div className="max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 text-center border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
              <AlertTriangle size={32} className="mx-auto text-amber-500" />
              <h3 className="font-bold text-sm">Formato no compatible</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                El archivo <strong>{activeItem.name}</strong> (.{activeItem.extension || 'desconocido'}) no es un formato compatible con el Visor Multimedia.
              </p>
              <div className="flex justify-center gap-2 pt-1">
                <button
                  onClick={handleDownloadOriginal}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium cursor-pointer"
                >
                  Descargar archivo
                </button>
                <button
                  onClick={handleCloseFile}
                  className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs font-medium cursor-pointer"
                >
                  Cerrar archivo
                </button>
              </div>
            </div>
          )}

          {/* Drag Over Hint */}
          {isDraggingOver && (
            <div className="absolute inset-0 z-30 bg-blue-500/20 backdrop-blur-[2px] border-2 border-dashed border-blue-500 flex items-center justify-center pointer-events-none">
              <div className="px-5 py-3 rounded-xl bg-white dark:bg-slate-900 shadow-xl font-semibold text-sm text-blue-600 dark:text-blue-400">
                Suelta el archivo para visualizarlo
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Simulator Virtual File System Picker Modal */}
      {showFsPicker && (
        <div
          className="absolute inset-0 z-40 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowFsPicker(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[82%] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-xs">
                <FolderOpen size={15} className="text-amber-500" />
                <span>Explorar archivos del simulador</span>
              </div>
              <button
                onClick={() => setShowFsPicker(false)}
                className="p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            {/* Quick folder tabs */}
            <div className="px-3 py-2 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5">
              {[
                { id: 'folder_desktop', label: 'Escritorio' },
                { id: 'folder_pictures', label: 'Imágenes' },
                { id: 'folder_documents', label: 'Documentos' },
                { id: 'folder_downloads', label: 'Descargas' },
                { id: 'folder_music', label: 'Música' },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setPickerFolderId(f.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                    pickerFolderId === f.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Folder items list */}
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {pickerItems.length === 0 ? (
                <div className="py-10 text-center text-slate-400 text-xs">
                  Esta carpeta no contiene archivos. Puedes importar archivos desde tu equipo o subirlos en el Explorador.
                </div>
              ) : (
                pickerItems.map((item) => {
                  const ext = getExtension(item.name, item.extension);
                  const kind = item.type === 'folder' ? 'folder' : detectKind(ext, item.content);
                  const isCompatible = item.type === 'folder' || (kind !== 'unsupported' && Boolean(item.content));

                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        if (item.type === 'folder') {
                          setPickerFolderId(item.id);
                        } else if (isCompatible) {
                          handleOpenVirtualFile(item);
                        }
                      }}
                      disabled={item.type !== 'folder' && !isCompatible}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left transition-colors ${
                        isCompatible
                          ? 'hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
                          : 'opacity-45 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        {item.type === 'folder' ? (
                          <Folder size={16} className="text-amber-500 shrink-0" />
                        ) : kind === 'pdf' ? (
                          <FileText size={16} className="text-rose-500 shrink-0" />
                        ) : kind === 'image' ? (
                          <ImageIcon size={16} className="text-sky-500 shrink-0" />
                        ) : kind === 'video' ? (
                          <Film size={16} className="text-purple-500 shrink-0" />
                        ) : kind === 'audio' ? (
                          <Music size={16} className="text-emerald-500 shrink-0" />
                        ) : (
                          <FileText size={16} className="text-slate-400 shrink-0" />
                        )}
                        <span className="truncate font-medium text-xs">{item.name}</span>
                      </div>
                      <span className="text-[10px] text-slate-400 shrink-0 ml-2">
                        {item.type === 'folder' ? 'Abrir carpeta' : isCompatible ? (
                          <span className="inline-flex items-center gap-1 text-blue-500 font-medium">
                            <Check size={11} /> Abrir
                          </span>
                        ) : 'No compatible'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
