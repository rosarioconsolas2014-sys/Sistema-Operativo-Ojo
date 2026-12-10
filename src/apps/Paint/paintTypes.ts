export type PaintTool =
  | 'select'
  | 'pencil'
  | 'brush'
  | 'eraser'
  | 'fill'
  | 'picker'
  | 'text'
  | 'line'
  | 'rect'
  | 'roundrect'
  | 'ellipse'
  | 'triangle'
  | 'polygon'
  | 'hexagon'
  | 'star';

export type BrushKind = 'round' | 'marker' | 'calligraphy' | 'spray';

export type ShapeFillMode = 'outline' | 'filled' | 'both';

export interface Point {
  x: number;
  y: number;
}

export interface CanvasSnapshot {
  width: number;
  height: number;
  imageData: ImageData;
}

export interface ActiveSelection {
  x: number;
  y: number;
  width: number;
  height: number;
  imageData: ImageData;
}

export interface ActiveTextBox {
  x: number;
  y: number;
  text: string;
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
}

export interface PaintProjectFile {
  format: 'win11-paint-project';
  version: 1;
  title: string;
  width: number;
  height: number;
  backgroundColor: string;
  imageDataUrl: string;
  updatedAt: string;
}

export const PAINT_PALETTE: string[] = [
  '#000000',
  '#475569',
  '#7f1d1d',
  '#dc2626',
  '#ea580c',
  '#eab308',
  '#16a34a',
  '#0891b2',
  '#2563eb',
  '#7c3aed',
  '#ffffff',
  '#cbd5e1',
  '#b45309',
  '#fb7185',
  '#f59e0b',
  '#fde047',
  '#4ade80',
  '#22d3ee',
  '#60a5fa',
  '#c084fc',
];

export const BRUSH_SIZES = [1, 2, 4, 6, 10, 16, 24];

export const FONT_FAMILIES = [
  'Segoe UI',
  'Arial',
  'Georgia',
  'Times New Roman',
  'Courier New',
  'Verdana',
];
