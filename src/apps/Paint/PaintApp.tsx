import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpDown,
  Bold,
  Brush,
  Check,
  ChevronDown,
  Circle,
  Clipboard,
  Copy,
  Download,
  Eraser,
  FilePlus,
  FlipHorizontal,
  FlipVertical,
  FolderOpen,
  Hexagon,
  Image as ImageIcon,
  Italic,
  Minus,
  Monitor,
  MousePointer2,
  PaintBucket,
  Pencil,
  Pipette,
  Plus,
  Pentagon,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Scaling,
  Scissors,
  Sparkles,
  Square,
  Star,
  Trash2,
  Triangle,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { FileSystemService } from '../../services/fileSystemService';
import {
  ActiveSelection,
  ActiveTextBox,
  BRUSH_SIZES,
  BrushKind,
  CanvasSnapshot,
  FONT_FAMILIES,
  PAINT_PALETTE,
  PaintProjectFile,
  PaintTool,
  Point,
  ShapeFillMode,
} from './paintTypes';
import {
  commitTextBoxToCanvas,
  createImageDataCanvas,
  drawPolygonPath,
  drawShapeOnContext,
  exportCanvasToBlob,
  floodFillCanvas,
  resizeImageData,
  rgbaToHex,
  snapPointWithShift,
  triggerBlobDownload,
} from './paintUtils';
import './PaintApp.css';

interface PaintAppProps {
  meta?: {
    fileUrl?: string;
    fileName?: string;
    initialContent?: string;
  };
}

type SelectionHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

const MAX_HISTORY = 40;
const DEFAULT_WIDTH = 960;
const DEFAULT_HEIGHT = 560;

const SHAPE_TOOLS = new Set<PaintTool>([
  'line',
  'rect',
  'roundrect',
  'ellipse',
  'triangle',
  'hexagon',
  'star',
]);

export const PaintApp: React.FC<PaintAppProps> = ({ meta }) => {
  const { addNotification, refreshFiles, updateSettings } = useOS();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const selectionCanvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileMenuRef = useRef<HTMLDivElement>(null);
  const rotateMenuRef = useRef<HTMLDivElement>(null);
  const rotateBtnRef = useRef<HTMLButtonElement>(null);

  const [docTitle, setDocTitle] = useState<string>(() => {
    if (meta?.fileName) {
      return meta.fileName.replace(/\.[^/.]+$/, '');
    }
    return 'Dibujo sin título';
  });
  const [canvasSize, setCanvasSize] = useState({ width: DEFAULT_WIDTH, height: DEFAULT_HEIGHT });
  const canvasSizeRef = useRef({ width: DEFAULT_WIDTH, height: DEFAULT_HEIGHT });

  const [tool, setTool] = useState<PaintTool>('brush');
  const [brushKind, setBrushKind] = useState<BrushKind>('round');
  const [brushSize, setBrushSize] = useState<number>(4);
  const [shapeFillMode, setShapeFillMode] = useState<ShapeFillMode>('outline');

  const [color1, setColor1] = useState<string>('#000000');
  const [color2, setColor2] = useState<string>('#ffffff');
  const [activeColorSlot, setActiveColorSlot] = useState<1 | 2>(1);

  const [zoom, setZoom] = useState<number>(1);
  const [cursorCoords, setCursorCoords] = useState<Point | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [rotateMenuPos, setRotateMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [resizeOpen, setResizeOpen] = useState(false);
  const [resizeDraft, setResizeDraft] = useState({
    width: String(DEFAULT_WIDTH),
    height: String(DEFAULT_HEIGHT),
    mode: 'scale' as 'scale' | 'crop',
    lockAspect: true,
  });

  // History management
  const historyRef = useRef<CanvasSnapshot[]>([]);
  const historyIndexRef = useRef<number>(-1);
  const [historyMeta, setHistoryMeta] = useState({ index: 0, total: 1 });

  // Polygon multi-vertex state
  const [polyPoints, setPolyPoints] = useState<Point[]>([]);
  const polyPointsRef = useRef<Point[]>([]);

  // Text box state
  const [textBox, setTextBox] = useState<ActiveTextBox | null>(null);
  const [fontFamily, setFontFamily] = useState<string>('Segoe UI');
  const [fontSize, setFontSize] = useState<number>(22);
  const [fontBold, setFontBold] = useState<boolean>(false);
  const [fontItalic, setFontItalic] = useState<boolean>(false);

  // Floating selection state
  const [selection, setSelection] = useState<ActiveSelection | null>(null);
  const selectionRef = useRef<ActiveSelection | null>(null);
  const selectionClearedOriginRef = useRef<boolean>(false);
  const clipboardRef = useRef<ImageData | null>(null);

  // Pointer drawing state
  const drawingRef = useRef<{
    active: boolean;
    button: number;
    startPoint: Point;
    lastPoint: Point;
  }>({
    active: false,
    button: 0,
    startPoint: { x: 0, y: 0 },
    lastPoint: { x: 0, y: 0 },
  });

  const selDragRef = useRef<{
    mode: 'move' | 'resize' | null;
    handle?: SelectionHandle;
    startClientX: number;
    startClientY: number;
    origSelection: ActiveSelection | null;
  }>({
    mode: null,
    startClientX: 0,
    startClientY: 0,
    origSelection: null,
  });

  const showStatus = useCallback((msg: string) => {
    setStatusMessage(msg);
  }, []);

  useEffect(() => {
    if (!statusMessage) return;
    const t = window.setTimeout(() => setStatusMessage(null), 2600);
    return () => window.clearTimeout(t);
  }, [statusMessage]);

  useEffect(() => {
    polyPointsRef.current = polyPoints;
  }, [polyPoints]);

  useEffect(() => {
    selectionRef.current = selection;
  }, [selection]);

  // Draw floating selection ImageData whenever selection updates
  useEffect(() => {
    const selCanvas = selectionCanvasRef.current;
    if (!selCanvas || !selection) return;
    selCanvas.width = selection.imageData.width;
    selCanvas.height = selection.imageData.height;
    const sctx = selCanvas.getContext('2d');
    if (sctx) {
      sctx.putImageData(selection.imageData, 0, 0);
    }
  }, [selection]);

  const setCanvasDimensions = useCallback((w: number, h: number) => {
    const main = canvasRef.current;
    const overlay = overlayRef.current;
    const safeW = Math.max(16, Math.min(4096, Math.round(w)));
    const safeH = Math.max(16, Math.min(4096, Math.round(h)));
    if (main) {
      main.width = safeW;
      main.height = safeH;
    }
    if (overlay) {
      overlay.width = safeW;
      overlay.height = safeH;
    }
    canvasSizeRef.current = { width: safeW, height: safeH };
    setCanvasSize({ width: safeW, height: safeH });
    return { width: safeW, height: safeH };
  }, []);

  const pushHistory = useCallback(() => {
    const main = canvasRef.current;
    if (!main) return;
    const ctx = main.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const snapshot: CanvasSnapshot = {
      width: main.width,
      height: main.height,
      imageData: ctx.getImageData(0, 0, main.width, main.height),
    };

    const nextStack = historyRef.current.slice(0, historyIndexRef.current + 1);
    nextStack.push(snapshot);
    if (nextStack.length > MAX_HISTORY) {
      nextStack.shift();
    }
    historyRef.current = nextStack;
    historyIndexRef.current = nextStack.length - 1;
    setHistoryMeta({
      index: historyIndexRef.current,
      total: historyRef.current.length,
    });
  }, []);

  const restoreSnapshot = useCallback(
    (snapshot: CanvasSnapshot) => {
      setSelection(null);
      selectionClearedOriginRef.current = false;
      setTextBox(null);
      setPolyPoints([]);
      setCanvasDimensions(snapshot.width, snapshot.height);
      const main = canvasRef.current;
      const overlay = overlayRef.current;
      if (main) {
        const ctx = main.getContext('2d', { willReadFrequently: true });
        ctx?.putImageData(snapshot.imageData, 0, 0);
      }
      if (overlay) {
        const octx = overlay.getContext('2d');
        octx?.clearRect(0, 0, overlay.width, overlay.height);
      }
    },
    [setCanvasDimensions],
  );

  const handleUndo = useCallback(() => {
    if (historyIndexRef.current <= 0) return;
    historyIndexRef.current -= 1;
    const snap = historyRef.current[historyIndexRef.current];
    if (snap) restoreSnapshot(snap);
    setHistoryMeta({
      index: historyIndexRef.current,
      total: historyRef.current.length,
    });
  }, [restoreSnapshot]);

  const handleRedo = useCallback(() => {
    if (historyIndexRef.current >= historyRef.current.length - 1) return;
    historyIndexRef.current += 1;
    const snap = historyRef.current[historyIndexRef.current];
    if (snap) restoreSnapshot(snap);
    setHistoryMeta({
      index: historyIndexRef.current,
      total: historyRef.current.length,
    });
  }, [restoreSnapshot]);

  const clearOverlay = useCallback(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    const octx = overlay.getContext('2d');
    octx?.clearRect(0, 0, overlay.width, overlay.height);
  }, []);

  const ensureSelectionOriginCleared = useCallback(() => {
    const sel = selectionRef.current;
    const main = canvasRef.current;
    if (!sel || !main || selectionClearedOriginRef.current) return;
    const ctx = main.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.fillStyle = color2;
    ctx.fillRect(sel.x, sel.y, sel.width, sel.height);
    selectionClearedOriginRef.current = true;
  }, [color2]);

  const commitActiveSelection = useCallback(() => {
    const sel = selectionRef.current;
    const main = canvasRef.current;
    if (!sel || !main) return;
    const ctx = main.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    if (selectionClearedOriginRef.current) {
      const selCanvas = createImageDataCanvas(sel.imageData);
      ctx.drawImage(selCanvas, Math.round(sel.x), Math.round(sel.y));
      pushHistory();
    }
    setSelection(null);
    selectionClearedOriginRef.current = false;
  }, [pushHistory]);

  const commitActiveTextBox = useCallback(() => {
    if (!textBox) return;
    const main = canvasRef.current;
    if (!main) return;
    const ctx = main.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const didDraw = commitTextBoxToCanvas(ctx, textBox, color1);
    setTextBox(null);
    if (didDraw) {
      pushHistory();
    }
  }, [color1, pushHistory, textBox]);

  const commitPolygon = useCallback(
    (points: Point[], activeBtn = 0) => {
      const main = canvasRef.current;
      clearOverlay();
      setPolyPoints([]);
      if (!main || points.length < 3) return;
      const ctx = main.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      const primary = activeBtn === 2 ? color2 : color1;
      const secondary = activeBtn === 2 ? color1 : color2;
      drawPolygonPath(ctx, points, primary, secondary, brushSize, shapeFillMode, true);
      pushHistory();
    },
    [brushSize, clearOverlay, color1, color2, pushHistory, shapeFillMode],
  );

  // Sync active tool transitions cleanly
  const selectTool = useCallback(
    (nextTool: PaintTool) => {
      if (selectionRef.current) commitActiveSelection();
      if (textBox) commitActiveTextBox();
      if (polyPointsRef.current.length >= 3) {
        commitPolygon(polyPointsRef.current);
      } else {
        setPolyPoints([]);
        clearOverlay();
      }
      setTool(nextTool);
    },
    [clearOverlay, commitActiveSelection, commitActiveTextBox, commitPolygon, textBox],
  );

  const loadImageSrcIntoCanvas = useCallback(
    (src: string, titleOverride?: string) => {
      const img = new Image();
      img.onload = () => {
        const w = Math.max(16, Math.min(4096, img.naturalWidth || DEFAULT_WIDTH));
        const h = Math.max(16, Math.min(4096, img.naturalHeight || DEFAULT_HEIGHT));
        setSelection(null);
        selectionClearedOriginRef.current = false;
        setTextBox(null);
        setPolyPoints([]);
        clearOverlay();
        setCanvasDimensions(w, h);
        const main = canvasRef.current;
        const ctx = main?.getContext('2d', { willReadFrequently: true });
        if (ctx && main) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, main.width, main.height);
          ctx.drawImage(img, 0, 0, main.width, main.height);
          historyRef.current = [];
          historyIndexRef.current = -1;
          pushHistory();
        }
        if (titleOverride) setDocTitle(titleOverride);
        showStatus(`Imagen cargada (${w} × ${h} px)`);
      };
      img.onerror = () => {
        showStatus('No se pudo cargar la imagen seleccionada.');
      };
      img.src = src;
    },
    [clearOverlay, pushHistory, setCanvasDimensions, showStatus],
  );

  // Initial mount setup
  useEffect(() => {
    setCanvasDimensions(DEFAULT_WIDTH, DEFAULT_HEIGHT);
    const main = canvasRef.current;
    if (main) {
      const ctx = main.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, main.width, main.height);
        pushHistory();
      }
    }

    const rawInitial = meta?.fileUrl || meta?.initialContent;
    if (rawInitial) {
      try {
        if (rawInitial.trim().startsWith('{')) {
          const parsed = JSON.parse(rawInitial) as PaintProjectFile;
          if (parsed?.format === 'win11-paint-project' && parsed.imageDataUrl) {
            loadImageSrcIntoCanvas(parsed.imageDataUrl, parsed.title || 'Proyecto');
            return;
          }
        }
      } catch {
        // Fallback to image URL
      }
      loadImageSrcIntoCanvas(
        rawInitial,
        meta?.fileName ? meta.fileName.replace(/\.[^/.]+$/, '') : undefined,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Close menus on outside click
  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (fileMenuRef.current && !fileMenuRef.current.contains(e.target as Node)) {
        setFileMenuOpen(false);
      }
      if (rotateMenuRef.current && !rotateMenuRef.current.contains(e.target as Node)) {
        setRotateMenuPos(null);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, []);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    return {
      x: Math.max(0, Math.min(canvas.width, x)),
      y: Math.max(0, Math.min(canvas.height, y)),
    };
  };

  const drawBrushSegment = (
    ctx: CanvasRenderingContext2D,
    from: Point,
    to: Point,
    strokeColor: string,
    activeTool: PaintTool,
  ) => {
    ctx.save();
    if (activeTool === 'pencil') {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = Math.max(1, Math.min(8, brushSize));
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    } else if (activeTool === 'eraser') {
      ctx.strokeStyle = color2;
      ctx.lineWidth = Math.max(6, brushSize * 2);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    } else if (activeTool === 'brush') {
      if (brushKind === 'round') {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = Math.max(2, brushSize);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
      } else if (brushKind === 'marker') {
        ctx.globalAlpha = 0.42;
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = Math.max(6, brushSize * 1.6);
        ctx.lineCap = 'square';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
      } else if (brushKind === 'calligraphy') {
        const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y)));
        const nib = Math.max(4, brushSize * 1.4);
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2;
        for (let i = 0; i <= steps; i += 1) {
          const t = i / steps;
          const cx = from.x + (to.x - from.x) * t;
          const cy = from.y + (to.y - from.y) * t;
          ctx.beginPath();
          ctx.moveTo(cx - nib * 0.5, cy + nib * 0.5);
          ctx.lineTo(cx + nib * 0.5, cy - nib * 0.5);
          ctx.stroke();
        }
      } else if (brushKind === 'spray') {
        const radius = Math.max(6, brushSize * 1.8);
        const density = Math.max(14, brushSize * 3);
        ctx.fillStyle = strokeColor;
        for (let i = 0; i < density; i += 1) {
          const angle = Math.random() * Math.PI * 2;
          const dist = Math.random() * radius;
          const px = to.x + Math.cos(angle) * dist;
          const py = to.y + Math.sin(angle) * dist;
          ctx.fillRect(px, py, 1.4, 1.4);
        }
      }
    }
    ctx.restore();
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.button !== 2) return;
    e.preventDefault();
    const main = canvasRef.current;
    if (!main) return;
    const ctx = main.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const pt = getCanvasPoint(e);
    setCursorCoords({ x: Math.round(pt.x), y: Math.round(pt.y) });

    if (selectionRef.current) {
      commitActiveSelection();
    }
    if (textBox) {
      commitActiveTextBox();
      return;
    }

    const activeColor = e.button === 2 ? color2 : color1;

    if (tool === 'picker') {
      const px = Math.min(main.width - 1, Math.max(0, Math.floor(pt.x)));
      const py = Math.min(main.height - 1, Math.max(0, Math.floor(pt.y)));
      const d = ctx.getImageData(px, py, 1, 1).data;
      const picked = rgbaToHex(d[0], d[1], d[2]);
      if (e.button === 2) {
        setColor2(picked);
        showStatus(`Color 2 seleccionado: ${picked.toUpperCase()}`);
      } else {
        setColor1(picked);
        showStatus(`Color 1 seleccionado: ${picked.toUpperCase()}`);
      }
      return;
    }

    if (tool === 'fill') {
      const changed = floodFillCanvas(ctx, pt.x, pt.y, activeColor, 26);
      if (changed) pushHistory();
      return;
    }

    if (tool === 'text') {
      setTextBox({
        x: Math.round(Math.max(4, Math.min(main.width - 140, pt.x))),
        y: Math.round(Math.max(4, Math.min(main.height - 44, pt.y))),
        text: '',
        fontFamily,
        fontSize,
        bold: fontBold,
        italic: fontItalic,
      });
      return;
    }

    if (tool === 'polygon') {
      const current = polyPointsRef.current;
      if (current.length >= 3) {
        const origin = current[0];
        if (Math.hypot(pt.x - origin.x, pt.y - origin.y) <= 10) {
          commitPolygon(current, e.button);
          return;
        }
      }
      const next = [...current, pt];
      setPolyPoints(next);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = {
      active: true,
      button: e.button,
      startPoint: pt,
      lastPoint: pt,
    };

    if (tool === 'pencil' || tool === 'brush' || tool === 'eraser') {
      drawBrushSegment(ctx, pt, { x: pt.x + 0.01, y: pt.y + 0.01 }, activeColor, tool);
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    setCursorCoords({ x: Math.round(pt.x), y: Math.round(pt.y) });

    if (tool === 'polygon' && polyPointsRef.current.length > 0) {
      const overlay = overlayRef.current;
      const octx = overlay?.getContext('2d');
      if (overlay && octx) {
        octx.clearRect(0, 0, overlay.width, overlay.height);
        drawPolygonPath(
          octx,
          [...polyPointsRef.current, pt],
          color1,
          color2,
          brushSize,
          shapeFillMode,
          false,
        );
      }
      return;
    }

    if (!drawingRef.current.active) return;

    const main = canvasRef.current;
    const overlay = overlayRef.current;
    if (!main || !overlay) return;
    const ctx = main.getContext('2d', { willReadFrequently: true });
    const octx = overlay.getContext('2d');
    if (!ctx || !octx) return;

    const activeColor = drawingRef.current.button === 2 ? color2 : color1;
    const secondaryColor = drawingRef.current.button === 2 ? color1 : color2;

    if (tool === 'pencil' || tool === 'brush' || tool === 'eraser') {
      drawBrushSegment(ctx, drawingRef.current.lastPoint, pt, activeColor, tool);
      drawingRef.current.lastPoint = pt;
      return;
    }

    const endPt = e.shiftKey
      ? snapPointWithShift(drawingRef.current.startPoint, pt, tool)
      : pt;
    drawingRef.current.lastPoint = endPt;
    octx.clearRect(0, 0, overlay.width, overlay.height);

    if (tool === 'select') {
      const left = Math.min(drawingRef.current.startPoint.x, endPt.x);
      const top = Math.min(drawingRef.current.startPoint.y, endPt.y);
      const w = Math.abs(endPt.x - drawingRef.current.startPoint.x);
      const h = Math.abs(endPt.y - drawingRef.current.startPoint.y);
      octx.save();
      octx.strokeStyle = '#0067c0';
      octx.lineWidth = 1.5;
      octx.setLineDash([5, 4]);
      octx.strokeRect(left, top, w, h);
      octx.restore();
      return;
    }

    if (SHAPE_TOOLS.has(tool)) {
      drawShapeOnContext(
        octx,
        tool,
        drawingRef.current.startPoint,
        endPt,
        activeColor,
        secondaryColor,
        brushSize,
        shapeFillMode,
      );
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current.active) return;
    drawingRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const main = canvasRef.current;
    if (!main) return;
    const ctx = main.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    clearOverlay();

    const activeColor = drawingRef.current.button === 2 ? color2 : color1;
    const secondaryColor = drawingRef.current.button === 2 ? color1 : color2;

    if (tool === 'pencil' || tool === 'brush' || tool === 'eraser') {
      pushHistory();
      return;
    }

    if (tool === 'select') {
      const start = drawingRef.current.startPoint;
      const end = drawingRef.current.lastPoint;
      const x = Math.max(0, Math.floor(Math.min(start.x, end.x)));
      const y = Math.max(0, Math.floor(Math.min(start.y, end.y)));
      const maxW = main.width - x;
      const maxH = main.height - y;
      const w = Math.min(maxW, Math.round(Math.abs(end.x - start.x)));
      const h = Math.min(maxH, Math.round(Math.abs(end.y - start.y)));
      if (w >= 4 && h >= 4) {
        const imageData = ctx.getImageData(x, y, w, h);
        selectionClearedOriginRef.current = false;
        setSelection({ x, y, width: w, height: h, imageData });
      }
      return;
    }

    if (SHAPE_TOOLS.has(tool)) {
      drawShapeOnContext(
        ctx,
        tool,
        drawingRef.current.startPoint,
        drawingRef.current.lastPoint,
        activeColor,
        secondaryColor,
        brushSize,
        shapeFillMode,
      );
      pushHistory();
    }
  };

  // Selection move & resize handlers
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const drag = selDragRef.current;
      if (!drag.mode || !drag.origSelection) return;
      const dx = Math.round((e.clientX - drag.startClientX) / zoom);
      const dy = Math.round((e.clientY - drag.startClientY) / zoom);
      const orig = drag.origSelection;

      if (drag.mode === 'move') {
        setSelection((prev) =>
          prev
            ? {
                ...prev,
                x: orig.x + dx,
                y: orig.y + dy,
              }
            : null,
        );
      } else if (drag.mode === 'resize' && drag.handle) {
        let newX = orig.x;
        let newY = orig.y;
        let newW = orig.width;
        let newH = orig.height;
        const h = drag.handle;

        if (h.includes('e')) newW = Math.max(8, orig.width + dx);
        if (h.includes('s')) newH = Math.max(8, orig.height + dy);
        if (h.includes('w')) {
          const possibleW = orig.width - dx;
          if (possibleW >= 8) {
            newW = possibleW;
            newX = orig.x + dx;
          }
        }
        if (h.includes('n')) {
          const possibleH = orig.height - dy;
          if (possibleH >= 8) {
            newH = possibleH;
            newY = orig.y + dy;
          }
        }

        setSelection((prev) =>
          prev
            ? {
                ...prev,
                x: newX,
                y: newY,
                width: newW,
                height: newH,
              }
            : null,
        );
      }
    };

    const onUp = () => {
      const drag = selDragRef.current;
      if (!drag.mode) return;
      if (drag.mode === 'resize' && selectionRef.current) {
        const cur = selectionRef.current;
        if (
          cur.width !== cur.imageData.width ||
          cur.height !== cur.imageData.height
        ) {
          const resampled = resizeImageData(cur.imageData, cur.width, cur.height);
          setSelection({ ...cur, imageData: resampled });
        }
      }
      selDragRef.current = {
        mode: null,
        startClientX: 0,
        startClientY: 0,
        origSelection: null,
      };
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [zoom]);

  // Clipboard & Selection Edit Actions
  const handleCopy = useCallback(async () => {
    const main = canvasRef.current;
    if (!main) return;
    let imgData: ImageData | null = null;
    if (selectionRef.current) {
      imgData = selectionRef.current.imageData;
    } else {
      const ctx = main.getContext('2d', { willReadFrequently: true });
      if (ctx) imgData = ctx.getImageData(0, 0, main.width, main.height);
    }
    if (!imgData) return;

    clipboardRef.current = imgData;

    try {
      const temp = createImageDataCanvas(imgData);
      const blob = await new Promise<Blob | null>((res) => temp.toBlob(res, 'image/png'));
      if (blob && navigator.clipboard && 'ClipboardItem' in window) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      }
    } catch {
      // Internal clipboard already works reliably
    }
    showStatus('Selección copiada');
  }, [showStatus]);

  const handleCut = useCallback(async () => {
    if (!selectionRef.current) {
      await handleCopy();
      return;
    }
    await handleCopy();
    ensureSelectionOriginCleared();
    setSelection(null);
    selectionClearedOriginRef.current = false;
    pushHistory();
    showStatus('Selección cortada');
  }, [ensureSelectionOriginCleared, handleCopy, pushHistory, showStatus]);

  const handlePaste = useCallback(async () => {
    if (selectionRef.current) commitActiveSelection();
    if (textBox) commitActiveTextBox();

    if (clipboardRef.current) {
      const data = clipboardRef.current;
      selectionClearedOriginRef.current = true;
      setTool('select');
      setSelection({
        x: 16,
        y: 16,
        width: data.width,
        height: data.height,
        imageData: data,
      });
      showStatus('Imagen pegada (arrastra para posicionar)');
      return;
    }

    try {
      if (navigator.clipboard?.read) {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            const url = URL.createObjectURL(blob);
            const img = new Image();
            img.onload = () => {
              const c = document.createElement('canvas');
              c.width = img.naturalWidth;
              c.height = img.naturalHeight;
              const cctx = c.getContext('2d');
              if (cctx) {
                cctx.drawImage(img, 0, 0);
                const imageData = cctx.getImageData(0, 0, c.width, c.height);
                selectionClearedOriginRef.current = true;
                setTool('select');
                setSelection({
                  x: 16,
                  y: 16,
                  width: c.width,
                  height: c.height,
                  imageData,
                });
              }
              URL.revokeObjectURL(url);
            };
            img.src = url;
            return;
          }
        }
      }
    } catch {
      // Clipboard permission declined or empty
    }
    showStatus('No hay imagen en el portapapeles.');
  }, [commitActiveSelection, commitActiveTextBox, showStatus, textBox]);

  const handleDeleteSelection = useCallback(() => {
    if (!selectionRef.current) return;
    ensureSelectionOriginCleared();
    setSelection(null);
    selectionClearedOriginRef.current = false;
    pushHistory();
    showStatus('Selección eliminada');
  }, [ensureSelectionOriginCleared, pushHistory, showStatus]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (isEditingInput) {
        if (e.key === 'Escape' && textBox) {
          setTextBox(null);
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        void handleCopy();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'x') {
        e.preventDefault();
        void handleCut();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        void handlePaste();
      } else if (e.key === 'Delete' && selectionRef.current) {
        e.preventDefault();
        handleDeleteSelection();
      } else if (e.key === 'Enter') {
        if (polyPointsRef.current.length >= 3) {
          e.preventDefault();
          commitPolygon(polyPointsRef.current);
        } else if (selectionRef.current) {
          e.preventDefault();
          commitActiveSelection();
        }
      } else if (e.key === 'Escape') {
        if (polyPointsRef.current.length > 0) {
          setPolyPoints([]);
          clearOverlay();
        } else if (selectionRef.current) {
          commitActiveSelection();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    clearOverlay,
    commitActiveSelection,
    commitPolygon,
    handleCopy,
    handleCut,
    handleDeleteSelection,
    handlePaste,
    handleRedo,
    handleUndo,
    textBox,
  ]);

  // Canvas-wide operations
  const handleNewDrawing = () => {
    setFileMenuOpen(false);
    setSelection(null);
    selectionClearedOriginRef.current = false;
    setTextBox(null);
    setPolyPoints([]);
    clearOverlay();
    setCanvasDimensions(DEFAULT_WIDTH, DEFAULT_HEIGHT);
    const main = canvasRef.current;
    const ctx = main?.getContext('2d', { willReadFrequently: true });
    if (main && ctx) {
      ctx.fillStyle = color2 || '#ffffff';
      ctx.fillRect(0, 0, main.width, main.height);
      historyRef.current = [];
      historyIndexRef.current = -1;
      pushHistory();
    }
    setDocTitle('Dibujo sin título');
    showStatus('Nuevo lienzo creado');
  };

  const handleClearCanvas = () => {
    setSelection(null);
    selectionClearedOriginRef.current = false;
    setTextBox(null);
    setPolyPoints([]);
    clearOverlay();
    const main = canvasRef.current;
    const ctx = main?.getContext('2d', { willReadFrequently: true });
    if (main && ctx) {
      ctx.fillStyle = color2 || '#ffffff';
      ctx.fillRect(0, 0, main.width, main.height);
      pushHistory();
    }
    showStatus('Lienzo limpiado');
  };

  const handleTransform = (
    kind: 'rotateCW' | 'rotateCCW' | 'rotate180' | 'flipH' | 'flipV',
  ) => {
    setRotateMenuPos(null);
    if (selectionRef.current) commitActiveSelection();
    if (textBox) commitActiveTextBox();
    const main = canvasRef.current;
    if (!main) return;

    const src = document.createElement('canvas');
    src.width = main.width;
    src.height = main.height;
    const sctx = src.getContext('2d');
    if (!sctx) return;
    sctx.drawImage(main, 0, 0);

    const swapped = kind === 'rotateCW' || kind === 'rotateCCW';
    const nextW = swapped ? src.height : src.width;
    const nextH = swapped ? src.width : src.height;

    setCanvasDimensions(nextW, nextH);
    const ctx = main.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    ctx.save();
    ctx.fillStyle = color2 || '#ffffff';
    ctx.fillRect(0, 0, nextW, nextH);
    ctx.translate(nextW / 2, nextH / 2);
    if (kind === 'rotateCW') ctx.rotate(Math.PI / 2);
    else if (kind === 'rotateCCW') ctx.rotate(-Math.PI / 2);
    else if (kind === 'rotate180') ctx.rotate(Math.PI);
    else if (kind === 'flipH') ctx.scale(-1, 1);
    else if (kind === 'flipV') ctx.scale(1, -1);
    ctx.drawImage(src, -src.width / 2, -src.height / 2);
    ctx.restore();
    pushHistory();
    showStatus('Transformación aplicada');
  };

  const handleApplyResize = (e: React.FormEvent) => {
    e.preventDefault();
    const targetW = Math.max(16, Math.min(4096, parseInt(resizeDraft.width, 10) || canvasSize.width));
    const targetH = Math.max(16, Math.min(4096, parseInt(resizeDraft.height, 10) || canvasSize.height));

    if (selectionRef.current) commitActiveSelection();
    if (textBox) commitActiveTextBox();

    const main = canvasRef.current;
    if (!main) return;
    const src = document.createElement('canvas');
    src.width = main.width;
    src.height = main.height;
    src.getContext('2d')?.drawImage(main, 0, 0);

    setCanvasDimensions(targetW, targetH);
    const ctx = main.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      ctx.fillStyle = color2 || '#ffffff';
      ctx.fillRect(0, 0, targetW, targetH);
      if (resizeDraft.mode === 'scale') {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(src, 0, 0, targetW, targetH);
      } else {
        ctx.drawImage(src, 0, 0);
      }
      pushHistory();
    }
    setResizeOpen(false);
    showStatus(`Lienzo redimensionado a ${targetW} × ${targetH} px`);
  };

  // File Open / Save / Export
  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (file.name.toLowerCase().endsWith('.json') || file.name.toLowerCase().endsWith('.paint')) {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || '')) as PaintProjectFile;
          if (parsed?.format === 'win11-paint-project' && parsed.imageDataUrl) {
            loadImageSrcIntoCanvas(parsed.imageDataUrl, parsed.title || 'Proyecto');
            return;
          }
        } catch {
          // Invalid JSON
        }
        showStatus('El archivo de proyecto no es válido.');
      };
      reader.readAsText(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (dataUrl) {
        loadImageSrcIntoCanvas(dataUrl, file.name.replace(/\.[^/.]+$/, ''));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProject = () => {
    setFileMenuOpen(false);
    if (selectionRef.current) commitActiveSelection();
    if (textBox) commitActiveTextBox();
    const main = canvasRef.current;
    if (!main) return;

    const cleanName = (docTitle || 'Dibujo').trim() || 'Dibujo';
    const project: PaintProjectFile = {
      format: 'win11-paint-project',
      version: 1,
      title: cleanName,
      width: main.width,
      height: main.height,
      backgroundColor: color2,
      imageDataUrl: main.toDataURL('image/png'),
      updatedAt: new Date().toISOString(),
    };

    const json = JSON.stringify(project, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    triggerBlobDownload(blob, `${cleanName}.paint.json`);

    try {
      FileSystemService.createFile('folder_pictures', `${cleanName}.paint.json`, json, 'json');
      refreshFiles();
    } catch {
      // Optional VFS sync
    }
    showStatus(`Proyecto "${cleanName}.paint.json" guardado`);
  };

  const handleSaveToPicturesVfs = () => {
    setFileMenuOpen(false);
    if (selectionRef.current) commitActiveSelection();
    if (textBox) commitActiveTextBox();
    const main = canvasRef.current;
    if (!main) return;

    const cleanName = (docTitle || 'Dibujo').trim() || 'Dibujo';
    const dataUrl = main.toDataURL('image/png');
    FileSystemService.createFile('folder_pictures', `${cleanName}.png`, dataUrl, 'png');
    refreshFiles();
    addNotification(
      'Imagen guardada',
      `"${cleanName}.png" se guardó en la carpeta Imágenes del simulador.`,
      'Paint',
    );
    showStatus(`Guardado en Imágenes (${cleanName}.png)`);
  };

  const handleExportFormat = async (format: 'png' | 'jpg' | 'jpeg' | 'bmp') => {
    setFileMenuOpen(false);
    if (selectionRef.current) commitActiveSelection();
    if (textBox) commitActiveTextBox();
    const main = canvasRef.current;
    if (!main) return;

    try {
      const cleanName = (docTitle || 'Dibujo').trim() || 'Dibujo';
      const blob = await exportCanvasToBlob(main, format);
      triggerBlobDownload(blob, `${cleanName}.${format}`);
      showStatus(`Exportado como ${cleanName}.${format}`);
    } catch (err) {
      showStatus(err instanceof Error ? err.message : 'Error al exportar.');
    }
  };

  const handleSetAsWallpaper = () => {
    setFileMenuOpen(false);
    if (selectionRef.current) commitActiveSelection();
    if (textBox) commitActiveTextBox();
    const main = canvasRef.current;
    if (!main) return;

    const dataUrl = main.toDataURL('image/png');
    updateSettings({
      wallpaper: {
        type: 'image',
        value: dataUrl,
        fit: 'cover',
      },
    });
    addNotification(
      'Fondo de escritorio actualizado',
      'Tu dibujo de Paint se estableció como fondo de pantalla.',
      'Paint',
    );
    showStatus('Establecido como fondo de pantalla');
  };

  const handleColorPickFromPalette = (hex: string, slot: 1 | 2) => {
    if (slot === 2) setColor2(hex);
    else setColor1(hex);
  };

  const cursorStyle =
    tool === 'picker'
      ? 'crosshair'
      : tool === 'text'
        ? 'text'
        : tool === 'select'
          ? 'crosshair'
          : 'crosshair';

  const scaledW = Math.round(canvasSize.width * zoom);
  const scaledH = Math.round(canvasSize.height * zoom);

  return (
    <div className="winpaint-root">
      <input
        ref={fileInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.bmp,.webp,.svg,.json,.paint,image/*"
        className="hidden"
        onChange={handleFileSelected}
      />

      {/* Top Bar */}
      <header className="winpaint-topbar">
        <div className="winpaint-doc-group">
          <div className="winpaint-menu-wrap" ref={fileMenuRef}>
            <button
              type="button"
              className="winpaint-btn winpaint-btn-surface"
              onClick={() => setFileMenuOpen((p) => !p)}
            >
              Archivo
              <ChevronDown size={13} />
            </button>

            {fileMenuOpen && (
              <div className="winpaint-menu" role="menu">
                <button type="button" className="winpaint-menu-item" onClick={handleNewDrawing}>
                  <span className="flex items-center gap-2">
                    <FilePlus size={14} className="text-blue-600" />
                    Nuevo dibujo
                  </span>
                </button>
                <button
                  type="button"
                  className="winpaint-menu-item"
                  onClick={() => {
                    setFileMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                >
                  <span className="flex items-center gap-2">
                    <FolderOpen size={14} className="text-amber-600" />
                    Abrir imagen o proyecto...
                  </span>
                </button>

                <div className="winpaint-menu-sep" />

                <button type="button" className="winpaint-menu-item" onClick={handleSaveProject}>
                  <span className="flex items-center gap-2">
                    <Save size={14} className="text-emerald-600" />
                    Guardar proyecto (.paint.json)
                  </span>
                </button>
                <button type="button" className="winpaint-menu-item" onClick={handleSaveToPicturesVfs}>
                  <span className="flex items-center gap-2">
                    <ImageIcon size={14} className="text-indigo-600" />
                    Guardar en carpeta Imágenes
                  </span>
                </button>

                <div className="winpaint-menu-sep" />

                <button
                  type="button"
                  className="winpaint-menu-item"
                  onClick={() => void handleExportFormat('png')}
                >
                  <span className="flex items-center gap-2">
                    <Download size={14} className="text-slate-600" />
                    Exportar como PNG (.png)
                  </span>
                </button>
                <button
                  type="button"
                  className="winpaint-menu-item"
                  onClick={() => void handleExportFormat('jpg')}
                >
                  <span className="flex items-center gap-2">
                    <Download size={14} className="text-slate-600" />
                    Exportar como JPG (.jpg)
                  </span>
                </button>
                <button
                  type="button"
                  className="winpaint-menu-item"
                  onClick={() => void handleExportFormat('jpeg')}
                >
                  <span className="flex items-center gap-2">
                    <Download size={14} className="text-slate-600" />
                    Exportar como JPEG (.jpeg)
                  </span>
                </button>
                <button
                  type="button"
                  className="winpaint-menu-item"
                  onClick={() => void handleExportFormat('bmp')}
                >
                  <span className="flex items-center gap-2">
                    <Download size={14} className="text-slate-600" />
                    Exportar como BMP (.bmp)
                  </span>
                </button>

                <div className="winpaint-menu-sep" />

                <button type="button" className="winpaint-menu-item" onClick={handleSetAsWallpaper}>
                  <span className="flex items-center gap-2">
                    <Monitor size={14} className="text-blue-600" />
                    Usar como fondo de escritorio
                  </span>
                </button>
              </div>
            )}
          </div>

          <input
            type="text"
            aria-label="Nombre del documento"
            className="winpaint-title-input"
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
            title="Haz clic para cambiar el nombre del dibujo"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {statusMessage && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-md mr-1">
              <Check size={12} />
              {statusMessage}
            </span>
          )}

          <button
            type="button"
            className="winpaint-btn winpaint-tool-btn"
            disabled={historyMeta.index <= 0}
            onClick={handleUndo}
            title="Deshacer (Ctrl+Z)"
          >
            <Undo2 size={15} />
          </button>
          <button
            type="button"
            className="winpaint-btn winpaint-tool-btn"
            disabled={historyMeta.index >= historyMeta.total - 1}
            onClick={handleRedo}
            title="Rehacer (Ctrl+Y)"
          >
            <Redo2 size={15} />
          </button>
          <button
            type="button"
            className="winpaint-btn winpaint-btn-surface"
            onClick={() => void handleExportFormat('png')}
            title="Descargar imagen PNG rápidamente"
          >
            <Download size={14} />
            Descargar PNG
          </button>
        </div>
      </header>

      {/* Windows 11 Ribbon Toolbar */}
      <div className="winpaint-ribbon">
        {/* Portapapeles & Edición */}
        <div className="winpaint-ribbon-section">
          <div className="winpaint-section-body">
            <button
              type="button"
              className="winpaint-btn winpaint-tool-btn"
              onClick={() => void handleCut()}
              title="Cortar selección (Ctrl+X)"
            >
              <Scissors size={15} />
            </button>
            <button
              type="button"
              className="winpaint-btn winpaint-tool-btn"
              onClick={() => void handleCopy()}
              title="Copiar (Ctrl+C)"
            >
              <Copy size={15} />
            </button>
            <button
              type="button"
              className="winpaint-btn winpaint-tool-btn"
              onClick={() => void handlePaste()}
              title="Pegar (Ctrl+V)"
            >
              <Clipboard size={15} />
            </button>
            {selection && (
              <button
                type="button"
                className="winpaint-btn winpaint-tool-btn text-rose-600"
                onClick={handleDeleteSelection}
                title="Eliminar selección (Supr)"
              >
                <Trash2 size={15} />
              </button>
            )}

            <div className="winpaint-menu-wrap" ref={rotateMenuRef}>
              <button
                ref={rotateBtnRef}
                type="button"
                className="winpaint-btn winpaint-tool-btn"
                onClick={() => {
                  if (rotateMenuPos) {
                    setRotateMenuPos(null);
                  } else if (rotateBtnRef.current) {
                    const rect = rotateBtnRef.current.getBoundingClientRect();
                    setRotateMenuPos({
                      top: rect.bottom + 4,
                      left: Math.min(window.innerWidth - 245, Math.max(8, rect.left)),
                    });
                  }
                }}
                title="Rotar o voltear imagen"
              >
                <RotateCw size={15} />
              </button>
              {rotateMenuPos && (
                <div
                  className="winpaint-menu"
                  style={{
                    position: 'fixed',
                    top: `${rotateMenuPos.top}px`,
                    left: `${rotateMenuPos.left}px`,
                  }}
                >
                  <button
                    type="button"
                    className="winpaint-menu-item"
                    onClick={() => handleTransform('rotateCW')}
                  >
                    <span className="flex items-center gap-2">
                      <RotateCw size={14} /> Rotar 90° a la derecha
                    </span>
                  </button>
                  <button
                    type="button"
                    className="winpaint-menu-item"
                    onClick={() => handleTransform('rotateCCW')}
                  >
                    <span className="flex items-center gap-2">
                      <RotateCcw size={14} /> Rotar 90° a la izquierda
                    </span>
                  </button>
                  <button
                    type="button"
                    className="winpaint-menu-item"
                    onClick={() => handleTransform('rotate180')}
                  >
                    <span className="flex items-center gap-2">
                      <RotateCw size={14} /> Rotar 180°
                    </span>
                  </button>
                  <div className="winpaint-menu-sep" />
                  <button
                    type="button"
                    className="winpaint-menu-item"
                    onClick={() => handleTransform('flipH')}
                  >
                    <span className="flex items-center gap-2">
                      <FlipHorizontal size={14} /> Voltear horizontalmente
                    </span>
                  </button>
                  <button
                    type="button"
                    className="winpaint-menu-item"
                    onClick={() => handleTransform('flipV')}
                  >
                    <span className="flex items-center gap-2">
                      <FlipVertical size={14} /> Voltear verticalmente
                    </span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              className="winpaint-btn winpaint-tool-btn"
              onClick={() => {
                setResizeDraft((prev) => ({
                  ...prev,
                  width: String(canvasSize.width),
                  height: String(canvasSize.height),
                }));
                setResizeOpen(true);
              }}
              title="Cambiar tamaño del lienzo"
            >
              <Scaling size={15} />
            </button>

            <button
              type="button"
              className="winpaint-btn winpaint-tool-btn text-slate-600"
              onClick={handleClearCanvas}
              title="Limpiar todo el lienzo"
            >
              <Trash2 size={15} />
            </button>
          </div>
          <span className="winpaint-section-label">Edición</span>
        </div>

        {/* Herramientas */}
        <div className="winpaint-ribbon-section">
          <div className="winpaint-section-body">
            <button
              type="button"
              className={`winpaint-btn winpaint-tool-btn ${tool === 'select' ? 'active' : ''}`}
              onClick={() => selectTool('select')}
              title="Seleccionar región (mover, redimensionar, cortar/copiar)"
            >
              <MousePointer2 size={15} />
            </button>
            <button
              type="button"
              className={`winpaint-btn winpaint-tool-btn ${tool === 'pencil' ? 'active' : ''}`}
              onClick={() => selectTool('pencil')}
              title="Lápiz de dibujo libre"
            >
              <Pencil size={15} />
            </button>
            <button
              type="button"
              className={`winpaint-btn winpaint-tool-btn ${tool === 'brush' ? 'active' : ''}`}
              onClick={() => selectTool('brush')}
              title="Pincel"
            >
              <Brush size={15} />
            </button>
            <button
              type="button"
              className={`winpaint-btn winpaint-tool-btn ${tool === 'eraser' ? 'active' : ''}`}
              onClick={() => selectTool('eraser')}
              title="Borrador"
            >
              <Eraser size={15} />
            </button>
            <button
              type="button"
              className={`winpaint-btn winpaint-tool-btn ${tool === 'fill' ? 'active' : ''}`}
              onClick={() => selectTool('fill')}
              title="Relleno de color (Cubeta)"
            >
              <PaintBucket size={15} />
            </button>
            <button
              type="button"
              className={`winpaint-btn winpaint-tool-btn ${tool === 'picker' ? 'active' : ''}`}
              onClick={() => selectTool('picker')}
              title="Selector de color (Cuentagotas)"
            >
              <Pipette size={15} />
            </button>
            <button
              type="button"
              className={`winpaint-btn winpaint-tool-btn ${tool === 'text' ? 'active' : ''}`}
              onClick={() => selectTool('text')}
              title="Herramienta de texto"
            >
              <Type size={15} />
            </button>

            {tool === 'brush' && (
              <select
                aria-label="Tipo de pincel"
                className="h-7 px-2 rounded border border-slate-200 bg-white text-xs text-slate-800 ml-1"
                value={brushKind}
                onChange={(e) => setBrushKind(e.target.value as BrushKind)}
              >
                <option value="round">Pincel suave</option>
                <option value="marker">Marcador</option>
                <option value="calligraphy">Caligráfico</option>
                <option value="spray">Aerógrafo</option>
              </select>
            )}
          </div>
          <span className="winpaint-section-label">Herramientas</span>
        </div>

        {/* Formas */}
        <div className="winpaint-ribbon-section">
          <div className="winpaint-section-body">
            <button
              type="button"
              className={`winpaint-btn winpaint-tool-btn ${tool === 'line' ? 'active' : ''}`}
              onClick={() => selectTool('line')}
              title="Línea recta (mantén Shift para ángulos de 45°)"
            >
              <Minus size={15} className="-rotate-45" />
            </button>
            <button
              type="button"
              className={`winpaint-btn winpaint-tool-btn ${tool === 'rect' ? 'active' : ''}`}
              onClick={() => selectTool('rect')}
              title="Rectángulo (Shift para cuadrado)"
            >
              <Square size={15} />
            </button>
            <button
              type="button"
              className={`winpaint-btn winpaint-tool-btn ${tool === 'roundrect' ? 'active' : ''}`}
              onClick={() => selectTool('roundrect')}
              title="Rectángulo redondeado"
            >
              <Square size={15} className="rounded" />
            </button>
            <button
              type="button"
              className={`winpaint-btn winpaint-tool-btn ${tool === 'ellipse' ? 'active' : ''}`}
              onClick={() => selectTool('ellipse')}
              title="Círculo y elipse (Shift para círculo perfecto)"
            >
              <Circle size={15} />
            </button>
            <button
              type="button"
              className={`winpaint-btn winpaint-tool-btn ${tool === 'triangle' ? 'active' : ''}`}
              onClick={() => selectTool('triangle')}
              title="Triángulo"
            >
              <Triangle size={15} />
            </button>
            <button
              type="button"
              className={`winpaint-btn winpaint-tool-btn ${tool === 'hexagon' ? 'active' : ''}`}
              onClick={() => selectTool('hexagon')}
              title="Hexágono"
            >
              <Hexagon size={15} />
            </button>
            <button
              type="button"
              className={`winpaint-btn winpaint-tool-btn ${tool === 'star' ? 'active' : ''}`}
              onClick={() => selectTool('star')}
              title="Estrella"
            >
              <Star size={15} />
            </button>
            <button
              type="button"
              className={`winpaint-btn winpaint-tool-btn ${tool === 'polygon' ? 'active' : ''}`}
              onClick={() => selectTool('polygon')}
              title="Polígono libre (clic para vértices, doble clic o Enter para cerrar)"
            >
              <Pentagon size={15} />
            </button>

            <select
              aria-label="Modo de relleno de forma"
              className="h-7 px-1.5 rounded border border-slate-200 bg-white text-[11.5px] text-slate-800 ml-1"
              value={shapeFillMode}
              onChange={(e) => setShapeFillMode(e.target.value as ShapeFillMode)}
              title="Contorno y relleno de formas"
            >
              <option value="outline">Contorno</option>
              <option value="filled">Relleno</option>
              <option value="both">Ambos</option>
            </select>
          </div>
          <span className="winpaint-section-label">Formas</span>
        </div>

        {/* Grosor */}
        <div className="winpaint-ribbon-section">
          <div className="winpaint-section-body">
            <select
              aria-label="Grosor del trazo"
              className="h-7 px-2 rounded border border-slate-200 bg-white text-xs text-slate-800"
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
            >
              {BRUSH_SIZES.map((s) => (
                <option key={s} value={s}>
                  {s} px
                </option>
              ))}
            </select>
            <input
              type="range"
              aria-label="Control de grosor"
              min={1}
              max={36}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="w-16 accent-[#0067c0] cursor-pointer"
            />
          </div>
          <span className="winpaint-section-label">Tamaño ({brushSize}px)</span>
        </div>

        {/* Colores */}
        <div className="winpaint-ribbon-section">
          <div className="winpaint-section-body gap-2">
            <div className="winpaint-color-slots">
              <button
                type="button"
                className={`winpaint-slot-btn ${activeColorSlot === 1 ? 'active' : ''}`}
                onClick={() => setActiveColorSlot(1)}
                title="Color 1 (Primario)"
              >
                <span
                  className="winpaint-slot-swatch"
                  style={{ backgroundColor: color1 }}
                />
                Color 1
              </button>
              <button
                type="button"
                className={`winpaint-slot-btn ${activeColorSlot === 2 ? 'active' : ''}`}
                onClick={() => setActiveColorSlot(2)}
                title="Color 2 (Secundario / Fondo)"
              >
                <span
                  className="winpaint-slot-swatch"
                  style={{ backgroundColor: color2 }}
                />
                Color 2
              </button>
            </div>

            <div className="winpaint-palette-grid">
              {PAINT_PALETTE.map((hex) => {
                const isSelected =
                  (activeColorSlot === 1 && color1.toLowerCase() === hex) ||
                  (activeColorSlot === 2 && color2.toLowerCase() === hex);
                return (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Color ${hex}`}
                    className={`winpaint-swatch ${isSelected ? 'selected' : ''}`}
                    style={{ backgroundColor: hex }}
                    onClick={() => handleColorPickFromPalette(hex, activeColorSlot)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      handleColorPickFromPalette(hex, 2);
                    }}
                    title={`${hex} (clic derecho asigna Color 2)`}
                  />
                );
              })}
            </div>

            <label
              className="winpaint-btn winpaint-btn-surface h-8 px-2 text-[11px] cursor-pointer"
              title="Selector de color personalizado"
            >
              <Sparkles size={13} className="text-[#0067c0]" />
              Editar
              <input
                type="color"
                className="sr-only"
                value={activeColorSlot === 1 ? color1 : color2}
                onChange={(e) =>
                  handleColorPickFromPalette(e.target.value, activeColorSlot)
                }
              />
            </label>
          </div>
          <span className="winpaint-section-label">Colores</span>
        </div>
      </div>

      {/* Contextual Polygon / Text Sub-bar */}
      {(tool === 'polygon' && polyPoints.length > 0) && (
        <div className="flex items-center justify-between px-3 py-1.5 bg-blue-50 border-b border-blue-200 text-xs text-blue-900 shrink-0">
          <span>
            Polígono en curso ({polyPoints.length} vértices) — Haz clic para añadir puntos,
            haz clic en el punto inicial o pulsa &ldquo;Cerrar polígono&rdquo;.
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className="winpaint-btn winpaint-btn-primary h-6 px-2.5 text-xs"
              disabled={polyPoints.length < 3}
              onClick={() => commitPolygon(polyPoints)}
            >
              Cerrar polígono
            </button>
            <button
              type="button"
              className="winpaint-btn winpaint-btn-surface h-6 px-2 text-xs"
              onClick={() => {
                setPolyPoints([]);
                clearOverlay();
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {(tool === 'text' || textBox) && (
        <div className="flex items-center gap-2 px-3 py-1.5 bg-white border-b border-slate-200 text-xs shrink-0 flex-wrap">
          <span className="font-semibold text-slate-700">Fuente de texto:</span>
          <select
            className="h-7 px-2 rounded border border-slate-200 bg-white text-xs text-slate-900"
            value={fontFamily}
            onChange={(e) => {
              setFontFamily(e.target.value);
              setTextBox((prev) => (prev ? { ...prev, fontFamily: e.target.value } : prev));
            }}
          >
            {FONT_FAMILIES.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
          <select
            className="h-7 px-2 rounded border border-slate-200 bg-white text-xs text-slate-900"
            value={fontSize}
            onChange={(e) => {
              const s = Number(e.target.value);
              setFontSize(s);
              setTextBox((prev) => (prev ? { ...prev, fontSize: s } : prev));
            }}
          >
            {[12, 16, 20, 22, 28, 36, 48, 64, 84].map((s) => (
              <option key={s} value={s}>
                {s} px
              </option>
            ))}
          </select>
          <button
            type="button"
            className={`winpaint-btn winpaint-tool-btn h-7 ${fontBold ? 'active' : ''}`}
            onClick={() => {
              const next = !fontBold;
              setFontBold(next);
              setTextBox((prev) => (prev ? { ...prev, bold: next } : prev));
            }}
            title="Negrita"
          >
            <Bold size={13} />
          </button>
          <button
            type="button"
            className={`winpaint-btn winpaint-tool-btn h-7 ${fontItalic ? 'active' : ''}`}
            onClick={() => {
              const next = !fontItalic;
              setFontItalic(next);
              setTextBox((prev) => (prev ? { ...prev, italic: next } : prev));
            }}
            title="Cursiva"
          >
            <Italic size={13} />
          </button>
          {textBox && (
            <>
              <button
                type="button"
                className="winpaint-btn winpaint-btn-primary h-7 px-2.5 text-xs ml-auto"
                onClick={commitActiveTextBox}
              >
                <Check size={13} /> Aplicar texto
              </button>
              <button
                type="button"
                className="winpaint-btn winpaint-btn-surface h-7 px-2 text-xs"
                onClick={() => setTextBox(null)}
              >
                <X size={13} /> Cancelar
              </button>
            </>
          )}
        </div>
      )}

      {/* Main Drawing Stage */}
      <main className="winpaint-stage">
        <div
          className="winpaint-canvas-frame"
          style={{
            width: `${scaledW}px`,
            height: `${scaledH}px`,
          }}
        >
          <canvas
            ref={canvasRef}
            className="winpaint-canvas-main"
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerLeave={() => setCursorCoords(null)}
            onDoubleClick={() => {
              if (tool === 'polygon' && polyPointsRef.current.length >= 3) {
                commitPolygon(polyPointsRef.current);
              }
            }}
            onContextMenu={(e) => e.preventDefault()}
            style={{
              width: `${scaledW}px`,
              height: `${scaledH}px`,
              cursor: cursorStyle,
            }}
          />

          <canvas
            ref={overlayRef}
            className="winpaint-canvas-overlay"
            style={{
              width: `${scaledW}px`,
              height: `${scaledH}px`,
            }}
          />

          {/* Floating Selection Box */}
          {selection && (
            <div
              className="winpaint-selection-box"
              style={{
                left: `${selection.x * zoom}px`,
                top: `${selection.y * zoom}px`,
                width: `${selection.width * zoom}px`,
                height: `${selection.height * zoom}px`,
              }}
              onMouseDown={(e) => {
                if (e.button !== 0) return;
                e.stopPropagation();
                ensureSelectionOriginCleared();
                selDragRef.current = {
                  mode: 'move',
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                  origSelection: { ...selection },
                };
              }}
            >
              <canvas
                ref={selectionCanvasRef}
                style={{
                  width: '100%',
                  height: '100%',
                  display: 'block',
                  pointerEvents: 'none',
                }}
              />

              {(
                [
                  { id: 'nw', style: { top: -5, left: -5, cursor: 'nwse-resize' } },
                  { id: 'n', style: { top: -5, left: '50%', marginLeft: -4, cursor: 'ns-resize' } },
                  { id: 'ne', style: { top: -5, right: -5, cursor: 'nesw-resize' } },
                  { id: 'e', style: { top: '50%', marginTop: -4, right: -5, cursor: 'ew-resize' } },
                  { id: 'se', style: { bottom: -5, right: -5, cursor: 'nwse-resize' } },
                  { id: 's', style: { bottom: -5, left: '50%', marginLeft: -4, cursor: 'ns-resize' } },
                  { id: 'sw', style: { bottom: -5, left: -5, cursor: 'nesw-resize' } },
                  { id: 'w', style: { top: '50%', marginTop: -4, left: -5, cursor: 'ew-resize' } },
                ] as Array<{ id: SelectionHandle; style: React.CSSProperties }>
              ).map((handle) => (
                <div
                  key={handle.id}
                  className="winpaint-sel-handle"
                  style={handle.style}
                  onMouseDown={(e) => {
                    if (e.button !== 0) return;
                    e.stopPropagation();
                    ensureSelectionOriginCleared();
                    selDragRef.current = {
                      mode: 'resize',
                      handle: handle.id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      origSelection: { ...selection },
                    };
                  }}
                />
              ))}
            </div>
          )}

          {/* Floating Text Editor Box */}
          {textBox && (
            <textarea
              autoFocus
              value={textBox.text}
              onChange={(e) =>
                setTextBox((prev) => (prev ? { ...prev, text: e.target.value } : null))
              }
              placeholder="Escribe aquí..."
              className="absolute z-20 bg-white/80 border border-dashed border-[#0067c0] outline-none resize p-1 leading-tight"
              style={{
                left: `${textBox.x * zoom}px`,
                top: `${textBox.y * zoom}px`,
                minWidth: `${Math.round(140 * zoom)}px`,
                minHeight: `${Math.round(38 * zoom)}px`,
                color: color1,
                fontFamily: `"${textBox.fontFamily}", sans-serif`,
                fontSize: `${Math.round(textBox.fontSize * zoom)}px`,
                fontWeight: textBox.bold ? 'bold' : 'normal',
                fontStyle: textBox.italic ? 'italic' : 'normal',
              }}
            />
          )}
        </div>
      </main>

      {/* Resize Canvas Modal */}
      {resizeOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/30 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setResizeOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleApplyResize}
            className="bg-white border border-slate-200 rounded-xl shadow-2xl p-4 w-72 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Cambiar tamaño del lienzo
              </h3>
              <button
                type="button"
                className="p-1 rounded hover:bg-slate-100 text-slate-500"
                onClick={() => setResizeOpen(false)}
              >
                <X size={14} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="text-xs font-medium text-slate-700">
                Ancho (px)
                <input
                  type="number"
                  min={16}
                  max={4096}
                  value={resizeDraft.width}
                  onChange={(e) => {
                    const val = e.target.value;
                    const num = parseInt(val, 10);
                    setResizeDraft((prev) => ({
                      ...prev,
                      width: val,
                      height:
                        prev.lockAspect && num > 0
                          ? String(
                              Math.max(
                                16,
                                Math.round((num * canvasSize.height) / canvasSize.width),
                              ),
                            )
                          : prev.height,
                    }));
                  }}
                  className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs text-slate-900 outline-none focus:border-[#0067c0]"
                />
              </label>
              <label className="text-xs font-medium text-slate-700">
                Alto (px)
                <input
                  type="number"
                  min={16}
                  max={4096}
                  value={resizeDraft.height}
                  onChange={(e) => {
                    const val = e.target.value;
                    const num = parseInt(val, 10);
                    setResizeDraft((prev) => ({
                      ...prev,
                      height: val,
                      width:
                        prev.lockAspect && num > 0
                          ? String(
                              Math.max(
                                16,
                                Math.round((num * canvasSize.width) / canvasSize.height),
                              ),
                            )
                          : prev.width,
                    }));
                  }}
                  className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs text-slate-900 outline-none focus:border-[#0067c0]"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={resizeDraft.lockAspect}
                onChange={(e) =>
                  setResizeDraft((p) => ({ ...p, lockAspect: e.target.checked }))
                }
              />
              Mantener relación de aspecto
            </label>

            <div className="flex gap-2 text-xs">
              <button
                type="button"
                className={`flex-1 py-1.5 rounded-md border ${
                  resizeDraft.mode === 'scale'
                    ? 'border-[#0067c0] bg-blue-50 text-[#005a9e] font-semibold'
                    : 'border-slate-200 text-slate-600'
                }`}
                onClick={() => setResizeDraft((p) => ({ ...p, mode: 'scale' }))}
              >
                Escalar contenido
              </button>
              <button
                type="button"
                className={`flex-1 py-1.5 rounded-md border ${
                  resizeDraft.mode === 'crop'
                    ? 'border-[#0067c0] bg-blue-50 text-[#005a9e] font-semibold'
                    : 'border-slate-200 text-slate-600'
                }`}
                onClick={() => setResizeDraft((p) => ({ ...p, mode: 'crop' }))}
              >
                Recortar / Ampliar
              </button>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                className="winpaint-btn winpaint-btn-surface h-8 px-3 text-xs"
                onClick={() => setResizeOpen(false)}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="winpaint-btn winpaint-btn-primary h-8 px-3.5 text-xs"
              >
                Aplicar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bottom Status Bar */}
      <footer className="winpaint-statusbar">
        <div className="flex items-center gap-4 flex-wrap">
          <span className="inline-flex items-center gap-1.5 min-w-[110px]">
            <ArrowLeftRight size={12} className="text-slate-400" />
            {cursorCoords ? `${cursorCoords.x}, ${cursorCoords.y} px` : 'Listo'}
          </span>

          {selection && (
            <span className="inline-flex items-center gap-1.5 text-[#0067c0] font-medium">
              Selección: {selection.width} × {selection.height} px
            </span>
          )}

          <button
            type="button"
            className="inline-flex items-center gap-1.5 hover:text-slate-900 cursor-pointer"
            onClick={() => {
              setResizeDraft((prev) => ({
                ...prev,
                width: String(canvasSize.width),
                height: String(canvasSize.height),
              }));
              setResizeOpen(true);
            }}
            title="Haz clic para cambiar dimensiones del lienzo"
          >
            <ArrowUpDown size={12} className="text-slate-400" />
            {canvasSize.width} × {canvasSize.height} px
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className="winpaint-btn winpaint-tool-btn h-6 w-6"
            onClick={() => setZoom((z) => Math.max(0.25, Math.round((z - 0.15) * 100) / 100))}
            title="Alejar"
          >
            <ZoomOut size={13} />
          </button>
          <input
            type="range"
            aria-label="Zoom"
            min={0.25}
            max={4}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-24 accent-[#0067c0] cursor-pointer"
          />
          <button
            type="button"
            className="winpaint-btn winpaint-tool-btn h-6 w-6"
            onClick={() => setZoom((z) => Math.min(4, Math.round((z + 0.15) * 100) / 100))}
            title="Acercar"
          >
            <ZoomIn size={13} />
          </button>
          <button
            type="button"
            className="winpaint-btn h-6 px-2 text-xs font-semibold"
            onClick={() => setZoom(1)}
            title="Restablecer zoom a 100%"
          >
            {Math.round(zoom * 100)}%
          </button>
        </div>
      </footer>
    </div>
  );
};
