import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eraser,
  FileImage,
  FileSearch,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  LayoutList,
  Maximize2,
  Minimize2,
  PanelLeft,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  ScanText,
  Search,
  Sparkles,
  Square,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { OCRStudioIcon } from './OCRStudioIcon';
import {
  OcrEngineSession,
  isSupportedOcrFile,
  loadDocumentFile,
  renderRotatedPreviewDataUrl,
} from './ocrEngine';
import {
  exportAsDocx,
  exportAsSearchableOcrPdf,
  exportAsTextPdf,
  exportAsTxt,
} from './ocrExport';
import {
  DocumentPage,
  LoadedDocument,
  OcrLanguage,
  OcrPreprocessMode,
  OcrProgressState,
  PreviewFitMode,
} from './ocrTypes';
import './OCRStudioApp.css';

interface TextMatch {
  pageNumber: number;
  start: number;
  end: number;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function toUnifiedEditableText(doc: LoadedDocument): string {
  if (doc.pages.length <= 1) {
    return doc.pages[0]?.text || '';
  }
  return doc.pages
    .map((p) => `--- Página ${p.pageNumber} ---\n${p.text}`)
    .join('\n\n');
}

function parseUnifiedEditableText(
  value: string,
  pages: DocumentPage[],
): DocumentPage[] {
  if (pages.length <= 1) {
    return pages.map((p, idx) => (idx === 0 ? { ...p, text: value } : p));
  }

  const headerRegex = /^---\s*Página\s+(\d+)\s*---\r?\n?/gm;
  const matches: Array<{ pageNumber: number; headerStart: number; bodyStart: number }> = [];
  let match: RegExpExecArray | null;
  while ((match = headerRegex.exec(value)) !== null) {
    matches.push({
      pageNumber: Number(match[1]),
      headerStart: match.index,
      bodyStart: match.index + match[0].length,
    });
  }

  if (matches.length === 0) {
    return pages.map((p, idx) => (idx === 0 ? { ...p, text: value } : p));
  }

  const updatedMap = new Map<number, string>();
  for (let i = 0; i < matches.length; i += 1) {
    const current = matches[i];
    const nextStart = i + 1 < matches.length ? matches[i + 1].headerStart : value.length;
    const slice = value.slice(current.bodyStart, nextStart).replace(/\n+$/, '');
    updatedMap.set(current.pageNumber, slice);
  }

  return pages.map((p) =>
    updatedMap.has(p.pageNumber) ? { ...p, text: updatedMap.get(p.pageNumber)! } : p,
  );
}

export const OCRStudioApp: React.FC = () => {
  const [doc, setDoc] = useState<LoadedDocument | null>(null);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [pageJumpInput, setPageJumpInput] = useState('1');
  const [showThumbnails, setShowThumbnails] = useState(true);

  const [language, setLanguage] = useState<OcrLanguage>('spa');
  const [preprocessMode, setPreprocessMode] = useState<OcrPreprocessMode>('original');
  const [autoOrientation, setAutoOrientation] = useState(true);

  const [fitMode, setFitMode] = useState<PreviewFitMode>('width');
  const [zoomFactor, setZoomFactor] = useState(1);
  const [viewportSize, setViewportSize] = useState({ width: 520, height: 520 });
  const [rotatedCache, setRotatedCache] = useState<
    Record<string, { dataUrl: string; width: number; height: number }>
  >({});

  const [isDragging, setIsDragging] = useState(false);
  const [progress, setProgress] = useState<OcrProgressState>({
    active: false,
    mode: null,
    currentPage: 0,
    totalPages: 0,
    percent: 0,
    statusLabel: '',
  });
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

  const [textViewMode, setTextViewMode] = useState<'pages' | 'unified'>('pages');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const [exportOpen, setExportOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const exportDropdownRef = useRef<HTMLDivElement>(null);
  const pageTextareaRefs = useRef<Record<number, HTMLTextAreaElement | null>>({});
  const unifiedTextareaRef = useRef<HTMLTextAreaElement>(null);
  const sessionRef = useRef<OcrEngineSession | null>(null);
  const abortRef = useRef(false);
  const docIdRef = useRef<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setFeedbackToast(msg);
  }, []);

  useEffect(() => {
    if (!feedbackToast) return;
    const t = window.setTimeout(() => setFeedbackToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [feedbackToast]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      setViewportSize({
        width: Math.max(200, Math.floor(rect.width - 36)),
        height: Math.max(200, Math.floor(rect.height - 36)),
      });
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [doc, showThumbnails]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        exportDropdownRef.current &&
        !exportDropdownRef.current.contains(e.target as Node)
      ) {
        setExportOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current = true;
      sessionRef.current?.terminate();
    };
  }, []);

  const currentPage = doc?.pages[currentPageIndex] || null;

  useEffect(() => {
    setPageJumpInput(String(currentPageIndex + 1));
  }, [currentPageIndex]);

  // Generate rotated preview cache entry when rotation != 0
  useEffect(() => {
    if (!doc || !currentPage || currentPage.rotation === 0) return;
    const key = `${doc.id}:${currentPage.pageNumber}:${currentPage.rotation}`;
    if (rotatedCache[key]) return;

    let cancelled = false;
    renderRotatedPreviewDataUrl(currentPage)
      .then((res) => {
        if (!cancelled) {
          setRotatedCache((prev) => ({ ...prev, [key]: res }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [doc, currentPage, rotatedCache]);

  const activePreview = useMemo(() => {
    if (!doc || !currentPage) return null;
    if (currentPage.rotation === 0) {
      return {
        dataUrl: currentPage.baseDataUrl,
        width: currentPage.width,
        height: currentPage.height,
      };
    }
    const key = `${doc.id}:${currentPage.pageNumber}:${currentPage.rotation}`;
    return (
      rotatedCache[key] || {
        dataUrl: currentPage.baseDataUrl,
        width: currentPage.width,
        height: currentPage.height,
      }
    );
  }, [doc, currentPage, rotatedCache]);

  const displayDimensions = useMemo(() => {
    if (!activePreview) return { width: 0, height: 0, effectiveZoom: 1 };
    const natW = Math.max(1, activePreview.width);
    const natH = Math.max(1, activePreview.height);

    let scale = zoomFactor;
    if (fitMode === 'width') {
      scale = viewportSize.width / natW;
    } else if (fitMode === 'height') {
      scale = viewportSize.height / natH;
    }

    scale = Math.max(0.1, Math.min(3.5, scale));
    return {
      width: Math.round(natW * scale),
      height: Math.round(natH * scale),
      effectiveZoom: scale,
    };
  }, [activePreview, fitMode, viewportSize, zoomFactor]);

  const handleOpenFile = useCallback(async (file: File) => {
    if (!isSupportedOcrFile(file)) {
      setErrorBanner(
        `Formato no compatible (${file.name}). Usa archivos PDF, JPG, JPEG, PNG, BMP o TIFF.`,
      );
      return;
    }

    // Abort any running OCR safely
    abortRef.current = true;
    if (sessionRef.current) {
      await sessionRef.current.terminate();
      sessionRef.current = null;
    }

    setErrorBanner(null);
    setSearchQuery('');
    setActiveMatchIdx(0);
    setExportOpen(false);
    setProgress({
      active: true,
      mode: null,
      currentPage: 0,
      totalPages: 1,
      percent: 15,
      statusLabel: `Cargando "${file.name}"...`,
    });

    try {
      const loaded = await loadDocumentFile(file, (statusLabel) => {
        setProgress((prev) => ({
          ...prev,
          active: true,
          statusLabel,
          percent: Math.min(92, prev.percent + 14),
        }));
      });

      docIdRef.current = loaded.id;
      setDoc(loaded);
      setRotatedCache({});
      setCurrentPageIndex(0);
      setFitMode('width');
      setZoomFactor(1);
      setShowThumbnails(loaded.pages.length > 1);
      showToast(
        loaded.pages.length > 1
          ? `Documento cargado (${loaded.pages.length} páginas)`
          : 'Documento cargado',
      );
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar o renderizar el archivo.',
      );
    } finally {
      setProgress({
        active: false,
        mode: null,
        currentPage: 0,
        totalPages: 0,
        percent: 0,
        statusLabel: '',
      });
    }
  }, [showToast]);

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleOpenFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleOpenFile(file);
    }
  };

  const runOcrOnIndices = useCallback(
    async (pageIndices: number[], mode: 'single' | 'all') => {
      if (!doc || pageIndices.length === 0) return;

      const targetDocId = doc.id;
      const snapshotPages = doc.pages;
      abortRef.current = false;
      setErrorBanner(null);
      setExportOpen(false);

      if (!sessionRef.current) {
        sessionRef.current = new OcrEngineSession();
      }

      const total = pageIndices.length;

      try {
        for (let step = 0; step < total; step += 1) {
          if (abortRef.current || docIdRef.current !== targetDocId) {
            break;
          }

          const pageIdx = pageIndices[step];
          const targetPage = snapshotPages[pageIdx];
          if (!targetPage) continue;

          setDoc((prev) => {
            if (!prev || prev.id !== targetDocId) return prev;
            return {
              ...prev,
              pages: prev.pages.map((p, idx) =>
                idx === pageIdx
                  ? { ...p, ocrStatus: 'processing', ocrError: undefined }
                  : p,
              ),
            };
          });

          setProgress({
            active: true,
            mode,
            currentPage: step + 1,
            totalPages: total,
            percent: Math.round((step / total) * 100),
            statusLabel: `Procesando página ${targetPage.pageNumber} de ${snapshotPages.length}...`,
          });

          const result = await sessionRef.current.recognizePage(
            targetPage,
            language,
            autoOrientation,
            preprocessMode,
            (subProgress, subLabel) => {
              if (abortRef.current || docIdRef.current !== targetDocId) return;
              const clamped = Math.max(0, Math.min(1, subProgress));
              const globalPercent = Math.round(
                ((step + clamped) / total) * 100,
              );
              setProgress({
                active: true,
                mode,
                currentPage: step + 1,
                totalPages: total,
                percent: globalPercent,
                statusLabel:
                  total > 1
                    ? `Página ${targetPage.pageNumber}/${snapshotPages.length}: ${subLabel}`
                    : subLabel,
              });
            },
          );

          if (abortRef.current || docIdRef.current !== targetDocId) {
            break;
          }

          setDoc((prev) => {
            if (!prev || prev.id !== targetDocId) return prev;
            return {
              ...prev,
              pages: prev.pages.map((p, idx) =>
                idx === pageIdx
                  ? {
                      ...p,
                      text: result.text,
                      words: result.words,
                      ocrCanvasWidth: result.ocrCanvasWidth,
                      ocrCanvasHeight: result.ocrCanvasHeight,
                      confidence: result.confidence,
                      detectedAngleDeg: result.detectedAngleDeg,
                      ocrStatus: 'done',
                      ocrError: undefined,
                    }
                  : p,
              ),
            };
          });
        }

        if (!abortRef.current && docIdRef.current === targetDocId) {
          showToast(
            total === 1
              ? `OCR completado en la página ${snapshotPages[pageIndices[0]].pageNumber}`
              : `OCR completado en ${total} páginas`,
          );
        }
      } catch (err) {
        if (!abortRef.current) {
          const message =
            err instanceof Error
              ? err.message
              : 'Ocurrió un error al ejecutar el reconocimiento OCR.';
          setErrorBanner(message);
          setDoc((prev) => {
            if (!prev || prev.id !== targetDocId) return prev;
            return {
              ...prev,
              pages: prev.pages.map((p) =>
                p.ocrStatus === 'processing'
                  ? { ...p, ocrStatus: 'error', ocrError: message }
                  : p,
              ),
            };
          });
        }
      } finally {
        setProgress({
          active: false,
          mode: null,
          currentPage: 0,
          totalPages: 0,
          percent: 0,
          statusLabel: '',
        });
      }
    },
    [autoOrientation, doc, language, preprocessMode, showToast],
  );

  const handleCancelOcr = async () => {
    abortRef.current = true;
    if (sessionRef.current) {
      const s = sessionRef.current;
      sessionRef.current = null;
      await s.terminate();
    }
    setDoc((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        pages: prev.pages.map((p) =>
          p.ocrStatus === 'processing' ? { ...p, ocrStatus: 'pending' } : p,
        ),
      };
    });
    setProgress({
      active: false,
      mode: null,
      currentPage: 0,
      totalPages: 0,
      percent: 0,
      statusLabel: '',
    });
    showToast('Procesamiento OCR cancelado');
  };

  const handleRotateCurrent = (delta: -90 | 90) => {
    if (!doc || !currentPage || progress.active) return;
    const nextRot = (((currentPage.rotation + delta) % 360) + 360) % 360 as
      | 0
      | 90
      | 180
      | 270;
    setDoc((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        pages: prev.pages.map((p, idx) =>
          idx === currentPageIndex ? { ...p, rotation: nextRot } : p,
        ),
      };
    });
  };

  const handleZoomStep = (direction: 1 | -1) => {
    const base = displayDimensions.effectiveZoom || 1;
    const next = Math.max(0.2, Math.min(3.5, Math.round((base + direction * 0.15) * 100) / 100));
    setFitMode('custom');
    setZoomFactor(next);
  };

  const goToPage = (targetIndex: number) => {
    if (!doc) return;
    const clamped = Math.max(0, Math.min(doc.pages.length - 1, targetIndex));
    setCurrentPageIndex(clamped);
  };

  const handlePageJumpCommit = () => {
    if (!doc) return;
    const parsed = parseInt(pageJumpInput, 10);
    if (!Number.isNaN(parsed)) {
      goToPage(parsed - 1);
    } else {
      setPageJumpInput(String(currentPageIndex + 1));
    }
  };

  const handleUpdatePageText = (pageNumber: number, value: string) => {
    setDoc((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        pages: prev.pages.map((p) =>
          p.pageNumber === pageNumber ? { ...p, text: value } : p,
        ),
      };
    });
  };

  const handleClearText = () => {
    if (!doc) return;
    setDoc((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        pages: prev.pages.map((p) => ({
          ...p,
          text: '',
          words: [],
          confidence: null,
          detectedAngleDeg: null,
          ocrStatus: 'pending',
        })),
      };
    });
    setSearchQuery('');
    setActiveMatchIdx(0);
    showToast('Texto reconocido limpiado');
  };

  const unifiedText = useMemo(() => {
    if (!doc) return '';
    return toUnifiedEditableText(doc);
  }, [doc]);

  const handleCopyAllText = async () => {
    if (!doc) return;
    const content = unifiedText.trim();
    if (!content) {
      showToast('No hay texto reconocido para copiar');
      return;
    }
    try {
      await navigator.clipboard.writeText(content);
      showToast('Texto copiado al portapapeles');
    } catch {
      setErrorBanner('No se pudo acceder al portapapeles del navegador.');
    }
  };

  const handleCopyPageText = async (page: DocumentPage) => {
    if (!page.text.trim()) return;
    try {
      await navigator.clipboard.writeText(page.text);
      showToast(`Texto de página ${page.pageNumber} copiado`);
    } catch {
      setErrorBanner('No se pudo copiar al portapapeles.');
    }
  };

  // Search matches
  const searchMatches = useMemo<TextMatch[]>(() => {
    if (!doc) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    const results: TextMatch[] = [];
    if (textViewMode === 'unified') {
      const hay = unifiedText.toLowerCase();
      let pos = 0;
      while (true) {
        const idx = hay.indexOf(q, pos);
        if (idx === -1) break;
        results.push({ pageNumber: 0, start: idx, end: idx + q.length });
        pos = idx + Math.max(1, q.length);
      }
      return results;
    }

    for (const p of doc.pages) {
      const hay = p.text.toLowerCase();
      let pos = 0;
      while (true) {
        const idx = hay.indexOf(q, pos);
        if (idx === -1) break;
        results.push({ pageNumber: p.pageNumber, start: idx, end: idx + q.length });
        pos = idx + Math.max(1, q.length);
      }
    }
    return results;
  }, [doc, searchQuery, textViewMode, unifiedText]);

  useEffect(() => {
    setActiveMatchIdx(0);
  }, [searchQuery, textViewMode]);

  const focusMatch = useCallback(
    (index: number) => {
      if (searchMatches.length === 0) return;
      const wrapped =
        ((index % searchMatches.length) + searchMatches.length) %
        searchMatches.length;
      setActiveMatchIdx(wrapped);
      const match = searchMatches[wrapped];

      if (textViewMode === 'unified') {
        const ta = unifiedTextareaRef.current;
        if (ta) {
          ta.focus();
          ta.setSelectionRange(match.start, match.end);
        }
        return;
      }

      if (doc) {
        const pageIdx = doc.pages.findIndex((p) => p.pageNumber === match.pageNumber);
        if (pageIdx !== -1) setCurrentPageIndex(pageIdx);
      }

      const ta = pageTextareaRefs.current[match.pageNumber];
      if (ta) {
        ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
        ta.focus();
        ta.setSelectionRange(match.start, match.end);
      }
    },
    [doc, searchMatches, textViewMode],
  );

  const handleExport = async (
    kind: 'txt' | 'docx' | 'text-pdf' | 'ocr-pdf',
  ) => {
    if (!doc || isExporting) return;
    setExportOpen(false);
    setErrorBanner(null);
    setIsExporting(true);
    try {
      if (kind === 'txt') {
        exportAsTxt(doc);
        showToast('Archivo .TXT exportado');
      } else if (kind === 'docx') {
        await exportAsDocx(doc);
        showToast('Documento .DOCX exportado');
      } else if (kind === 'text-pdf') {
        exportAsTextPdf(doc);
        showToast('PDF con texto exportado');
      } else if (kind === 'ocr-pdf') {
        await exportAsSearchableOcrPdf(doc);
        showToast('PDF con texto OCR incorporado exportado');
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'Error al exportar el documento.',
      );
    } finally {
      setIsExporting(false);
    }
  };

  // Document-wide stats
  const stats = useMemo(() => {
    if (!doc) {
      return { totalWords: 0, totalChars: 0, avgConfidence: null as number | null, recognizedCount: 0 };
    }
    let totalWords = 0;
    let totalChars = 0;
    let confSum = 0;
    let confCount = 0;
    let recognizedCount = 0;

    for (const p of doc.pages) {
      totalWords += countWords(p.text);
      totalChars += p.text.length;
      if (p.ocrStatus === 'done') recognizedCount += 1;
      if (typeof p.confidence === 'number' && p.text.trim().length > 0) {
        confSum += p.confidence;
        confCount += 1;
      }
    }

    return {
      totalWords,
      totalChars,
      avgConfidence: confCount > 0 ? Math.round(confSum / confCount) : null,
      recognizedCount,
    };
  }, [doc]);

  const hasAnyText = Boolean(doc && doc.pages.some((p) => p.text.trim().length > 0));

  return (
    <div className="ocrstudio-root">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.bmp,.tif,.tiff,application/pdf,image/jpeg,image/png,image/bmp,image/tiff"
        className="hidden"
        onChange={handleFileInputChange}
      />

      {/* Top Header */}
      <header className="ocrstudio-header">
        <div className="ocrstudio-brand">
          <OCRStudioIcon size={30} />
          <div className="min-w-0">
            <div className="ocrstudio-brand-title">OCR STUDIO</div>
            <div className="ocrstudio-brand-sub">
              {doc
                ? `${doc.name} · ${doc.pages.length} ${doc.pages.length === 1 ? 'página' : 'páginas'} · ${formatBytes(doc.size)}`
                : 'Reconocimiento óptico de caracteres profesional'}
            </div>
          </div>
        </div>

        <div className="ocrstudio-controls-row">
          {feedbackToast && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
              <Check size={13} />
              {feedbackToast}
            </span>
          )}
          <button
            type="button"
            className="ocrstudio-btn ocrstudio-btn-primary"
            onClick={() => fileInputRef.current?.click()}
            disabled={progress.active}
          >
            <FolderOpen size={15} />
            Abrir archivo
          </button>
        </div>
      </header>

      {/* Processing Toolbar */}
      <div className="ocrstudio-toolbar">
        <div className="ocrstudio-toolbar-group">
          <select
            aria-label="Idioma de reconocimiento"
            className="ocrstudio-select"
            value={language}
            disabled={progress.active}
            onChange={(e) => setLanguage(e.target.value as OcrLanguage)}
            title="Idioma OCR"
          >
            <option value="spa">Idioma: Español</option>
            <option value="eng">Idioma: Inglés</option>
            <option value="spa+eng">Idioma: Español + Inglés</option>
          </select>

          <select
            aria-label="Modo de preprocesamiento"
            className="ocrstudio-select"
            value={preprocessMode}
            disabled={progress.active}
            onChange={(e) => setPreprocessMode(e.target.value as OcrPreprocessMode)}
            title="Optimización de imagen antes del OCR"
          >
            <option value="original">Entrada: Imagen original</option>
            <option value="enhanced">Entrada: Escaneo / alto contraste</option>
          </select>

          <button
            type="button"
            className={`ocrstudio-toggle ${autoOrientation ? 'active' : ''}`}
            disabled={progress.active}
            onClick={() => setAutoOrientation((prev) => !prev)}
            title="Detectar y corregir inclinación u orientación automáticamente"
          >
            <Sparkles size={14} />
            Auto-orientación
          </button>
        </div>

        <div className="ocrstudio-divider" />

        <div className="ocrstudio-toolbar-group">
          <button
            type="button"
            className="ocrstudio-btn ocrstudio-btn-primary"
            disabled={!doc || progress.active}
            onClick={() => void runOcrOnIndices([currentPageIndex], 'single')}
            title="Ejecutar OCR en la página visible"
          >
            <Play size={14} />
            Reconocer página
          </button>

          {doc && doc.pages.length > 1 && (
            <button
              type="button"
              className="ocrstudio-btn ocrstudio-btn-accent-soft"
              disabled={!doc || progress.active}
              onClick={() =>
                void runOcrOnIndices(
                  doc.pages.map((_, idx) => idx),
                  'all',
                )
              }
              title="Ejecutar OCR secuencial en todas las páginas del documento"
            >
              <ScanText size={14} />
              Reconocer documento ({doc.pages.length})
            </button>
          )}

          <button
            type="button"
            className="ocrstudio-btn"
            disabled={!doc || progress.active}
            onClick={() =>
              void runOcrOnIndices(
                doc ? doc.pages.map((_, idx) => idx) : [],
                doc && doc.pages.length > 1 ? 'all' : 'single',
              )
            }
            title="Reprocesar el documento con la configuración actual"
          >
            <RefreshCw size={14} />
            Reprocesar
          </button>

          {progress.active && (
            <button
              type="button"
              className="ocrstudio-btn text-rose-700 border-rose-200 bg-rose-50 hover:bg-rose-100"
              onClick={() => void handleCancelOcr()}
            >
              <Square size={13} />
              Cancelar
            </button>
          )}
        </div>

        <div className="ocrstudio-divider" />

        <div className="ocrstudio-toolbar-group">
          <button
            type="button"
            className="ocrstudio-btn"
            disabled={!hasAnyText}
            onClick={() => void handleCopyAllText()}
          >
            <Copy size={14} />
            Copiar texto
          </button>

          <button
            type="button"
            className="ocrstudio-btn"
            disabled={!hasAnyText || progress.active}
            onClick={handleClearText}
          >
            <Eraser size={14} />
            Limpiar texto
          </button>

          <div className="ocrstudio-dropdown" ref={exportDropdownRef}>
            <button
              type="button"
              className="ocrstudio-btn"
              disabled={!doc || progress.active || isExporting}
              onClick={() => setExportOpen((prev) => !prev)}
            >
              <Download size={14} />
              {isExporting ? 'Exportando...' : 'Exportar'}
              <ChevronDown size={13} />
            </button>

            {exportOpen && (
              <div className="ocrstudio-dropdown-menu" role="menu">
                <button
                  type="button"
                  className="ocrstudio-dropdown-item"
                  onClick={() => void handleExport('txt')}
                >
                  <FileText size={16} className="text-slate-600 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      Texto plano (.TXT)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Archivo UTF-8 listo para cualquier editor
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  className="ocrstudio-dropdown-item"
                  onClick={() => void handleExport('docx')}
                >
                  <FileSpreadsheet size={16} className="text-blue-600 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      Documento Word (.DOCX)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Conserva párrafos y saltos de página
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  className="ocrstudio-dropdown-item"
                  onClick={() => void handleExport('text-pdf')}
                >
                  <FileText size={16} className="text-rose-600 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      PDF con texto (.PDF)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Documento PDF limpio con el texto extraído
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  className="ocrstudio-dropdown-item"
                  onClick={() => void handleExport('ocr-pdf')}
                >
                  <FileSearch size={16} className="text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      PDF con texto OCR incorporado (.PDF)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Imagen original + capa de texto seleccionable y buscable
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Progress Strip */}
      {progress.active && (
        <div className="ocrstudio-progress-bar-wrap">
          <div className="ocrstudio-progress-meta">
            <span className="font-medium text-slate-800">
              {progress.statusLabel}
            </span>
            <span className="font-semibold text-[#0067c0]">
              {progress.percent}%
            </span>
          </div>
          <div className="ocrstudio-progress-track">
            <div
              className="ocrstudio-progress-fill"
              style={{ width: `${Math.max(4, Math.min(100, progress.percent))}%` }}
            />
          </div>
        </div>
      )}

      {/* Error Alert Banner */}
      {errorBanner && (
        <div className="flex items-center justify-between gap-3 px-3.5 py-2 bg-rose-50 border-b border-rose-200 text-rose-800 text-xs shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle size={15} className="shrink-0 text-rose-600" />
            <span className="truncate">{errorBanner}</span>
          </div>
          <button
            type="button"
            className="p-1 rounded hover:bg-rose-100 text-rose-700"
            onClick={() => setErrorBanner(null)}
            aria-label="Cerrar aviso"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Two-Panel Workspace */}
      <main className="ocrstudio-workspace">
        {/* LEFT PANEL: Document Preview */}
        <section className="ocrstudio-panel">
          <div className="ocrstudio-panel-header">
            <div className="ocrstudio-panel-title">
              <FileImage size={15} className="text-[#0067c0]" />
              Vista previa del documento
            </div>

            <div className="ocrstudio-controls-row">
              {doc && doc.pages.length > 1 && (
                <>
                  <button
                    type="button"
                    className={`ocrstudio-btn ocrstudio-btn-icon ${
                      showThumbnails ? 'ocrstudio-btn-accent-soft' : ''
                    }`}
                    onClick={() => setShowThumbnails((prev) => !prev)}
                    title="Mostrar u ocultar miniaturas"
                  >
                    <PanelLeft size={14} />
                  </button>
                  <button
                    type="button"
                    className="ocrstudio-btn ocrstudio-btn-icon"
                    disabled={currentPageIndex === 0}
                    onClick={() => goToPage(currentPageIndex - 1)}
                    title="Página anterior"
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <div className="flex items-center gap-1 text-xs text-slate-600">
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label="Ir a página"
                      className="ocrstudio-page-input"
                      value={pageJumpInput}
                      onChange={(e) => setPageJumpInput(e.target.value)}
                      onBlur={handlePageJumpCommit}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handlePageJumpCommit();
                      }}
                    />
                    <span>/ {doc.pages.length}</span>
                  </div>
                  <button
                    type="button"
                    className="ocrstudio-btn ocrstudio-btn-icon"
                    disabled={currentPageIndex >= doc.pages.length - 1}
                    onClick={() => goToPage(currentPageIndex + 1)}
                    title="Página siguiente"
                  >
                    <ChevronRight size={15} />
                  </button>
                  <div className="ocrstudio-divider" />
                </>
              )}

              <button
                type="button"
                className="ocrstudio-btn ocrstudio-btn-icon"
                disabled={!doc}
                onClick={() => handleZoomStep(-1)}
                title="Alejar"
              >
                <ZoomOut size={14} />
              </button>
              <span className="text-xs font-semibold text-slate-700 min-w-[42px] text-center">
                {doc ? `${Math.round(displayDimensions.effectiveZoom * 100)}%` : '100%'}
              </span>
              <button
                type="button"
                className="ocrstudio-btn ocrstudio-btn-icon"
                disabled={!doc}
                onClick={() => handleZoomStep(1)}
                title="Acercar"
              >
                <ZoomIn size={14} />
              </button>

              <button
                type="button"
                className={`ocrstudio-btn ocrstudio-btn-icon ${
                  fitMode === 'width' ? 'ocrstudio-btn-accent-soft' : ''
                }`}
                disabled={!doc}
                onClick={() => setFitMode('width')}
                title="Ajustar al ancho"
              >
                <Maximize2 size={13} />
              </button>
              <button
                type="button"
                className={`ocrstudio-btn ocrstudio-btn-icon ${
                  fitMode === 'height' ? 'ocrstudio-btn-accent-soft' : ''
                }`}
                disabled={!doc}
                onClick={() => setFitMode('height')}
                title="Ajustar al alto"
              >
                <Minimize2 size={13} />
              </button>

              <div className="ocrstudio-divider" />

              <button
                type="button"
                className="ocrstudio-btn ocrstudio-btn-icon"
                disabled={!doc || progress.active}
                onClick={() => handleRotateCurrent(-90)}
                title="Rotar 90° a la izquierda"
              >
                <RotateCcw size={14} />
              </button>
              <button
                type="button"
                className="ocrstudio-btn ocrstudio-btn-icon"
                disabled={!doc || progress.active}
                onClick={() => handleRotateCurrent(90)}
                title="Rotar 90° a la derecha"
              >
                <RotateCw size={14} />
              </button>
            </div>
          </div>

          <div className="ocrstudio-preview-body">
            {doc && doc.pages.length > 1 && showThumbnails && (
              <aside className="ocrstudio-thumbs" aria-label="Miniaturas de páginas">
                {doc.pages.map((p, idx) => (
                  <button
                    key={p.pageNumber}
                    type="button"
                    className={`ocrstudio-thumb-btn ${
                      idx === currentPageIndex ? 'active' : ''
                    }`}
                    onClick={() => setCurrentPageIndex(idx)}
                  >
                    <img
                      src={p.baseDataUrl}
                      alt={`Página ${p.pageNumber}`}
                      className="ocrstudio-thumb-img"
                      style={
                        p.rotation
                          ? { transform: `rotate(${p.rotation}deg)` }
                          : undefined
                      }
                    />
                    <div className="flex items-center justify-between w-full px-0.5">
                      <span className="ocrstudio-thumb-label">Pág. {p.pageNumber}</span>
                      {p.ocrStatus === 'done' && (
                        <span
                          className="w-2 h-2 rounded-full bg-emerald-500"
                          title="OCR completado"
                        />
                      )}
                      {p.ocrStatus === 'processing' && (
                        <span
                          className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"
                          title="Procesando"
                        />
                      )}
                    </div>
                  </button>
                ))}
              </aside>
            )}

            <div
              ref={viewportRef}
              className={`ocrstudio-viewport ${isDragging ? 'drag-active' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!isDragging) setIsDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (e.currentTarget === e.target) setIsDragging(false);
              }}
              onDrop={handleDrop}
            >
              {!doc || !activePreview ? (
                <div
                  role="button"
                  tabIndex={0}
                  className="ocrstudio-drop-empty"
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                >
                  <div className="mx-auto w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center mb-3.5">
                    <OCRStudioIcon size={34} />
                  </div>
                  <h2 className="text-sm font-semibold text-slate-900 mb-1">
                    Arrastra un documento o haz clic para abrir
                  </h2>
                  <p className="text-xs text-slate-500 leading-relaxed mb-3.5">
                    Compatible con PDF multipágina, JPG, JPEG, PNG, BMP y TIFF.
                    Procesamiento OCR local directo sobre el documento.
                  </p>
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0067c0] text-white text-xs font-semibold">
                    <FolderOpen size={14} />
                    Seleccionar archivo
                  </span>
                </div>
              ) : (
                <div className="ocrstudio-page-sheet">
                  <img
                    src={activePreview.dataUrl}
                    alt={`${doc.name} - Página ${currentPage?.pageNumber}`}
                    draggable={false}
                    style={{
                      width: `${displayDimensions.width}px`,
                      height: `${displayDimensions.height}px`,
                      maxWidth: 'none',
                      display: 'block',
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        </section>

        {/* RIGHT PANEL: Recognized Text */}
        <section className="ocrstudio-panel">
          <div className="ocrstudio-panel-header">
            <div className="ocrstudio-panel-title">
              <ScanText size={15} className="text-[#0067c0]" />
              Texto reconocido
            </div>

            <div className="ocrstudio-controls-row">
              <button
                type="button"
                className={`ocrstudio-toggle ${
                  textViewMode === 'pages' ? 'active' : ''
                }`}
                onClick={() => setTextViewMode('pages')}
              >
                <LayoutList size={13} />
                Por páginas
              </button>
              <button
                type="button"
                className={`ocrstudio-toggle ${
                  textViewMode === 'unified' ? 'active' : ''
                }`}
                onClick={() => setTextViewMode('unified')}
              >
                <FileText size={13} />
                Texto continuo
              </button>
            </div>
          </div>

          {/* Search Inside Recognized Text */}
          <div className="ocrstudio-search-bar">
            <div className="ocrstudio-search-input-wrap">
              <Search size={13} className="text-slate-400 shrink-0" />
              <input
                type="text"
                placeholder="Buscar palabras en el texto reconocido..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    focusMatch(e.shiftKey ? activeMatchIdx - 1 : activeMatchIdx + 1);
                  }
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="text-slate-400 hover:text-slate-600"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpiar búsqueda"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {searchQuery.trim() && (
              <>
                <span className="text-xs font-medium text-slate-600 px-1">
                  {searchMatches.length > 0
                    ? `${activeMatchIdx + 1} / ${searchMatches.length}`
                    : '0 coincidencias'}
                </span>
                <button
                  type="button"
                  className="ocrstudio-btn ocrstudio-btn-icon"
                  disabled={searchMatches.length === 0}
                  onClick={() => focusMatch(activeMatchIdx - 1)}
                  title="Coincidencia anterior"
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  className="ocrstudio-btn ocrstudio-btn-icon"
                  disabled={searchMatches.length === 0}
                  onClick={() => focusMatch(activeMatchIdx + 1)}
                  title="Siguiente coincidencia"
                >
                  <ChevronRight size={14} />
                </button>
              </>
            )}
          </div>

          <div className="ocrstudio-editor-scroll">
            {!doc ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-6 text-slate-400">
                <ScanText size={32} className="mb-2.5 text-slate-300" />
                <p className="text-xs font-medium text-slate-500">
                  Abre un PDF o imagen y pulsa &ldquo;Reconocer página&rdquo; para
                  extraer y editar el texto.
                </p>
              </div>
            ) : textViewMode === 'unified' ? (
              <textarea
                ref={unifiedTextareaRef}
                className="ocrstudio-unified-textarea"
                value={unifiedText}
                placeholder="Aquí aparecerá el texto reconocido del documento..."
                onChange={(e) => {
                  const val = e.target.value;
                  setDoc((prev) =>
                    prev
                      ? {
                          ...prev,
                          pages: parseUnifiedEditableText(val, prev.pages),
                        }
                      : prev,
                  );
                }}
              />
            ) : (
              doc.pages.map((page, idx) => {
                const isActive = idx === currentPageIndex;
                const wordsCount = countWords(page.text);
                return (
                  <div
                    key={page.pageNumber}
                    className={`ocrstudio-page-card ${isActive ? 'active' : ''}`}
                    onClick={() => setCurrentPageIndex(idx)}
                  >
                    <div className="ocrstudio-page-card-head">
                      <div className="flex items-center gap-2 text-slate-700 font-semibold">
                        <span>Página {page.pageNumber}</span>
                        <span className="text-[11px] font-normal text-slate-500">
                          · {wordsCount} palabras
                          {typeof page.confidence === 'number'
                            ? ` · Confianza ${page.confidence}%`
                            : ''}
                          {page.detectedAngleDeg
                            ? ` · Ángulo ${page.detectedAngleDeg}°`
                            : ''}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          className="ocrstudio-btn h-6 px-2 text-[11px]"
                          disabled={progress.active}
                          onClick={(e) => {
                            e.stopPropagation();
                            setCurrentPageIndex(idx);
                            void runOcrOnIndices([idx], 'single');
                          }}
                        >
                          <Play size={11} />
                          {page.ocrStatus === 'done' ? 'Re-OCR' : 'OCR'}
                        </button>
                        <button
                          type="button"
                          className="ocrstudio-btn h-6 px-2 text-[11px]"
                          disabled={!page.text.trim()}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleCopyPageText(page);
                          }}
                        >
                          <Copy size={11} />
                        </button>
                      </div>
                    </div>

                    <textarea
                      ref={(el) => {
                        pageTextareaRefs.current[page.pageNumber] = el;
                      }}
                      className="ocrstudio-textarea"
                      rows={doc.pages.length === 1 ? 18 : 9}
                      value={page.text}
                      placeholder={
                        page.ocrStatus === 'processing'
                          ? 'Reconociendo texto de esta página...'
                          : `Sin texto aún en la página ${page.pageNumber}. Pulsa OCR para analizar.`
                      }
                      onChange={(e) =>
                        handleUpdatePageText(page.pageNumber, e.target.value)
                      }
                    />
                  </div>
                );
              })
            )}
          </div>
        </section>
      </main>

      {/* Bottom Status Bar */}
      <footer className="ocrstudio-statusbar">
        <div className="flex items-center gap-3 flex-wrap">
          <span>
            {doc
              ? `Archivo: ${doc.name} (${doc.extension})`
              : 'Sin documento cargado'}
          </span>
          {currentPage && (
            <span>
              Resolución: {currentPage.width} × {currentPage.height} px
              {currentPage.rotation !== 0 ? ` · Rotación ${currentPage.rotation}°` : ''}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <span>{stats.totalWords} palabras</span>
          <span>{stats.totalChars} caracteres</span>
          {doc && (
            <span>
              Páginas procesadas: {stats.recognizedCount}/{doc.pages.length}
            </span>
          )}
          {stats.avgConfidence !== null && (
            <span>Confianza media: {stats.avgConfidence}%</span>
          )}
        </div>
      </footer>
    </div>
  );
};
