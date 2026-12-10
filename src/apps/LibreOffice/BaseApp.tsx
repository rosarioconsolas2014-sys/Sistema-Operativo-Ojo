import React, { useState, useEffect } from 'react';
import { useOS } from '../../context/OSContext';
import { LibreOfficeIcon } from '../../components/UI/LibreOfficeIcons';
import {
  Database,
  Table as TableIcon,
  Play,
  Plus,
  Trash2,
  Save,
  Download,
  FilePlus,
  Search,
  CheckCircle2,
  Code,
  Key,
  FolderOpen,
  Filter,
} from 'lucide-react';

import { FileSystemService } from '../../services/fileSystemService';

interface TableSchema {
  name: string;
  columns: { name: string; type: string; isPk?: boolean }[];
  records: Record<string, any>[];
}

interface BaseAppProps {
  meta?: {
    fileId?: string;
    content?: string;
    title?: string;
    recentDoc?: string;
  };
}

export const BaseApp: React.FC<BaseAppProps> = ({ meta }) => {
  const { addNotification } = useOS();
  const [currentFileId, setCurrentFileId] = useState<string | undefined>(meta?.fileId);
  const [dbTitle, setDbTitle] = useState(() => {
    if (meta?.title) return meta.title;
    if (meta?.fileId) {
      const file = FileSystemService.getItemById(meta.fileId);
      if (file) return file.name;
    }
    return 'Nueva Base de Datos.odb';
  });
  const [tables, setTables] = useState<Record<string, TableSchema>>({});
  const [activeTableKey, setActiveTableKey] = useState<string>('');
  const [viewMode, setViewMode] = useState<'table' | 'query' | 'design'>('table');
  const [sqlQuery, setSqlQuery] = useState<string>('');
  const [queryResults, setQueryResults] = useState<any[] | null>(null);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [savedStatus, setSavedStatus] = useState<'saved' | 'unsaved'>('saved');

  // Load content if an existing file or explicit data is provided; otherwise completely empty
  useEffect(() => {
    if (meta?.fileId) {
      const file = FileSystemService.getItemById(meta.fileId);
      if (file && file.content) {
        try {
          const parsed = JSON.parse(file.content);
          if (typeof parsed === 'object' && parsed !== null) {
            setTables(parsed);
            const firstKey = Object.keys(parsed)[0] || '';
            setActiveTableKey(firstKey);
            setDbTitle(file.name);
            return;
          }
        } catch (e) {
          console.error('Error parsing ODB content:', e);
        }
      }
    }

    if (meta?.content) {
      try {
        const parsed = JSON.parse(meta.content);
        if (typeof parsed === 'object' && parsed !== null) {
          setTables(parsed);
          const firstKey = Object.keys(parsed)[0] || '';
          setActiveTableKey(firstKey);
          return;
        }
      } catch (e) {
        console.error('Error parsing ODB content:', e);
      }
    }

    // Default: completely empty database without demo tables
    setTables({});
    setActiveTableKey('');
  }, [meta]);

  const activeTable = tables[activeTableKey] || (Object.keys(tables).length > 0 ? Object.values(tables)[0] : undefined);

  const handleCreateNewTable = () => {
    const tableName = `Tabla_${Object.keys(tables).length + 1}`;
    const newTable: TableSchema = {
      name: tableName,
      columns: [
        { name: 'id', type: 'INTEGER', isPk: true },
        { name: 'campo1', type: 'VARCHAR(100)' },
        { name: 'campo2', type: 'VARCHAR(100)' },
      ],
      records: [],
    };
    setTables((prev) => ({
      ...prev,
      [tableName]: newTable,
    }));
    setActiveTableKey(tableName);
    setSavedStatus('unsaved');
    addNotification('LibreOffice Base', `Se creó la tabla: ${tableName}`, 'Base');
  };

  const handleRunSQL = () => {
    setQueryError(null);
    try {
      const q = sqlQuery.trim();
      const matchSelect = q.match(/SELECT\s+(\*|[\w,\s]+)\s+FROM\s+(\w+)(?:\s+WHERE\s+(.+))?/i);

      if (!matchSelect) {
        setQueryError('Sintaxis no reconocida. Usa formato: SELECT * FROM NombreTabla [WHERE campo > valor]');
        return;
      }

      const [, fields, tblName, whereClause] = matchSelect;
      const targetTable = Object.values(tables).find(
        (t) => t.name.toLowerCase() === tblName.toLowerCase()
      );

      if (!targetTable) {
        setQueryError(`Error: La tabla '${tblName}' no existe en esta base de datos.`);
        return;
      }

      let res = [...targetTable.records];

      if (whereClause) {
        const condMatch = whereClause.replace(';', '').trim().match(/(\w+)\s*(=|>|<|>=|<=)\s*(.+)/);
        if (condMatch) {
          const [, col, op, rawVal] = condMatch;
          const val = rawVal.replace(/['"]/g, '').trim();
          res = res.filter((row) => {
            const cellVal = row[col];
            if (op === '=') return String(cellVal).toLowerCase() === val.toLowerCase();
            if (op === '>') return Number(cellVal) > Number(val);
            if (op === '<') return Number(cellVal) < Number(val);
            if (op === '>=') return Number(cellVal) >= Number(val);
            if (op === '<=') return Number(cellVal) <= Number(val);
            return true;
          });
        }
      }

      setQueryResults(res);
      addNotification('LibreOffice Base', `Consulta SQL ejecutada: ${res.length} registros`, 'Base');
    } catch (e: any) {
      setQueryError(`Error al procesar la consulta SQL: ${e.message}`);
    }
  };

  const handleAddRecord = () => {
    if (!activeTable) {
      handleCreateNewTable();
      return;
    }
    const newRecord: Record<string, any> = {};
    activeTable.columns.forEach((col, idx) => {
      if (col.type === 'INTEGER') {
        newRecord[col.name] = (activeTable.records.length + 1) * 10;
      } else {
        newRecord[col.name] = `Nuevo registro ${idx + 1}`;
      }
    });

    setTables((prev) => ({
      ...prev,
      [activeTableKey]: {
        ...activeTable,
        records: [newRecord, ...activeTable.records],
      },
    }));
    setSavedStatus('unsaved');
  };

  const handleDeleteRecord = (recordIndex: number) => {
    if (!activeTable) return;
    setTables((prev) => ({
      ...prev,
      [activeTableKey]: {
        ...activeTable,
        records: activeTable.records.filter((_, idx) => idx !== recordIndex),
      },
    }));
    setSavedStatus('unsaved');
  };

  const handleExportCSV = () => {
    if (!activeTable) return;
    const cols = activeTable.columns.map((c) => c.name);
    const header = cols.join(',');
    const rows = activeTable.records.map((r) => cols.map((c) => `"${r[c] ?? ''}"`).join(','));
    const csvContent = [header, ...rows].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTable.name}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    addNotification('LibreOffice Base', `Exportado ${a.download}`, 'Base');
  };

  const filteredRecords = activeTable
    ? activeTable.records.filter((r) => {
        if (!searchTerm) return true;
        return Object.values(r).some((val) =>
          String(val).toLowerCase().includes(searchTerm.toLowerCase())
        );
      })
    : [];

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-sans select-none overflow-hidden text-xs">
      {/* Title Bar */}
      <div className="h-8 bg-slate-200/90 dark:bg-slate-950 border-b border-slate-300 dark:border-slate-800 px-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <LibreOfficeIcon app="base" size={18} />
          <input
            type="text"
            value={dbTitle}
            onChange={(e) => {
              setDbTitle(e.target.value);
              setSavedStatus('unsaved');
            }}
            className="font-semibold text-xs text-slate-800 dark:text-slate-200 bg-transparent border-b border-transparent hover:border-slate-400 focus:border-purple-500 outline-none px-1"
          />
          <span className="text-[10px] text-slate-400">- LibreOffice Base</span>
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
      <div className="bg-white dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 flex flex-wrap items-center justify-between shrink-0 shadow-xs">
        <div className="flex items-center gap-1.5">
          {/* View mode buttons */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => setViewMode('table')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-700 text-purple-600 dark:text-purple-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <TableIcon size={13} />
              <span>Vista de Tablas</span>
            </button>
            <button
              onClick={() => setViewMode('query')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                viewMode === 'query'
                  ? 'bg-white dark:bg-slate-700 text-purple-600 dark:text-purple-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <Code size={13} />
              <span>Consultas SQL</span>
            </button>
            <button
              onClick={() => setViewMode('design')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                viewMode === 'design'
                  ? 'bg-white dark:bg-slate-700 text-purple-600 dark:text-purple-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <Key size={13} />
              <span>Esquema & Claves</span>
            </button>
          </div>

          <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

          {viewMode === 'table' && (
            <>
              <button
                onClick={handleAddRecord}
                className="flex items-center gap-1 px-2 py-1 rounded bg-purple-600 hover:bg-purple-500 text-white font-medium shadow-xs"
              >
                <Plus size={13} />
                <span>Nuevo Registro</span>
              </button>

              <button
                onClick={handleExportCSV}
                title="Exportar tabla a CSV"
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
              >
                <Download size={14} />
              </button>
            </>
          )}

          <button
            onClick={() => {
              const content = JSON.stringify(tables);
              if (currentFileId) {
                FileSystemService.updateFile(currentFileId, {
                  name: dbTitle,
                  content,
                  updatedAt: new Date().toISOString(),
                });
              } else {
                const newFile = FileSystemService.createFile(
                  'folder_documents',
                  dbTitle.endsWith('.odb') ? dbTitle : `${dbTitle}.odb`,
                  content,
                  'odb'
                );
                setCurrentFileId(newFile.id);
              }
              setSavedStatus('saved');
              addNotification('LibreOffice Base', `Base de datos guardada: ${dbTitle}`, 'Base');
            }}
            title="Guardar base de datos (Ctrl+S)"
            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-purple-600 dark:text-purple-400 cursor-pointer"
          >
            <Save size={15} />
          </button>
        </div>

        {viewMode === 'table' && (
          <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <Search size={13} className="text-slate-400" />
            <input
              type="text"
              placeholder="Filtrar registros..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-transparent text-xs outline-none w-36 text-slate-800 dark:text-slate-200 placeholder:text-slate-400"
            />
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar: Tables List */}
        <div className="w-56 bg-white dark:bg-slate-850 border-r border-slate-200 dark:border-slate-800 flex flex-col shrink-0">
          <div className="p-3 border-b border-slate-100 dark:border-slate-800 font-semibold text-xs text-slate-700 dark:text-slate-300 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Database size={15} className="text-purple-600 dark:text-purple-400" />
              <span>Tablas ({Object.keys(tables).length})</span>
            </div>
            <button
              onClick={handleCreateNewTable}
              title="Crear nueva tabla"
              className="p-1 rounded hover:bg-purple-100 dark:hover:bg-purple-950/40 text-purple-600 dark:text-purple-400 cursor-pointer"
            >
              <Plus size={14} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {Object.keys(tables).length === 0 ? (
              <div className="text-center py-6 px-3 text-[11px] text-slate-400 space-y-2">
                <p>No hay tablas creadas.</p>
                <button
                  onClick={handleCreateNewTable}
                  className="px-2.5 py-1 rounded bg-purple-600/10 hover:bg-purple-600/20 text-purple-600 dark:text-purple-400 font-medium text-[10.5px] cursor-pointer"
                >
                  + Nueva Tabla
                </button>
              </div>
            ) : (
              Object.keys(tables).map((tKey) => (
                <button
                  key={tKey}
                  onClick={() => {
                    setActiveTableKey(tKey);
                    setViewMode('table');
                  }}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between transition-colors ${
                    activeTableKey === tKey && viewMode === 'table'
                      ? 'bg-purple-500/15 text-purple-700 dark:text-purple-300 font-semibold border border-purple-500/30'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <TableIcon size={14} className="text-purple-500 shrink-0" />
                    <span className="truncate">{tables[tKey].name}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {tables[tKey].records.length}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right Panel: View Mode Panels */}
        <div className="flex-1 flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-900">
          {viewMode === 'table' && (
            !activeTable ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                <div className="w-14 h-14 rounded-2xl bg-purple-100 dark:bg-purple-950/40 flex items-center justify-center text-purple-600 dark:text-purple-400 mb-3 shadow-xs">
                  <Database size={28} />
                </div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-1">
                  Base de datos nueva
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mb-4">
                  Esta base de datos se encuentra vacía. Crea tu primera tabla para comenzar a definir campos y cargar datos.
                </p>
                <button
                  onClick={handleCreateNewTable}
                  className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs shadow-xs transition-colors cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Crear primera tabla</span>
                </button>
              </div>
            ) : (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="p-3 bg-white dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-xs text-slate-900 dark:text-white">
                      Tabla: {activeTable.name}
                    </h3>
                    <span className="px-2 py-0.5 rounded text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700">
                      {filteredRecords.length} filas
                    </span>
                  </div>
                </div>

                {/* Data Table Grid */}
                <div className="flex-1 overflow-auto">
                  <table className="w-full border-collapse text-left text-xs bg-white dark:bg-slate-850">
                    <thead className="bg-slate-100 dark:bg-slate-800/80 sticky top-0 border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="py-2 px-3 font-semibold text-slate-600 dark:text-slate-400 w-12 text-center">
                          #
                        </th>
                        {activeTable.columns.map((col) => (
                          <th
                            key={col.name}
                            className="py-2 px-3 font-semibold text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-700 last:border-r-0"
                          >
                            <div className="flex items-center gap-1.5">
                              {col.isPk && <Key size={11} className="text-amber-500" />}
                              <span>{col.name}</span>
                              <span className="text-[9.5px] font-normal text-slate-400">
                                ({col.type})
                              </span>
                            </div>
                          </th>
                        ))}
                        <th className="py-2 px-3 w-10 text-center">Acción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredRecords.map((rec, rIdx) => (
                        <tr
                          key={rIdx}
                          className="hover:bg-purple-50/50 dark:hover:bg-purple-950/20 transition-colors"
                        >
                          <td className="py-2 px-3 text-center text-slate-400 font-mono text-[11px]">
                            {rIdx + 1}
                          </td>
                          {activeTable.columns.map((col) => (
                            <td
                              key={col.name}
                              className="py-2 px-3 text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800 last:border-r-0"
                            >
                              <input
                                type="text"
                                value={rec[col.name] ?? ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setTables((prev) => ({
                                    ...prev,
                                    [activeTableKey]: {
                                      ...activeTable,
                                      records: activeTable.records.map((r, i) =>
                                        i === rIdx ? { ...r, [col.name]: val } : r
                                      ),
                                    },
                                  }));
                                  setSavedStatus('unsaved');
                                }}
                                className="w-full bg-transparent border-0 outline-none text-xs focus:bg-white dark:focus:bg-slate-800 focus:ring-1 focus:ring-purple-500 rounded px-1"
                              />
                            </td>
                          ))}
                          <td className="py-2 px-3 text-center">
                            <button
                              onClick={() => handleDeleteRecord(rIdx)}
                              className="text-slate-400 hover:text-rose-500 p-1 rounded transition-colors"
                              title="Eliminar registro"
                            >
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          )}

          {viewMode === 'query' && (
            <div className="flex-1 flex flex-col p-4 space-y-3 overflow-hidden">
              <div>
                <h3 className="font-bold text-xs text-slate-900 dark:text-white">
                  Consola de Consultas SQL
                </h3>
                <p className="text-[11px] text-slate-500">
                  Ejecuta comandos SQL en memoria para filtrar, agrupar o auditar datos.
                </p>
              </div>

              {/* SQL Input Area */}
              <div className="flex flex-col rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-850 overflow-hidden shadow-xs">
                <textarea
                  rows={4}
                  value={sqlQuery}
                  onChange={(e) => setSqlQuery(e.target.value)}
                  className="w-full p-3 bg-transparent text-slate-900 dark:text-slate-100 font-mono text-xs outline-none resize-none"
                  placeholder="SELECT * FROM Dependencias_Estatales WHERE personal_activo > 50;"
                />
                <div className="bg-slate-100 dark:bg-slate-800 px-3 py-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400 font-mono">
                    Dialecto: SQL ODF / HSQLDB Compatible
                  </span>
                  <button
                    onClick={handleRunSQL}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs shadow-xs transition-colors"
                  >
                    <Play size={13} />
                    <span>Ejecutar Consulta</span>
                  </button>
                </div>
              </div>

              {queryError && (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs">
                  {queryError}
                </div>
              )}

              {/* Query Results */}
              {queryResults && (
                <div className="flex-1 flex flex-col border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-850">
                  <div className="p-2.5 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 font-semibold text-xs flex justify-between">
                    <span>Resultados: {queryResults.length} fila(s)</span>
                  </div>
                  <div className="flex-1 overflow-auto">
                    {queryResults.length === 0 ? (
                      <div className="p-6 text-center text-slate-400 text-xs">
                        La consulta no arrojó ningún registro.
                      </div>
                    ) : (
                      <table className="w-full border-collapse text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                          <tr>
                            {Object.keys(queryResults[0]).map((col) => (
                              <th
                                key={col}
                                className="py-1.5 px-3 font-semibold text-left text-slate-700 dark:text-slate-300"
                              >
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {queryResults.map((row, idx) => (
                            <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                              {Object.values(row).map((val: any, cIdx) => (
                                <td key={cIdx} className="py-2 px-3 text-slate-800 dark:text-slate-200">
                                  {String(val)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {viewMode === 'design' && (
            !activeTable ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                <p className="text-xs text-slate-400 mb-3">No hay tablas seleccionadas para ver el esquema.</p>
                <button
                  onClick={handleCreateNewTable}
                  className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs"
                >
                  Crear Tabla
                </button>
              </div>
            ) : (
              <div className="flex-1 p-5 overflow-auto space-y-4">
                <div>
                  <h3 className="font-bold text-xs text-slate-900 dark:text-white">
                    Diseño de Esquema & Tipos de Datos
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Definición de claves primarias y campos de la tabla '{activeTable.name}'.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-850">
                  <table className="w-full border-collapse text-xs">
                    <thead className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="py-2 px-4 text-left font-semibold">Campo</th>
                        <th className="py-2 px-4 text-left font-semibold">Tipo de Dato</th>
                        <th className="py-2 px-4 text-center font-semibold">Clave Primaria</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {activeTable.columns.map((col) => (
                        <tr key={col.name}>
                        <td className="py-2.5 px-4 font-mono font-medium text-slate-800 dark:text-slate-200">
                          {col.name}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-purple-600 dark:text-purple-400">
                          {col.type}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          {col.isPk ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                              <Key size={10} /> PRIMARY KEY
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            )
          )}
        </div>
      </div>

      {/* Status Bar */}
      <div className="h-6 bg-slate-200 dark:bg-slate-950 border-t border-slate-300 dark:border-slate-800 px-4 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
        <div className="flex items-center gap-4">
          <span>{Object.keys(tables).length} tablas activas</span>
          <span>Motor relacional: HSQLDB / ODF Embedded</span>
        </div>
        <div>
          <span>Codificación: UTF-8</span>
        </div>
      </div>
    </div>
  );
};
