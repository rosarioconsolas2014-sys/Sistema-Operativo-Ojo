import React, { useState } from 'react';
import { useOS } from '../../context/OSContext';
import {
  FileText,
  Table,
  Presentation,
  Brush,
  Database,
  Binary,
  FolderOpen,
  FilePlus,
  ArrowRight,
  ExternalLink,
  Info,
  CheckCircle2,
  Clock,
  Sparkles,
  ChevronRight,
  Download,
} from 'lucide-react';
import { LibreOfficeIcon } from '../../components/UI/LibreOfficeIcons';

import { FileSystemService } from '../../services/fileSystemService';

export const LibreOfficeApp: React.FC = () => {
  const { openApp, addNotification } = useOS();
  const [activeTab, setActiveTab] = useState<'start' | 'about'>('start');

  const appLaunchers = [
    {
      id: 'writer',
      name: 'Documento de Writer',
      desc: 'Procesador de textos completo con soporte para formato rico, tablas, exportación a PDF y archivos ODT/DOCX.',
      icon: <LibreOfficeIcon app="writer" size={40} />,
      badge: 'Procesador de textos',
      color: 'hover:border-blue-500/50 hover:bg-blue-500/5',
      accent: 'text-blue-600 dark:text-blue-400',
    },
    {
      id: 'calc',
      name: 'Libro de Calc',
      desc: 'Planilla de cálculo con fórmulas dinámicas (SUM, PROMEDIO, MIN, MAX), gráficos interactivos y exportación ODS/XLSX.',
      icon: <LibreOfficeIcon app="calc" size={40} />,
      badge: 'Hoja de cálculo',
      color: 'hover:border-emerald-500/50 hover:bg-emerald-500/5',
      accent: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      id: 'impress',
      name: 'Presentación de Impress',
      desc: 'Creador de diapositivas multimedia con transiciones, temas, modo presentación a pantalla completa y exportación ODP.',
      icon: <LibreOfficeIcon app="impress" size={40} />,
      badge: 'Presentaciones',
      color: 'hover:border-amber-500/50 hover:bg-amber-500/5',
      accent: 'text-amber-600 dark:text-amber-400',
    },
    {
      id: 'draw',
      name: 'Dibujo de Draw',
      desc: 'Herramienta de diagramación vectorial, formas geométricas, flowcharting, capas y exportación a SVG/PNG.',
      icon: <LibreOfficeIcon app="draw" size={40} />,
      badge: 'Gráficos vectoriales',
      color: 'hover:border-orange-500/50 hover:bg-orange-500/5',
      accent: 'text-orange-600 dark:text-orange-400',
    },
    {
      id: 'base',
      name: 'Base de datos Base',
      desc: 'Gestor relacional de bases de datos con tablas, consultas visuales, diseñador de esquemas y vistas SQL.',
      icon: <LibreOfficeIcon app="base" size={40} />,
      badge: 'Gestión de datos',
      color: 'hover:border-purple-500/50 hover:bg-purple-500/5',
      accent: 'text-purple-600 dark:text-purple-400',
    },
    {
      id: 'math',
      name: 'Fórmula de Math',
      desc: 'Editor tipográfico de fórmulas matemáticas y notación simbólica (fracciones, sumatorias, matrices, integrales).',
      icon: <LibreOfficeIcon app="math" size={40} />,
      badge: 'Editor de fórmulas',
      color: 'hover:border-rose-500/50 hover:bg-rose-500/5',
      accent: 'text-rose-600 dark:text-rose-400',
    },
  ];

  // Only real saved documents created or saved by the user
  const savedOdfDocs = FileSystemService.getAllFiles().filter(
    (f) =>
      f.type === 'file' &&
      !f.isDeleted &&
      ['odt', 'ods', 'odp', 'odg', 'odb', 'odf'].includes(f.extension || '')
  );

  const extToApp: Record<string, string> = {
    odt: 'writer',
    ods: 'calc',
    odp: 'impress',
    odg: 'draw',
    odb: 'base',
    odf: 'math',
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-sans select-none overflow-hidden text-xs">
      {/* Top Banner / Navigation */}
      <div className="h-16 bg-white dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 px-6 flex items-center justify-between shrink-0 shadow-xs">
        <div className="flex items-center gap-3">
          <LibreOfficeIcon app="libreoffice" size={34} />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm tracking-tight text-slate-900 dark:text-white">
                LibreOffice
              </span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                Suite Completa 24.8
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Centro de Inicio & Suite Ofimática Libre e Institucional
            </p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
          <button
            onClick={() => setActiveTab('start')}
            className={`px-3 py-1.5 rounded-lg font-medium text-xs transition-colors cursor-pointer ${
              activeTab === 'start'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Centro de Inicio
          </button>
          <button
            onClick={() => setActiveTab('about')}
            className={`px-3 py-1.5 rounded-lg font-medium text-xs transition-colors cursor-pointer ${
              activeTab === 'about'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Acerca de
          </button>
        </div>
      </div>

      {/* Main Body */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {activeTab === 'start' && (
          <>
            {/* Create New Document Grid */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">Crear documento nuevo</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Selecciona una aplicación de LibreOffice para abrirla en su ventana independiente.
                  </p>
                </div>
                <button
                  onClick={() => openApp('explorer', { initialFolderId: 'folder_documents' })}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-200/70 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 font-medium transition-colors cursor-pointer"
                >
                  <FolderOpen size={14} />
                  <span>Abrir archivo existente...</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {appLaunchers.map((app) => (
                  <div
                    key={app.id}
                    onClick={() => {
                      openApp(app.id);
                      addNotification('LibreOffice', `Se abrió ${app.name}`, 'LibreOffice');
                    }}
                    className={`group p-4 rounded-2xl bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 transition-all cursor-pointer shadow-xs hover:shadow-md ${app.color} flex flex-col justify-between`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-2.5">
                        <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 group-hover:scale-105 transition-transform shadow-xs">
                          {app.icon}
                        </div>
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                          {app.badge}
                        </span>
                      </div>
                      <h4 className="font-bold text-xs text-slate-900 dark:text-white mb-1 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                        {app.name}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        {app.desc}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white">
                      <span>Iniciar aplicación</span>
                      <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Documents Table */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock size={16} className="text-slate-400" />
                  <h3 className="font-bold text-xs text-slate-900 dark:text-white">Documentos recientes del usuario</h3>
                </div>
                <span className="text-[11px] text-slate-400">Archivos ODF locales</span>
              </div>

              {savedOdfDocs.length === 0 ? (
                <div className="py-8 px-4 text-center border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No hay documentos creados aún.
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Selecciona cualquier aplicación arriba para abrir un documento completamente nuevo y en blanco.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                  {savedOdfDocs.map((doc) => {
                    const targetApp = extToApp[doc.extension || 'odt'] || 'writer';
                    return (
                      <div
                        key={doc.id}
                        onClick={() => {
                          openApp(targetApp, { fileId: doc.id });
                          addNotification('LibreOffice', `Abriendo ${doc.name}`, 'LibreOffice');
                        }}
                        className="py-2.5 px-2 -mx-2 rounded-xl flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer group"
                      >
                        <div className="flex items-center gap-3 truncate">
                          <div className="shrink-0">
                            <LibreOfficeIcon app={targetApp as any} size={22} />
                          </div>
                          <div className="truncate">
                            <div className="font-medium text-xs text-slate-800 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate">
                              {doc.name}
                            </div>
                            <div className="text-[10px] text-slate-400 flex items-center gap-2">
                              <span>Modificado: {new Date(doc.updatedAt).toLocaleDateString()}</span>
                              <span>•</span>
                              <span>{doc.size || 0} bytes</span>
                            </div>
                          </div>
                        </div>
                        <ChevronRight size={14} className="text-slate-300 dark:text-slate-600 group-hover:text-slate-600 dark:group-hover:text-slate-300 shrink-0" />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === 'about' && (
          <div className="max-w-2xl mx-auto p-6 rounded-2xl bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex items-center gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <LibreOfficeIcon app="libreoffice" size={48} />
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">LibreOffice Suite 24.8</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  The Document Foundation • Open Source & Open Standards (ODF)
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <p>
                <strong>LibreOffice</strong> es la suite ofimática libre más potente y utilizada a nivel mundial en administraciones públicas, empresas y centros de investigación.
              </p>
              <p>
                Esta integración dentro del <strong>Windows Desktop Simulator</strong> provee ejecución directa en ventanas independientes con soporte nativo para los 6 módulos:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-[11px]">
                <li><strong>Writer:</strong> Edición enriquecida, formato de texto, tablas, exportación e importación ODT/DOCX/PDF.</li>
                <li><strong>Calc:</strong> Cuadrícula de celdas reactiva, fórmulas dinámicas y gráficos interactivos.</li>
                <li><strong>Impress:</strong> Creación y reproducción de diapositivas con modo de presentación.</li>
                <li><strong>Draw:</strong> Dibujo vectorial, diagramación geométrica y exportación gráfica.</li>
                <li><strong>Base:</strong> Gestión de datos relacionales, tablas, claves primarias y consultas.</li>
                <li><strong>Math:</strong> Renderizado y edición de expresiones y fórmulas matemáticas avanzadas.</li>
              </ul>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-[11px] text-slate-400">Sitio oficial: www.libreoffice.org</span>
              <a
                href="https://www.libreoffice.org/download/download-libreoffice/"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-xs transition-colors"
              >
                <Download size={13} />
                <span>Descargar para PC Real</span>
                <ExternalLink size={12} />
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
