import { useEffect, useState } from 'react';
import { FileItem } from '../types/os';

export type FileVisualCategory =
  | 'folder'
  | 'app'
  | 'image'
  | 'pdf'
  | 'text'
  | 'markdown'
  | 'rtf'
  | 'document'
  | 'spreadsheet'
  | 'csv'
  | 'presentation'
  | 'json'
  | 'xml'
  | 'video'
  | 'audio'
  | 'code'
  | 'archive'
  | 'shortcut'
  | 'unknown';

export type FileOpenTarget =
  | 'folder'
  | 'app'
  | 'htmlapp'
  | 'mediaviewer'
  | 'mediaplayer'
  | 'notepad'
  | 'writer'
  | 'calc'
  | 'impress'
  | 'unsupported';

export interface FileClassification {
  category: FileVisualCategory;
  extension: string;
  badgeText: string;
  typeLabel: string;
  accentColor: string;
  softBg: string;
  canThumbnail: boolean;
  isVectorImage: boolean;
  isAnimatedImage: boolean;
  openTarget: FileOpenTarget;
}

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'svg', 'ico', 'avif', 'tif', 'tiff']);
const THUMB_IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'svg', 'ico', 'avif']);
const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov', 'avi', 'mkv', 'm4v']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac']);
const DOC_EXTS = new Set(['doc', 'docx', 'odt']);
const SHEET_EXTS = new Set(['xls', 'xlsx', 'ods']);
const PRES_EXTS = new Set(['ppt', 'pptx', 'odp']);
const CODE_EXTS = new Set(['js', 'ts', 'jsx', 'tsx', 'css', 'scss', 'py', 'html', 'htm', 'sql', 'sh', 'java', 'c', 'cpp']);
const ARCHIVE_EXTS = new Set(['zip', 'rar', '7z', 'tar', 'gz']);
const PLAIN_TEXT_EXTS = new Set(['txt', 'log', 'ini', 'conf', 'cfg', 'env']);

export function extractExtension(item: Pick<FileItem, 'name' | 'extension'>): string {
  const parts = item.name.split('.');
  if (parts.length > 1) {
    const fromName = parts.pop()!.toLowerCase().trim();
    if (fromName) return fromName;
  }
  if (item.extension && item.extension.trim()) {
    return item.extension.toLowerCase().replace(/^\./, '').trim();
  }
  return '';
}

export function formatFileSize(bytes?: number, isFolder?: boolean): string {
  if (isFolder) return '-';
  if (bytes === undefined || bytes === null || Number.isNaN(bytes)) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function classifyFile(item: FileItem): FileClassification {
  if (item.type === 'folder') {
    return {
      category: 'folder',
      extension: '',
      badgeText: '',
      typeLabel: 'Carpeta de archivos',
      accentColor: '#F59E0B',
      softBg: 'rgba(245, 158, 11, 0.14)',
      canThumbnail: false,
      isVectorImage: false,
      isAnimatedImage: false,
      openTarget: 'folder',
    };
  }

  if (item.appId) {
    return {
      category: 'app',
      extension: 'APP',
      badgeText: 'APP',
      typeLabel: 'Aplicación',
      accentColor: '#2563EB',
      softBg: 'rgba(37, 99, 235, 0.14)',
      canThumbnail: false,
      isVectorImage: false,
      isAnimatedImage: false,
      openTarget: 'app',
    };
  }

  if (item.htmlAppId && item.htmlUrl) {
    return {
      category: 'app',
      extension: 'HTML',
      badgeText: 'APP',
      typeLabel: 'Programa HTML',
      accentColor: '#0284C7',
      softBg: 'rgba(2, 132, 199, 0.14)',
      canThumbnail: false,
      isVectorImage: false,
      isAnimatedImage: false,
      openTarget: 'htmlapp',
    };
  }

  const ext = extractExtension(item);
  const contentLower = (item.content || '').slice(0, 80).toLowerCase();
  const isDataImage = contentLower.startsWith('data:image/');
  const isDataPdf = contentLower.startsWith('data:application/pdf');
  const isDataVideo = contentLower.startsWith('data:video/');
  const isDataAudio = contentLower.startsWith('data:audio/');

  if (ext === 'pdf' || isDataPdf) {
    return {
      category: 'pdf',
      extension: 'PDF',
      badgeText: 'PDF',
      typeLabel: 'Documento PDF',
      accentColor: '#E5484D',
      softBg: 'rgba(229, 72, 77, 0.14)',
      canThumbnail: false,
      isVectorImage: false,
      isAnimatedImage: false,
      openTarget: 'mediaviewer',
    };
  }

  if (IMAGE_EXTS.has(ext) || isDataImage) {
    const upper = (ext || 'IMG').toUpperCase();
    const isSvg = ext === 'svg' || contentLower.startsWith('data:image/svg') || contentLower.trimStart().startsWith('<svg');
    const isGif = ext === 'gif' || contentLower.startsWith('data:image/gif');
    return {
      category: 'image',
      extension: upper,
      badgeText: upper,
      typeLabel: ext ? `Imagen ${upper}` : 'Archivo de imagen',
      accentColor: '#0284C7',
      softBg: 'rgba(2, 132, 199, 0.14)',
      canThumbnail: THUMB_IMAGE_EXTS.has(ext) || isDataImage || isSvg,
      isVectorImage: isSvg,
      isAnimatedImage: isGif,
      openTarget: 'mediaviewer',
    };
  }

  if (ext === 'md' || ext === 'markdown') {
    return {
      category: 'markdown',
      extension: 'MD',
      badgeText: 'MD',
      typeLabel: 'Documento Markdown',
      accentColor: '#1D4ED8',
      softBg: 'rgba(29, 78, 216, 0.14)',
      canThumbnail: false,
      isVectorImage: false,
      isAnimatedImage: false,
      openTarget: 'notepad',
    };
  }

  if (ext === 'rtf') {
    return {
      category: 'rtf',
      extension: 'RTF',
      badgeText: 'RTF',
      typeLabel: 'Documento de texto enriquecido',
      accentColor: '#4F46E5',
      softBg: 'rgba(79, 70, 229, 0.14)',
      canThumbnail: false,
      isVectorImage: false,
      isAnimatedImage: false,
      openTarget: 'notepad',
    };
  }

  if (PLAIN_TEXT_EXTS.has(ext) || !ext) {
    const upper = (ext || 'TXT').toUpperCase();
    return {
      category: 'text',
      extension: upper,
      badgeText: upper,
      typeLabel: ext === 'log' ? 'Archivo de registro' : ext === 'ini' || ext === 'conf' || ext === 'cfg' ? 'Archivo de configuración' : 'Documento de texto',
      accentColor: '#3286DB',
      softBg: 'rgba(50, 134, 219, 0.14)',
      canThumbnail: false,
      isVectorImage: false,
      isAnimatedImage: false,
      openTarget: 'notepad',
    };
  }

  if (DOC_EXTS.has(ext)) {
    const upper = ext.toUpperCase();
    return {
      category: 'document',
      extension: upper,
      badgeText: upper,
      typeLabel: ext === 'odt' ? 'Documento OpenDocument' : 'Documento de Word',
      accentColor: '#3286DB',
      softBg: 'rgba(50, 134, 219, 0.14)',
      canThumbnail: false,
      isVectorImage: false,
      isAnimatedImage: false,
      openTarget: ext === 'odt' ? 'writer' : 'notepad',
    };
  }

  if (ext === 'csv') {
    return {
      category: 'csv',
      extension: 'CSV',
      badgeText: 'CSV',
      typeLabel: 'Archivo de datos CSV',
      accentColor: '#16A36A',
      softBg: 'rgba(22, 163, 106, 0.14)',
      canThumbnail: false,
      isVectorImage: false,
      isAnimatedImage: false,
      openTarget: 'notepad',
    };
  }

  if (SHEET_EXTS.has(ext)) {
    const upper = ext.toUpperCase();
    return {
      category: 'spreadsheet',
      extension: upper,
      badgeText: upper,
      typeLabel: ext === 'ods' ? 'Hoja de cálculo OpenDocument' : 'Hoja de cálculo Excel',
      accentColor: '#16A36A',
      softBg: 'rgba(22, 163, 106, 0.14)',
      canThumbnail: false,
      isVectorImage: false,
      isAnimatedImage: false,
      openTarget: ext === 'ods' ? 'calc' : 'notepad',
    };
  }

  if (PRES_EXTS.has(ext)) {
    const upper = ext.toUpperCase();
    return {
      category: 'presentation',
      extension: upper,
      badgeText: upper,
      typeLabel: ext === 'odp' ? 'Presentación OpenDocument' : 'Presentación PowerPoint',
      accentColor: '#EA580C',
      softBg: 'rgba(234, 88, 12, 0.14)',
      canThumbnail: false,
      isVectorImage: false,
      isAnimatedImage: false,
      openTarget: ext === 'odp' ? 'impress' : 'unsupported',
    };
  }

  if (ext === 'json') {
    return {
      category: 'json',
      extension: 'JSON',
      badgeText: 'JSON',
      typeLabel: 'Archivo de datos JSON',
      accentColor: '#CA8A04',
      softBg: 'rgba(202, 138, 4, 0.15)',
      canThumbnail: false,
      isVectorImage: false,
      isAnimatedImage: false,
      openTarget: 'notepad',
    };
  }

  if (ext === 'xml') {
    return {
      category: 'xml',
      extension: 'XML',
      badgeText: 'XML',
      typeLabel: 'Documento XML',
      accentColor: '#0891B2',
      softBg: 'rgba(8, 145, 178, 0.14)',
      canThumbnail: false,
      isVectorImage: false,
      isAnimatedImage: false,
      openTarget: 'notepad',
    };
  }

  if (VIDEO_EXTS.has(ext) || isDataVideo) {
    const upper = (ext || 'VID').toUpperCase();
    return {
      category: 'video',
      extension: upper,
      badgeText: upper,
      typeLabel: `Archivo de video ${upper}`,
      accentColor: '#8B5CF6',
      softBg: 'rgba(139, 92, 246, 0.14)',
      canThumbnail: false,
      isVectorImage: false,
      isAnimatedImage: false,
      openTarget: 'mediaplayer',
    };
  }

  if (AUDIO_EXTS.has(ext) || isDataAudio) {
    const upper = (ext || 'AUD').toUpperCase();
    return {
      category: 'audio',
      extension: upper,
      badgeText: upper,
      typeLabel: `Archivo de audio ${upper}`,
      accentColor: '#D97706',
      softBg: 'rgba(217, 119, 6, 0.14)',
      canThumbnail: false,
      isVectorImage: false,
      isAnimatedImage: false,
      openTarget: 'mediaplayer',
    };
  }

  if (CODE_EXTS.has(ext)) {
    const upper = ext.toUpperCase();
    return {
      category: 'code',
      extension: upper,
      badgeText: upper,
      typeLabel: `Archivo de código ${upper}`,
      accentColor: '#0D9488',
      softBg: 'rgba(13, 148, 136, 0.14)',
      canThumbnail: false,
      isVectorImage: false,
      isAnimatedImage: false,
      openTarget: 'notepad',
    };
  }

  if (ARCHIVE_EXTS.has(ext)) {
    const upper = ext.toUpperCase();
    return {
      category: 'archive',
      extension: upper,
      badgeText: upper,
      typeLabel: `Archivo comprimido ${upper}`,
      accentColor: '#A78BFA',
      softBg: 'rgba(167, 139, 250, 0.16)',
      canThumbnail: false,
      isVectorImage: false,
      isAnimatedImage: false,
      openTarget: 'unsupported',
    };
  }

  if (ext === 'lnk') {
    return {
      category: 'shortcut',
      extension: 'LNK',
      badgeText: 'LNK',
      typeLabel: 'Acceso directo',
      accentColor: '#64748B',
      softBg: 'rgba(100, 116, 139, 0.14)',
      canThumbnail: false,
      isVectorImage: false,
      isAnimatedImage: false,
      openTarget: 'unsupported',
    };
  }

  const upper = ext ? ext.toUpperCase().slice(0, 5) : 'FILE';
  return {
    category: 'unknown',
    extension: upper,
    badgeText: upper,
    typeLabel: ext ? `Archivo ${upper}` : 'Archivo',
    accentColor: '#64748B',
    softBg: 'rgba(100, 116, 139, 0.14)',
    canThumbnail: false,
    isVectorImage: false,
    isAnimatedImage: false,
    openTarget: 'notepad',
  };
}

// =====================================================================
// Bounded LRU Thumbnail Cache & Optimized Downscaling Generator
// =====================================================================

interface ThumbnailEntry {
  url: string;
  isObjectUrl: boolean;
  isTransparentOrVector: boolean;
  failed: boolean;
}

const MAX_CACHE_ENTRIES = 150;
const MAX_THUMB_DIM = 200;
const thumbnailCache = new Map<string, ThumbnailEntry>();
const pendingThumbnails = new Map<string, Promise<ThumbnailEntry>>();

function buildCacheKey(item: FileItem): string {
  const contentSig = item.content
    ? `${item.content.length}:${item.content.slice(0, 64)}`
    : 'empty';
  return `${item.id}|${item.updatedAt}|${contentSig}`;
}

function setCachedEntry(key: string, entry: ThumbnailEntry): void {
  if (thumbnailCache.has(key)) {
    thumbnailCache.delete(key);
  }
  thumbnailCache.set(key, entry);

  while (thumbnailCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = thumbnailCache.keys().next().value;
    if (!oldestKey) break;
    const evicted = thumbnailCache.get(oldestKey);
    thumbnailCache.delete(oldestKey);
    if (evicted?.isObjectUrl && evicted.url) {
      URL.revokeObjectURL(evicted.url);
    }
  }
}

function isLoadableSource(content: string): boolean {
  const trimmed = content.trim();
  return (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('<svg')
  );
}

async function generateOptimizedThumbnail(
  item: FileItem,
  classification: FileClassification
): Promise<ThumbnailEntry> {
  const rawContent = item.content?.trim() || '';
  if (!rawContent || !isLoadableSource(rawContent)) {
    return { url: '', isObjectUrl: false, isTransparentOrVector: false, failed: true };
  }

  // Raw inline <svg> markup -> temporary Blob URL
  if (rawContent.startsWith('<svg')) {
    const blob = new Blob([rawContent], { type: 'image/svg+xml' });
    const objectUrl = URL.createObjectURL(blob);
    return {
      url: objectUrl,
      isObjectUrl: true,
      isTransparentOrVector: true,
      failed: false,
    };
  }

  // SVG or animated GIF -> serve directly without rasterizing so vectors stay crisp and GIFs animate
  if (classification.isVectorImage || classification.isAnimatedImage) {
    return {
      url: rawContent,
      isObjectUrl: false,
      isTransparentOrVector: classification.isVectorImage,
      failed: false,
    };
  }

  // Raster images: decode offscreen & downscale cleanly onto a 200px max-side canvas
  return new Promise<ThumbnailEntry>((resolve) => {
    const img = new Image();
    if (rawContent.startsWith('http://') || rawContent.startsWith('https://')) {
      img.crossOrigin = 'anonymous';
    }

    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (!w || !h) {
        resolve({ url: '', isObjectUrl: false, isTransparentOrVector: false, failed: true });
        return;
      }

      // Already compact? No need to re-encode
      if (w <= MAX_THUMB_DIM && h <= MAX_THUMB_DIM) {
        resolve({
          url: rawContent,
          isObjectUrl: false,
          isTransparentOrVector: classification.extension === 'PNG' || classification.extension === 'WEBP' || classification.extension === 'ICO',
          failed: false,
        });
        return;
      }

      const scale = Math.min(MAX_THUMB_DIM / w, MAX_THUMB_DIM / h);
      const targetW = Math.max(1, Math.round(w * scale));
      const targetH = Math.max(1, Math.round(h * scale));

      try {
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ url: rawContent, isObjectUrl: false, isTransparentOrVector: false, failed: false });
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const mime =
          classification.extension === 'PNG' || classification.extension === 'WEBP'
            ? 'image/png'
            : 'image/jpeg';

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve({ url: rawContent, isObjectUrl: false, isTransparentOrVector: false, failed: false });
              return;
            }
            const thumbUrl = URL.createObjectURL(blob);
            resolve({
              url: thumbUrl,
              isObjectUrl: true,
              isTransparentOrVector: mime === 'image/png',
              failed: false,
            });
          },
          mime,
          0.85
        );
      } catch {
        // Cross-origin canvas taint fallback: render original URL in <img> directly
        resolve({ url: rawContent, isObjectUrl: false, isTransparentOrVector: false, failed: false });
      }
    };

    img.onerror = () => {
      // Retry once without crossOrigin attribute in case remote server lacks CORS headers for canvas
      if (img.crossOrigin) {
        img.crossOrigin = null;
        img.onerror = () => {
          resolve({ url: '', isObjectUrl: false, isTransparentOrVector: false, failed: true });
        };
        img.src = rawContent;
        return;
      }
      resolve({ url: '', isObjectUrl: false, isTransparentOrVector: false, failed: true });
    };

    img.src = rawContent;
  });
}

export function useImageThumbnail(item: FileItem, classification: FileClassification) {
  const shouldLoad = classification.canThumbnail && Boolean(item.content?.trim());
  const cacheKey = shouldLoad ? buildCacheKey(item) : '';

  const [state, setState] = useState<{
    status: 'idle' | 'loading' | 'ready' | 'error';
    url: string;
    isTransparentOrVector: boolean;
  }>(() => {
    if (!shouldLoad) {
      return { status: 'error', url: '', isTransparentOrVector: false };
    }
    const cached = thumbnailCache.get(cacheKey);
    if (cached) {
      return cached.failed
        ? { status: 'error', url: '', isTransparentOrVector: false }
        : { status: 'ready', url: cached.url, isTransparentOrVector: cached.isTransparentOrVector };
    }
    return { status: 'loading', url: '', isTransparentOrVector: false };
  });

  useEffect(() => {
    if (!shouldLoad) {
      setState({ status: 'error', url: '', isTransparentOrVector: false });
      return;
    }

    const cached = thumbnailCache.get(cacheKey);
    if (cached) {
      setState(
        cached.failed
          ? { status: 'error', url: '', isTransparentOrVector: false }
          : { status: 'ready', url: cached.url, isTransparentOrVector: cached.isTransparentOrVector }
      );
      return;
    }

    let cancelled = false;
    setState({ status: 'loading', url: '', isTransparentOrVector: false });

    let promise = pendingThumbnails.get(cacheKey);
    if (!promise) {
      promise = generateOptimizedThumbnail(item, classification).then((entry) => {
        setCachedEntry(cacheKey, entry);
        pendingThumbnails.delete(cacheKey);
        return entry;
      });
      pendingThumbnails.set(cacheKey, promise);
    }

    promise.then((entry) => {
      if (cancelled) return;
      if (entry.failed || !entry.url) {
        setState({ status: 'error', url: '', isTransparentOrVector: false });
      } else {
        setState({
          status: 'ready',
          url: entry.url,
          isTransparentOrVector: entry.isTransparentOrVector,
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [cacheKey, shouldLoad]);

  const markBroken = () => {
    if (cacheKey) {
      const existing = thumbnailCache.get(cacheKey);
      if (existing?.isObjectUrl && existing.url) {
        URL.revokeObjectURL(existing.url);
      }
      setCachedEntry(cacheKey, {
        url: '',
        isObjectUrl: false,
        isTransparentOrVector: false,
        failed: true,
      });
    }
    setState({ status: 'error', url: '', isTransparentOrVector: false });
  };

  return { ...state, markBroken };
}
