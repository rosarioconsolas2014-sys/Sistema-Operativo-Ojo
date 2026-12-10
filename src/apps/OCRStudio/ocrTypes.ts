export type OcrLanguage = 'spa' | 'eng' | 'spa+eng';

export type OcrPreprocessMode = 'original' | 'enhanced';

export type PreviewFitMode = 'width' | 'height' | 'custom';

export interface OcrWordBox {
  text: string;
  confidence: number;
  bbox: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  };
}

export interface DocumentPage {
  pageNumber: number;
  /** Data URL or object URL for base unrotated rendered image */
  baseDataUrl: string;
  /** Natural pixel width of unrotated rendered page */
  width: number;
  /** Natural pixel height of unrotated rendered page */
  height: number;
  /** User rotation in degrees (0, 90, 180, 270) */
  rotation: 0 | 90 | 180 | 270;
  /** Recognized and user-editable text for this page */
  text: string;
  /** Word bounding boxes from the last OCR run (used for Searchable OCR PDF export) */
  words: OcrWordBox[];
  /** Dimensions of the canvas that produced `words` */
  ocrCanvasWidth: number;
  ocrCanvasHeight: number;
  /** Mean OCR confidence 0-100 */
  confidence: number | null;
  /** Detected skew angle in degrees if rotateAuto ran */
  detectedAngleDeg: number | null;
  /** Status of OCR for this page */
  ocrStatus: 'pending' | 'processing' | 'done' | 'error';
  ocrError?: string;
}

export interface LoadedDocument {
  id: string;
  name: string;
  extension: string;
  kind: 'pdf' | 'image' | 'tiff';
  size: number;
  pages: DocumentPage[];
}

export interface OcrProgressState {
  active: boolean;
  mode: 'single' | 'all' | null;
  currentPage: number;
  totalPages: number;
  percent: number;
  statusLabel: string;
}
