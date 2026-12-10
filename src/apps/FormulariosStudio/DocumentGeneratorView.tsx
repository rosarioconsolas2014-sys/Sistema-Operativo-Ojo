import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  PenTool,
  Plus,
  Printer,
  Save,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  DocumentTemplate,
  FormField,
  FormRecord,
  GeneratedDocument,
  ReusableList,
} from './formulariosTypes';
import {
  computeRecordValues,
  exportGeneratedDocAsDocx,
  exportGeneratedDocAsHtml,
  exportGeneratedDocAsPdf,
  exportGeneratedDocAsTxt,
  formatCorrelative,
  isFieldVisible,
  parseBatchRecordsText,
  printGeneratedDocA4,
  validateRecord,
} from './formulariosEngine';
import { A4PreviewRenderer } from './A4PreviewRenderer';
import { SignaturePadModal } from './SignaturePadModal';

interface DocumentGeneratorViewProps {
  template: DocumentTemplate;
  records: FormRecord[];
  activeRecordIndex: number;
  docTitle: string;
  folder: string;
  reusableLists: ReusableList[];
  onChangeDocTitle: (title: string) => void;
  onChangeFolder: (folder: string) => void;
  onChangeRecords: (records: FormRecord[], nextIndex: number) => void;
  onSaveDocument: (doc: GeneratedDocument) => void;
  onSaveBatchDocuments: (docs: GeneratedDocument[]) => void;
}

export const DocumentGeneratorView: React.FC<DocumentGeneratorViewProps> = ({
  template,
  records,
  activeRecordIndex,
  docTitle,
  folder,
  reusableLists,
  onChangeDocTitle,
  onChangeFolder,
  onChangeRecords,
  onSaveDocument,
  onSaveBatchDocuments,
}) => {
  const [zoom, setZoom] = useState(0.75);
  const [showErrors, setShowErrors] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [signatureFieldKey, setSignatureFieldKey] = useState<string | null>(null);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchRawText, setBatchRawText] = useState('');

  const safeIndex = Math.min(Math.max(0, activeRecordIndex), Math.max(0, records.length - 1));
  const currentRecord = records[safeIndex] || { id: 'rec_0', values: {} };
  const correlativeNumber = formatCorrelative(
    template.correlativePrefix,
    template.correlativeNext + safeIndex,
  );

  const computedValues = useMemo(
    () => computeRecordValues(template, currentRecord.values, correlativeNumber),
    [template, currentRecord.values, correlativeNumber],
  );

  const validation = useMemo(
    () => validateRecord(template, computedValues),
    [template, computedValues],
  );

  const buildGeneratedDoc = (recIdx = safeIndex): GeneratedDocument => {
    const rec = records[recIdx] || currentRecord;
    const corr = formatCorrelative(template.correlativePrefix, template.correlativeNext + recIdx);
    const vals = computeRecordValues(template, rec.values, corr);
    const now = new Date().toISOString();
    const baseTitle = docTitle.trim() || `${template.name} ${corr}`;
    return {
      id: `doc_${Date.now()}_${recIdx}_${Math.random().toString(36).slice(2, 6)}`,
      title: records.length > 1 ? `${baseTitle} (${recIdx + 1})` : baseTitle,
      templateId: template.id,
      templateName: template.name,
      category: template.category,
      folder: folder.trim() || template.folder || 'General',
      correlativeNumber: corr,
      createdAt: now,
      updatedAt: now,
      values: vals,
      pageConfig: template.pageConfig,
      blocks: template.blocks,
    };
  };

  const activeDoc = buildGeneratedDoc(safeIndex);

  const notify = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3500);
  };

  const updateFieldValue = (variableKey: string, val: unknown) => {
    const updated = records.map((r, i) =>
      i === safeIndex ? { ...r, values: { ...r.values, [variableKey]: val } } : r,
    );
    onChangeRecords(updated, safeIndex);
  };

  const handlePhotoUpload = (variableKey: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateFieldValue(variableKey, reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const resolveFieldOptions = (field: FormField): string[] => {
    if (field.reusableListId) {
      const list = reusableLists.find((l) => l.id === field.reusableListId);
      if (list) return list.items;
    }
    return field.options || [];
  };

  // Multi-record actions
  const handleAddRecord = () => {
    const nextRec: FormRecord = {
      id: `rec_${Date.now()}`,
      values: { ...currentRecord.values },
    };
    // Clear personal identifiers while keeping defaults helpful
    const cleared: Record<string, unknown> = {};
    for (const f of template.fields) {
      if (f.type === 'table') {
        cleared[f.variableKey] = [Array.from({ length: Math.max(1, f.columns?.length || 3) }, () => '')];
      } else if (f.type === 'checkbox') {
        cleared[f.variableKey] = [];
      } else {
        cleared[f.variableKey] = f.defaultValue ?? '';
      }
    }
    nextRec.values = cleared;
    const next = [...records, nextRec];
    onChangeRecords(next, next.length - 1);
  };

  const handleDuplicateRecord = () => {
    const dup: FormRecord = {
      id: `rec_${Date.now()}`,
      values: JSON.parse(JSON.stringify(currentRecord.values)),
    };
    const next = [...records];
    next.splice(safeIndex + 1, 0, dup);
    onChangeRecords(next, safeIndex + 1);
  };

  const handleDeleteRecord = () => {
    if (records.length <= 1) return;
    const next = records.filter((_, i) => i !== safeIndex);
    onChangeRecords(next, Math.max(0, safeIndex - 1));
  };

  const handleSaveCurrent = () => {
    setShowErrors(true);
    if (!validation.valid) {
      notify(`Revisá ${validation.summary.length} campo(s) pendiente(s) antes de guardar.`);
      return;
    }
    onSaveDocument(activeDoc);
    notify(`Documento "${activeDoc.title}" guardado en el historial.`);
  };

  const handleGenerateBatch = () => {
    const docs = records.map((_, idx) => buildGeneratedDoc(idx));
    onSaveBatchDocuments(docs);
    notify(`Se generaron y guardaron ${docs.length} documento(s) en el historial.`);
  };

  const handleImportBatchText = () => {
    const parsed = parseBatchRecordsText(batchRawText, template);
    if (parsed.length === 0) {
      notify('No se detectaron filas válidas (usá CSV con encabezados o JSON).');
      return;
    }
    onChangeRecords(parsed, 0);
    setBatchModalOpen(false);
    setBatchRawText('');
    notify(`Se cargaron ${parsed.length} registro(s) para generación múltiple.`);
  };

  const handleExportPdf = () => {
    setShowErrors(true);
    exportGeneratedDocAsPdf(activeDoc, template.fields);
    notify('PDF A4 exportado correctamente.');
  };

  const handleExportDocx = async () => {
    setShowErrors(true);
    await exportGeneratedDocAsDocx(activeDoc, template.fields);
    notify('Documento Word (.docx) exportado correctamente.');
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
      {/* Top Action Ribbon */}
      <div className="flex items-center justify-between gap-2 px-4 py-2 bg-white border-b border-slate-200 flex-wrap">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <input
            type="text"
            value={docTitle}
            onChange={(e) => onChangeDocTitle(e.target.value)}
            placeholder={`${template.name} ${correlativeNumber}`}
            className="fstudio-input text-xs font-semibold w-56"
            aria-label="Título del documento"
          />
          <input
            type="text"
            value={folder}
            onChange={(e) => onChangeFolder(e.target.value)}
            placeholder="Carpeta"
            className="fstudio-input text-xs w-36"
            aria-label="Carpeta de archivo"
          />
          <span className="text-xs font-mono px-2 py-1 rounded bg-slate-100 text-slate-700 border border-slate-200">
            {correlativeNumber}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button type="button" onClick={handleSaveCurrent} className="fstudio-btn fstudio-btn-primary">
            <Save size={14} />
            Guardar
          </button>
          {records.length > 1 && (
            <button type="button" onClick={handleGenerateBatch} className="fstudio-btn fstudio-btn-soft">
              <Layers size={14} />
              Generar lote ({records.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => printGeneratedDocA4(activeDoc, template.fields)}
            className="fstudio-btn"
          >
            <Printer size={14} />
            Imprimir A4
          </button>
          <button type="button" onClick={handleExportPdf} className="fstudio-btn">
            <Download size={14} />
            PDF
          </button>
          <button type="button" onClick={handleExportDocx} className="fstudio-btn">
            <FileText size={14} />
            DOCX
          </button>
          <button
            type="button"
            onClick={() => exportGeneratedDocAsHtml(activeDoc, template.fields)}
            className="fstudio-btn"
          >
            HTML
          </button>
          <button
            type="button"
            onClick={() => exportGeneratedDocAsTxt(activeDoc, template.fields)}
            className="fstudio-btn"
          >
            TXT
          </button>
        </div>
      </div>

      {/* Multi-record bar & status feedback */}
      <div className="flex items-center justify-between gap-2 px-4 py-1.5 bg-slate-50 border-b border-slate-200 text-xs flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-semibold text-slate-600 mr-1">Registros ({records.length}):</span>
          {records.map((r, idx) => (
            <button
              key={r.id}
              type="button"
              onClick={() => onChangeRecords(records, idx)}
              className={`px-2 py-0.5 rounded border text-[11px] font-medium ${
                idx === safeIndex
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
              }`}
            >
              #{idx + 1}
            </button>
          ))}
          <button type="button" onClick={handleAddRecord} className="fstudio-btn h-6 px-2 text-[11px]">
            <Plus size={12} /> Nuevo
          </button>
          <button type="button" onClick={handleDuplicateRecord} className="fstudio-btn h-6 px-2 text-[11px]">
            <Copy size={12} /> Duplicar
          </button>
          {records.length > 1 && (
            <button
              type="button"
              onClick={handleDeleteRecord}
              className="fstudio-btn h-6 px-2 text-[11px] text-rose-600"
            >
              <Trash2 size={12} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setBatchModalOpen(true)}
            className="fstudio-btn h-6 px-2 text-[11px]"
          >
            <FileSpreadsheet size={12} /> Importar CSV / JSON
          </button>
        </div>

        {statusMessage && (
          <div className="flex items-center gap-1.5 text-emerald-700 font-medium">
            <CheckCircle2 size={14} />
            <span>{statusMessage}</span>
          </div>
        )}
      </div>

      {/* Split Workspace: Left Form + Right Live A4 Preview */}
      <div className="flex-1 min-h-0 grid grid-cols-12 overflow-hidden">
        {/* Left: Form Inputs */}
        <div className="col-span-5 fstudio-pane border-r border-slate-200">
          <div className="fstudio-pane-scroll space-y-3">
            {showErrors && !validation.valid && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertCircle size={14} />
                  Validación de campos ({validation.summary.length})
                </div>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                  {validation.summary.slice(0, 5).map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-12 gap-3">
              {template.fields.map((field) => {
                if (!isFieldVisible(field, computedValues)) return null;

                const colClass =
                  field.width === 'full'
                    ? 'col-span-12'
                    : field.width === 'third'
                      ? 'col-span-4'
                      : 'col-span-6';
                const errMsg = showErrors ? validation.errors[field.variableKey] : undefined;

                if (field.type === 'divider') {
                  return <hr key={field.id} className="col-span-12 border-slate-200 my-1" />;
                }

                if (field.type === 'heading') {
                  return (
                    <div key={field.id} className="col-span-12 pt-2 border-b border-slate-200 pb-1">
                      <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                        {field.label}
                      </h4>
                    </div>
                  );
                }

                if (field.type === 'info') {
                  return (
                    <div
                      key={field.id}
                      className="col-span-12 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[11.5px] text-amber-900"
                    >
                      <strong>{field.label}:</strong> {field.defaultValue}
                    </div>
                  );
                }

                const val = computedValues[field.variableKey];

                return (
                  <div key={field.id} className={colClass}>
                    <label className="block text-[11.5px] font-semibold text-slate-700 mb-1">
                      {field.label}
                      {field.required && <span className="text-rose-500 ml-1">*</span>}
                    </label>

                    {field.type === 'long_text' && (
                      <textarea
                        rows={3}
                        className="fstudio-textarea"
                        placeholder={field.placeholder || ''}
                        value={String(val ?? '')}
                        onChange={(e) => updateFieldValue(field.variableKey, e.target.value)}
                      />
                    )}

                    {(field.type === 'short_text' ||
                      field.type === 'dni' ||
                      field.type === 'address' ||
                      field.type === 'phone' ||
                      field.type === 'email' ||
                      field.type === 'number' ||
                      field.type === 'date' ||
                      field.type === 'time') && (
                      <input
                        type={
                          field.type === 'date'
                            ? 'date'
                            : field.type === 'time'
                              ? 'time'
                              : field.type === 'number'
                                ? 'number'
                                : field.type === 'email'
                                  ? 'email'
                                  : 'text'
                        }
                        className="fstudio-input"
                        placeholder={field.placeholder || ''}
                        value={String(val ?? '')}
                        onChange={(e) => updateFieldValue(field.variableKey, e.target.value)}
                      />
                    )}

                    {field.type === 'calculated' && (
                      <input
                        type="text"
                        readOnly
                        className="fstudio-input bg-slate-100 font-semibold text-blue-700"
                        value={String(val ?? '0')}
                      />
                    )}

                    {field.type === 'select' && (
                      <select
                        className="fstudio-select"
                        value={String(val ?? '')}
                        onChange={(e) => updateFieldValue(field.variableKey, e.target.value)}
                      >
                        <option value="">Seleccionar...</option>
                        {resolveFieldOptions(field).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    )}

                    {field.type === 'radio' && (
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        {resolveFieldOptions(field).map((opt) => (
                          <label
                            key={opt}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 text-xs cursor-pointer"
                          >
                            <input
                              type="radio"
                              name={`rad_${field.id}_${safeIndex}`}
                              checked={String(val ?? '') === opt}
                              onChange={() => updateFieldValue(field.variableKey, opt)}
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>
                    )}

                    {field.type === 'checkbox' && (
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        {resolveFieldOptions(field).map((opt) => {
                          const arr = Array.isArray(val) ? (val as string[]) : [];
                          const checked = arr.includes(opt);
                          return (
                            <label
                              key={opt}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 text-xs cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  const next = checked
                                    ? arr.filter((x) => x !== opt)
                                    : [...arr, opt];
                                  updateFieldValue(field.variableKey, next);
                                }}
                              />
                              <span>{opt}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}

                    {field.type === 'signature' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSignatureFieldKey(field.variableKey)}
                          className="fstudio-btn fstudio-btn-soft"
                        >
                          <PenTool size={13} />
                          {val ? 'Editar firma' : 'Firmar aquí'}
                        </button>
                        {Boolean(val) && (
                          <>
                            <img
                              src={String(val)}
                              alt="Vista firma"
                              className="h-8 border border-slate-200 rounded bg-white px-1"
                            />
                            <button
                              type="button"
                              onClick={() => updateFieldValue(field.variableKey, '')}
                              className="fstudio-btn px-2 text-rose-600"
                              title="Borrar firma"
                            >
                              <Trash2 size={12} />
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {field.type === 'photo' && (
                      <div className="flex items-center gap-2">
                        <label className="fstudio-btn cursor-pointer">
                          <Upload size={13} />
                          {val ? 'Cambiar foto' : 'Subir imagen'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handlePhotoUpload(field.variableKey, e)}
                          />
                        </label>
                        {Boolean(val) && (
                          <img
                            src={String(val)}
                            alt="Foto cargada"
                            className="h-10 w-10 object-cover rounded border border-slate-200"
                          />
                        )}
                      </div>
                    )}

                    {field.type === 'table' && (
                      <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
                        <div className="overflow-x-auto">
                          <table className="w-full text-[11.5px] border-collapse">
                            <thead>
                              <tr className="bg-slate-100">
                                {(field.columns || ['Columna 1', 'Columna 2']).map((col, cIdx) => (
                                  <th key={cIdx} className="border-b border-r border-slate-200 px-2 py-1 text-left font-semibold">
                                    {col}
                                  </th>
                                ))}
                                <th className="border-b border-slate-200 w-8" />
                              </tr>
                            </thead>
                            <tbody>
                              {(Array.isArray(val) ? (val as string[][]) : [[]]).map((row, rIdx) => (
                                <tr key={rIdx}>
                                  {(field.columns || ['Columna 1', 'Columna 2']).map((_, cIdx) => (
                                    <td key={cIdx} className="border-b border-r border-slate-200 p-0.5">
                                      <input
                                        type="text"
                                        className="w-full px-1.5 py-1 text-[11.5px] outline-none focus:bg-blue-50/40"
                                        value={row[cIdx] ?? ''}
                                        onChange={(e) => {
                                          const rowsCopy = (Array.isArray(val) ? (val as string[][]) : []).map((r) => [...r]);
                                          if (!rowsCopy[rIdx]) rowsCopy[rIdx] = [];
                                          rowsCopy[rIdx][cIdx] = e.target.value;
                                          updateFieldValue(field.variableKey, rowsCopy);
                                        }}
                                      />
                                    </td>
                                  ))}
                                  <td className="border-b border-slate-200 text-center">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const rowsCopy = (Array.isArray(val) ? (val as string[][]) : []).filter(
                                          (_, i) => i !== rIdx,
                                        );
                                        updateFieldValue(
                                          field.variableKey,
                                          rowsCopy.length > 0
                                            ? rowsCopy
                                            : [Array.from({ length: field.columns?.length || 2 }, () => '')],
                                        );
                                      }}
                                      className="p-1 text-rose-500 hover:text-rose-700"
                                      title="Quitar fila"
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <div className="px-2 py-1.5 bg-slate-50 border-t border-slate-200 flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              const rowsCopy = Array.isArray(val) ? [...(val as string[][])] : [];
                              rowsCopy.push(Array.from({ length: field.columns?.length || 2 }, () => ''));
                              updateFieldValue(field.variableKey, rowsCopy);
                            }}
                            className="fstudio-btn h-6 px-2 text-[11px]"
                          >
                            <Plus size={12} /> Agregar fila
                          </button>
                        </div>
                      </div>
                    )}

                    {errMsg && <div className="text-[11px] text-rose-600 mt-1">{errMsg}</div>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Live Multi-page A4 Preview */}
        <div className="col-span-7 fstudio-pane">
          <div className="px-3 py-2 border-b border-slate-200 bg-white flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">
              Vista previa en tiempo real (A4 {template.pageConfig.orientation === 'portrait' ? 'Vertical' : 'Horizontal'})
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.45, Math.round((z - 0.1) * 100) / 100))}
                className="fstudio-btn h-7 px-2"
              >
                <ZoomOut size={13} />
              </button>
              <span className="w-12 text-center font-mono text-[11px]">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.3, Math.round((z + 0.1) * 100) / 100))}
                className="fstudio-btn h-7 px-2"
              >
                <ZoomIn size={13} />
              </button>
            </div>
          </div>

          <A4PreviewRenderer
            blocks={template.blocks}
            pageConfig={template.pageConfig}
            values={computedValues}
            fields={template.fields}
            correlativeNumber={correlativeNumber}
            zoom={zoom}
          />
        </div>
      </div>

      {/* Signature Modal */}
      <SignaturePadModal
        isOpen={Boolean(signatureFieldKey)}
        title={
          template.fields.find((f) => f.variableKey === signatureFieldKey)?.label || 'Firma'
        }
        initialValue={signatureFieldKey ? String(currentRecord.values[signatureFieldKey] || '') : ''}
        onSave={(dataUrl) => {
          if (signatureFieldKey) updateFieldValue(signatureFieldKey, dataUrl);
        }}
        onClose={() => setSignatureFieldKey(null)}
      />

      {/* Batch Import Modal */}
      {batchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Importar múltiples registros (CSV o JSON)
              </h3>
              <button type="button" onClick={() => setBatchModalOpen(false)} className="fstudio-btn h-7 px-2">
                Cerrar
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Pegá filas CSV/TSV con encabezados iguales a las claves del formulario (ej:{' '}
              <span className="font-mono">NOMBRE,APELLIDO,DNI,DOMICILIO</span>) o un arreglo JSON.
            </p>
            <textarea
              rows={8}
              className="fstudio-textarea font-mono text-xs"
              placeholder={'NOMBRE,APELLIDO,DNI\nJuan,Pérez,32456789\nMaría,Gómez,35123456'}
              value={batchRawText}
              onChange={(e) => setBatchRawText(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setBatchModalOpen(false)} className="fstudio-btn">
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleImportBatchText}
                className="fstudio-btn fstudio-btn-primary"
              >
                Cargar registros
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
