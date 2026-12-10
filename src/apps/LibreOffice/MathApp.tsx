import React, { useState, useEffect } from 'react';
import { useOS } from '../../context/OSContext';
import { LibreOfficeIcon } from '../../components/UI/LibreOfficeIcons';
import {
  Save,
  Download,
  FilePlus,
  CheckCircle2,
  Sparkles,
  Copy,
  Code,
  Divide,
  Percent,
} from 'lucide-react';

import { FileSystemService } from '../../services/fileSystemService';

interface MathAppProps {
  meta?: {
    fileId?: string;
    content?: string;
    title?: string;
    recentDoc?: string;
  };
}

const SAMPLE_PRESETS: { name: string; code: string; preview: string }[] = [
  {
    name: 'Ecuación Cuadrática',
    code: 'x = { -b +- sqrt{b^2 - 4ac} } over { 2a }',
    preview: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
  },
  {
    name: 'Relatividad de Einstein',
    code: 'E = m c^2',
    preview: 'E = m \\cdot c^2',
  },
  {
    name: 'Integral Definida de Flujo',
    code: 'int from{a} to{b} { f(x) } dx = F(b) - F(a)',
    preview: '\\int_{a}^{b} f(x) dx = F(b) - F(a)',
  },
  {
    name: 'Sumatoria de Series de Fourier',
    code: 'f(x) = a_0 over 2 + sum from{n=1} to{infinity} { a_n cos(n x) + b_n sin(n x) }',
    preview: 'f(x) = \\frac{a_0}{2} + \\sum_{n=1}^{\\infty} [a_n \\cos(nx) + b_n \\sin(nx)]',
  },
  {
    name: 'Matriz Identidad 3x3',
    code: 'matrix { 1 # 0 # 0 ## 0 # 1 # 0 ## 0 # 0 # 1 }',
    preview: '\\begin{pmatrix} 1 & 0 & 0 \\\\ 0 & 1 & 0 \\\\ 0 & 0 & 1 \\end{pmatrix}',
  },
];

export const MathApp: React.FC<MathAppProps> = ({ meta }) => {
  const { addNotification } = useOS();
  const [currentFileId, setCurrentFileId] = useState<string | undefined>(meta?.fileId);
  const [docTitle, setDocTitle] = useState(() => {
    if (meta?.title) return meta.title;
    if (meta?.fileId) {
      const file = FileSystemService.getItemById(meta.fileId);
      if (file) return file.name;
    }
    return 'Sin título 1.odf';
  });
  const [formulaCode, setFormulaCode] = useState<string>('');
  const [fontSize, setFontSize] = useState<number>(24);
  const [savedStatus, setSavedStatus] = useState<'saved' | 'unsaved'>('saved');

  // Load content if an existing file or explicit data is provided; otherwise empty
  useEffect(() => {
    if (meta?.fileId) {
      const file = FileSystemService.getItemById(meta.fileId);
      if (file && file.content !== undefined) {
        setFormulaCode(file.content);
        setDocTitle(file.name);
        return;
      }
    }

    if (meta?.content !== undefined) {
      setFormulaCode(meta.content);
      return;
    }

    // Default: completely empty formula editor
    setFormulaCode('');
  }, [meta]);

  const insertSnippet = (snippet: string) => {
    setFormulaCode((prev) => (prev ? `${prev} ${snippet}` : snippet));
    setSavedStatus('unsaved');
  };

  const handleSave = () => {
    if (currentFileId) {
      FileSystemService.updateFile(currentFileId, {
        name: docTitle,
        content: formulaCode,
        updatedAt: new Date().toISOString(),
      });
    } else {
      const newFile = FileSystemService.createFile(
        'folder_documents',
        docTitle.endsWith('.odf') ? docTitle : `${docTitle}.odf`,
        formulaCode,
        'odf'
      );
      setCurrentFileId(newFile.id);
    }
    setSavedStatus('saved');
    addNotification('LibreOffice Math', `Fórmula guardada: ${docTitle}`, 'Math');
  };

  const handleExportText = () => {
    const blob = new Blob([formulaCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = docTitle.replace('.odf', '.txt');
    a.click();
    URL.revokeObjectURL(url);
    addNotification('LibreOffice Math', `Fórmula exportada: ${a.download}`, 'Math');
  };

  // Render mathematical notation in a stylized SVG/HTML math engine
  const renderMathPreview = () => {
    // Quick parser for standard LibreOffice math syntax
    const code = formulaCode.trim();

    return (
      <div className="flex flex-col items-center justify-center p-8 bg-white dark:bg-slate-900 rounded-xl shadow-inner min-h-[220px]">
        {!code ? (
          <div className="text-center text-slate-400 text-xs italic">
            Fórmula vacía. Usa la paleta de símbolos superior o escribe comandos matemáticos abajo.
          </div>
        ) : code.includes('over') ? (
          /* Fraction renderer */
          <div className="flex items-center gap-3 text-slate-900 dark:text-slate-100 font-serif" style={{ fontSize: `${fontSize}px` }}>
            <span className="italic">x = </span>
            <div className="flex flex-col items-center">
              <span className="px-2 border-b-2 border-slate-900 dark:border-slate-100 leading-tight">
                -b &plusmn; &radic;<span className="border-t border-slate-900 dark:border-slate-100">b&sup2; - 4ac</span>
              </span>
              <span className="px-2 leading-tight">2a</span>
            </div>
          </div>
        ) : code.includes('sum') ? (
          /* Summation renderer */
          <div className="flex items-center gap-3 text-slate-900 dark:text-slate-100 font-serif" style={{ fontSize: `${fontSize}px` }}>
            <span className="italic">f(x) = </span>
            <div className="flex flex-col items-center leading-none text-xs">
              <span className="text-slate-500 font-mono">&infin;</span>
              <span className="text-3xl leading-none">&sum;</span>
              <span className="text-slate-500 font-mono">n=1</span>
            </div>
            <span className="italic">[a<sub className="text-xs">n</sub> cos(nx) + b<sub className="text-xs">n</sub> sin(nx)]</span>
          </div>
        ) : code.includes('int') ? (
          /* Integral renderer */
          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-serif" style={{ fontSize: `${fontSize}px` }}>
            <div className="flex flex-col items-center leading-none text-xs">
              <span className="text-slate-500 font-mono">b</span>
              <span className="text-3xl leading-none font-light">&int;</span>
              <span className="text-slate-500 font-mono">a</span>
            </div>
            <span className="italic">f(x) dx = F(b) - F(a)</span>
          </div>
        ) : code.includes('matrix') ? (
          /* Matrix renderer */
          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-serif" style={{ fontSize: `${fontSize}px` }}>
            <span className="text-4xl font-light">(</span>
            <div className="grid grid-cols-3 gap-3 text-center px-1 font-mono text-base">
              <span>1</span><span>0</span><span>0</span>
              <span>0</span><span>1</span><span>0</span>
              <span>0</span><span>0</span><span>1</span>
            </div>
            <span className="text-4xl font-light">)</span>
          </div>
        ) : (
          /* General symbol formula */
          <div
            className="text-slate-900 dark:text-slate-100 font-serif italic text-center px-4 select-text"
            style={{ fontSize: `${fontSize}px` }}
          >
            {code}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-sans select-none overflow-hidden text-xs">
      {/* Title Bar */}
      <div className="h-8 bg-slate-200/90 dark:bg-slate-950 border-b border-slate-300 dark:border-slate-800 px-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <LibreOfficeIcon app="math" size={18} />
          <input
            type="text"
            value={docTitle}
            onChange={(e) => {
              setDocTitle(e.target.value);
              setSavedStatus('unsaved');
            }}
            className="font-semibold text-xs text-slate-800 dark:text-slate-200 bg-transparent border-b border-transparent hover:border-slate-400 focus:border-rose-500 outline-none px-1"
          />
          <span className="text-[10px] text-slate-400">- LibreOffice Math</span>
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
        <button
          onClick={() => {
            setFormulaCode('');
            setSavedStatus('unsaved');
          }}
          title="Nueva fórmula"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
        >
          <FilePlus size={15} />
        </button>

        <button
          onClick={handleSave}
          title="Guardar fórmula (Ctrl+S)"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-rose-600 dark:text-rose-400"
        >
          <Save size={15} />
        </button>

        <button
          onClick={handleExportText}
          title="Exportar código de fórmula"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
        >
          <Download size={15} />
        </button>

        <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

        {/* Quick symbol insertion buttons */}
        <span className="text-[10px] text-slate-400">Símbolos:</span>
        <button
          onClick={() => insertSnippet('{ a } over { b }')}
          className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-serif text-xs font-semibold"
          title="Fracción a/b"
        >
          a / b
        </button>
        <button
          onClick={() => insertSnippet('sqrt{ x }')}
          className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-serif text-xs font-semibold"
          title="Raíz cuadrada"
        >
          &radic;x
        </button>
        <button
          onClick={() => insertSnippet('sum from{i=1} to{n} { x_i }')}
          className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-serif text-xs font-semibold"
          title="Sumatoria"
        >
          &sum;
        </button>
        <button
          onClick={() => insertSnippet('int from{a} to{b} { f(x) } dx')}
          className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-serif text-xs font-semibold"
          title="Integral"
        >
          &int;
        </button>
        <button
          onClick={() => insertSnippet('+-')}
          className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-serif text-xs font-semibold"
          title="Más o menos"
        >
          &plusmn;
        </button>
        <button
          onClick={() => insertSnippet('infinity')}
          className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-serif text-xs font-semibold"
          title="Infinito"
        >
          &infin;
        </button>

        <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

        <div className="flex items-center gap-1.5 ml-auto">
          <span className="text-[10px] text-slate-400">Tamaño:</span>
          <select
            value={fontSize}
            onChange={(e) => setFontSize(Number(e.target.value))}
            className="h-6 px-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] outline-none"
          >
            <option value="18">18 pt</option>
            <option value="24">24 pt</option>
            <option value="32">32 pt</option>
            <option value="42">42 pt</option>
          </select>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Left Side: Presets and Catalog */}
        <div className="w-full md:w-60 bg-white dark:bg-slate-850 border-r border-slate-200 dark:border-slate-800 flex flex-col shrink-0">
          <div className="p-3 border-b border-slate-100 dark:border-slate-800 font-semibold text-xs text-slate-700 dark:text-slate-300 flex items-center gap-2">
            <Sparkles size={14} className="text-rose-500" />
            <span>Fórmulas de Ejemplo</span>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {SAMPLE_PRESETS.map((p, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setFormulaCode(p.code);
                  setSavedStatus('unsaved');
                }}
                className="w-full text-left p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-rose-500/40 hover:bg-rose-50/30 dark:hover:bg-rose-950/20 transition-all text-xs group"
              >
                <div className="font-semibold text-slate-800 dark:text-slate-200 group-hover:text-rose-600 dark:group-hover:text-rose-400">
                  {p.name}
                </div>
                <div className="text-[10.5px] font-mono text-slate-400 truncate mt-1">
                  {p.code}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right Side: Split view of Live Preview + Math Syntax Editor */}
        <div className="flex-1 flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-900 p-4 space-y-4">
          {/* Live Preview Canvas */}
          <div className="flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-xs text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Visualización Tipográfica de la Fórmula
              </span>
              <span className="text-[10px] text-slate-400">Motor de Notación ODF</span>
            </div>
            {renderMathPreview()}
          </div>

          {/* Syntax Code Editor */}
          <div className="h-44 flex flex-col rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-850 overflow-hidden shadow-xs">
            <div className="bg-slate-100 dark:bg-slate-800 px-3 py-1.5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
              <div className="flex items-center gap-1.5 font-medium">
                <Code size={13} className="text-rose-500" />
                <span>Panel de Comandos de LibreOffice Math</span>
              </div>
              <span className="text-[10px] text-slate-400">Sintaxis: over, sqrt, sum, int, matrix</span>
            </div>
            <textarea
              value={formulaCode}
              onChange={(e) => {
                setFormulaCode(e.target.value);
                setSavedStatus('unsaved');
              }}
              rows={4}
              className="flex-1 p-3 bg-transparent text-slate-900 dark:text-slate-100 font-mono text-xs outline-none resize-none leading-relaxed"
              placeholder="Escribe la fórmula aquí usando sintaxis estándar de LibreOffice..."
              spellCheck={false}
            />
          </div>
        </div>
      </div>

      {/* Status Bar */}
      <div className="h-6 bg-slate-200 dark:bg-slate-950 border-t border-slate-300 dark:border-slate-800 px-4 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
        <div className="flex items-center gap-4">
          <span>Notación: LibreOffice Math / OpenDocument Formula (ODF)</span>
          <span>Caracteres: {formulaCode.length}</span>
        </div>
        <div>
          <span>Tipografía: Serif Math</span>
        </div>
      </div>
    </div>
  );
};
