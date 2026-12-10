import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Copy,
  FileUp,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  SkipBack,
  SkipForward,
  Square,
  SunMoon,
  Trash2,
  Volume2,
} from 'lucide-react';
import { VoiceStudioIcon } from './VoiceStudioIcon';
import './VoiceStudioApp.css';

interface SavedScript {
  id: string;
  title: string;
  text: string;
  rate: number;
  pitch: number;
  volume: number;
  voiceURI: string;
  createdAt: string;
}

const HISTORY_STORAGE_KEY = 'win11_voicestudio_scripts_v1';

const PRESET_SAMPLES: Array<{ title: string; text: string }> = [
  {
    title: 'Bienvenida institucional',
    text: 'Bienvenidos a Voice Studio. Este entorno de síntesis de voz convierte cualquier texto escrito en locución natural utilizando las voces instaladas en su sistema, con control de velocidad, tono y reproducción por fragmentos.',
  },
  {
    title: 'Comunicado operativo',
    text: 'Atención a todo el personal. Se recuerda registrar las novedades del turno correspondiente y verificar los documentos emitidos antes de finalizar la jornada.',
  },
  {
    title: 'Prueba multilingüe',
    text: 'Probando claridad vocal, pausas de puntuación y entonación. Uno, dos, tres; prueba de audio completada correctamente.',
  },
];

function splitIntoChunks(text: string, maxChars = 220): string[] {
  const normalized = text.trim();
  if (!normalized) return [];

  const paragraphs = normalized.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];

  for (const para of paragraphs) {
    if (para.length <= maxChars) {
      chunks.push(para);
      continue;
    }
    const sentences = para.match(/[^.!?]+[.!?]*/g) || [para];
    let current = '';
    for (const sentence of sentences) {
      const trimmed = sentence.trim();
      if (!trimmed) continue;
      if ((current + ' ' + trimmed).trim().length <= maxChars) {
        current = (current + ' ' + trimmed).trim();
      } else {
        if (current) chunks.push(current);
        if (trimmed.length <= maxChars) {
          current = trimmed;
        } else {
          // Hard wrap very long run-on sentence
          for (let i = 0; i < trimmed.length; i += maxChars) {
            chunks.push(trimmed.slice(i, i + maxChars));
          }
          current = '';
        }
      }
    }
    if (current) chunks.push(current);
  }

  return chunks;
}

function loadSavedScripts(): SavedScript[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const VoiceStudioApp: React.FC = () => {
  const [darkTheme, setDarkTheme] = useState(false);
  const [text, setText] = useState(PRESET_SAMPLES[0].text);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');
  const [langFilter, setLangFilter] = useState('all');
  const [rate, setRate] = useState(1.0);
  const [pitch, setPitch] = useState(1.0);
  const [volume, setVolume] = useState(1.0);
  const [chunkMaxChars, setChunkMaxChars] = useState(220);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [activeChunkIndex, setActiveChunkIndex] = useState<number>(-1);
  const [statusMessage, setStatusMessage] = useState('Listo para sintetizar voz.');
  const [savedScripts, setSavedScripts] = useState<SavedScript[]>(() => loadSavedScripts());

  const cancelRequestedRef = useRef(false);
  const speechSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

  const chunks = useMemo(() => splitIntoChunks(text, chunkMaxChars), [text, chunkMaxChars]);

  const loadVoices = useCallback(() => {
    if (!speechSupported) return;
    const list = window.speechSynthesis.getVoices();
    setVoices(list);
    if (list.length > 0) {
      setSelectedVoiceURI((prev) => {
        if (prev && list.some((v) => v.voiceURI === prev)) return prev;
        const spanish = list.find((v) => v.lang.toLowerCase().startsWith('es'));
        return (spanish || list[0]).voiceURI;
      });
    }
  }, [speechSupported]);

  useEffect(() => {
    if (!speechSupported) {
      setStatusMessage('Este navegador no expone Web Speech API (speechSynthesis).');
      return;
    }
    loadVoices();
    const synth = window.speechSynthesis;
    synth.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      synth.removeEventListener?.('voiceschanged', loadVoices);
      cancelRequestedRef.current = true;
      synth.cancel();
    };
  }, [loadVoices, speechSupported]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(savedScripts));
    } catch {
      // ignore storage errors
    }
  }, [savedScripts]);

  const languages = useMemo(() => {
    const set = new Set<string>();
    voices.forEach((v) => {
      if (v.lang) set.add(v.lang.split('-')[0].toLowerCase());
    });
    return Array.from(set).sort();
  }, [voices]);

  const filteredVoices = useMemo(() => {
    if (langFilter === 'all') return voices;
    return voices.filter((v) => v.lang.toLowerCase().startsWith(langFilter));
  }, [voices, langFilter]);

  const speakFromChunk = useCallback(
    (startIndex: number) => {
      if (!speechSupported) return;
      if (chunks.length === 0) {
        setStatusMessage('Escribí o pegá un texto para reproducir.');
        return;
      }

      const synth = window.speechSynthesis;
      cancelRequestedRef.current = true;
      synth.cancel();

      const safeStart = Math.max(0, Math.min(startIndex, chunks.length - 1));
      const voiceObj = voices.find((v) => v.voiceURI === selectedVoiceURI) || null;

      setTimeout(() => {
        cancelRequestedRef.current = false;

        const playNext = (idx: number) => {
          if (cancelRequestedRef.current || idx >= chunks.length) {
            setIsSpeaking(false);
            setIsPaused(false);
            setActiveChunkIndex(-1);
            if (!cancelRequestedRef.current) {
              setStatusMessage('Reproducción completada.');
            }
            return;
          }

          const utter = new SpeechSynthesisUtterance(chunks[idx]);
          if (voiceObj) {
            utter.voice = voiceObj;
            utter.lang = voiceObj.lang;
          }
          utter.rate = rate;
          utter.pitch = pitch;
          utter.volume = volume;

          utter.onstart = () => {
            setIsSpeaking(true);
            setIsPaused(false);
            setActiveChunkIndex(idx);
            setStatusMessage(`Reproduciendo fragmento ${idx + 1} de ${chunks.length}...`);
          };

          utter.onend = () => {
            if (!cancelRequestedRef.current) {
              playNext(idx + 1);
            }
          };

          utter.onerror = () => {
            if (!cancelRequestedRef.current) {
              setIsSpeaking(false);
              setIsPaused(false);
              setActiveChunkIndex(-1);
              setStatusMessage('No se pudo reproducir la voz en este navegador.');
            }
          };

          synth.speak(utter);
        };

        playNext(safeStart);
      }, 40);
    },
    [chunks, pitch, rate, selectedVoiceURI, speechSupported, voices, volume],
  );

  const handlePlayOrResume = () => {
    if (!speechSupported) return;
    if (isPaused && isSpeaking) {
      window.speechSynthesis.resume();
      setIsPaused(false);
      setStatusMessage(`Reanudado (fragmento ${activeChunkIndex + 1} de ${chunks.length}).`);
      return;
    }
    speakFromChunk(activeChunkIndex >= 0 ? activeChunkIndex : 0);
  };

  const handlePause = () => {
    if (!speechSupported || !isSpeaking || isPaused) return;
    window.speechSynthesis.pause();
    setIsPaused(true);
    setStatusMessage('Reproducción en pausa.');
  };

  const handleStop = () => {
    if (!speechSupported) return;
    cancelRequestedRef.current = true;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setIsPaused(false);
    setActiveChunkIndex(-1);
    setStatusMessage('Reproducción detenida.');
  };

  const handleSaveScript = () => {
    const clean = text.trim();
    if (!clean) return;
    const item: SavedScript = {
      id: `vs_${Date.now()}`,
      title: clean.slice(0, 42) + (clean.length > 42 ? '…' : ''),
      text: clean,
      rate,
      pitch,
      volume,
      voiceURI: selectedVoiceURI,
      createdAt: new Date().toISOString(),
    };
    setSavedScripts((prev) => [item, ...prev.slice(0, 19)]);
    setStatusMessage('Guion guardado en biblioteca local.');
  };

  const handleLoadTxt = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setText(reader.result);
        setStatusMessage(`Archivo "${file.name}" cargado.`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const wordCount = useMemo(
    () => (text.trim() ? text.trim().split(/\s+/).length : 0),
    [text],
  );
  const estSeconds = Math.max(0, Math.round((wordCount / (2.4 * rate)) || 0));

  return (
    <div className={`vstudio-root ${darkTheme ? 'dark' : ''}`}>
      {/* Header */}
      <header className="vstudio-header px-4 py-2.5 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <VoiceStudioIcon size={28} />
          <div>
            <div className="text-sm font-bold leading-tight">VOICE STUDIO</div>
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Estudio de síntesis de voz · Web Speech API
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {PRESET_SAMPLES.map((sample) => (
            <button
              key={sample.title}
              type="button"
              onClick={() => {
                handleStop();
                setText(sample.text);
                setStatusMessage(`Plantilla "${sample.title}" cargada.`);
              }}
              className="vstudio-btn text-[11px]"
            >
              {sample.title}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setDarkTheme((d) => !d)}
            className="vstudio-btn"
            title="Cambiar tema claro/oscuro"
          >
            <SunMoon size={14} />
            Tema
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 min-h-0 grid grid-cols-12 gap-3 p-3 overflow-hidden">
        {/* Left: Text Editor & Fragments */}
        <div className="col-span-12 lg:col-span-7 flex flex-col gap-3 min-h-0 overflow-hidden">
          <section className="vstudio-card p-3.5 flex flex-col flex-1 min-h-0">
            <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
              <div className="text-xs font-semibold">Texto a sintetizar</div>
              <div className="flex items-center gap-1.5">
                <label className="vstudio-btn cursor-pointer text-[11px]">
                  <FileUp size={13} />
                  Cargar .txt
                  <input type="file" accept=".txt,text/plain" className="hidden" onChange={handleLoadTxt} />
                </label>
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(text)}
                  className="vstudio-btn text-[11px]"
                >
                  <Copy size={13} />
                  Copiar
                </button>
                <button type="button" onClick={handleSaveScript} className="vstudio-btn text-[11px]">
                  <BookmarkPlus size={13} />
                  Guardar guion
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleStop();
                    setText('');
                  }}
                  className="vstudio-btn text-[11px]"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>

            <textarea
              className="vstudio-textarea flex-1 min-h-[140px] p-3 text-sm leading-relaxed resize-none"
              placeholder="Escribí o pegá aquí el texto que querés convertir a voz..."
              value={text}
              onChange={(e) => setText(e.target.value)}
            />

            <div
              className="flex items-center justify-between text-[11px] mt-2"
              style={{ color: 'var(--text-secondary)' }}
            >
              <span>
                {text.length} caracteres · {wordCount} palabras · {chunks.length} fragmento(s)
              </span>
              <span>Duración estimada: ~{estSeconds} s</span>
            </div>
          </section>

          {/* Fragments Preview Queue */}
          <section className="vstudio-card p-3 flex flex-col max-h-48 min-h-0">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold">
                Fragmentos de lectura ({chunks.length})
              </span>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Clic en un fragmento para reproducir desde ahí
              </span>
            </div>
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {chunks.length === 0 ? (
                <div className="text-xs py-4 text-center" style={{ color: 'var(--text-secondary)' }}>
                  Sin fragmentos activos.
                </div>
              ) : (
                chunks.map((chunk, idx) => {
                  const active = idx === activeChunkIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => speakFromChunk(idx)}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs border transition flex items-start gap-2"
                      style={{
                        borderColor: active ? 'var(--accent-primary)' : 'var(--border-hairline)',
                        background: active ? 'rgba(0, 103, 192, 0.1)' : 'var(--mica-bg)',
                      }}
                    >
                      <span
                        className="font-mono text-[10px] px-1.5 py-0.5 rounded shrink-0"
                        style={{
                          background: active ? 'var(--accent-primary)' : 'var(--border-hairline)',
                          color: active ? '#ffffff' : 'var(--text-secondary)',
                        }}
                      >
                        #{idx + 1}
                      </span>
                      <span className="line-clamp-2">{chunk}</span>
                    </button>
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* Right: Playback, Voice & Parameters */}
        <div className="col-span-12 lg:col-span-5 flex flex-col gap-3 min-h-0 overflow-y-auto pr-0.5">
          {/* Transport Controls */}
          <section className="vstudio-card p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold flex items-center gap-1.5">
                <Volume2 size={15} style={{ color: 'var(--accent-primary)' }} />
                Control de reproducción
              </div>
              <span
                className="text-[11px] font-medium"
                style={{ color: isSpeaking && !isPaused ? 'var(--accent-primary)' : 'var(--text-secondary)' }}
              >
                {isSpeaking ? (isPaused ? 'En pausa' : 'Hablando') : 'Detenido'}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handlePlayOrResume}
                disabled={!speechSupported || chunks.length === 0}
                className="vstudio-btn vstudio-btn-primary flex-1"
              >
                <Play size={14} />
                {isPaused ? 'Reanudar' : 'Reproducir'}
              </button>
              <button
                type="button"
                onClick={handlePause}
                disabled={!isSpeaking || isPaused}
                className="vstudio-btn"
              >
                <Pause size={14} />
                Pausar
              </button>
              <button
                type="button"
                onClick={handleStop}
                disabled={!isSpeaking && !isPaused}
                className="vstudio-btn"
              >
                <Square size={14} />
                Detener
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => speakFromChunk(Math.max(0, activeChunkIndex - 1))}
                disabled={chunks.length === 0 || activeChunkIndex <= 0}
                className="vstudio-btn flex-1 text-[11px]"
              >
                <SkipBack size={13} />
                Anterior
              </button>
              <button
                type="button"
                onClick={() => speakFromChunk(Math.min(chunks.length - 1, activeChunkIndex + 1))}
                disabled={chunks.length === 0 || activeChunkIndex >= chunks.length - 1}
                className="vstudio-btn flex-1 text-[11px]"
              >
                Siguiente
                <SkipForward size={13} />
              </button>
            </div>

            <div
              className="text-[11.5px] px-2.5 py-2 rounded-lg"
              style={{ background: 'var(--mica-bg)', color: 'var(--text-secondary)' }}
            >
              {statusMessage}
            </div>
          </section>

          {/* Voice Selection & Sliders */}
          <section className="vstudio-card p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Voz y parámetros</span>
              <button
                type="button"
                onClick={loadVoices}
                className="vstudio-btn text-[11px] py-1 px-2"
                title="Recargar voces del sistema"
              >
                <RefreshCw size={12} />
                Recargar voces
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Idioma
                </label>
                <select
                  className="vstudio-select w-full px-2 py-1.5 text-xs"
                  value={langFilter}
                  onChange={(e) => setLangFilter(e.target.value)}
                >
                  <option value="all">Todos ({voices.length})</option>
                  {languages.map((lng) => (
                    <option key={lng} value={lng}>
                      {lng.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-[11px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Voz del sistema
                </label>
                <select
                  className="vstudio-select w-full px-2 py-1.5 text-xs"
                  value={selectedVoiceURI}
                  onChange={(e) => setSelectedVoiceURI(e.target.value)}
                >
                  {filteredVoices.length === 0 ? (
                    <option value="">Voz predeterminada del navegador</option>
                  ) : (
                    filteredVoices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {v.name} ({v.lang})
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span>Velocidad</span>
                  <span className="font-mono text-[11px]">{rate.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2}
                  step={0.05}
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                  className="fluent-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span>Tono</span>
                  <span className="font-mono text-[11px]">{pitch.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2}
                  step={0.05}
                  value={pitch}
                  onChange={(e) => setPitch(Number(e.target.value))}
                  className="fluent-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span>Volumen</span>
                  <span className="font-mono text-[11px]">{Math.round(volume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="fluent-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span>Tamaño máx. de fragmento</span>
                  <span className="font-mono text-[11px]">{chunkMaxChars} car.</span>
                </div>
                <input
                  type="range"
                  min={100}
                  max={400}
                  step={20}
                  value={chunkMaxChars}
                  onChange={(e) => setChunkMaxChars(Number(e.target.value))}
                  className="fluent-slider w-full"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setRate(1.0);
                  setPitch(1.0);
                  setVolume(1.0);
                  setChunkMaxChars(220);
                }}
                className="vstudio-btn w-full text-[11px]"
              >
                <RotateCcw size={12} />
                Restablecer parámetros
              </button>
            </div>
          </section>

          {/* Saved Scripts */}
          <section className="vstudio-card p-3.5 space-y-2">
            <div className="text-xs font-semibold">
              Guiones guardados ({savedScripts.length})
            </div>
            {savedScripts.length === 0 ? (
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Guardá textos frecuentes para reutilizarlos con sus ajustes de voz.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {savedScripts.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs"
                    style={{ borderColor: 'var(--border-hairline)', background: 'var(--mica-bg)' }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        handleStop();
                        setText(item.text);
                        setRate(item.rate);
                        setPitch(item.pitch);
                        setVolume(item.volume);
                        if (item.voiceURI) setSelectedVoiceURI(item.voiceURI);
                      }}
                      className="text-left truncate flex-1 font-medium hover:underline"
                    >
                      {item.title}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSavedScripts((prev) => prev.filter((s) => s.id !== item.id))
                      }
                      className="text-rose-500 hover:text-rose-600 p-1"
                      title="Eliminar guion"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
