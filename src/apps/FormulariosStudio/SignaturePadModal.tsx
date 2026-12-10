import React, { useEffect, useRef, useState } from 'react';
import { Eraser, Check, X } from 'lucide-react';

interface SignaturePadModalProps {
  isOpen: boolean;
  title: string;
  initialValue?: string;
  onSave: (dataUrl: string) => void;
  onClose: () => void;
}

export const SignaturePadModal: React.FC<SignaturePadModalProps> = ({
  isOpen,
  title,
  initialValue,
  onSave,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const [hasInk, setHasInk] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle baseline
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(24, canvas.height - 34);
    ctx.lineTo(canvas.width - 24, canvas.height - 34);
    ctx.stroke();

    if (initialValue) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setHasInk(true);
      };
      img.src = initialValue;
    } else {
      setHasInk(false);
    }
  }, [isOpen, initialValue]);

  if (!isOpen) return null;

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    isDrawingRef.current = true;
    setHasInk(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    canvasRef.current?.releasePointerCapture(e.pointerId);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(24, canvas.height - 34);
    ctx.lineTo(canvas.width - 24, canvas.height - 34);
    ctx.stroke();
    setHasInk(false);
  };

  const handleConfirm = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!hasInk) {
      onSave('');
      onClose();
      return;
    }
    onSave(canvas.toDataURL('image/png'));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Captura de firma manuscrita</h3>
            <p className="text-xs text-slate-500">{title}</p>
          </div>
          <button type="button" onClick={onClose} className="fstudio-btn h-7 px-2">
            <X size={14} />
          </button>
        </div>

        <div className="p-4 bg-slate-100/60">
          <div className="border border-slate-300 rounded-lg overflow-hidden bg-white shadow-inner">
            <canvas
              ref={canvasRef}
              width={480}
              height={180}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="w-full h-44 touch-none cursor-crosshair block"
            />
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Dibujá la firma con el mouse o pantalla táctil sobre la línea guía.
          </p>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-white">
          <button type="button" onClick={handleClear} className="fstudio-btn">
            <Eraser size={14} />
            Limpiar
          </button>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="fstudio-btn">
              Cancelar
            </button>
            <button type="button" onClick={handleConfirm} className="fstudio-btn fstudio-btn-primary">
              <Check size={14} />
              Aplicar firma
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
