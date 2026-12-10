import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { createWorker, OEM, PSM, Worker } from 'tesseract.js';
import UTIF from 'utif';
import {
  DocumentPage,
  LoadedDocument,
  OcrLanguage,
  OcrPreprocessMode,
  OcrWordBox,
} from './ocrTypes';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export const SUPPORTED_OCR_EXTENSIONS = new Set([
  'pdf',
  'jpg',
  'jpeg',
  'png',
  'bmp',
  'tif',
  'tiff',
]);

export function getFileExtension(name: string): string {
  const parts = name.split('.');
  return parts.length > 1 ? parts.pop()!.toLowerCase() : '';
}

export function isSupportedOcrFile(file: File): boolean {
  const ext = getFileExtension(file.name);
  if (SUPPORTED_OCR_EXTENSIONS.has(ext)) return true;
  if (file.type === 'application/pdf') return true;
  if (['image/jpeg', 'image/png', 'image/bmp', 'image/tiff', 'image/x-ms-bmp'].includes(file.type)) {
    return true;
  }
  return false;
}

function createEmptyPage(
  pageNumber: number,
  baseDataUrl: string,
  width: number,
  height: number,
): DocumentPage {
  return {
    pageNumber,
    baseDataUrl,
    width,
    height,
    rotation: 0,
    text: '',
    words: [],
    ocrCanvasWidth: width,
    ocrCanvasHeight: height,
    confidence: null,
    detectedAngleDeg: null,
    ocrStatus: 'pending',
  };
}

function rgbaToDataUrl(rgba: Uint8Array, width: number, height: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el contexto gráfico.');
  const imageData = ctx.createImageData(width, height);
  imageData.data.set(rgba);
  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/png');
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo decodificar la imagen seleccionada.'));
    img.src = src;
  });
}

async function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo desde el disco.'));
    reader.readAsDataURL(file);
  });
}

export async function loadDocumentFile(
  file: File,
  onStatus?: (message: string) => void,
): Promise<LoadedDocument> {
  const ext = getFileExtension(file.name);
  const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  if (ext === 'pdf' || file.type === 'application/pdf') {
    onStatus?.('Cargando documento PDF...');
    const buffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
    const pdf = await loadingTask.promise;
    const total = pdf.numPages;
    const pages: DocumentPage[] = [];

    for (let pageNum = 1; pageNum <= total; pageNum += 1) {
      onStatus?.(`Renderizando página ${pageNum} de ${total}...`);
      const page = await pdf.getPage(pageNum);
      const baseViewport = page.getViewport({ scale: 1 });
      const targetMaxDim = 2200;
      const desiredScale = Math.min(
        2.3,
        Math.max(1.4, targetMaxDim / Math.max(baseViewport.width, baseViewport.height)),
      );
      const viewport = page.getViewport({ scale: desiredScale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('No se pudo crear el lienzo para renderizar el PDF.');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvasContext: ctx,
        canvas,
        viewport,
      }).promise;

      const dataUrl = canvas.toDataURL('image/png');
      pages.push(createEmptyPage(pageNum, dataUrl, canvas.width, canvas.height));
    }

    await loadingTask.destroy();

    return {
      id,
      name: file.name,
      extension: 'PDF',
      kind: 'pdf',
      size: file.size,
      pages,
    };
  }

  if (ext === 'tif' || ext === 'tiff' || file.type === 'image/tiff') {
    onStatus?.('Decodificando imagen TIFF...');
    const buffer = await file.arrayBuffer();
    const ifds = UTIF.decode(buffer);
    if (!ifds.length) {
      throw new Error('El archivo TIFF no contiene páginas válidas.');
    }

    const pages: DocumentPage[] = [];
    for (let i = 0; i < ifds.length; i += 1) {
      onStatus?.(`Procesando página TIFF ${i + 1} de ${ifds.length}...`);
      const ifd = ifds[i];
      UTIF.decodeImage(buffer, ifd);
      const rgba = UTIF.toRGBA8(ifd);
      const w = ifd.width;
      const h = ifd.height;
      if (!w || !h) continue;
      const dataUrl = rgbaToDataUrl(rgba, w, h);
      pages.push(createEmptyPage(pages.length + 1, dataUrl, w, h));
    }

    if (!pages.length) {
      throw new Error('No se pudieron extraer imágenes del archivo TIFF.');
    }

    return {
      id,
      name: file.name,
      extension: ext.toUpperCase(),
      kind: 'tiff',
      size: file.size,
      pages,
    };
  }

  // Standard images: JPG, JPEG, PNG, BMP
  onStatus?.('Cargando imagen...');
  const rawUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawUrl);

  // Normalize onto PNG canvas so BMP and exotic formats behave uniformly
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el lienzo de imagen.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);

  return {
    id,
    name: file.name,
    extension: (ext || 'IMG').toUpperCase(),
    kind: 'image',
    size: file.size,
    pages: [createEmptyPage(1, canvas.toDataURL('image/png'), canvas.width, canvas.height)],
  };
}

/**
 * Renders a DocumentPage into an OCR-ready canvas applying user rotation,
 * minimum resolution upscaling for small text, and optional contrast enhancement.
 */
export async function renderPageToOcrCanvas(
  page: DocumentPage,
  preprocessMode: OcrPreprocessMode,
): Promise<HTMLCanvasElement> {
  const img = await loadImageElement(page.baseDataUrl);
  const rot = page.rotation;
  const swapped = rot === 90 || rot === 270;
  const srcW = img.naturalWidth || page.width;
  const srcH = img.naturalHeight || page.height;
  const rotatedW = swapped ? srcH : srcW;
  const rotatedH = swapped ? srcW : srcH;

  // Upscale small images so Tesseract reads fine/small text reliably
  const minTargetWidth = 1400;
  const maxTargetDim = 2800;
  let scale = 1;
  if (rotatedW < minTargetWidth && rotatedH < minTargetWidth) {
    scale = Math.min(2.2, minTargetWidth / Math.max(rotatedW, rotatedH));
  }
  if (Math.max(rotatedW, rotatedH) * scale > maxTargetDim) {
    scale = maxTargetDim / Math.max(rotatedW, rotatedH);
  }

  const outW = Math.max(1, Math.round(rotatedW * scale));
  const outH = Math.max(1, Math.round(rotatedH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo preparar el lienzo para OCR.');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, outW, outH);

  ctx.save();
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((rot * Math.PI) / 180);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    img,
    -(srcW * scale) / 2,
    -(srcH * scale) / 2,
    srcW * scale,
    srcH * scale,
  );
  ctx.restore();

  if (preprocessMode === 'enhanced') {
    const imgData = ctx.getImageData(0, 0, outW, outH);
    const data = imgData.data;
    // Grayscale luminance + gentle contrast boost for scanned docs & photos
    const contrast = 1.32;
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      let adj = (lum - 128) * contrast + 132;
      if (adj < 0) adj = 0;
      else if (adj > 255) adj = 255;
      data[i] = adj;
      data[i + 1] = adj;
      data[i + 2] = adj;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  return canvas;
}

export async function renderRotatedPreviewDataUrl(page: DocumentPage): Promise<{
  dataUrl: string;
  width: number;
  height: number;
}> {
  if (page.rotation === 0) {
    return { dataUrl: page.baseDataUrl, width: page.width, height: page.height };
  }
  const img = await loadImageElement(page.baseDataUrl);
  const srcW = img.naturalWidth || page.width;
  const srcH = img.naturalHeight || page.height;
  const swapped = page.rotation === 90 || page.rotation === 270;
  const outW = swapped ? srcH : srcW;
  const outH = swapped ? srcW : srcH;

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl: page.baseDataUrl, width: page.width, height: page.height };

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, outW, outH);
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((page.rotation * Math.PI) / 180);
  ctx.drawImage(img, -srcW / 2, -srcH / 2, srcW, srcH);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: outW,
    height: outH,
  };
}

function normalizeRecognizedText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function mapTesseractStatus(status: string): string {
  switch (status) {
    case 'loading tesseract core':
      return 'Cargando núcleo OCR...';
    case 'initializing tesseract':
      return 'Inicializando motor Tesseract...';
    case 'loading language traineddata':
      return 'Descargando diccionario de idioma...';
    case 'initializing api':
      return 'Preparando analizador...';
    case 'recognizing text':
      return 'Reconociendo caracteres y párrafos...';
    default:
      return 'Procesando documento...';
  }
}

export interface PageOcrResult {
  text: string;
  words: OcrWordBox[];
  ocrCanvasWidth: number;
  ocrCanvasHeight: number;
  confidence: number;
  detectedAngleDeg: number | null;
}

export class OcrEngineSession {
  private worker: Worker | null = null;
  private activeLang: OcrLanguage | null = null;
  private progressListener: ((progress: number, statusLabel: string) => void) | null = null;

  public async ensureWorker(
    lang: OcrLanguage,
    onProgress?: (progress: number, statusLabel: string) => void,
  ): Promise<Worker> {
    this.progressListener = onProgress || null;

    if (this.worker && this.activeLang === lang) {
      return this.worker;
    }

    if (this.worker) {
      this.progressListener?.(0.15, `Cambiando idioma a ${lang}...`);
      await this.worker.reinitialize(lang, OEM.LSTM_ONLY);
      await this.worker.setParameters({
        preserve_interword_spaces: '1',
        tessedit_pageseg_mode: PSM.AUTO,
      });
      this.activeLang = lang;
      return this.worker;
    }

    this.progressListener?.(0.05, 'Inicializando motor OCR...');
    const worker = await createWorker(lang, OEM.LSTM_ONLY, {
      logger: (msg) => {
        if (this.progressListener) {
          this.progressListener(msg.progress ?? 0, mapTesseractStatus(msg.status));
        }
      },
    });

    await worker.setParameters({
      preserve_interword_spaces: '1',
      tessedit_pageseg_mode: PSM.AUTO,
    });

    this.worker = worker;
    this.activeLang = lang;
    return worker;
  }

  public async recognizePage(
    page: DocumentPage,
    lang: OcrLanguage,
    autoOrientation: boolean,
    preprocessMode: OcrPreprocessMode,
    onProgress?: (progress: number, statusLabel: string) => void,
  ): Promise<PageOcrResult> {
    const worker = await this.ensureWorker(lang, onProgress);
    onProgress?.(0.08, `Preparando página ${page.pageNumber}...`);
    const canvas = await renderPageToOcrCanvas(page, preprocessMode);

    const { data } = await worker.recognize(
      canvas,
      { rotateAuto: autoOrientation },
      { text: true, blocks: true },
    );

    const words: OcrWordBox[] = [];
    if (Array.isArray(data.blocks)) {
      for (const block of data.blocks) {
        for (const paragraph of block.paragraphs || []) {
          for (const line of paragraph.lines || []) {
            for (const word of line.words || []) {
              const cleaned = (word.text || '').trim();
              if (cleaned) {
                words.push({
                  text: cleaned,
                  confidence: word.confidence,
                  bbox: word.bbox,
                });
              }
            }
          }
        }
      }
    }

    const detectedAngleDeg =
      typeof data.rotateRadians === 'number' && Math.abs(data.rotateRadians) >= 0.005
        ? Math.round(((data.rotateRadians * 180) / Math.PI) * 10) / 10
        : 0;

    return {
      text: normalizeRecognizedText(data.text || ''),
      words,
      ocrCanvasWidth: canvas.width,
      ocrCanvasHeight: canvas.height,
      confidence: Math.round(data.confidence || 0),
      detectedAngleDeg: autoOrientation ? detectedAngleDeg : null,
    };
  }

  public async terminate(): Promise<void> {
    if (this.worker) {
      const current = this.worker;
      this.worker = null;
      this.activeLang = null;
      await current.terminate().catch(() => {});
    }
  }
}
