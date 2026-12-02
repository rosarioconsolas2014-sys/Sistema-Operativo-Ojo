import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  ChevronRight,
  FileImage,
  FileText,
  FileType,
  Folder,
  FolderOpen,
  Home,
  LayoutGrid,
  List,
  Maximize,
  RefreshCw,
  RotateCw,
  Search,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { FileSystemService } from '../../services/fileSystemService';
import { getFileByteSize } from '../../services/fileAssociationService';
import './PDFTextProApp.css';

const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'svg']);
const SUPPORTED_EXTENSIONS = new Set(['pdf', 'txt', 'docx', ...IMAGE_EXTENSIONS]);
const MIME_TYPES = {
  bmp: 'image/bmp',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  gif: 'image/gif',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  pdf: 'application/pdf',
  png: 'image/png',
  svg: 'image/svg+xml',
  txt: 'text/plain',
  webp: 'image/webp',
};

const getExtension = (name = '') => name.split('.').pop()?.toLowerCase() || '';
const isImage = (item) => IMAGE_EXTENSIONS.has(item.extension);
const formatSize = (size = 0) => {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};
const formatDate = (date) => {
  if (!date) return '—';
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleString();
};

const decodeBase64 = (value) => {
  const binary = atob(value.replace(/\s/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
};

const createVirtualFile = async (item) => {
  const extension = item.extension || getExtension(item.name);
  const mimeType = MIME_TYPES[extension] || 'application/octet-stream';
  const content = typeof item.content === 'string' ? item.content : '';
  let blob;

  if (/^https?:\/\//i.test(content)) {
    const response = await fetch(content);
    if (!response.ok) {
      throw new Error(`El servidor respondió con HTTP ${response.status}.`);
    }
    blob = await response.blob();
  } else if (content.startsWith('data:')) {
    const response = await fetch(content);
    if (!response.ok) throw new Error('No se pudo leer el archivo del sistema.');
    blob = await response.blob();
  } else if (content.startsWith('base64:')) {
    blob = new Blob([decodeBase64(content.slice(7))], { type: mimeType });
  } else if (
    extension === 'svg' &&
    content.trimStart().startsWith('<svg')
  ) {
    blob = new Blob([content], { type: mimeType });
  } else if (
    ['pdf', ...IMAGE_EXTENSIONS].includes(extension) &&
    content.length > 16 &&
    content.length % 4 === 0 &&
    /^[A-Za-z0-9+/]+=*$/.test(content)
  ) {
    blob = new Blob([decodeBase64(content)], { type: mimeType });
  } else {
    blob = new Blob([content], { type: mimeType });
  }

  return new File([blob], item.name, {
    lastModified: item.updatedAt ? new Date(item.updatedAt).getTime() : Date.now(),
    type: blob.type || mimeType,
  });
};

const IconForFile = ({ extension, size = 22 }) => {
  if (IMAGE_EXTENSIONS.has(extension)) return <FileImage size={size} />;
  if (extension === 'pdf') return <FileText size={size} className="pdfpro-pdf-icon" />;
  if (extension === 'docx') return <FileType size={size} />;
  return <FileText size={size} />;
};

const ImageThumbnail = ({ item }) => {
  const [src, setSrc] = useState('');

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    const load = async () => {
      try {
        const file = item.file || (await createVirtualFile(item));
        objectUrl = URL.createObjectURL(file);
        if (active) setSrc(objectUrl);
      } catch {
        if (active) setSrc('');
      }
    };
    load();
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [item]);

  return src ? (
    <img className="pdfpro-thumbnail" src={src} alt="" loading="lazy" />
  ) : (
    <span className="pdfpro-file-placeholder">
      <IconForFile extension={item.extension} size={30} />
    </span>
  );
};

const PDFTextProApp = ({ meta }) => {
  const iframeRef = useRef(null);
  const fileInputRef = useRef(null);
  const frameReadyRef = useRef(false);
  const pendingPDFRef = useRef(null);
  const initialFileIdRef = useRef(null);
  const importHandlerRef = useRef(null);
  const [section, setSection] = useState('process');
  const [folderId, setFolderId] = useState(null);
  const [showImports, setShowImports] = useState(false);
  const [filesystem, setFilesystem] = useState(() => FileSystemService.getAllFiles());
  const [importedFiles, setImportedFiles] = useState([]);
  const [query, setQuery] = useState('');
  const [extensionFilter, setExtensionFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('name');
  const [viewMode, setViewMode] = useState('grid');
  const [imageViewer, setImageViewer] = useState(null);
  const [imageAsset, setImageAsset] = useState(null);
  const [imageScale, setImageScale] = useState(1);
  const [imageRotation, setImageRotation] = useState(0);
  const [imageDimensions, setImageDimensions] = useState('');
  const [textPreview, setTextPreview] = useState(null);
  const [notice, setNotice] = useState('');

  const virtualFiles = useMemo(
    () =>
      filesystem
        .filter((item) => !item.isDeleted)
        .map((item) => ({
          ...item,
          extension: (item.extension || getExtension(item.name)).toLowerCase(),
          source: 'virtual',
        })),
    [filesystem],
  );
  const folders = useMemo(
    () => virtualFiles.filter((item) => item.type === 'folder'),
    [virtualFiles],
  );
  const currentFolder = folders.find((item) => item.id === folderId);
  const breadcrumbs = useMemo(() => {
    const result = [];
    let current = folders.find((item) => item.id === folderId);
    while (current) {
      result.unshift(current);
      current = folders.find((item) => item.id === current.parentId);
    }
    return result;
  }, [folderId, folders]);

  const directoryItems = useMemo(() => {
    const items = showImports
      ? importedFiles
      : virtualFiles.filter(
          (item) =>
            item.parentId === folderId &&
            (item.type === 'folder' ||
              (item.type === 'file' && SUPPORTED_EXTENSIONS.has(item.extension))),
        );
    const filtered = items.filter((item) => {
      if (item.type === 'folder') return !showImports;
      const matchesName = `${item.name} ${item.extension}`.toLowerCase().includes(query.trim().toLowerCase());
      const matchesExtension = extensionFilter === 'all' || item.extension === extensionFilter;
      return matchesName && matchesExtension;
    });
    return filtered.sort((first, second) => {
      if (first.type === 'folder' && second.type !== 'folder') return -1;
      if (second.type === 'folder' && first.type !== 'folder') return 1;
      if (sortOrder === 'date') {
        const firstDate = new Date(first.updatedAt || first.file?.lastModified || 0).getTime();
        const secondDate = new Date(second.updatedAt || second.file?.lastModified || 0).getTime();
        return secondDate - firstDate || first.name.localeCompare(second.name);
      }
      if (sortOrder === 'type') {
        return first.extension.localeCompare(second.extension) || first.name.localeCompare(second.name);
      }
      return first.name.localeCompare(second.name, 'es', { sensitivity: 'base' });
    }, []);
  }, [extensionFilter, folderId, importedFiles, query, showImports, sortOrder, virtualFiles]);

  const imageCatalog = useMemo(
    () => [
      ...virtualFiles.filter((item) => item.type === 'file' && IMAGE_EXTENSIONS.has(item.extension)),
      ...importedFiles.filter((item) => IMAGE_EXTENSIONS.has(item.extension)),
    ],
    [importedFiles, virtualFiles],
  );

  useEffect(() => {
    if (!notice) return undefined;
    const timeout = window.setTimeout(() => setNotice(''), 3500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    const handleFrameMessage = (event) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (event.data?.type === 'pdftext:import-file' && event.data.file instanceof File) {
        importHandlerRef.current?.([event.data.file], true);
      }
    };
    window.addEventListener('message', handleFrameMessage);
    return () => window.removeEventListener('message', handleFrameMessage);
  }, []);

  useEffect(() => {
    if (!imageViewer) {
      setImageAsset(null);
      return undefined;
    }
    let active = true;
    let objectUrl = '';
    setImageAsset({ loading: true, error: '' });
    setImageDimensions('');
    const load = async () => {
      try {
        const item = imageViewer.items[imageViewer.index];
        const file = item.file || (await createVirtualFile(item));
        objectUrl = URL.createObjectURL(file);
        if (active) setImageAsset({ file, objectUrl, loading: false, error: '' });
      } catch (error) {
        if (active) setImageAsset({ loading: false, error: error.message });
      }
    };
    load();
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [imageViewer]);

  const refreshFilesystem = () => {
    setFilesystem(FileSystemService.getAllFiles());
    setNotice('Listado del sistema actualizado.');
  };

  const handleFrameLoad = () => {
    frameReadyRef.current = true;
    if (pendingPDFRef.current && iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        { type: 'pdftext:open-file', file: pendingPDFRef.current },
        '*',
      );
      pendingPDFRef.current = null;
    }
  };

  const openPDF = (file) => {
    setSection('process');
    pendingPDFRef.current = file;
    if (frameReadyRef.current && iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage({ type: 'pdftext:open-file', file }, '*');
      pendingPDFRef.current = null;
    }
  };

  useEffect(() => {
    const initialFile = meta?.fileItem;
    if (!initialFile || initialFileIdRef.current === initialFile.id) return;
    initialFileIdRef.current = initialFile.id;
    if (getExtension(initialFile.name) !== 'pdf') return;
    createVirtualFile(initialFile)
      .then(openPDF)
      .catch((error) => {
        setNotice(`No se pudo abrir ${initialFile.name}: ${error.message}`);
      });
  }, [meta?.fileItem]);

  const openImage = (item, items = imageCatalog) => {
    const index = Math.max(
      0,
      items.findIndex((entry) => entry.id === item.id),
    );
    setImageScale(1);
    setImageRotation(0);
    setImageViewer({ items, index });
  };

  const openItem = async (item) => {
    if (item.type === 'folder') {
      setFolderId(item.id);
      setShowImports(false);
      setQuery('');
      return;
    }
    if (isImage(item)) {
      openImage(item);
      return;
    }
    if (item.extension === 'docx') {
      setNotice('DOCX no puede previsualizarse porque el simulador no tiene un lector compatible instalado.');
      return;
    }
    try {
      const file = item.file || (await createVirtualFile(item));
      if (item.extension === 'pdf') {
        openPDF(file);
      } else if (item.extension === 'txt') {
        setTextPreview({ name: item.name, text: await file.text() });
      } else {
        setNotice(`El formato .${item.extension} no se puede abrir en PDF Text Pro.`);
      }
    } catch (error) {
      setNotice(`No se pudo abrir ${item.name}: ${error.message}`);
    }
  };

  const addImportedFiles = (fileList, openSingle = false) => {
    const selected = Array.from(fileList || []).filter((file) =>
      SUPPORTED_EXTENSIONS.has(getExtension(file.name)),
    );
    if (!selected.length) {
      setNotice('No se encontraron archivos PDF, TXT, DOCX o imágenes compatibles.');
      return;
    }
    const records = selected.map((file) => ({
      id: `import_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name: file.name,
      extension: getExtension(file.name),
      size: file.size,
      updatedAt: new Date(file.lastModified).toISOString(),
      source: 'imported',
      file,
    }));
    setImportedFiles((current) => [...records, ...current]);
    setSection('explorer');
    setShowImports(true);
    setFolderId(null);
    if (openSingle && records.length === 1) {
      openItem(records[0]);
    } else {
      setNotice(`${records.length} archivo(s) importado(s) solo para esta sesión.`);
    }
  };
  importHandlerRef.current = addImportedFiles;

  const handleFileInput = (event) => {
    addImportedFiles(event.target.files, true);
    event.target.value = '';
  };

  const handleDrop = (event) => {
    event.preventDefault();
    addImportedFiles(event.dataTransfer.files, true);
  };

  const closeImageViewer = () => setImageViewer(null);
  const moveImage = (offset) => {
    if (!imageViewer?.items.length) return;
    const length = imageViewer.items.length;
    setImageViewer((current) => ({
      ...current,
      index: (current.index + offset + length) % length,
    }));
    setImageScale(1);
    setImageRotation(0);
  };

  const changeDirectory = (id) => {
    setShowImports(false);
    setFolderId(id);
    setQuery('');
  };

  const currentImage = imageViewer?.items[imageViewer.index];

  return (
    <div
      className="pdfpro"
      onDragOver={(event) => event.preventDefault()}
      onDrop={handleDrop}
    >
      <header className="pdfpro-toolbar">
        <div className="pdfpro-brand">
          <span className="pdfpro-brand-icon">
            <FileText size={19} />
          </span>
          <div>
            <strong>PDF Text Pro</strong>
            <span>Documentos y archivos</span>
          </div>
        </div>
        <nav className="pdfpro-tabs" aria-label="Secciones de PDF Text Pro">
          <button
            type="button"
            className={section === 'process' ? 'active' : ''}
            onClick={() => setSection('process')}
          >
            <FileText size={15} /> Procesar PDF
          </button>
          <button
            type="button"
            className={section === 'explorer' ? 'active' : ''}
            onClick={() => setSection('explorer')}
          >
            <FolderOpen size={15} /> Explorar archivos del equipo
          </button>
        </nav>
        <button
          type="button"
          className="pdfpro-import-button"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={15} /> Importar archivos
        </button>
        <input
          ref={fileInputRef}
          className="pdfpro-visually-hidden"
          type="file"
          multiple
          accept=".pdf,.txt,.docx,.jpg,.jpeg,.png,.webp,.gif,.bmp,.svg,application/pdf,text/plain,image/*"
          onChange={handleFileInput}
        />
      </header>

      <main className="pdfpro-workspace">
        <section className={`pdfpro-processing ${section === 'process' ? 'active' : ''}`}>
          <iframe
            ref={iframeRef}
            src="/assets/ocr/ocr.html"
            title="PDF Text Pro - Extractor de Texto"
            className="pdfpro-pdf-frame"
            sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals"
            onLoad={handleFrameLoad}
          />
        </section>

        <section className={`pdfpro-explorer ${section === 'explorer' ? 'active' : ''}`}>
          <aside className="pdfpro-sidebar">
            <p className="pdfpro-sidebar-label">Ubicaciones</p>
            <button
              type="button"
              className={!showImports && folderId === null ? 'selected' : ''}
              onClick={() => changeDirectory(null)}
            >
              <Home size={16} /> Este equipo
            </button>
            {folders
              .filter((folder) => folder.parentId === null)
              .map((folder) => (
                <button
                  type="button"
                  key={folder.id}
                  className={!showImports && folderId === folder.id ? 'selected' : ''}
                  onClick={() => changeDirectory(folder.id)}
                >
                  <Folder size={16} /> {folder.name}
                </button>
              ))}
            <p className="pdfpro-sidebar-label pdfpro-sidebar-spaced">Archivos temporales</p>
            <button
              type="button"
              className={showImports ? 'selected' : ''}
              onClick={() => setShowImports(true)}
            >
              <Upload size={16} /> Importados en esta sesión
              <span className="pdfpro-count">{importedFiles.length}</span>
            </button>
            <p className="pdfpro-sidebar-note">
              Los archivos importados se conservan solo mientras esta ventana permanezca abierta.
            </p>
          </aside>

          <div className="pdfpro-explorer-content">
            <div className="pdfpro-explorer-heading">
              <div>
                <div className="pdfpro-breadcrumbs">
                  <button type="button" onClick={() => changeDirectory(null)}>
                    Este equipo
                  </button>
                  {showImports ? (
                    <>
                      <ChevronRight size={14} />
                      <span>Importados en esta sesión</span>
                    </>
                  ) : (
                    breadcrumbs.map((folder) => (
                      <span className="pdfpro-crumb" key={folder.id}>
                        <ChevronRight size={14} />
                        <button type="button" onClick={() => changeDirectory(folder.id)}>
                          {folder.name}
                        </button>
                      </span>
                    ))
                  )}
                </div>
                <h1>{showImports ? 'Importados en esta sesión' : currentFolder?.name || 'Este equipo'}</h1>
              </div>
              <button
                type="button"
                className="pdfpro-icon-button"
                aria-label="Actualizar listado"
                title="Actualizar listado"
                onClick={refreshFilesystem}
              >
                <RefreshCw size={17} />
              </button>
            </div>

            <div className="pdfpro-explorer-controls">
              <label className="pdfpro-search">
                <Search size={16} />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Buscar archivos"
                  aria-label="Buscar archivos"
                />
              </label>
              <select
                value={extensionFilter}
                onChange={(event) => setExtensionFilter(event.target.value)}
                aria-label="Filtrar por formato"
              >
                <option value="all">Todos los formatos</option>
                {Array.from(SUPPORTED_EXTENSIONS).sort().map((extension) => (
                  <option value={extension} key={extension}>
                    .{extension.toUpperCase()}
                  </option>
                ))}
              </select>
              <select
                value={sortOrder}
                onChange={(event) => setSortOrder(event.target.value)}
                aria-label="Ordenar archivos"
              >
                <option value="name">Nombre A-Z</option>
                <option value="date">Fecha reciente</option>
                <option value="type">Tipo de archivo</option>
              </select>
              <div className="pdfpro-view-switch" aria-label="Modo de visualización">
                <button
                  type="button"
                  className={viewMode === 'grid' ? 'selected' : ''}
                  aria-label="Vista de cuadrícula"
                  onClick={() => setViewMode('grid')}
                >
                  <LayoutGrid size={16} />
                </button>
                <button
                  type="button"
                  className={viewMode === 'list' ? 'selected' : ''}
                  aria-label="Vista de lista"
                  onClick={() => setViewMode('list')}
                >
                  <List size={17} />
                </button>
              </div>
            </div>

            <div className="pdfpro-file-location">
              {showImports
                ? `${importedFiles.length} archivo(s) importado(s)`
                : 'Archivos internos del sistema de archivos virtual'}
            </div>

            <div className={`pdfpro-file-list ${viewMode}`}>
              {directoryItems.map((item) =>
                viewMode === 'grid' ? (
                  <button
                    type="button"
                    className="pdfpro-file-card"
                    key={item.id}
                    onDoubleClick={() => openItem(item)}
                    title={`Abrir ${item.name}`}
                  >
                    <span className="pdfpro-card-preview">
                      {item.type === 'folder' ? (
                        <Folder size={42} className="pdfpro-folder-icon" />
                      ) : isImage(item) ? (
                        <ImageThumbnail item={item} />
                      ) : (
                        <IconForFile extension={item.extension} size={38} />
                      )}
                    </span>
                    <span className="pdfpro-card-name">{item.name}</span>
                    <span className="pdfpro-card-meta">
                      {item.type === 'folder' ? 'Carpeta' : `${item.extension.toUpperCase()} · ${formatSize(getFileByteSize(item))}`}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="pdfpro-file-row"
                    key={item.id}
                    onDoubleClick={() => openItem(item)}
                  >
                    <span className="pdfpro-row-name">
                      {item.type === 'folder' ? (
                        <Folder size={19} className="pdfpro-folder-icon" />
                      ) : (
                        <IconForFile extension={item.extension} size={18} />
                      )}
                      {item.name}
                    </span>
                    <span>{item.type === 'folder' ? 'Carpeta' : item.extension.toUpperCase()}</span>
                    <span>{item.type === 'folder' ? '—' : formatSize(getFileByteSize(item))}</span>
                    <span>
                      <CalendarClock size={13} /> {formatDate(item.updatedAt)}
                    </span>
                  </button>
                ),
              )}
              {directoryItems.length === 0 && (
                <div className="pdfpro-empty">
                  <FolderOpen size={30} />
                  <strong>No hay archivos compatibles en esta ubicación</strong>
                  <span>
                    Explora otra carpeta o importa archivos desde tu dispositivo. Los archivos internos no se modifican.
                  </span>
                  <button type="button" onClick={() => fileInputRef.current?.click()}>
                    <Upload size={15} /> Importar archivos
                  </button>
                </div>
              )}
            </div>
            {viewMode === 'list' && directoryItems.length > 0 && (
              <div className="pdfpro-list-footer">
                <span>Nombre</span>
                <span>Tipo</span>
                <span>Tamaño</span>
                <span>Modificado</span>
              </div>
            )}
          </div>
        </section>
      </main>

      {imageViewer && (
        <section className="pdfpro-image-viewer" aria-label="Vista previa de imagen">
          <div className="pdfpro-viewer-toolbar">
            <div className="pdfpro-viewer-title">
              <button type="button" onClick={closeImageViewer} aria-label="Cerrar vista previa">
                <ArrowLeft size={18} />
              </button>
              <div>
                <strong>{currentImage?.name}</strong>
                <span>
                  {currentImage?.extension.toUpperCase()} ·{' '}
                  {formatSize(imageAsset?.file?.size ?? currentImage?.size)}
                  {imageDimensions ? ` · ${imageDimensions}` : ''}
                </span>
              </div>
            </div>
            <div className="pdfpro-viewer-actions">
              <button type="button" onClick={() => moveImage(-1)} aria-label="Imagen anterior">
                <ArrowLeft size={17} />
              </button>
              <span>
                {imageViewer.index + 1} / {imageViewer.items.length}
              </span>
              <button type="button" onClick={() => moveImage(1)} aria-label="Imagen siguiente">
                <ChevronRight size={17} />
              </button>
              <span className="pdfpro-action-divider" />
              <button
                type="button"
                onClick={() => setImageScale((scale) => Math.max(0.25, scale - 0.25))}
                aria-label="Reducir zoom"
              >
                <ZoomOut size={17} />
              </button>
              <span>{Math.round(imageScale * 100)}%</span>
              <button
                type="button"
                onClick={() => setImageScale((scale) => Math.min(4, scale + 0.25))}
                aria-label="Ampliar zoom"
              >
                <ZoomIn size={17} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setImageScale(1);
                  setImageRotation(0);
                }}
                aria-label="Ajustar imagen"
                title="Ajustar imagen"
              >
                <Maximize size={16} />
              </button>
              <button
                type="button"
                onClick={() => setImageRotation((rotation) => (rotation + 90) % 360)}
                aria-label="Rotar imagen"
                title="Rotar imagen"
              >
                <RotateCw size={16} />
              </button>
              <button type="button" onClick={closeImageViewer} aria-label="Cerrar">
                <X size={18} />
              </button>
            </div>
          </div>
          <div className="pdfpro-image-stage">
            {imageAsset?.loading && <span>Cargando vista previa…</span>}
            {imageAsset?.error && <span className="pdfpro-error">{imageAsset.error}</span>}
            {imageAsset?.objectUrl && (
              <img
                src={imageAsset.objectUrl}
                alt={currentImage?.name || 'Imagen seleccionada'}
                style={{ transform: `scale(${imageScale}) rotate(${imageRotation}deg)` }}
                onLoad={(event) =>
                  setImageDimensions(
                    `${event.currentTarget.naturalWidth} × ${event.currentTarget.naturalHeight} px`,
                  )
                }
              />
            )}
          </div>
        </section>
      )}

      {textPreview && (
        <section className="pdfpro-text-viewer" aria-label="Vista previa de texto">
          <div className="pdfpro-viewer-toolbar">
            <div className="pdfpro-viewer-title">
              <button type="button" onClick={() => setTextPreview(null)} aria-label="Volver al explorador">
                <ArrowLeft size={18} />
              </button>
              <div>
                <strong>{textPreview.name}</strong>
                <span>TXT · Vista previa de solo lectura</span>
              </div>
            </div>
            <button type="button" className="pdfpro-icon-button" onClick={() => setTextPreview(null)} aria-label="Cerrar">
              <X size={18} />
            </button>
          </div>
          <pre>{textPreview.text}</pre>
        </section>
      )}

      {notice && <div className="pdfpro-notice" role="status">{notice}</div>}
    </div>
  );
};

export { PDFTextProApp };
