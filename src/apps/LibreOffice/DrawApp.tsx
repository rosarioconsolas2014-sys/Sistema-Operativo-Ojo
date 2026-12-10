import React, { useState, useRef, useEffect } from 'react';
import { useOS } from '../../context/OSContext';
import { LibreOfficeIcon } from '../../components/UI/LibreOfficeIcons';
import {
  Square,
  Circle,
  Type,
  Minus,
  ArrowRight,
  Star,
  Trash2,
  Save,
  Download,
  FilePlus,
  Grid,
  CheckCircle2,
  Move,
  Layers,
  Sparkles,
} from 'lucide-react';

interface Shape {
  id: string;
  type: 'rect' | 'circle' | 'line' | 'arrow' | 'star' | 'text';
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  text?: string;
}

import { FileSystemService } from '../../services/fileSystemService';

interface DrawAppProps {
  meta?: {
    fileId?: string;
    content?: string;
    title?: string;
    recentDoc?: string;
  };
}

export const DrawApp: React.FC<DrawAppProps> = ({ meta }) => {
  const { addNotification } = useOS();
  const [currentFileId, setCurrentFileId] = useState<string | undefined>(meta?.fileId);
  const [docTitle, setDocTitle] = useState(() => {
    if (meta?.title) return meta.title;
    if (meta?.fileId) {
      const file = FileSystemService.getItemById(meta.fileId);
      if (file) return file.name;
    }
    return 'Sin título 1.odg';
  });
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [selectedShapeId, setSelectedShapeId] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<'select' | 'rect' | 'circle' | 'line' | 'arrow' | 'star' | 'text'>('select');
  const [fillColor, setFillColor] = useState<string>('#bfdbfe');
  const [strokeColor, setStrokeColor] = useState<string>('#1e40af');
  const [strokeWidth, setStrokeWidth] = useState<number>(2);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [savedStatus, setSavedStatus] = useState<'saved' | 'unsaved'>('saved');

  // Load content if an existing file or explicit data is provided; otherwise empty
  useEffect(() => {
    if (meta?.fileId) {
      const file = FileSystemService.getItemById(meta.fileId);
      if (file && file.content) {
        try {
          const parsed = JSON.parse(file.content);
          if (Array.isArray(parsed)) {
            setShapes(parsed);
            setDocTitle(file.name);
            return;
          }
        } catch (e) {
          console.error('Error parsing ODG content:', e);
        }
      }
    }

    if (meta?.content) {
      try {
        const parsed = JSON.parse(meta.content);
        if (Array.isArray(parsed)) {
          setShapes(parsed);
          return;
        }
      } catch (e) {
        console.error('Error parsing ODG content:', e);
      }
    }

    // Default: completely empty canvas
    setShapes([]);
  }, [meta]);

  const canvasRef = useRef<SVGSVGElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  const handleCanvasClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (activeTool === 'select') {
      if (e.target === canvasRef.current) {
        setSelectedShapeId(null);
      }
      return;
    }

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.round(e.clientX - rect.left);
    const y = Math.round(e.clientY - rect.top);

    const newShape: Shape = {
      id: `shape_${Date.now()}`,
      type: activeTool,
      x: x - (activeTool === 'star' || activeTool === 'circle' ? 40 : 50),
      y: y - 30,
      width: activeTool === 'line' || activeTool === 'arrow' ? 120 : activeTool === 'text' ? 140 : 100,
      height: activeTool === 'line' || activeTool === 'arrow' ? 2 : activeTool === 'text' ? 40 : 70,
      fill: activeTool === 'line' || activeTool === 'arrow' ? strokeColor : fillColor,
      stroke: strokeColor,
      strokeWidth: strokeWidth,
      text: activeTool === 'text' ? 'Texto descriptivo' : '',
    };

    setShapes((prev) => [...prev, newShape]);
    setSelectedShapeId(newShape.id);
    setActiveTool('select');
    setSavedStatus('unsaved');
  };

  const handleShapeMouseDown = (e: React.MouseEvent, shape: Shape) => {
    e.stopPropagation();
    setSelectedShapeId(shape.id);

    if (activeTool === 'select') {
      setIsDragging(true);
      const rect = canvasRef.current?.getBoundingClientRect();
      if (rect) {
        setDragOffset({
          x: e.clientX - rect.left - shape.x,
          y: e.clientY - rect.top - shape.y,
        });
      }
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !selectedShapeId) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const newX = Math.max(10, Math.round(e.clientX - rect.left - dragOffset.x));
    const newY = Math.max(10, Math.round(e.clientY - rect.top - dragOffset.y));

    setShapes((prev) =>
      prev.map((s) => (s.id === selectedShapeId ? { ...s, x: newX, y: newY } : s))
    );
    setSavedStatus('unsaved');
  };

  const handleCanvasMouseUp = () => {
    setIsDragging(false);
  };

  const deleteSelected = () => {
    if (!selectedShapeId) return;
    setShapes((prev) => prev.filter((s) => s.id !== selectedShapeId));
    setSelectedShapeId(null);
    setSavedStatus('unsaved');
  };

  const handleExportSVG = () => {
    if (!canvasRef.current) return;
    const svgData = new XMLSerializer().serializeToString(canvasRef.current);
    const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = docTitle.replace('.odg', '.svg');
    a.click();
    URL.revokeObjectURL(url);
    addNotification('LibreOffice Draw', `Gráfico exportado: ${a.download}`, 'Draw');
  };

  const handleSave = () => {
    const content = JSON.stringify(shapes);
    if (currentFileId) {
      FileSystemService.updateFile(currentFileId, {
        name: docTitle,
        content,
        updatedAt: new Date().toISOString(),
      });
    } else {
      const newFile = FileSystemService.createFile(
        'folder_documents',
        docTitle.endsWith('.odg') ? docTitle : `${docTitle}.odg`,
        content,
        'odg'
      );
      setCurrentFileId(newFile.id);
    }
    setSavedStatus('saved');
    addNotification('LibreOffice Draw', `Dibujo guardado: ${docTitle}`, 'Draw');
  };

  const selectedShape = shapes.find((s) => s.id === selectedShapeId);

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-sans select-none overflow-hidden text-xs">
      {/* Title Bar */}
      <div className="h-8 bg-slate-200/90 dark:bg-slate-950 border-b border-slate-300 dark:border-slate-800 px-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <LibreOfficeIcon app="draw" size={18} />
          <input
            type="text"
            value={docTitle}
            onChange={(e) => {
              setDocTitle(e.target.value);
              setSavedStatus('unsaved');
            }}
            className="font-semibold text-xs text-slate-800 dark:text-slate-200 bg-transparent border-b border-transparent hover:border-slate-400 focus:border-amber-500 outline-none px-1"
          />
          <span className="text-[10px] text-slate-400">- LibreOffice Draw</span>
        </div>

        <div className="flex items-center gap-2">
          {savedStatus === 'saved' ? (
            <span className="flex items-center gap-1 text-[10.5px] text-emerald-600 dark:text-emerald-400 font-medium">
              <CheckCircle2 size={13} />
              <span>Guardado</span>
            </span>
          ) : (
            <span className="text-[10.5px] text-amber-500 font-medium">● Cambios pendientes</span>
          )}
        </div>
      </div>

      {/* Main Standard Toolbar */}
      <div className="bg-white dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 flex flex-wrap items-center gap-1.5 shrink-0 shadow-xs">
        {/* File Actions */}
        <button
          onClick={() => {
            setShapes([]);
            setSelectedShapeId(null);
            setDocTitle('Nuevo Diagrama.odg');
            setSavedStatus('unsaved');
          }}
          title="Nuevo dibujo"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
        >
          <FilePlus size={15} />
        </button>

        <button
          onClick={handleSave}
          title="Guardar archivo (Ctrl+S)"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-amber-600 dark:text-amber-400"
        >
          <Save size={15} />
        </button>

        <button
          onClick={handleExportSVG}
          title="Exportar imagen SVG"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
        >
          <Download size={15} />
        </button>

        <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

        {/* Tool selector */}
        <button
          onClick={() => setActiveTool('select')}
          title="Herramienta de selección y movimiento"
          className={`p-1.5 rounded transition-colors ${
            activeTool === 'select'
              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          <Move size={15} />
        </button>

        <button
          onClick={() => setActiveTool('rect')}
          title="Rectángulo"
          className={`p-1.5 rounded transition-colors ${
            activeTool === 'rect'
              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          <Square size={15} />
        </button>

        <button
          onClick={() => setActiveTool('circle')}
          title="Elipse / Círculo"
          className={`p-1.5 rounded transition-colors ${
            activeTool === 'circle'
              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          <Circle size={15} />
        </button>

        <button
          onClick={() => setActiveTool('arrow')}
          title="Flecha conector"
          className={`p-1.5 rounded transition-colors ${
            activeTool === 'arrow'
              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          <ArrowRight size={15} />
        </button>

        <button
          onClick={() => setActiveTool('star')}
          title="Estrella / Insignia"
          className={`p-1.5 rounded transition-colors ${
            activeTool === 'star'
              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          <Star size={15} />
        </button>

        <button
          onClick={() => setActiveTool('text')}
          title="Cuadro de texto"
          className={`p-1.5 rounded transition-colors ${
            activeTool === 'text'
              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          <Type size={15} />
        </button>

        <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

        {/* Styling controls */}
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-slate-400">Relleno:</span>
          <input
            type="color"
            value={fillColor}
            onChange={(e) => {
              setFillColor(e.target.value);
              if (selectedShapeId) {
                setShapes((prev) =>
                  prev.map((s) => (s.id === selectedShapeId ? { ...s, fill: e.target.value } : s))
                );
              }
            }}
            className="w-5 h-5 rounded cursor-pointer border border-slate-300 dark:border-slate-700 p-0"
          />

          <span className="text-[10px] text-slate-400 ml-1">Línea:</span>
          <input
            type="color"
            value={strokeColor}
            onChange={(e) => {
              setStrokeColor(e.target.value);
              if (selectedShapeId) {
                setShapes((prev) =>
                  prev.map((s) => (s.id === selectedShapeId ? { ...s, stroke: e.target.value } : s))
                );
              }
            }}
            className="w-5 h-5 rounded cursor-pointer border border-slate-300 dark:border-slate-700 p-0"
          />

          <select
            value={strokeWidth}
            onChange={(e) => {
              const val = Number(e.target.value);
              setStrokeWidth(val);
              if (selectedShapeId) {
                setShapes((prev) =>
                  prev.map((s) => (s.id === selectedShapeId ? { ...s, strokeWidth: val } : s))
                );
              }
            }}
            className="h-6 px-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] outline-none"
          >
            <option value="1">1 px</option>
            <option value="2">2 px</option>
            <option value="4">4 px</option>
            <option value="6">6 px</option>
          </select>
        </div>

        <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

        {/* Grid toggle */}
        <button
          onClick={() => setShowGrid(!showGrid)}
          title="Alternar cuadrícula de guía"
          className={`p-1.5 rounded transition-colors ${
            showGrid ? 'bg-slate-200 dark:bg-slate-800 text-blue-600' : 'text-slate-400'
          }`}
        >
          <Grid size={15} />
        </button>

        {selectedShapeId && (
          <button
            onClick={deleteSelected}
            title="Eliminar forma seleccionada"
            className="p-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 ml-auto"
          >
            <Trash2 size={15} />
          </button>
        )}
      </div>

      {/* Main Drawing Canvas */}
      <div className="flex-1 overflow-auto p-4 flex justify-center bg-slate-200/70 dark:bg-slate-950">
        <div className="relative shadow-2xl rounded-xs bg-white border border-slate-300 dark:border-slate-800">
          <svg
            ref={canvasRef}
            width={850}
            height={560}
            onClick={handleCanvasClick}
            onMouseMove={handleCanvasMouseMove}
            onMouseUp={handleCanvasMouseUp}
            className="cursor-crosshair select-none block"
            style={{
              backgroundImage: showGrid
                ? 'radial-gradient(circle, #cbd5e1 1px, transparent 1px)'
                : 'none',
              backgroundSize: '20px 20px',
            }}
          >
            <defs>
              <marker
                id="draw_arrowhead"
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="4"
                orient="auto"
              >
                <polygon points="0 1, 8 4, 0 7" fill="#475569" />
              </marker>
            </defs>

            {shapes.map((s) => {
              const isSelected = s.id === selectedShapeId;

              if (s.type === 'rect') {
                return (
                  <g key={s.id} onMouseDown={(e) => handleShapeMouseDown(e, s)} className="cursor-move">
                    <rect
                      x={s.x}
                      y={s.y}
                      width={s.width}
                      height={s.height}
                      rx={6}
                      fill={s.fill}
                      stroke={isSelected ? '#3b82f6' : s.stroke}
                      strokeWidth={isSelected ? s.strokeWidth + 1.5 : s.strokeWidth}
                      strokeDasharray={isSelected ? '4,4' : undefined}
                    />
                    {s.text && (
                      <text
                        x={s.x + s.width / 2}
                        y={s.y + s.height / 2 + 4}
                        textAnchor="middle"
                        fill="#0f172a"
                        fontSize="11"
                        fontWeight="600"
                        fontFamily="sans-serif"
                        pointerEvents="none"
                      >
                        {s.text}
                      </text>
                    )}
                  </g>
                );
              }

              if (s.type === 'circle') {
                const rx = s.width / 2;
                const ry = s.height / 2;
                return (
                  <g key={s.id} onMouseDown={(e) => handleShapeMouseDown(e, s)} className="cursor-move">
                    <ellipse
                      cx={s.x + rx}
                      cy={s.y + ry}
                      rx={rx}
                      ry={ry}
                      fill={s.fill}
                      stroke={isSelected ? '#3b82f6' : s.stroke}
                      strokeWidth={isSelected ? s.strokeWidth + 1.5 : s.strokeWidth}
                    />
                    {s.text && (
                      <text
                        x={s.x + rx}
                        y={s.y + ry + 4}
                        textAnchor="middle"
                        fill="#0f172a"
                        fontSize="11"
                        fontWeight="600"
                        fontFamily="sans-serif"
                        pointerEvents="none"
                      >
                        {s.text}
                      </text>
                    )}
                  </g>
                );
              }

              if (s.type === 'arrow' || s.type === 'line') {
                return (
                  <g key={s.id} onMouseDown={(e) => handleShapeMouseDown(e, s)} className="cursor-move">
                    <line
                      x1={s.x}
                      y1={s.y}
                      x2={s.x + s.width}
                      y2={s.y + s.height}
                      stroke={isSelected ? '#3b82f6' : s.stroke}
                      strokeWidth={isSelected ? s.strokeWidth + 1.5 : s.strokeWidth}
                      markerEnd={s.type === 'arrow' ? 'url(#draw_arrowhead)' : undefined}
                    />
                  </g>
                );
              }

              if (s.type === 'star') {
                const cx = s.x + 35;
                const cy = s.y + 35;
                const points = `
                  ${cx},${cy - 30} ${cx + 9},${cy - 9} ${cx + 30},${cy - 9}
                  ${cx + 14},${cy + 4} ${cx + 20},${cy + 25} ${cx},${cy + 12}
                  ${cx - 20},${cy + 25} ${cx - 14},${cy + 4} ${cx - 30},${cy - 9}
                  ${cx - 9},${cy - 9}
                `;
                return (
                  <g key={s.id} onMouseDown={(e) => handleShapeMouseDown(e, s)} className="cursor-move">
                    <polygon
                      points={points}
                      fill={s.fill}
                      stroke={isSelected ? '#3b82f6' : s.stroke}
                      strokeWidth={s.strokeWidth}
                    />
                  </g>
                );
              }

              if (s.type === 'text') {
                return (
                  <g key={s.id} onMouseDown={(e) => handleShapeMouseDown(e, s)} className="cursor-move">
                    <rect
                      x={s.x}
                      y={s.y}
                      width={s.width}
                      height={s.height}
                      fill="transparent"
                      stroke={isSelected ? '#3b82f6' : 'transparent'}
                      strokeDasharray="3,3"
                    />
                    <text
                      x={s.x + 8}
                      y={s.y + 24}
                      fill="#0f172a"
                      fontSize="13"
                      fontWeight="600"
                      fontFamily="sans-serif"
                    >
                      {s.text}
                    </text>
                  </g>
                );
              }

              return null;
            })}
          </svg>
        </div>
      </div>

      {/* Selected Element Quick Editor (Floating Bottom Bar) */}
      {selectedShape && (
        <div className="bg-white dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 px-4 py-1.5 flex items-center justify-between text-xs">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Elemento: {selectedShape.type.toUpperCase()} ({selectedShape.id})
            </span>
            {(selectedShape.type === 'rect' || selectedShape.type === 'circle' || selectedShape.type === 'text') && (
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-400">Texto:</span>
                <input
                  type="text"
                  value={selectedShape.text || ''}
                  onChange={(e) => {
                    const text = e.target.value;
                    setShapes((prev) =>
                      prev.map((s) => (s.id === selectedShape.id ? { ...s, text } : s))
                    );
                    setSavedStatus('unsaved');
                  }}
                  className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs w-52"
                />
              </div>
            )}
          </div>
          <div className="text-[11px] text-slate-400">
            Posición: X: {selectedShape.x}px, Y: {selectedShape.y}px
          </div>
        </div>
      )}

      {/* Status Bar */}
      <div className="h-6 bg-slate-200 dark:bg-slate-950 border-t border-slate-300 dark:border-slate-800 px-4 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
        <div className="flex items-center gap-4">
          <span>Página 1 de 1</span>
          <span>{shapes.length} objetos en lienzo</span>
          <span>Herramienta activa: {activeTool}</span>
        </div>
        <div>
          <span>Escala: 100% • 850 x 560 px</span>
        </div>
      </div>
    </div>
  );
};
