import React, { useState, useRef, useEffect } from 'react';
import { useOS } from '../../context/OSContext';
import { LibreOfficeIcon } from '../../components/UI/LibreOfficeIcons';
import {
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  ListOrdered,
  Save,
  FolderOpen,
  Download,
  FilePlus,
  Printer,
  Table as TableIcon,
  Image as ImageIcon,
  RotateCcw,
  RotateCw,
  Search,
  Check,
  CheckCircle2,
  FileText,
} from 'lucide-react';

import { FileSystemService } from '../../services/fileSystemService';

interface WriterAppProps {
  meta?: {
    fileId?: string;
    content?: string;
    title?: string;
    recentDoc?: string;
    template?: string;
  };
}

export const WriterApp: React.FC<WriterAppProps> = ({ meta }) => {
  const { addNotification } = useOS();
  const editorRef = useRef<HTMLDivElement>(null);
  const [currentFileId, setCurrentFileId] = useState<string | undefined>(meta?.fileId);
  const [docTitle, setDocTitle] = useState(() => {
    if (meta?.title) return meta.title;
    if (meta?.fileId) {
      const file = FileSystemService.getItemById(meta.fileId);
      if (file) return file.name;
    }
    return 'Sin título 1.odt';
  });
  const [wordCount, setWordCount] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [fontSize, setFontSize] = useState('12');
  const [fontFamily, setFontFamily] = useState('Liberation Serif');
  const [zoom, setZoom] = useState(100);
  const [savedStatus, setSavedStatus] = useState<'saved' | 'unsaved'>('saved');

  // Load content: only if an existing file or explicit content is provided; otherwise completely empty
  useEffect(() => {
    if (!editorRef.current) return;

    if (meta?.fileId) {
      const file = FileSystemService.getItemById(meta.fileId);
      if (file && file.content !== undefined) {
        setDocTitle(file.name);
        editorRef.current.innerHTML = file.content;
        updateStats();
        return;
      }
    }

    if (meta?.content !== undefined) {
      editorRef.current.innerHTML = meta.content;
      updateStats();
      return;
    }

    // Default: Completely blank document
    editorRef.current.innerHTML = '';
    updateStats();
  }, [meta]);

  const updateStats = () => {
    if (!editorRef.current) return;
    const text = editorRef.current.innerText || '';
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    setWordCount(words);
    setCharCount(text.length);
  };

  const handleInput = () => {
    updateStats();
    setSavedStatus('unsaved');
  };

  const formatDoc = (cmd: string, val: string | undefined = undefined) => {
    document.execCommand(cmd, false, val);
    if (editorRef.current) {
      editorRef.current.focus();
    }
    setSavedStatus('unsaved');
  };

  const handleSave = () => {
    const content = editorRef.current?.innerHTML || '';
    if (currentFileId) {
      FileSystemService.updateFile(currentFileId, {
        name: docTitle,
        content,
        updatedAt: new Date().toISOString(),
      });
    } else {
      const newFile = FileSystemService.createFile(
        'folder_documents',
        docTitle.endsWith('.odt') ? docTitle : `${docTitle}.odt`,
        content,
        'odt'
      );
      setCurrentFileId(newFile.id);
    }
    setSavedStatus('saved');
    addNotification('LibreOffice Writer', `Documento guardado: ${docTitle}`, 'Writer');
  };

  const handleExportText = () => {
    if (!editorRef.current) return;
    const blob = new Blob([editorRef.current.innerText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = docTitle.replace('.odt', '.txt');
    a.click();
    URL.revokeObjectURL(url);
    addNotification('LibreOffice Writer', `Archivo descargado: ${a.download}`, 'Writer');
  };

  const handleInsertTable = () => {
    const tableHtml = `
      <table style="width: 100%; border-collapse: collapse; margin: 12px 0; border: 1px solid #cbd5e1;">
        <thead>
          <tr style="background: #f1f5f9;">
            <th style="border: 1px solid #cbd5e1; padding: 6px 10px; text-align: left;">Columna 1</th>
            <th style="border: 1px solid #cbd5e1; padding: 6px 10px; text-align: left;">Columna 2</th>
            <th style="border: 1px solid #cbd5e1; padding: 6px 10px; text-align: left;">Columna 3</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="border: 1px solid #cbd5e1; padding: 6px 10px;">Dato 1.1</td>
            <td style="border: 1px solid #cbd5e1; padding: 6px 10px;">Dato 1.2</td>
            <td style="border: 1px solid #cbd5e1; padding: 6px 10px;">Dato 1.3</td>
          </tr>
          <tr>
            <td style="border: 1px solid #cbd5e1; padding: 6px 10px;">Dato 2.1</td>
            <td style="border: 1px solid #cbd5e1; padding: 6px 10px;">Dato 2.2</td>
            <td style="border: 1px solid #cbd5e1; padding: 6px 10px;">Dato 2.3</td>
          </tr>
        </tbody>
      </table>
    `;
    formatDoc('insertHTML', tableHtml);
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-sans select-none overflow-hidden text-xs">
      {/* Title / Menu Bar */}
      <div className="h-8 bg-slate-200/90 dark:bg-slate-950 border-b border-slate-300 dark:border-slate-800 px-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <LibreOfficeIcon app="writer" size={18} />
          <input
            type="text"
            value={docTitle}
            onChange={(e) => {
              setDocTitle(e.target.value);
              setSavedStatus('unsaved');
            }}
            className="font-semibold text-xs text-slate-800 dark:text-slate-200 bg-transparent border-b border-transparent hover:border-slate-400 focus:border-blue-500 outline-none px-1"
          />
          <span className="text-[10px] text-slate-400">- LibreOffice Writer</span>
        </div>

        <div className="flex items-center gap-2">
          {savedStatus === 'saved' ? (
            <span className="flex items-center gap-1 text-[10.5px] text-emerald-600 dark:text-emerald-400 font-medium">
              <CheckCircle2 size={13} />
              <span>Guardado</span>
            </span>
          ) : (
            <span className="text-[10.5px] text-amber-500 font-medium">
              ● Cambios pendientes
            </span>
          )}
        </div>
      </div>

      {/* Main Standard Toolbar */}
      <div className="bg-white dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 flex flex-wrap items-center gap-1 shrink-0 shadow-xs">
        {/* File actions */}
        <button
          onClick={() => {
            if (editorRef.current) editorRef.current.innerHTML = '<p><br/></p>';
            setDocTitle('Nuevo Documento.odt');
            updateStats();
          }}
          title="Nuevo documento"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
        >
          <FilePlus size={15} />
        </button>

        <button
          onClick={handleSave}
          title="Guardar documento (Ctrl+S)"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
        >
          <Save size={15} className="text-blue-600 dark:text-blue-400" />
        </button>

        <button
          onClick={handleExportText}
          title="Exportar archivo de texto"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
        >
          <Download size={15} />
        </button>

        <button
          onClick={() => window.print()}
          title="Imprimir documento"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
        >
          <Printer size={15} />
        </button>

        <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

        {/* History */}
        <button
          onClick={() => formatDoc('undo')}
          title="Deshacer"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
        >
          <RotateCcw size={14} />
        </button>
        <button
          onClick={() => formatDoc('redo')}
          title="Rehacer"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
        >
          <RotateCw size={14} />
        </button>

        <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

        {/* Font family & size */}
        <select
          value={fontFamily}
          onChange={(e) => {
            setFontFamily(e.target.value);
            formatDoc('fontName', e.target.value);
          }}
          className="h-7 px-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs outline-none"
        >
          <option value="Liberation Serif">Liberation Serif</option>
          <option value="Liberation Sans">Liberation Sans</option>
          <option value="Times New Roman">Times New Roman</option>
          <option value="Arial">Arial</option>
          <option value="Courier New">Courier New</option>
          <option value="Segoe UI">Segoe UI</option>
        </select>

        <select
          value={fontSize}
          onChange={(e) => {
            setFontSize(e.target.value);
            formatDoc('fontSize', e.target.value === '18' ? '5' : e.target.value === '14' ? '4' : '3');
          }}
          className="h-7 px-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs outline-none w-14"
        >
          <option value="10">10 pt</option>
          <option value="12">12 pt</option>
          <option value="14">14 pt</option>
          <option value="18">18 pt</option>
          <option value="24">24 pt</option>
        </select>

        <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

        {/* Text styling */}
        <button
          onClick={() => formatDoc('bold')}
          title="Negrita"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 font-bold"
        >
          <Bold size={14} />
        </button>
        <button
          onClick={() => formatDoc('italic')}
          title="Cursiva"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 italic"
        >
          <Italic size={14} />
        </button>
        <button
          onClick={() => formatDoc('underline')}
          title="Subrayado"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 underline"
        >
          <Underline size={14} />
        </button>

        <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

        {/* Alignment */}
        <button
          onClick={() => formatDoc('justifyLeft')}
          title="Alinear a la izquierda"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <AlignLeft size={14} />
        </button>
        <button
          onClick={() => formatDoc('justifyCenter')}
          title="Centrar"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <AlignCenter size={14} />
        </button>
        <button
          onClick={() => formatDoc('justifyRight')}
          title="Alinear a la derecha"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <AlignRight size={14} />
        </button>
        <button
          onClick={() => formatDoc('justifyFull')}
          title="Justificar"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <AlignJustify size={14} />
        </button>

        <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

        {/* Lists & Table */}
        <button
          onClick={() => formatDoc('insertUnorderedList')}
          title="Viñetas"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <List size={14} />
        </button>
        <button
          onClick={() => formatDoc('insertOrderedList')}
          title="Numeración"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <ListOrdered size={14} />
        </button>
        <button
          onClick={handleInsertTable}
          title="Insertar tabla"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-blue-600 dark:text-blue-400"
        >
          <TableIcon size={14} />
        </button>
      </div>

      {/* Workspace with Realistic A4 Page Canvas */}
      <div className="flex-1 overflow-auto p-6 flex justify-center bg-slate-300/60 dark:bg-slate-950">
        <div
          className="w-full max-w-[800px] min-h-[900px] bg-white text-slate-900 shadow-2xl rounded-xs p-12 sm:p-16 border border-slate-300 dark:border-slate-800 outline-none transition-all"
          style={{
            transform: `scale(${zoom / 100})`,
            transformOrigin: 'top center',
            fontFamily: fontFamily,
          }}
        >
          <div
            ref={editorRef}
            contentEditable
            onInput={handleInput}
            className="w-full min-h-[750px] outline-none text-[13px] leading-relaxed text-slate-800"
            spellCheck={false}
          />
        </div>
      </div>

      {/* Writer Status Bar */}
      <div className="h-6 bg-slate-200 dark:bg-slate-950 border-t border-slate-300 dark:border-slate-800 px-4 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
        <div className="flex items-center gap-4">
          <span>Página 1 de 1</span>
          <span>{wordCount} palabras, {charCount} caracteres</span>
          <span>Estilo de párrafo: Predeterminado</span>
          <span>Idioma: Español (Argentina)</span>
        </div>

        <div className="flex items-center gap-2">
          <span>Zoom: {zoom}%</span>
          <input
            type="range"
            min="60"
            max="140"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-20 h-1.5 accent-blue-600 cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
};
