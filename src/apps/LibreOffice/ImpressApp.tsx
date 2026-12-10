import React, { useState, useEffect } from 'react';
import { useOS } from '../../context/OSContext';
import { LibreOfficeIcon } from '../../components/UI/LibreOfficeIcons';
import {
  Play,
  Plus,
  Trash2,
  Save,
  Download,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  Type,
  Layout,
  CheckCircle2,
} from 'lucide-react';

import { FileSystemService } from '../../services/fileSystemService';

interface Slide {
  id: string;
  title: string;
  subtitle: string;
  bulletPoints: string[];
  bgTheme: 'dark-blue' | 'clean-white' | 'santa-fe' | 'sunset';
}

const EMPTY_INITIAL_SLIDE: Slide = {
  id: 's_1',
  title: '',
  subtitle: '',
  bulletPoints: [],
  bgTheme: 'clean-white',
};

interface ImpressAppProps {
  meta?: {
    fileId?: string;
    content?: string;
    title?: string;
    template?: string;
    recentDoc?: string;
    [key: string]: any;
  };
}

export const ImpressApp: React.FC<ImpressAppProps> = ({ meta }) => {
  const { addNotification } = useOS();
  const [currentFileId, setCurrentFileId] = useState<string | undefined>(meta?.fileId);
  const [docTitle, setDocTitle] = useState(() => {
    if (meta?.title) return meta.title;
    if (meta?.fileId) {
      const file = FileSystemService.getItemById(meta.fileId);
      if (file) return file.name;
    }
    return 'Sin título 1.odp';
  });
  const [slides, setSlides] = useState<Slide[]>([EMPTY_INITIAL_SLIDE]);
  const [currentSlideIdx, setCurrentSlideIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [savedStatus, setSavedStatus] = useState<'saved' | 'unsaved'>('saved');

  // Load content if an existing file or explicit data is provided; otherwise blank
  useEffect(() => {
    if (meta?.fileId) {
      const file = FileSystemService.getItemById(meta.fileId);
      if (file && file.content) {
        try {
          const parsed = JSON.parse(file.content);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setSlides(parsed);
            setDocTitle(file.name);
            return;
          }
        } catch (e) {
          console.error('Error parsing ODP content:', e);
        }
      }
    }

    if (meta?.content) {
      try {
        const parsed = JSON.parse(meta.content);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSlides(parsed);
          return;
        }
      } catch (e) {
        console.error('Error parsing ODP content:', e);
      }
    }

    // Default: Clean empty presentation with 1 blank slide
    setSlides([EMPTY_INITIAL_SLIDE]);
  }, [meta]);

  const currentSlide = slides[currentSlideIdx] || slides[0] || EMPTY_INITIAL_SLIDE;

  const handleAddSlide = () => {
    const newSlide: Slide = {
      id: `s_${Date.now()}`,
      title: '',
      subtitle: '',
      bulletPoints: [],
      bgTheme: 'clean-white',
    };
    setSlides(prev => [...prev, newSlide]);
    setCurrentSlideIdx(slides.length);
    setSavedStatus('unsaved');
  };

  const handleDeleteSlide = (idx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (slides.length <= 1) return;
    setSlides(prev => prev.filter((_, i) => i !== idx));
    if (currentSlideIdx >= slides.length - 1) {
      setCurrentSlideIdx(Math.max(0, slides.length - 2));
    }
    setSavedStatus('unsaved');
  };

  const updateCurrentSlide = (patch: Partial<Slide>) => {
    setSlides(prev => prev.map((s, i) => i === currentSlideIdx ? { ...s, ...patch } : s));
    setSavedStatus('unsaved');
  };

  const getSlideBackground = (theme: Slide['bgTheme']) => {
    switch (theme) {
      case 'santa-fe':
        return 'bg-gradient-to-br from-blue-900 via-sky-800 to-slate-900 text-white';
      case 'dark-blue':
        return 'bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white';
      case 'sunset':
        return 'bg-gradient-to-br from-amber-700 via-rose-800 to-purple-950 text-white';
      default:
        return 'bg-white text-slate-900 border border-slate-200';
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-sans select-none overflow-hidden text-xs relative">
      {/* Title Bar */}
      <div className="h-8 bg-slate-200/90 dark:bg-slate-950 border-b border-slate-300 dark:border-slate-800 px-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <LibreOfficeIcon app="impress" size={18} />
          <input
            type="text"
            value={docTitle}
            onChange={(e) => {
              setDocTitle(e.target.value);
              setSavedStatus('unsaved');
            }}
            className="font-semibold text-xs text-slate-800 dark:text-slate-200 bg-transparent border-b border-transparent hover:border-slate-400 focus:border-amber-500 outline-none px-1"
          />
          <span className="text-[10px] text-slate-400">- LibreOffice Impress</span>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsPlaying(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs shadow-xs transition-colors"
          >
            <Play size={12} fill="currentColor" />
            <span>Presentación (F5)</span>
          </button>

          {savedStatus === 'saved' ? (
            <span className="flex items-center gap-1 text-[10.5px] text-emerald-600 dark:text-emerald-400 font-medium">
              <CheckCircle2 size={13} />
              <span>Guardado</span>
            </span>
          ) : (
            <span className="text-[10.5px] text-amber-500 font-medium">● Modificado</span>
          )}
        </div>
      </div>

      {/* Main Standard Toolbar */}
      <div className="bg-white dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 flex items-center gap-2 shrink-0 shadow-xs">
        <button
          onClick={handleAddSlide}
          className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 font-semibold"
        >
          <Plus size={14} className="text-amber-500" />
          <span>Nueva Diapositiva</span>
        </button>

        <button
          onClick={() => {
            const content = JSON.stringify(slides);
            if (currentFileId) {
              FileSystemService.updateFile(currentFileId, {
                name: docTitle,
                content,
                updatedAt: new Date().toISOString(),
              });
            } else {
              const newFile = FileSystemService.createFile(
                'folder_documents',
                docTitle.endsWith('.odp') ? docTitle : `${docTitle}.odp`,
                content,
                'odp'
              );
              setCurrentFileId(newFile.id);
            }
            setSavedStatus('saved');
            addNotification('LibreOffice Impress', `Presentación guardada: ${docTitle}`, 'Impress');
          }}
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-amber-600 dark:text-amber-400"
          title="Guardar presentación"
        >
          <Save size={15} />
        </button>

        <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

        <span className="text-slate-500 text-[11px]">Tema visual:</span>
        <select
          value={currentSlide.bgTheme}
          onChange={(e) => updateCurrentSlide({ bgTheme: e.target.value as any })}
          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs outline-none"
        >
          <option value="santa-fe">Institucional Santa Fe</option>
          <option value="dark-blue">Azul Tecnológico</option>
          <option value="sunset">Atardecer Púrpura</option>
          <option value="clean-white">Blanco Minimalista</option>
        </select>
      </div>

      {/* Workspace: Left Slides Filmstrip + Center Slide Canvas */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Filmstrip */}
        <div className="w-56 bg-slate-200/70 dark:bg-slate-950/80 border-r border-slate-300 dark:border-slate-800 p-3 overflow-y-auto space-y-3 shrink-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block px-1">
            Diapositivas ({slides.length})
          </span>
          {slides.map((s, idx) => {
            const isSelected = idx === currentSlideIdx;
            return (
              <div
                key={s.id}
                onClick={() => setCurrentSlideIdx(idx)}
                className={`relative p-2 rounded-xl border-2 transition-all cursor-pointer group ${
                  isSelected
                    ? 'border-amber-500 bg-white dark:bg-slate-800 shadow-md ring-2 ring-amber-500/30'
                    : 'border-transparent hover:border-slate-300 dark:hover:border-slate-700 bg-white/70 dark:bg-slate-900/60'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                  <span className="font-bold">#{idx + 1}</span>
                  {slides.length > 1 && (
                    <button
                      onClick={(e) => handleDeleteSlide(idx, e)}
                      title="Eliminar diapositiva"
                      className="opacity-0 group-hover:opacity-100 text-red-500 hover:text-red-700 p-0.5"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
                <div className={`aspect-video rounded-lg p-2 flex flex-col justify-center overflow-hidden text-[8px] leading-tight ${getSlideBackground(s.bgTheme)}`}>
                  <div className="font-bold truncate">{s.title}</div>
                  <div className="opacity-75 truncate">{s.subtitle}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Center Live Slide Editor */}
        <div className="flex-1 overflow-auto p-8 flex items-center justify-center bg-slate-300/60 dark:bg-slate-950">
          <div
            className={`w-full max-w-[850px] aspect-video rounded-2xl shadow-2xl p-10 flex flex-col justify-between border border-black/10 transition-all ${getSlideBackground(
              currentSlide.bgTheme
            )}`}
          >
            <div>
              {/* Editable Slide Title */}
              <input
                type="text"
                value={currentSlide.title}
                onChange={(e) => updateCurrentSlide({ title: e.target.value })}
                className="w-full text-2xl sm:text-3xl font-extrabold tracking-tight bg-transparent border-b border-transparent hover:border-white/30 focus:border-amber-400 outline-none mb-2"
                placeholder="Título de la diapositiva"
              />

              {/* Editable Slide Subtitle */}
              <input
                type="text"
                value={currentSlide.subtitle}
                onChange={(e) => updateCurrentSlide({ subtitle: e.target.value })}
                className="w-full text-sm font-medium opacity-80 bg-transparent border-b border-transparent hover:border-white/30 focus:border-amber-400 outline-none mb-6"
                placeholder="Subtítulo descriptivo"
              />

              {/* Bullet points list */}
              <div className="space-y-3 pl-2">
                {currentSlide.bulletPoints.map((bp, bpIdx) => (
                  <div key={bpIdx} className="flex items-center gap-3">
                    <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                    <input
                      type="text"
                      value={bp}
                      onChange={(e) => {
                        const nextBps = [...currentSlide.bulletPoints];
                        nextBps[bpIdx] = e.target.value;
                        updateCurrentSlide({ bulletPoints: nextBps });
                      }}
                      className="flex-1 text-sm bg-transparent border-b border-transparent hover:border-white/20 focus:border-amber-400 outline-none"
                      placeholder="Texto del punto clave..."
                    />
                  </div>
                ))}
                <button
                  onClick={() => updateCurrentSlide({ bulletPoints: [...currentSlide.bulletPoints, ''] })}
                  className="text-xs text-amber-500 hover:text-amber-400 font-medium flex items-center gap-1 mt-2 opacity-80 hover:opacity-100 cursor-pointer"
                >
                  <Plus size={12} />
                  <span>Añadir punto de texto</span>
                </button>
              </div>
            </div>

            {/* Slide Footer */}
            <div className="pt-4 border-t border-white/10 flex items-center justify-between text-[11px] opacity-75">
              <span>LibreOffice Impress • Estándar ODF</span>
              <span>Diapositiva {currentSlideIdx + 1} de {slides.length}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Presentation Mode Modal */}
      {isPlaying && (
        <div className="fixed inset-0 z-[99999999] bg-black text-white flex flex-col items-center justify-center p-6 select-none animate-in fade-in duration-200">
          <button
            onClick={() => setIsPlaying(false)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/20 hover:bg-white/30 text-white z-50 cursor-pointer"
            title="Salir de la presentación (Esc)"
          >
            <X size={20} />
          </button>

          <div
            className={`w-full max-w-5xl aspect-video rounded-2xl p-16 flex flex-col justify-between shadow-2xl border border-white/10 ${getSlideBackground(
              currentSlide.bgTheme
            )}`}
          >
            <div>
              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight mb-3">
                {currentSlide.title}
              </h1>
              <h3 className="text-xl font-normal opacity-85 mb-8">
                {currentSlide.subtitle}
              </h3>

              <div className="space-y-4 text-lg">
                {currentSlide.bulletPoints.map((pt, i) => (
                  <div key={i} className="flex items-center gap-4">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    <span>{pt}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between opacity-60 text-sm pt-6 border-t border-white/10">
              <span>Gobierno de Santa Fe • LibreOffice Impress</span>
              <span>{currentSlideIdx + 1} / {slides.length}</span>
            </div>
          </div>

          {/* Navigation Controls */}
          <div className="absolute bottom-6 flex items-center gap-4 bg-white/10 backdrop-blur-md px-6 py-2.5 rounded-full border border-white/10">
            <button
              onClick={() => setCurrentSlideIdx(p => Math.max(0, p - 1))}
              disabled={currentSlideIdx === 0}
              className="p-1 hover:bg-white/20 rounded disabled:opacity-30"
            >
              <ChevronLeft size={20} />
            </button>
            <span className="text-xs font-mono">
              {currentSlideIdx + 1} de {slides.length}
            </span>
            <button
              onClick={() => setCurrentSlideIdx(p => Math.min(slides.length - 1, p + 1))}
              disabled={currentSlideIdx === slides.length - 1}
              className="p-1 hover:bg-white/20 rounded disabled:opacity-30"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
