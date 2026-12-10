import React, { useMemo, useState } from 'react';
import {
  AlignLeft,
  ArrowDown,
  ArrowUp,
  Calculator,
  Calendar,
  CheckSquare,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  FilePlus2,
  Hash,
  Heading1,
  Heading2,
  Image as ImageIcon,
  Info,
  List,
  Mail,
  MapPin,
  Minus,
  PenTool,
  Phone,
  Plus,
  Radio,
  Save,
  Scissors,
  Sparkles,
  Table as TableIcon,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import {
  DocumentBlock,
  DocumentBlockType,
  DocumentTemplate,
  FieldType,
  FormField,
  PageConfig,
  ReusableList,
} from './formulariosTypes';
import { A4PreviewRenderer } from './A4PreviewRenderer';
import { computeRecordValues, createRecordFromTemplate, formatCorrelative } from './formulariosEngine';

interface FormDesignerViewProps {
  template: DocumentTemplate;
  mode: 'fields' | 'layout';
  reusableLists: ReusableList[];
  onChangeMode: (mode: 'fields' | 'layout') => void;
  onUpdateTemplate: (updated: DocumentTemplate) => void;
  onSaveTemplate: (asCopy?: boolean) => void;
  onGoToGenerator: () => void;
}

const PALETTE_ITEMS: Array<{
  type: FieldType;
  label: string;
  group: string;
  icon: React.ReactNode;
}> = [
  { type: 'short_text', label: 'Texto corto', group: 'Básicos', icon: <Type size={14} /> },
  { type: 'long_text', label: 'Texto largo', group: 'Básicos', icon: <AlignLeft size={14} /> },
  { type: 'number', label: 'Número', group: 'Básicos', icon: <Hash size={14} /> },
  { type: 'date', label: 'Fecha', group: 'Fecha y contacto', icon: <Calendar size={14} /> },
  { type: 'time', label: 'Hora', group: 'Fecha y contacto', icon: <Clock size={14} /> },
  { type: 'dni', label: 'DNI', group: 'Fecha y contacto', icon: <CreditCard size={14} /> },
  { type: 'address', label: 'Domicilio', group: 'Fecha y contacto', icon: <MapPin size={14} /> },
  { type: 'phone', label: 'Teléfono', group: 'Fecha y contacto', icon: <Phone size={14} /> },
  { type: 'email', label: 'Email', group: 'Fecha y contacto', icon: <Mail size={14} /> },
  { type: 'select', label: 'Lista desplegable', group: 'Selección', icon: <List size={14} /> },
  { type: 'checkbox', label: 'Casillas verificación', group: 'Selección', icon: <CheckSquare size={14} /> },
  { type: 'radio', label: 'Opción única', group: 'Selección', icon: <Radio size={14} /> },
  { type: 'signature', label: 'Firma manuscrita', group: 'Avanzados', icon: <PenTool size={14} /> },
  { type: 'photo', label: 'Imagen / Fotografía', group: 'Avanzados', icon: <ImageIcon size={14} /> },
  { type: 'table', label: 'Tabla dinámica', group: 'Avanzados', icon: <TableIcon size={14} /> },
  { type: 'calculated', label: 'Campo calculado', group: 'Avanzados', icon: <Calculator size={14} /> },
  { type: 'heading', label: 'Título / Sección', group: 'Estructura', icon: <Heading1 size={14} /> },
  { type: 'info', label: 'Texto informativo', group: 'Estructura', icon: <Info size={14} /> },
  { type: 'divider', label: 'Separador visual', group: 'Estructura', icon: <Minus size={14} /> },
];

const BLOCK_PALETTE: Array<{
  type: DocumentBlockType;
  label: string;
  icon: React.ReactNode;
}> = [
  { type: 'header_banner', label: 'Encabezado c/ logo', icon: <Sparkles size={14} /> },
  { type: 'title', label: 'Título principal', icon: <Heading1 size={14} /> },
  { type: 'subtitle', label: 'Subtítulo', icon: <Heading2 size={14} /> },
  { type: 'paragraph', label: 'Párrafo de texto', icon: <AlignLeft size={14} /> },
  { type: 'table', label: 'Tabla vinculada', icon: <TableIcon size={14} /> },
  { type: 'signature_block', label: 'Bloque de firma', icon: <PenTool size={14} /> },
  { type: 'photo_block', label: 'Bloque de foto', icon: <ImageIcon size={14} /> },
  { type: 'divider', label: 'Línea divisoria', icon: <Minus size={14} /> },
  { type: 'page_break', label: 'Salto de página', icon: <Scissors size={14} /> },
];

function createDefaultField(type: FieldType, existingCount: number): FormField {
  const palette = PALETTE_ITEMS.find((p) => p.type === type);
  const idx = existingCount + 1;
  const key = `${type.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_${idx}`;
  return {
    id: `fld_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type,
    label: palette?.label || 'Nuevo campo',
    variableKey: key,
    width: type === 'long_text' || type === 'table' || type === 'divider' || type === 'heading' || type === 'info' ? 'full' : 'half',
    required: false,
    options: type === 'select' || type === 'checkbox' || type === 'radio' ? ['Opción 1', 'Opción 2'] : undefined,
    columns: type === 'table' ? ['Columna 1', 'Columna 2', 'Importe'] : undefined,
    formula: type === 'calculated' ? 'CONTAR(TABLA)' : undefined,
  };
}

function createDefaultBlock(type: DocumentBlockType): DocumentBlock {
  const id = `blk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  switch (type) {
    case 'header_banner':
      return { id, type, content: 'ENCABEZADO N° {{NRO_CORRELATIVO}}', subtitle: 'Fecha: {{FECHA}} · Hora: {{HORA}}' };
    case 'title':
      return { id, type, content: 'TÍTULO DEL DOCUMENTO', align: 'center' };
    case 'subtitle':
      return { id, type, content: 'Subtítulo de sección', align: 'left' };
    case 'paragraph':
      return { id, type, content: 'Texto del documento con variables como {{NOMBRE}} {{APELLIDO}} (DNI {{DNI}}).', align: 'justify' };
    case 'table':
      return { id, type, content: 'Detalle en tabla', tableVariableKey: '' };
    case 'signature_block':
      return { id, type, content: '{{NOMBRE}} {{APELLIDO}}', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma y aclaración' };
    case 'photo_block':
      return { id, type, content: 'Fotografía adjunta', photoVariableKey: 'FOTO', photoCaption: 'Registro visual' };
    case 'divider':
      return { id, type, content: '' };
    case 'page_break':
      return { id, type, content: 'Salto de página' };
  }
}

export const FormDesignerView: React.FC<FormDesignerViewProps> = ({
  template,
  mode,
  reusableLists,
  onChangeMode,
  onUpdateTemplate,
  onSaveTemplate,
  onGoToGenerator,
}) => {
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(
    template.fields[0]?.id || null,
  );
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(
    template.blocks[0]?.id || null,
  );
  const [dragFieldIdx, setDragFieldIdx] = useState<number | null>(null);
  const [dragPaletteType, setDragPaletteType] = useState<FieldType | null>(null);
  const [dragBlockIdx, setDragBlockIdx] = useState<number | null>(null);

  const selectedField = useMemo(
    () => template.fields.find((f) => f.id === selectedFieldId) || null,
    [template.fields, selectedFieldId],
  );

  const selectedBlock = useMemo(
    () => template.blocks.find((b) => b.id === selectedBlockId) || null,
    [template.blocks, selectedBlockId],
  );

  const previewContextValues = useMemo(() => {
    const rec = createRecordFromTemplate(template);
    return computeRecordValues(
      template,
      rec.values,
      formatCorrelative(template.correlativePrefix, template.correlativeNext),
    );
  }, [template]);

  const addField = (type: FieldType, insertAtIndex?: number) => {
    const nf = createDefaultField(type, template.fields.length);
    const nextFields = [...template.fields];
    if (insertAtIndex !== undefined && insertAtIndex >= 0 && insertAtIndex <= nextFields.length) {
      nextFields.splice(insertAtIndex, 0, nf);
    } else {
      nextFields.push(nf);
    }
    onUpdateTemplate({
      ...template,
      fields: nextFields,
      updatedAt: new Date().toISOString(),
    });
    setSelectedFieldId(nf.id);
  };

  const updateField = (id: string, patch: Partial<FormField>) => {
    onUpdateTemplate({
      ...template,
      fields: template.fields.map((f) => (f.id === id ? { ...f, ...patch } : f)),
      updatedAt: new Date().toISOString(),
    });
  };

  const moveField = (idx: number, delta: number) => {
    const target = idx + delta;
    if (target < 0 || target >= template.fields.length) return;
    const copy = [...template.fields];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onUpdateTemplate({ ...template, fields: copy, updatedAt: new Date().toISOString() });
  };

  const reorderField = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    const copy = [...template.fields];
    const [item] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, item);
    onUpdateTemplate({ ...template, fields: copy, updatedAt: new Date().toISOString() });
  };

  const duplicateField = (idx: number) => {
    const src = template.fields[idx];
    if (!src) return;
    const dup: FormField = {
      ...src,
      id: `fld_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label: `${src.label} (copia)`,
      variableKey: `${src.variableKey}_2`,
    };
    const copy = [...template.fields];
    copy.splice(idx + 1, 0, dup);
    onUpdateTemplate({ ...template, fields: copy, updatedAt: new Date().toISOString() });
    setSelectedFieldId(dup.id);
  };

  const deleteField = (id: string) => {
    const copy = template.fields.filter((f) => f.id !== id);
    onUpdateTemplate({ ...template, fields: copy, updatedAt: new Date().toISOString() });
    if (selectedFieldId === id) setSelectedFieldId(copy[0]?.id || null);
  };

  // Layout block handlers
  const addBlock = (type: DocumentBlockType) => {
    const nb = createDefaultBlock(type);
    onUpdateTemplate({
      ...template,
      blocks: [...template.blocks, nb],
      updatedAt: new Date().toISOString(),
    });
    setSelectedBlockId(nb.id);
  };

  const updateBlock = (id: string, patch: Partial<DocumentBlock>) => {
    onUpdateTemplate({
      ...template,
      blocks: template.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)),
      updatedAt: new Date().toISOString(),
    });
  };

  const moveBlock = (idx: number, delta: number) => {
    const target = idx + delta;
    if (target < 0 || target >= template.blocks.length) return;
    const copy = [...template.blocks];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onUpdateTemplate({ ...template, blocks: copy, updatedAt: new Date().toISOString() });
  };

  const reorderBlock = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    const copy = [...template.blocks];
    const [item] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, item);
    onUpdateTemplate({ ...template, blocks: copy, updatedAt: new Date().toISOString() });
  };

  const deleteBlock = (id: string) => {
    const copy = template.blocks.filter((b) => b.id !== id);
    onUpdateTemplate({ ...template, blocks: copy, updatedAt: new Date().toISOString() });
    if (selectedBlockId === id) setSelectedBlockId(copy[0]?.id || null);
  };

  const updatePageConfig = (patch: Partial<PageConfig>) => {
    onUpdateTemplate({
      ...template,
      pageConfig: { ...template.pageConfig, ...patch },
      updatedAt: new Date().toISOString(),
    });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updatePageConfig({ logoDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const availableVarChips = [
    ...template.fields
      .filter((f) => f.type !== 'divider' && f.type !== 'heading' && f.type !== 'info')
      .map((f) => f.variableKey),
    'NRO_CORRELATIVO',
    'FECHA_ACTUAL',
    'HORA_ACTUAL',
  ];

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
      {/* Sub-header toolbar */}
      <div className="flex items-center justify-between gap-3 px-4 py-2 bg-white border-b border-slate-200 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <input
            type="text"
            value={template.name}
            onChange={(e) =>
              onUpdateTemplate({ ...template, name: e.target.value, updatedAt: new Date().toISOString() })
            }
            className="fstudio-input font-semibold text-sm w-60"
            aria-label="Nombre de la plantilla"
          />
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
            <button
              type="button"
              onClick={() => onChangeMode('fields')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition ${
                mode === 'fields' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              1. Campos del Formulario ({template.fields.length})
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('layout')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition ${
                mode === 'layout' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              2. Plantilla A4 ({template.blocks.length} bloques)
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => onSaveTemplate(false)} className="fstudio-btn">
            <Save size={14} />
            Guardar cambios
          </button>
          <button type="button" onClick={() => onSaveTemplate(true)} className="fstudio-btn">
            <Copy size={14} />
            Guardar como copia
          </button>
          <button type="button" onClick={onGoToGenerator} className="fstudio-btn fstudio-btn-primary">
            <FilePlus2 size={14} />
            Completar y generar
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {/* Mode 1: Fields Visual Designer */}
      {mode === 'fields' && (
        <div className="fstudio-designer-grid">
          {/* Left Palette */}
          <div className="fstudio-pane border-r border-slate-200">
            <div className="px-3 py-2.5 border-b border-slate-100 text-xs font-semibold text-slate-700">
              Elementos (clic o arrastrar)
            </div>
            <div className="fstudio-pane-scroll space-y-3">
              {['Básicos', 'Fecha y contacto', 'Selección', 'Avanzados', 'Estructura'].map((grp) => (
                <div key={grp}>
                  <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5 px-1">
                    {grp}
                  </div>
                  <div className="space-y-1">
                    {PALETTE_ITEMS.filter((p) => p.group === grp).map((item) => (
                      <button
                        key={item.type}
                        type="button"
                        draggable
                        onDragStart={() => setDragPaletteType(item.type)}
                        onDragEnd={() => setDragPaletteType(null)}
                        onClick={() => addField(item.type)}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50/60 hover:bg-blue-50 hover:border-blue-300 text-left text-xs text-slate-700 transition cursor-grab"
                      >
                        <span className="text-blue-600">{item.icon}</span>
                        <span className="truncate">{item.label}</span>
                        <Plus size={12} className="ml-auto text-slate-400" />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Center Form Canvas */}
          <div
            className="fstudio-pane bg-slate-50/70"
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragPaletteType) {
                addField(dragPaletteType);
                setDragPaletteType(null);
              }
            }}
          >
            <div className="px-4 py-2.5 border-b border-slate-200 bg-white flex items-center justify-between text-xs text-slate-600">
              <span>Lienzo del formulario · Arrastrá los campos para reordenarlos</span>
              <span className="text-slate-400">{template.fields.length} campos</span>
            </div>
            <div className="fstudio-pane-scroll">
              <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
                {template.fields.length === 0 ? (
                  <div className="py-16 text-center text-xs text-slate-400 border-2 border-dashed border-slate-200 rounded-lg">
                    Hacé clic o arrastrá elementos desde la izquierda para construir el formulario.
                  </div>
                ) : (
                  <div className="grid grid-cols-12 gap-3">
                    {template.fields.map((field, idx) => {
                      const colClass =
                        field.width === 'full'
                          ? 'col-span-12'
                          : field.width === 'third'
                            ? 'col-span-4'
                            : 'col-span-6';
                      const isSelected = field.id === selectedFieldId;
                      return (
                        <div
                          key={field.id}
                          draggable
                          onDragStart={() => setDragFieldIdx(idx)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.stopPropagation();
                            if (dragPaletteType) {
                              addField(dragPaletteType, idx);
                              setDragPaletteType(null);
                            } else if (dragFieldIdx !== null) {
                              reorderField(dragFieldIdx, idx);
                              setDragFieldIdx(null);
                            }
                          }}
                          onClick={() => setSelectedFieldId(field.id)}
                          className={`${colClass} rounded-lg border p-2.5 cursor-pointer transition group ${
                            isSelected
                              ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-500/20'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              {field.section && (
                                <div className="text-[10px] font-semibold uppercase tracking-wide text-blue-600 mb-0.5">
                                  {field.section}
                                </div>
                              )}
                              <div className="text-xs font-semibold text-slate-800 truncate">
                                {field.label}
                                {field.required && <span className="text-rose-500 ml-1">*</span>}
                              </div>
                              <div className="text-[10.5px] text-slate-400 font-mono truncate">
                                {`{{${field.variableKey}}}`} · {field.type}
                                {field.conditional?.fieldKey ? ` · Cond: ${field.conditional.fieldKey}` : ''}
                              </div>
                            </div>

                            <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveField(idx, -1);
                                }}
                                title="Subir"
                                className="p-1 rounded hover:bg-slate-200/70 text-slate-500"
                              >
                                <ArrowUp size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveField(idx, 1);
                                }}
                                title="Bajar"
                                className="p-1 rounded hover:bg-slate-200/70 text-slate-500"
                              >
                                <ArrowDown size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  duplicateField(idx);
                                }}
                                title="Duplicar"
                                className="p-1 rounded hover:bg-slate-200/70 text-slate-500"
                              >
                                <Copy size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteField(field.id);
                                }}
                                title="Eliminar"
                                className="p-1 rounded hover:bg-rose-100 text-rose-600"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Field Properties Inspector */}
          <div className="fstudio-pane border-l border-slate-200">
            <div className="px-3 py-2.5 border-b border-slate-100 text-xs font-semibold text-slate-700">
              Propiedades del campo
            </div>
            <div className="fstudio-pane-scroll space-y-3 text-xs">
              {selectedField ? (
                <>
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Etiqueta visible</label>
                    <input
                      type="text"
                      className="fstudio-input"
                      value={selectedField.label}
                      onChange={(e) => updateField(selectedField.id, { label: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Variable ({`{{CLAVE}}`})</label>
                    <input
                      type="text"
                      className="fstudio-input font-mono"
                      value={selectedField.variableKey}
                      onChange={(e) =>
                        updateField(selectedField.id, {
                          variableKey: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '_'),
                        })
                      }
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-medium text-slate-600 mb-1">Tamaño</label>
                      <select
                        className="fstudio-select"
                        value={selectedField.width}
                        onChange={(e) =>
                          updateField(selectedField.id, {
                            width: e.target.value as FormField['width'],
                          })
                        }
                      >
                        <option value="full">Ancho completo</option>
                        <option value="half">1/2 columna</option>
                        <option value="third">1/3 columna</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium text-slate-600 mb-1">Sección</label>
                      <input
                        type="text"
                        className="fstudio-input"
                        placeholder="Opcional"
                        value={selectedField.section || ''}
                        onChange={(e) => updateField(selectedField.id, { section: e.target.value })}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Valor predeterminado</label>
                    <input
                      type="text"
                      className="fstudio-input"
                      value={selectedField.defaultValue || ''}
                      onChange={(e) => updateField(selectedField.id, { defaultValue: e.target.value })}
                    />
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer select-none py-1">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedField.required)}
                      onChange={(e) => updateField(selectedField.id, { required: e.target.checked })}
                    />
                    <span className="font-medium text-slate-700">Campo obligatorio</span>
                  </label>

                  {(selectedField.type === 'select' ||
                    selectedField.type === 'checkbox' ||
                    selectedField.type === 'radio') && (
                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      <label className="block font-medium text-slate-600">Lista reutilizable</label>
                      <select
                        className="fstudio-select"
                        value={selectedField.reusableListId || ''}
                        onChange={(e) =>
                          updateField(selectedField.id, {
                            reusableListId: e.target.value || undefined,
                          })
                        }
                      >
                        <option value="">Opciones manuales</option>
                        {reusableLists.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name} ({l.items.length})
                          </option>
                        ))}
                      </select>

                      {!selectedField.reusableListId && (
                        <div>
                          <label className="block font-medium text-slate-600 mb-1">
                            Opciones (una por línea)
                          </label>
                          <textarea
                            rows={4}
                            className="fstudio-textarea"
                            value={(selectedField.options || []).join('\n')}
                            onChange={(e) =>
                              updateField(selectedField.id, {
                                options: e.target.value.split('\n').filter((x) => x.trim() !== ''),
                              })
                            }
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {selectedField.type === 'table' && (
                    <div className="pt-2 border-t border-slate-100">
                      <label className="block font-medium text-slate-600 mb-1">
                        Columnas de tabla (una por línea)
                      </label>
                      <textarea
                        rows={4}
                        className="fstudio-textarea"
                        value={(selectedField.columns || []).join('\n')}
                        onChange={(e) =>
                          updateField(selectedField.id, {
                            columns: e.target.value.split('\n').filter((x) => x.trim() !== ''),
                          })
                        }
                      />
                    </div>
                  )}

                  {selectedField.type === 'calculated' && (
                    <div className="pt-2 border-t border-slate-100">
                      <label className="block font-medium text-slate-600 mb-1">Fórmula</label>
                      <input
                        type="text"
                        className="fstudio-input font-mono"
                        placeholder="SUMA(ITEMS.Importe) o CONTAR(REGISTROS)"
                        value={selectedField.formula || ''}
                        onChange={(e) => updateField(selectedField.id, { formula: e.target.value })}
                      />
                      <p className="text-[10.5px] text-slate-400 mt-1">
                        Soporta SUMA(TABLA.Columna), CONTAR(TABLA) o aritmética con {'{{CLAVE}}'}.
                      </p>
                    </div>
                  )}

                  {(selectedField.type === 'short_text' ||
                    selectedField.type === 'long_text' ||
                    selectedField.type === 'number') && (
                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      <div className="font-semibold text-slate-700">Reglas de validación</div>
                      {selectedField.type === 'number' ? (
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[11px] text-slate-500">Mínimo</label>
                            <input
                              type="number"
                              className="fstudio-input"
                              value={selectedField.validation?.min ?? ''}
                              onChange={(e) =>
                                updateField(selectedField.id, {
                                  validation: {
                                    ...selectedField.validation,
                                    min: e.target.value === '' ? undefined : Number(e.target.value),
                                  },
                                })
                              }
                            />
                          </div>
                          <div>
                            <label className="text-[11px] text-slate-500">Máximo</label>
                            <input
                              type="number"
                              className="fstudio-input"
                              value={selectedField.validation?.max ?? ''}
                              onChange={(e) =>
                                updateField(selectedField.id, {
                                  validation: {
                                    ...selectedField.validation,
                                    max: e.target.value === '' ? undefined : Number(e.target.value),
                                  },
                                })
                              }
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[11px] text-slate-500">Long. mínima</label>
                            <input
                              type="number"
                              className="fstudio-input"
                              value={selectedField.validation?.minLength ?? ''}
                              onChange={(e) =>
                                updateField(selectedField.id, {
                                  validation: {
                                    ...selectedField.validation,
                                    minLength: e.target.value === '' ? undefined : Number(e.target.value),
                                  },
                                })
                              }
                            />
                          </div>
                          <div>
                            <label className="text-[11px] text-slate-500">Long. máxima</label>
                            <input
                              type="number"
                              className="fstudio-input"
                              value={selectedField.validation?.maxLength ?? ''}
                              onChange={(e) =>
                                updateField(selectedField.id, {
                                  validation: {
                                    ...selectedField.validation,
                                    maxLength: e.target.value === '' ? undefined : Number(e.target.value),
                                  },
                                })
                              }
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Conditional logic */}
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="font-semibold text-slate-700">Regla condicional (mostrar si)</div>
                    <select
                      className="fstudio-select"
                      value={selectedField.conditional?.fieldKey || ''}
                      onChange={(e) =>
                        updateField(selectedField.id, {
                          conditional: e.target.value
                            ? {
                                fieldKey: e.target.value,
                                operator: selectedField.conditional?.operator || 'equals',
                                value: selectedField.conditional?.value || '',
                              }
                            : undefined,
                        })
                      }
                    >
                      <option value="">Mostrar siempre</option>
                      {template.fields
                        .filter((f) => f.id !== selectedField.id && f.type !== 'divider')
                        .map((f) => (
                          <option key={f.id} value={f.variableKey}>
                            {f.label} ({f.variableKey})
                          </option>
                        ))}
                    </select>
                    {selectedField.conditional?.fieldKey && (
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          className="fstudio-select"
                          value={selectedField.conditional.operator}
                          onChange={(e) =>
                            updateField(selectedField.id, {
                              conditional: {
                                ...selectedField.conditional!,
                                operator: e.target.value as NonNullable<FormField['conditional']>['operator'],
                              },
                            })
                          }
                        >
                          <option value="equals">Es igual a</option>
                          <option value="not_equals">Distinto de</option>
                          <option value="contains">Contiene</option>
                          <option value="not_empty">No está vacío</option>
                        </select>
                        {selectedField.conditional.operator !== 'not_empty' && (
                          <input
                            type="text"
                            className="fstudio-input"
                            placeholder="Valor"
                            value={selectedField.conditional.value}
                            onChange={(e) =>
                              updateField(selectedField.id, {
                                conditional: {
                                  ...selectedField.conditional!,
                                  value: e.target.value,
                                },
                              })
                            }
                          />
                        )}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="text-slate-400 text-center py-8">
                  Seleccioná un campo del lienzo para editar sus propiedades.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mode 2: A4 Template Layout Editor */}
      {mode === 'layout' && (
        <div className="fstudio-designer-grid">
          {/* Left: Document blocks + Page config */}
          <div className="fstudio-pane border-r border-slate-200">
            <div className="px-3 py-2.5 border-b border-slate-100 text-xs font-semibold text-slate-700">
              Bloques y Página A4
            </div>
            <div className="fstudio-pane-scroll space-y-4 text-xs">
              <div>
                <div className="text-[10.5px] font-semibold uppercase text-slate-400 mb-1.5">
                  Agregar bloque
                </div>
                <div className="space-y-1">
                  {BLOCK_PALETTE.map((bp) => (
                    <button
                      key={bp.type}
                      type="button"
                      onClick={() => addBlock(bp.type)}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-blue-50 hover:border-blue-300 text-left text-slate-700"
                    >
                      <span className="text-blue-600">{bp.icon}</span>
                      <span>{bp.label}</span>
                      <Plus size={12} className="ml-auto text-slate-400" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="text-[10.5px] font-semibold uppercase text-slate-400">
                  Configuración A4
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Orientación</label>
                  <select
                    className="fstudio-select"
                    value={template.pageConfig.orientation}
                    onChange={(e) =>
                      updatePageConfig({ orientation: e.target.value as PageConfig['orientation'] })
                    }
                  >
                    <option value="portrait">Vertical (Portrait)</option>
                    <option value="landscape">Horizontal (Landscape)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="text-[11px] text-slate-500">Margen sup (mm)</label>
                    <input
                      type="number"
                      className="fstudio-input"
                      value={template.pageConfig.margins.top}
                      onChange={(e) =>
                        updatePageConfig({
                          margins: { ...template.pageConfig.margins, top: Number(e.target.value) || 15 },
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500">Margen inf (mm)</label>
                    <input
                      type="number"
                      className="fstudio-input"
                      value={template.pageConfig.margins.bottom}
                      onChange={(e) =>
                        updatePageConfig({
                          margins: { ...template.pageConfig.margins, bottom: Number(e.target.value) || 15 },
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500">Margen izq (mm)</label>
                    <input
                      type="number"
                      className="fstudio-input"
                      value={template.pageConfig.margins.left}
                      onChange={(e) =>
                        updatePageConfig({
                          margins: { ...template.pageConfig.margins, left: Number(e.target.value) || 15 },
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500">Margen der (mm)</label>
                    <input
                      type="number"
                      className="fstudio-input"
                      value={template.pageConfig.margins.right}
                      onChange={(e) =>
                        updatePageConfig({
                          margins: { ...template.pageConfig.margins, right: Number(e.target.value) || 15 },
                        })
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="text-[11px] text-slate-500">Tipografía</label>
                    <select
                      className="fstudio-select"
                      value={template.pageConfig.fontFamily}
                      onChange={(e) =>
                        updatePageConfig({ fontFamily: e.target.value as PageConfig['fontFamily'] })
                      }
                    >
                      <option value="Segoe UI">Segoe UI</option>
                      <option value="Arial">Arial</option>
                      <option value="Georgia">Georgia</option>
                      <option value="Times New Roman">Times New Roman</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500">Tamaño (pt)</label>
                    <input
                      type="number"
                      min={8}
                      max={16}
                      className="fstudio-input"
                      value={template.pageConfig.fontSizePt}
                      onChange={(e) =>
                        updatePageConfig({ fontSizePt: Number(e.target.value) || 11 })
                      }
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-600 mb-1">Encabezado de página</label>
                  <input
                    type="text"
                    className="fstudio-input"
                    value={template.pageConfig.headerText}
                    onChange={(e) => updatePageConfig({ headerText: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Pie de página</label>
                  <input
                    type="text"
                    className="fstudio-input"
                    value={template.pageConfig.footerText}
                    onChange={(e) => updatePageConfig({ footerText: e.target.value })}
                  />
                </div>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={template.pageConfig.showPageNumbers}
                    onChange={(e) => updatePageConfig({ showPageNumbers: e.target.checked })}
                  />
                  <span>Numeración automática</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={template.pageConfig.showAutoDateTime}
                    onChange={(e) => updatePageConfig({ showAutoDateTime: e.target.checked })}
                  />
                  <span>Correlativo y fecha en encabezado</span>
                </label>

                <div className="pt-2 border-t border-slate-100 space-y-1.5">
                  <div className="font-semibold text-slate-700">Numeración correlativa</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      className="fstudio-input"
                      placeholder="Prefijo"
                      value={template.correlativePrefix}
                      onChange={(e) =>
                        onUpdateTemplate({ ...template, correlativePrefix: e.target.value })
                      }
                    />
                    <input
                      type="number"
                      min={1}
                      className="fstudio-input"
                      value={template.correlativeNext}
                      onChange={(e) =>
                        onUpdateTemplate({
                          ...template,
                          correlativeNext: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <label className="block text-slate-600 mb-1">Logotipo institucional</label>
                  <div className="flex items-center gap-2">
                    <label className="fstudio-btn cursor-pointer flex-1">
                      <Upload size={13} />
                      Subir logo
                      <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                    </label>
                    {template.pageConfig.logoDataUrl && (
                      <button
                        type="button"
                        onClick={() => updatePageConfig({ logoDataUrl: undefined })}
                        className="fstudio-btn px-2 text-rose-600"
                        title="Quitar logo"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Center: Live A4 Preview + Reorderable Blocks Strip */}
          <div className="fstudio-pane">
            <div className="px-3 py-2 border-b border-slate-200 bg-white flex items-center gap-2 overflow-x-auto">
              <span className="text-[11px] font-semibold text-slate-500 shrink-0">Bloques:</span>
              {template.blocks.map((blk, idx) => (
                <div
                  key={blk.id}
                  draggable
                  onDragStart={() => setDragBlockIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragBlockIdx !== null) {
                      reorderBlock(dragBlockIdx, idx);
                      setDragBlockIdx(null);
                    }
                  }}
                  onClick={() => setSelectedBlockId(blk.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] cursor-pointer shrink-0 ${
                    blk.id === selectedBlockId
                      ? 'bg-blue-50 border-blue-500 text-blue-700 font-semibold'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  <span>#{idx + 1}</span>
                  <span>{blk.type}</span>
                </div>
              ))}
            </div>

            <A4PreviewRenderer
              blocks={template.blocks}
              pageConfig={template.pageConfig}
              values={previewContextValues}
              fields={template.fields}
              correlativeNumber={formatCorrelative(
                template.correlativePrefix,
                template.correlativeNext,
              )}
              zoom={0.68}
            />
          </div>

          {/* Right: Selected Block Editor */}
          <div className="fstudio-pane border-l border-slate-200">
            <div className="px-3 py-2.5 border-b border-slate-100 text-xs font-semibold text-slate-700">
              Editor del bloque seleccionado
            </div>
            <div className="fstudio-pane-scroll space-y-3 text-xs">
              {selectedBlock ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] px-2 py-0.5 bg-slate-100 rounded text-slate-700">
                      {selectedBlock.type}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          moveBlock(
                            template.blocks.findIndex((b) => b.id === selectedBlock.id),
                            -1,
                          )
                        }
                        className="fstudio-btn h-7 px-2"
                        title="Subir"
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          moveBlock(
                            template.blocks.findIndex((b) => b.id === selectedBlock.id),
                            1,
                          )
                        }
                        className="fstudio-btn h-7 px-2"
                        title="Bajar"
                      >
                        <ArrowDown size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteBlock(selectedBlock.id)}
                        className="fstudio-btn h-7 px-2 text-rose-600"
                        title="Eliminar bloque"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>

                  {selectedBlock.type !== 'divider' && selectedBlock.type !== 'page_break' && (
                    <div>
                      <label className="block font-medium text-slate-600 mb-1">Contenido / Texto</label>
                      <textarea
                        rows={5}
                        className="fstudio-textarea font-mono text-[11.5px]"
                        value={selectedBlock.content}
                        onChange={(e) => updateBlock(selectedBlock.id, { content: e.target.value })}
                      />
                    </div>
                  )}

                  {selectedBlock.type === 'header_banner' && (
                    <div>
                      <label className="block font-medium text-slate-600 mb-1">Subtítulo banner</label>
                      <input
                        type="text"
                        className="fstudio-input"
                        value={selectedBlock.subtitle || ''}
                        onChange={(e) => updateBlock(selectedBlock.id, { subtitle: e.target.value })}
                      />
                    </div>
                  )}

                  {(selectedBlock.type === 'title' ||
                    selectedBlock.type === 'subtitle' ||
                    selectedBlock.type === 'paragraph') && (
                    <div>
                      <label className="block font-medium text-slate-600 mb-1">Alineación</label>
                      <select
                        className="fstudio-select"
                        value={selectedBlock.align || 'left'}
                        onChange={(e) =>
                          updateBlock(selectedBlock.id, {
                            align: e.target.value as DocumentBlock['align'],
                          })
                        }
                      >
                        <option value="left">Izquierda</option>
                        <option value="center">Centro</option>
                        <option value="right">Derecha</option>
                        <option value="justify">Justificado</option>
                      </select>
                    </div>
                  )}

                  {selectedBlock.type === 'table' && (
                    <div>
                      <label className="block font-medium text-slate-600 mb-1">
                        Campo de tabla vinculado
                      </label>
                      <select
                        className="fstudio-select"
                        value={selectedBlock.tableVariableKey || ''}
                        onChange={(e) =>
                          updateBlock(selectedBlock.id, { tableVariableKey: e.target.value })
                        }
                      >
                        <option value="">Tabla estática por defecto</option>
                        {template.fields
                          .filter((f) => f.type === 'table')
                          .map((f) => (
                            <option key={f.id} value={f.variableKey}>
                              {f.label} ({f.variableKey})
                            </option>
                          ))}
                      </select>
                    </div>
                  )}

                  {selectedBlock.type === 'signature_block' && (
                    <>
                      <div>
                        <label className="block font-medium text-slate-600 mb-1">Campo de firma</label>
                        <select
                          className="fstudio-select"
                          value={selectedBlock.signatureVariableKey || ''}
                          onChange={(e) =>
                            updateBlock(selectedBlock.id, { signatureVariableKey: e.target.value })
                          }
                        >
                          <option value="">Sin firma dibujada</option>
                          {template.fields
                            .filter((f) => f.type === 'signature')
                            .map((f) => (
                              <option key={f.id} value={f.variableKey}>
                                {f.label} ({f.variableKey})
                              </option>
                            ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium text-slate-600 mb-1">Leyenda de firma</label>
                        <input
                          type="text"
                          className="fstudio-input"
                          value={selectedBlock.signatureCaption || ''}
                          onChange={(e) =>
                            updateBlock(selectedBlock.id, { signatureCaption: e.target.value })
                          }
                        />
                      </div>
                    </>
                  )}

                  {selectedBlock.type === 'photo_block' && (
                    <>
                      <div>
                        <label className="block font-medium text-slate-600 mb-1">Campo de foto</label>
                        <select
                          className="fstudio-select"
                          value={selectedBlock.photoVariableKey || ''}
                          onChange={(e) =>
                            updateBlock(selectedBlock.id, { photoVariableKey: e.target.value })
                          }
                        >
                          <option value="">Seleccionar campo</option>
                          {template.fields
                            .filter((f) => f.type === 'photo')
                            .map((f) => (
                              <option key={f.id} value={f.variableKey}>
                                {f.label} ({f.variableKey})
                              </option>
                            ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium text-slate-600 mb-1">Epígrafe</label>
                        <input
                          type="text"
                          className="fstudio-input"
                          value={selectedBlock.photoCaption || ''}
                          onChange={(e) =>
                            updateBlock(selectedBlock.id, { photoCaption: e.target.value })
                          }
                        />
                      </div>
                    </>
                  )}

                  {/* Quick Variable Insertion Chips */}
                  {selectedBlock.type !== 'divider' && selectedBlock.type !== 'page_break' && (
                    <div className="pt-2 border-t border-slate-100">
                      <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
                        Insertar variable al bloque:
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {availableVarChips.map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() =>
                              updateBlock(selectedBlock.id, {
                                content: `${selectedBlock.content}${selectedBlock.content ? ' ' : ''}{{${v}}}`,
                              })
                            }
                            className="px-1.5 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 font-mono text-[10px] border border-blue-200"
                          >
                            {`{{${v}}}`}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-slate-400 text-center py-8">
                  Seleccioná un bloque en la barra superior para editarlo.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
