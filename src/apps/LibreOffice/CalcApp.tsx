import React, { useState, useEffect } from 'react';
import { useOS } from '../../context/OSContext';
import { LibreOfficeIcon } from '../../components/UI/LibreOfficeIcons';
import {
  Save,
  Download,
  FilePlus,
  Plus,
  Minus,
  CheckCircle2,
  Table as TableIcon,
  BarChart2,
  Sigma,
  DollarSign,
  Percent,
} from 'lucide-react';

import { FileSystemService } from '../../services/fileSystemService';

interface CalcAppProps {
  meta?: {
    fileId?: string;
    content?: string;
    title?: string;
    template?: string;
    recentDoc?: string;
  };
}

const ROWS = 25;
const COLS = 10; // A to J
const COL_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

export const CalcApp: React.FC<CalcAppProps> = ({ meta }) => {
  const { addNotification } = useOS();
  const [currentFileId, setCurrentFileId] = useState<string | undefined>(meta?.fileId);
  const [docTitle, setDocTitle] = useState(() => {
    if (meta?.title) return meta.title;
    if (meta?.fileId) {
      const file = FileSystemService.getItemById(meta.fileId);
      if (file) return file.name;
    }
    return 'Sin título 1.ods';
  });
  const [activeCell, setActiveCell] = useState<string>('A1');
  const [cellFormula, setCellFormula] = useState<string>('');
  const [gridData, setGridData] = useState<Record<string, string>>({});
  const [savedStatus, setSavedStatus] = useState<'saved' | 'unsaved'>('saved');

  // Initialize: only load content if an existing file or explicit data is provided; otherwise completely blank
  useEffect(() => {
    if (meta?.fileId) {
      const file = FileSystemService.getItemById(meta.fileId);
      if (file && file.content) {
        try {
          const parsed = JSON.parse(file.content);
          setGridData(parsed);
          setDocTitle(file.name);
          return;
        } catch (e) {
          console.error('Error parsing ODS content:', e);
        }
      }
    }

    if (meta?.content) {
      try {
        const parsed = JSON.parse(meta.content);
        setGridData(parsed);
        return;
      } catch (e) {
        console.error('Error parsing ODS content:', e);
      }
    }

    // Default: completely empty spreadsheet
    setGridData({});
  }, [meta]);

  const evaluateCell = (cellId: string, visited: Set<string> = new Set()): string => {
    const raw = gridData[cellId] || '';
    if (!raw.startsWith('=')) return raw;

    if (visited.has(cellId)) return '#CIRCULAR!';
    visited.add(cellId);

    const expr = raw.slice(1).trim().toUpperCase();

    // Check SUM range: =SUM(B2:D2) or =SUM(B2:B5)
    const sumMatch = expr.match(/^SUM\(([A-J])(\d+):([A-J])(\d+)\)$/);
    if (sumMatch) {
      const startCol = COL_LETTERS.indexOf(sumMatch[1]);
      const startRow = parseInt(sumMatch[2], 10);
      const endCol = COL_LETTERS.indexOf(sumMatch[3]);
      const endRow = parseInt(sumMatch[4], 10);

      let total = 0;
      for (let c = Math.min(startCol, endCol); c <= Math.max(startCol, endCol); c++) {
        for (let r = Math.min(startRow, endRow); r <= Math.max(startRow, endRow); r++) {
          const val = parseFloat(evaluateCell(`${COL_LETTERS[c]}${r}`, new Set(visited)));
          if (!isNaN(val)) total += val;
        }
      }
      return total.toString();
    }

    // Multiplication: =B2*C2
    const mulMatch = expr.match(/^([A-J]\d+)\*([A-J]\d+)$/);
    if (mulMatch) {
      const v1 = parseFloat(evaluateCell(mulMatch[1], new Set(visited)));
      const v2 = parseFloat(evaluateCell(mulMatch[2], new Set(visited)));
      if (!isNaN(v1) && !isNaN(v2)) return (v1 * v2).toString();
    }

    // Addition: =B2+C2
    const addMatch = expr.match(/^([A-J]\d+)\+([A-J]\d+)$/);
    if (addMatch) {
      const v1 = parseFloat(evaluateCell(addMatch[1], new Set(visited)));
      const v2 = parseFloat(evaluateCell(addMatch[2], new Set(visited)));
      if (!isNaN(v1) && !isNaN(v2)) return (v1 + v2).toString();
    }

    return raw;
  };

  const handleCellClick = (cellId: string) => {
    setActiveCell(cellId);
    setCellFormula(gridData[cellId] || '');
  };

  const handleFormulaChange = (val: string) => {
    setCellFormula(val);
    setGridData(prev => ({ ...prev, [activeCell]: val }));
    setSavedStatus('unsaved');
  };

  const handleSave = () => {
    const content = JSON.stringify(gridData);
    if (currentFileId) {
      FileSystemService.updateFile(currentFileId, {
        name: docTitle,
        content,
        updatedAt: new Date().toISOString(),
      });
    } else {
      const newFile = FileSystemService.createFile(
        'folder_documents',
        docTitle.endsWith('.ods') ? docTitle : `${docTitle}.ods`,
        content,
        'ods'
      );
      setCurrentFileId(newFile.id);
    }
    setSavedStatus('saved');
    addNotification('LibreOffice Calc', `Planilla guardada: ${docTitle}`, 'Calc');
  };

  const handleExportCsv = () => {
    let csv = '';
    for (let r = 1; r <= 15; r++) {
      const rowVals = COL_LETTERS.map(c => `"${evaluateCell(`${c}${r}`)}"`).join(',');
      csv += rowVals + '\n';
    }
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = docTitle.replace('.ods', '.csv');
    a.click();
    URL.revokeObjectURL(url);
    addNotification('LibreOffice Calc', `Exportado archivo CSV: ${a.download}`, 'Calc');
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-sans select-none overflow-hidden text-xs">
      {/* Title Bar */}
      <div className="h-8 bg-slate-200/90 dark:bg-slate-950 border-b border-slate-300 dark:border-slate-800 px-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <LibreOfficeIcon app="calc" size={18} />
          <input
            type="text"
            value={docTitle}
            onChange={(e) => {
              setDocTitle(e.target.value);
              setSavedStatus('unsaved');
            }}
            className="font-semibold text-xs text-slate-800 dark:text-slate-200 bg-transparent border-b border-transparent hover:border-slate-400 focus:border-emerald-500 outline-none px-1"
          />
          <span className="text-[10px] text-slate-400">- LibreOffice Calc</span>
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
      <div className="bg-white dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 flex items-center gap-1.5 shrink-0 shadow-xs">
        <button
          onClick={() => {
            setGridData({});
            setCellFormula('');
          }}
          title="Nueva hoja"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <FilePlus size={15} />
        </button>

        <button
          onClick={handleSave}
          title="Guardar planilla (Ctrl+S)"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-emerald-600 dark:text-emerald-400 font-medium"
        >
          <Save size={15} />
        </button>

        <button
          onClick={handleExportCsv}
          title="Exportar a CSV"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Download size={15} />
        </button>

        <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

        <button
          onClick={() => {
            const raw = gridData[activeCell] || '';
            setGridData(prev => ({ ...prev, [activeCell]: `=SUM(A1:A5)` }));
            setCellFormula(`=SUM(A1:A5)`);
          }}
          className="flex items-center gap-1 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold hover:bg-slate-200 dark:hover:bg-slate-700"
        >
          <Sigma size={13} className="text-emerald-500" />
          <span>Autosuma</span>
        </button>
      </div>

      {/* Formula Bar (fx) */}
      <div className="h-8 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 flex items-center gap-2 shrink-0">
        <div className="w-14 font-mono font-bold text-center bg-white dark:bg-slate-800 py-1 rounded border border-slate-300 dark:border-slate-700 text-emerald-600 dark:text-emerald-400">
          {activeCell}
        </div>
        <span className="font-bold text-slate-400 italic font-serif">fx</span>
        <input
          type="text"
          value={cellFormula}
          onChange={(e) => handleFormulaChange(e.target.value)}
          placeholder="Ingresa texto o fórmula (ej: =SUM(B2:D2), =B2*C2)"
          className="flex-1 px-2 py-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded text-xs outline-none focus:border-emerald-500 font-mono"
        />
      </div>

      {/* Spreadsheet Grid */}
      <div className="flex-1 overflow-auto bg-white dark:bg-slate-950">
        <table className="border-collapse border border-slate-300 dark:border-slate-800 w-full text-xs">
          <thead>
            <tr className="bg-slate-100 dark:bg-slate-900 sticky top-0 z-10">
              <th className="w-10 border border-slate-300 dark:border-slate-800 p-1 text-slate-400 font-normal"></th>
              {COL_LETTERS.map(col => (
                <th
                  key={col}
                  className="min-w-[100px] border border-slate-300 dark:border-slate-800 p-1 font-semibold text-slate-600 dark:text-slate-300 text-center"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: ROWS }).map((_, rIdx) => {
              const rowNum = rIdx + 1;
              return (
                <tr key={rowNum} className="hover:bg-emerald-50/20">
                  <td className="border border-slate-300 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-500 font-mono text-center font-normal sticky left-0 z-0">
                    {rowNum}
                  </td>
                  {COL_LETTERS.map(col => {
                    const cellId = `${col}${rowNum}`;
                    const isSelected = activeCell === cellId;
                    const displayValue = evaluateCell(cellId);
                    const isHeader = rowNum === 1;

                    return (
                      <td
                        key={cellId}
                        onClick={() => handleCellClick(cellId)}
                        className={`border border-slate-300 dark:border-slate-800 px-2 py-1 cursor-cell transition-colors font-mono text-[11.5px] truncate max-w-[150px] ${
                          isSelected
                            ? 'bg-emerald-500/15 ring-2 ring-emerald-500 ring-inset font-semibold'
                            : ''
                        } ${isHeader ? 'font-bold bg-slate-50/60 dark:bg-slate-900/40 text-slate-900 dark:text-slate-100' : ''}`}
                      >
                        {displayValue}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Calc Status Bar */}
      <div className="h-6 bg-slate-200 dark:bg-slate-950 border-t border-slate-300 dark:border-slate-800 px-4 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
        <div className="flex items-center gap-4">
          <span className="font-semibold text-emerald-600 dark:text-emerald-400">Hoja 1 de 1</span>
          <span>Celda seleccionada: {activeCell}</span>
          <span>Estándar ODF Calc</span>
        </div>
        <div>
          <span>SUMA = {evaluateCell(activeCell)}</span>
        </div>
      </div>
    </div>
  );
};
