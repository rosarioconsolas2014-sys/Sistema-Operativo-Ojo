import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Clock,
  Copy,
  Download,
  FilePlus2,
  Folder,
  FolderOpen,
  History,
  Home,
  LayoutTemplate,
  ListChecks,
  PenSquare,
  Plus,
  Printer,
  Search,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import './FormulariosStudioApp.css';
import { FormulariosStudioIcon } from './FormulariosStudioIcon';
import {
  DocumentTemplate,
  FormRecord,
  GeneratedDocument,
  ReusableList,
  StudioView,
  TemplateCategory,
} from './formulariosTypes';
import {
  createRecordFromTemplate,
  exportGeneratedDocAsDocx,
  exportGeneratedDocAsPdf,
  formatCorrelative,
  loadDraft,
  loadHistory,
  loadReusableLists,
  loadTemplates,
  printGeneratedDocA4,
  sanitizeFilename,
  saveDraft,
  saveHistory,
  saveReusableLists,
  saveTemplates,
} from './formulariosEngine';
import { FormDesignerView } from './FormDesignerView';
import { DocumentGeneratorView } from './DocumentGeneratorView';

const CATEGORY_LABELS: Record<TemplateCategory, string> = {
  administrativas: 'Administrativas',
  institucionales: 'Institucionales',
  policiales: 'Policiales (Modelos editables)',
  personalizadas: 'Personalizadas',
};

export const FormulariosStudioApp: React.FC = () => {
  const [templates, setTemplates] = useState<DocumentTemplate[]>(() => loadTemplates());
  const [history, setHistory] = useState<GeneratedDocument[]>(() => loadHistory());
  const [reusableLists, setReusableLists] = useState<ReusableList[]>(() => loadReusableLists());

  const initialDraft = useMemo(() => loadDraft(), []);
  const [view, setView] = useState<StudioView>('home');
  const [activeTemplateId, setActiveTemplateId] = useState<string>(
    () => initialDraft?.templateId || templates[0]?.id || '',
  );
  const [records, setRecords] = useState<FormRecord[]>(() => {
    if (initialDraft?.records && initialDraft.records.length > 0) return initialDraft.records;
    const tpl = templates[0];
    return tpl ? [createRecordFromTemplate(tpl)] : [];
  });
  const [activeRecordIndex, setActiveRecordIndex] = useState<number>(
    () => initialDraft?.activeRecordIndex || 0,
  );
  const [docTitle, setDocTitle] = useState<string>(() => initialDraft?.docTitle || '');
  const [folder, setFolder] = useState<string>(() => initialDraft?.folder || '');

  // Library / History Filters
  const [librarySearch, setLibrarySearch] = useState('');
  const [libraryCategory, setLibraryCategory] = useState<TemplateCategory | 'all'>('all');
  const [historySearch, setHistorySearch] = useState('');
  const [historyFolder, setHistoryFolder] = useState<string>('all');
  const [historyCategory, setHistoryCategory] = useState<TemplateCategory | 'all'>('all');
  const [historyDateFilter, setHistoryDateFilter] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  // Reusable Lists Editor State
  const [newListName, setNewListName] = useState('');
  const [editingListId, setEditingListId] = useState<string | null>(null);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === activeTemplateId) || templates[0],
    [templates, activeTemplateId],
  );

  // Persist templates, history, lists
  useEffect(() => {
    saveTemplates(templates);
  }, [templates]);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  useEffect(() => {
    saveReusableLists(reusableLists);
  }, [reusableLists]);

  // Auto-save active draft
  useEffect(() => {
    if (!activeTemplate) return;
    saveDraft({
      templateId: activeTemplate.id,
      docTitle,
      folder,
      records,
      activeRecordIndex,
      updatedAt: new Date().toISOString(),
    });
  }, [activeTemplate, docTitle, folder, records, activeRecordIndex]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const openTemplateInGenerator = (tpl: DocumentTemplate) => {
    setActiveTemplateId(tpl.id);
    setRecords([createRecordFromTemplate(tpl)]);
    setActiveRecordIndex(0);
    setDocTitle(`${tpl.name} ${formatCorrelative(tpl.correlativePrefix, tpl.correlativeNext)}`);
    setFolder(tpl.folder || 'General');
    setView('generator');
  };

  const openTemplateInDesigner = (tpl: DocumentTemplate, targetView: 'designer' | 'template_editor' = 'designer') => {
    setActiveTemplateId(tpl.id);
    setView(targetView);
  };

  const handleCreateBlankTemplate = () => {
    const id = `tpl_custom_${Date.now()}`;
    const newTpl: DocumentTemplate = {
      id,
      name: 'Nuevo formulario personalizado',
      category: 'personalizadas',
      folder: 'Personalizadas',
      description: 'Plantilla personalizada creada desde Formularios Studio.',
      favorite: false,
      isBuiltIn: false,
      correlativeEnabled: true,
      correlativePrefix: 'FORM-',
      correlativeNext: 1,
      pageConfig: {
        orientation: 'portrait',
        margins: { top: 20, right: 20, bottom: 20, left: 20 },
        headerText: 'FORMULARIOS STUDIO',
        footerText: 'Documento N° {{NRO_CORRELATIVO}}',
        showPageNumbers: true,
        showAutoDateTime: true,
        fontFamily: 'Segoe UI',
        fontSizePt: 11,
      },
      fields: [
        {
          id: `f_${Date.now()}_1`,
          type: 'short_text',
          label: 'Nombre completo',
          variableKey: 'NOMBRE',
          width: 'half',
          required: true,
        },
        {
          id: `f_${Date.now()}_2`,
          type: 'dni',
          label: 'DNI',
          variableKey: 'DNI',
          width: 'half',
          required: true,
        },
        {
          id: `f_${Date.now()}_3`,
          type: 'date',
          label: 'Fecha',
          variableKey: 'FECHA',
          width: 'half',
          required: true,
        },
        {
          id: `f_${Date.now()}_4`,
          type: 'long_text',
          label: 'Contenido / Detalle',
          variableKey: 'DETALLE',
          width: 'full',
          required: true,
        },
        {
          id: `f_${Date.now()}_5`,
          type: 'signature',
          label: 'Firma',
          variableKey: 'FIRMA',
          width: 'full',
        },
      ],
      blocks: [
        {
          id: `b_${Date.now()}_1`,
          type: 'header_banner',
          content: 'DOCUMENTO N° {{NRO_CORRELATIVO}}',
          subtitle: 'Fecha: {{FECHA}}',
        },
        {
          id: `b_${Date.now()}_2`,
          type: 'paragraph',
          content: 'Titular: {{NOMBRE}} (DNI {{DNI}})\n\n{{DETALLE}}',
          align: 'justify',
        },
        {
          id: `b_${Date.now()}_3`,
          type: 'signature_block',
          content: '{{NOMBRE}} · DNI {{DNI}}',
          signatureVariableKey: 'FIRMA',
          signatureCaption: 'Firma y aclaración',
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    setTemplates((prev) => [newTpl, ...prev]);
    setActiveTemplateId(newTpl.id);
    setView('designer');
    showToast('Se creó una nueva plantilla personalizada.');
  };

  const handleUpdateTemplate = (updated: DocumentTemplate) => {
    setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  };

  const handleSaveTemplate = (asCopy = false) => {
    if (!activeTemplate) return;
    if (asCopy) {
      const copy: DocumentTemplate = {
        ...JSON.parse(JSON.stringify(activeTemplate)),
        id: `tpl_copy_${Date.now()}`,
        name: `${activeTemplate.name} (Copia)`,
        category: 'personalizadas',
        isBuiltIn: false,
        updatedAt: new Date().toISOString(),
      };
      setTemplates((prev) => [copy, ...prev]);
      setActiveTemplateId(copy.id);
      showToast(`Plantilla duplicada como "${copy.name}".`);
    } else {
      handleUpdateTemplate({ ...activeTemplate, updatedAt: new Date().toISOString() });
      showToast(`Cambios guardados en "${activeTemplate.name}".`);
    }
  };

  const handleToggleFavorite = (tplId: string) => {
    setTemplates((prev) =>
      prev.map((t) => (t.id === tplId ? { ...t, favorite: !t.favorite } : t)),
    );
  };

  const handleDeleteTemplate = (tplId: string) => {
    const target = templates.find((t) => t.id === tplId);
    if (!target || target.isBuiltIn) return;
    const remaining = templates.filter((t) => t.id !== tplId);
    setTemplates(remaining);
    if (activeTemplateId === tplId && remaining[0]) {
      setActiveTemplateId(remaining[0].id);
    }
    showToast('Plantilla personalizada eliminada.');
  };

  const handleExportTemplateJson = (tpl: DocumentTemplate) => {
    const blob = new Blob([JSON.stringify(tpl, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(tpl.name)}.fstudio.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Plantilla exportada en formato JSON.');
  };

  const handleImportTemplateJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as DocumentTemplate;
        if (!parsed || !parsed.name || !Array.isArray(parsed.fields) || !Array.isArray(parsed.blocks)) {
          showToast('Archivo JSON inválido para Formularios Studio.');
          return;
        }
        const imported: DocumentTemplate = {
          ...parsed,
          id: `tpl_imp_${Date.now()}`,
          category: 'personalizadas',
          isBuiltIn: false,
          updatedAt: new Date().toISOString(),
        };
        setTemplates((prev) => [imported, ...prev]);
        setActiveTemplateId(imported.id);
        setView('designer');
        showToast(`Plantilla "${imported.name}" importada correctamente.`);
      } catch {
        showToast('No se pudo leer el archivo JSON seleccionado.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const incrementTemplateCorrelative = (tplId: string, count = 1) => {
    setTemplates((prev) =>
      prev.map((t) =>
        t.id === tplId ? { ...t, correlativeNext: t.correlativeNext + count } : t,
      ),
    );
  };

  const handleSaveGeneratedDoc = (doc: GeneratedDocument) => {
    setHistory((prev) => [doc, ...prev]);
    incrementTemplateCorrelative(doc.templateId, 1);
  };

  const handleSaveBatchDocs = (docs: GeneratedDocument[]) => {
    setHistory((prev) => [...docs, ...prev]);
    if (docs[0]) incrementTemplateCorrelative(docs[0].templateId, docs.length);
  };

  const handleReopenHistoryDoc = (doc: GeneratedDocument) => {
    const tpl = templates.find((t) => t.id === doc.templateId) || templates[0];
    if (!tpl) return;
    setActiveTemplateId(tpl.id);
    setRecords([{ id: `rec_hist_${Date.now()}`, values: { ...doc.values } }]);
    setActiveRecordIndex(0);
    setDocTitle(doc.title);
    setFolder(doc.folder);
    setView('generator');
  };

  const handleDuplicateHistoryDoc = (doc: GeneratedDocument) => {
    const copy: GeneratedDocument = {
      ...JSON.parse(JSON.stringify(doc)),
      id: `doc_${Date.now()}`,
      title: `${doc.title} (Copia)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setHistory((prev) => [copy, ...prev]);
    showToast('Documento duplicado en el historial.');
  };

  // Filtered Library
  const filteredTemplates = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    return templates.filter((t) => {
      if (libraryCategory !== 'all' && t.category !== libraryCategory) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.folder.toLowerCase().includes(q)
      );
    });
  }, [templates, librarySearch, libraryCategory]);

  // Filtered History
  const allFolders = useMemo(() => {
    const set = new Set<string>(['General']);
    history.forEach((d) => {
      if (d.folder) set.add(d.folder);
    });
    return Array.from(set);
  }, [history]);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return history.filter((d) => {
      if (historyFolder !== 'all' && d.folder !== historyFolder) return false;
      if (historyCategory !== 'all' && d.category !== historyCategory) return false;
      if (historyDateFilter && !d.createdAt.startsWith(historyDateFilter)) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.templateName.toLowerCase().includes(q) ||
        d.correlativeNumber.toLowerCase().includes(q)
      );
    });
  }, [history, historySearch, historyFolder, historyCategory, historyDateFilter]);

  const favoriteTemplates = useMemo(() => templates.filter((t) => t.favorite), [templates]);

  return (
    <div className="fstudio-root">
      {/* Top Bar */}
      <header className="fstudio-topbar">
        <div className="fstudio-brand">
          <FormulariosStudioIcon size={28} />
          <div>
            <div className="text-sm font-bold text-slate-900 leading-tight">Formularios Studio</div>
            <div className="text-[11px] text-slate-500 leading-tight">
              Diseñador de formularios y generador documental A4
            </div>
          </div>
          {activeTemplate && (
            <span className="ml-2 px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-medium">
              Activa: {activeTemplate.name}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {toast && (
            <span className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
              {toast}
            </span>
          )}
          <button type="button" onClick={handleCreateBlankTemplate} className="fstudio-btn fstudio-btn-primary">
            <Plus size={14} />
            Nuevo formulario
          </button>
          <label className="fstudio-btn cursor-pointer">
            <Upload size={14} />
            Importar JSON
            <input type="file" accept=".json" className="hidden" onChange={handleImportTemplateJson} />
          </label>
          {activeTemplate && (
            <button
              type="button"
              onClick={() => handleExportTemplateJson(activeTemplate)}
              className="fstudio-btn"
            >
              <Download size={14} />
              Exportar plantilla
            </button>
          )}
        </div>
      </header>

      <div className="fstudio-body">
        {/* Left Navigation Sidebar */}
        <aside className="fstudio-sidebar">
          <button
            type="button"
            onClick={() => setView('home')}
            className={`fstudio-nav-btn ${view === 'home' ? 'active' : ''}`}
          >
            <Home size={15} /> Inicio
          </button>
          <button
            type="button"
            onClick={() => setView('library')}
            className={`fstudio-nav-btn ${view === 'library' ? 'active' : ''}`}
          >
            <BookOpen size={15} /> Plantillas ({templates.length})
          </button>
          <button
            type="button"
            onClick={() => setView('designer')}
            className={`fstudio-nav-btn ${view === 'designer' ? 'active' : ''}`}
          >
            <PenSquare size={15} /> Diseñador de formularios
          </button>
          <button
            type="button"
            onClick={() => setView('template_editor')}
            className={`fstudio-nav-btn ${view === 'template_editor' ? 'active' : ''}`}
          >
            <LayoutTemplate size={15} /> Editor de plantilla A4
          </button>
          <button
            type="button"
            onClick={() => setView('generator')}
            className={`fstudio-nav-btn ${view === 'generator' ? 'active' : ''}`}
          >
            <FilePlus2 size={15} /> Generador y Vista A4
          </button>
          <button
            type="button"
            onClick={() => setView('history')}
            className={`fstudio-nav-btn ${view === 'history' ? 'active' : ''}`}
          >
            <History size={15} /> Historial ({history.length})
          </button>
          <button
            type="button"
            onClick={() => setView('lists')}
            className={`fstudio-nav-btn ${view === 'lists' ? 'active' : ''}`}
          >
            <ListChecks size={15} /> Listas reutilizables
          </button>
        </aside>

        {/* Main View Area */}
        <main className="fstudio-main">
          {/* 1. HOME DASHBOARD */}
          {view === 'home' && (
            <div className="fstudio-scroll space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => openTemplateInGenerator(activeTemplate)}
                  className="fstudio-card p-4 text-left hover:border-blue-400 transition group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="p-2 rounded-lg bg-blue-50 text-blue-600">
                      <FilePlus2 size={18} />
                    </span>
                    <span className="text-[11px] text-blue-600 font-semibold group-hover:underline">
                      Abrir →
                    </span>
                  </div>
                  <div className="text-sm font-bold text-slate-900">Completar documento</div>
                  <div className="text-xs text-slate-500 mt-1">
                    Generá actas, constancias, recibos o planillas con vista previa A4 y exportación PDF/DOCX.
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleCreateBlankTemplate}
                  className="fstudio-card p-4 text-left hover:border-blue-400 transition group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
                      <PenSquare size={18} />
                    </span>
                    <span className="text-[11px] text-indigo-600 font-semibold group-hover:underline">
                      Crear →
                    </span>
                  </div>
                  <div className="text-sm font-bold text-slate-900">Diseñar nuevo formulario</div>
                  <div className="text-xs text-slate-500 mt-1">
                    Construí formularios arrastrando campos, tablas dinámicas, fórmulas y firmas manuscritas.
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setView('library')}
                  className="fstudio-card p-4 text-left hover:border-blue-400 transition group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                      <BookOpen size={18} />
                    </span>
                    <span className="text-[11px] text-emerald-600 font-semibold group-hover:underline">
                      Explorar →
                    </span>
                  </div>
                  <div className="text-sm font-bold text-slate-900">Biblioteca de plantillas</div>
                  <div className="text-xs text-slate-500 mt-1">
                    {templates.length} plantillas listas (Administrativas, Institucionales y Modelos Policiales editables).
                  </div>
                </button>
              </div>

              {/* Favorites */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                    <Star size={15} className="text-amber-500 fill-amber-400" />
                    Plantillas favoritas
                  </h2>
                  <button type="button" onClick={() => setView('library')} className="text-xs text-blue-600 hover:underline">
                    Ver todas
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  {(favoriteTemplates.length > 0 ? favoriteTemplates : templates.slice(0, 4)).map((tpl) => (
                    <div key={tpl.id} className="fstudio-card p-3.5 flex flex-col justify-between gap-3">
                      <div>
                        <div className="text-[10.5px] font-semibold uppercase tracking-wide text-blue-600">
                          {CATEGORY_LABELS[tpl.category]}
                        </div>
                        <div className="text-sm font-semibold text-slate-900 mt-0.5">{tpl.name}</div>
                        <div className="text-xs text-slate-500 mt-1 line-clamp-2">{tpl.description}</div>
                      </div>
                      <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => openTemplateInGenerator(tpl)}
                          className="fstudio-btn fstudio-btn-primary flex-1 h-7 text-[11px]"
                        >
                          Usar
                        </button>
                        <button
                          type="button"
                          onClick={() => openTemplateInDesigner(tpl, 'designer')}
                          className="fstudio-btn h-7 px-2 text-[11px]"
                        >
                          Editar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Recent Documents */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                    <Clock size={15} className="text-slate-500" />
                    Documentos recientes
                  </h2>
                  <button type="button" onClick={() => setView('history')} className="text-xs text-blue-600 hover:underline">
                    Abrir historial
                  </button>
                </div>
                {history.length === 0 ? (
                  <div className="fstudio-card p-6 text-center text-xs text-slate-500">
                    Todavía no guardaste documentos generados. Elegí una plantilla y hacé clic en “Usar” para generar el primero.
                  </div>
                ) : (
                  <div className="fstudio-card divide-y divide-slate-100">
                    {history.slice(0, 6).map((doc) => (
                      <div key={doc.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-800 truncate">{doc.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {doc.templateName} · {doc.correlativeNumber} · Carpeta: {doc.folder} ·{' '}
                            {new Date(doc.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleReopenHistoryDoc(doc)}
                            className="fstudio-btn h-7 text-[11px]"
                          >
                            Reabrir
                          </button>
                          <button
                            type="button"
                            onClick={() => exportGeneratedDocAsPdf(doc, activeTemplate?.fields || [])}
                            className="fstudio-btn h-7 text-[11px]"
                          >
                            PDF
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* 2. TEMPLATE LIBRARY */}
          {view === 'library' && (
            <div className="fstudio-scroll space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  {(
                    [
                      ['all', 'Todas'],
                      ['administrativas', 'Administrativas'],
                      ['institucionales', 'Institucionales'],
                      ['policiales', 'Policiales (Modelos editables)'],
                      ['personalizadas', 'Personalizadas'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setLibraryCategory(key)}
                      className={`fstudio-btn h-8 text-xs ${
                        libraryCategory === key ? 'fstudio-btn-primary' : ''
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="relative w-64">
                  <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    className="fstudio-input pl-8"
                    placeholder="Buscar plantilla..."
                    value={librarySearch}
                    onChange={(e) => setLibrarySearch(e.target.value)}
                  />
                </div>
              </div>

              {(libraryCategory === 'all' || libraryCategory === 'policiales') && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
                  <strong>Nota sobre modelos policiales:</strong> Las plantillas de esta categoría son modelos configurables y completamente editables orientados a prácticas o documentos internos; no sustituyen formularios oficiales ni procedimientos normativos vigentes.
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredTemplates.map((tpl) => (
                  <div key={tpl.id} className="fstudio-card p-4 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[10.5px] font-semibold uppercase tracking-wide text-blue-600">
                          {CATEGORY_LABELS[tpl.category]}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleFavorite(tpl.id)}
                          className="text-slate-400 hover:text-amber-500"
                          title="Marcar favorita"
                        >
                          <Star
                            size={15}
                            className={tpl.favorite ? 'text-amber-500 fill-amber-400' : ''}
                          />
                        </button>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 mt-1">{tpl.name}</h3>
                      <p className="text-xs text-slate-500 mt-1">{tpl.description}</p>
                      <div className="text-[11px] text-slate-400 mt-2">
                        {tpl.fields.length} campos · Prefijo {tpl.correlativePrefix}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 pt-2.5 border-t border-slate-100 flex-wrap">
                      <button
                        type="button"
                        onClick={() => openTemplateInGenerator(tpl)}
                        className="fstudio-btn fstudio-btn-primary h-7 text-[11px] flex-1"
                      >
                        Completar
                      </button>
                      <button
                        type="button"
                        onClick={() => openTemplateInDesigner(tpl, 'designer')}
                        className="fstudio-btn h-7 px-2.5 text-[11px]"
                      >
                        Diseñar
                      </button>
                      <button
                        type="button"
                        onClick={() => openTemplateInDesigner(tpl, 'template_editor')}
                        className="fstudio-btn h-7 px-2.5 text-[11px]"
                      >
                        A4
                      </button>
                      {!tpl.isBuiltIn && (
                        <button
                          type="button"
                          onClick={() => handleDeleteTemplate(tpl.id)}
                          className="fstudio-btn h-7 px-2 text-rose-600"
                          title="Eliminar plantilla personalizada"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3 & 4. FORM DESIGNER / A4 TEMPLATE EDITOR */}
          {(view === 'designer' || view === 'template_editor') && activeTemplate && (
            <FormDesignerView
              template={activeTemplate}
              mode={view === 'designer' ? 'fields' : 'layout'}
              reusableLists={reusableLists}
              onChangeMode={(m) => setView(m === 'fields' ? 'designer' : 'template_editor')}
              onUpdateTemplate={handleUpdateTemplate}
              onSaveTemplate={handleSaveTemplate}
              onGoToGenerator={() => openTemplateInGenerator(activeTemplate)}
            />
          )}

          {/* 5. DOCUMENT GENERATOR */}
          {view === 'generator' && activeTemplate && (
            <DocumentGeneratorView
              template={activeTemplate}
              records={records}
              activeRecordIndex={activeRecordIndex}
              docTitle={docTitle}
              folder={folder}
              reusableLists={reusableLists}
              onChangeDocTitle={setDocTitle}
              onChangeFolder={setFolder}
              onChangeRecords={(nextRecs, nextIdx) => {
                setRecords(nextRecs);
                setActiveRecordIndex(nextIdx);
              }}
              onSaveDocument={handleSaveGeneratedDoc}
              onSaveBatchDocuments={handleSaveBatchDocs}
            />
          )}

          {/* 6. HISTORY & FOLDERS */}
          {view === 'history' && (
            <div className="fstudio-scroll space-y-4">
              <div className="fstudio-card p-3 flex items-center gap-2.5 flex-wrap">
                <div className="relative flex-1 min-w-[200px]">
                  <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    className="fstudio-input pl-8"
                    placeholder="Buscar por nombre, plantilla o correlativo..."
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                  />
                </div>
                <select
                  className="fstudio-select w-44"
                  value={historyFolder}
                  onChange={(e) => setHistoryFolder(e.target.value)}
                >
                  <option value="all">Todas las carpetas</option>
                  {allFolders.map((fld) => (
                    <option key={fld} value={fld}>
                      Carpeta: {fld}
                    </option>
                  ))}
                </select>
                <select
                  className="fstudio-select w-44"
                  value={historyCategory}
                  onChange={(e) => setHistoryCategory(e.target.value as TemplateCategory | 'all')}
                >
                  <option value="all">Todas las categorías</option>
                  <option value="administrativas">Administrativas</option>
                  <option value="institucionales">Institucionales</option>
                  <option value="policiales">Policiales</option>
                  <option value="personalizadas">Personalizadas</option>
                </select>
                <input
                  type="date"
                  className="fstudio-input w-40"
                  value={historyDateFilter}
                  onChange={(e) => setHistoryDateFilter(e.target.value)}
                  aria-label="Filtrar por fecha"
                />
              </div>

              {filteredHistory.length === 0 ? (
                <div className="fstudio-card p-10 text-center text-xs text-slate-500">
                  No se encontraron documentos generados con los filtros actuales.
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredHistory.map((doc) => {
                    const tplFields =
                      templates.find((t) => t.id === doc.templateId)?.fields || [];
                    return (
                      <div
                        key={doc.id}
                        className="fstudio-card px-4 py-3 flex items-center justify-between gap-3 flex-wrap"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="p-2 rounded-lg bg-blue-50 text-blue-600">
                            <Folder size={16} />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">{doc.title}</div>
                            <div className="text-[11px] text-slate-500">
                              {doc.templateName} · {doc.correlativeNumber} · Carpeta: {doc.folder} ·{' '}
                              {new Date(doc.createdAt).toLocaleString()}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleReopenHistoryDoc(doc)}
                            className="fstudio-btn h-7 text-[11px]"
                          >
                            <FolderOpen size={12} /> Abrir
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicateHistoryDoc(doc)}
                            className="fstudio-btn h-7 text-[11px]"
                          >
                            <Copy size={12} /> Duplicar
                          </button>
                          <button
                            type="button"
                            onClick={() => printGeneratedDocA4(doc, tplFields)}
                            className="fstudio-btn h-7 text-[11px]"
                          >
                            <Printer size={12} /> Imprimir
                          </button>
                          <button
                            type="button"
                            onClick={() => exportGeneratedDocAsPdf(doc, tplFields)}
                            className="fstudio-btn h-7 text-[11px]"
                          >
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => exportGeneratedDocAsDocx(doc, tplFields)}
                            className="fstudio-btn h-7 text-[11px]"
                          >
                            DOCX
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setHistory((prev) => prev.filter((item) => item.id !== doc.id))
                            }
                            className="fstudio-btn h-7 px-2 text-rose-600"
                            title="Eliminar"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 7. REUSABLE LISTS MANAGER */}
          {view === 'lists' && (
            <div className="fstudio-scroll space-y-4">
              <div className="fstudio-card p-4 flex items-center gap-2">
                <input
                  type="text"
                  className="fstudio-input max-w-sm"
                  placeholder="Nombre de nueva lista reutilizable..."
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newListName.trim()) return;
                    const nl: ReusableList = {
                      id: `list_${Date.now()}`,
                      name: newListName.trim(),
                      items: ['Opción 1', 'Opción 2'],
                    };
                    setReusableLists((prev) => [...prev, nl]);
                    setEditingListId(nl.id);
                    setNewListName('');
                  }}
                  className="fstudio-btn fstudio-btn-primary"
                >
                  <Plus size={14} /> Crear lista
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {reusableLists.map((list) => {
                  const isEditing = editingListId === list.id;
                  return (
                    <div key={list.id} className="fstudio-card p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          className="fstudio-input font-semibold"
                          value={list.name}
                          onChange={(e) =>
                            setReusableLists((prev) =>
                              prev.map((l) => (l.id === list.id ? { ...l, name: e.target.value } : l)),
                            )
                          }
                        />
                        <button
                          type="button"
                          onClick={() => setEditingListId(isEditing ? null : list.id)}
                          className="fstudio-btn h-8 text-xs"
                        >
                          {isEditing ? 'Listo' : 'Editar ítems'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setReusableLists((prev) => prev.filter((l) => l.id !== list.id))
                          }
                          className="fstudio-btn h-8 px-2 text-rose-600"
                          title="Eliminar lista"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>

                      {isEditing ? (
                        <textarea
                          rows={5}
                          className="fstudio-textarea text-xs"
                          value={list.items.join('\n')}
                          onChange={(e) =>
                            setReusableLists((prev) =>
                              prev.map((l) =>
                                l.id === list.id
                                  ? {
                                      ...l,
                                      items: e.target.value
                                        .split('\n')
                                        .map((x) => x.trim())
                                        .filter(Boolean),
                                    }
                                  : l,
                              ),
                            )
                          }
                        />
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {list.items.map((item, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px]"
                            >
                              {item}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
