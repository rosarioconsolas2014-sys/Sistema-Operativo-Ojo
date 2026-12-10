import { FileItem } from '../types/os';

const STORAGE_KEY = 'win11_filesystem_v1';

const DEFAULT_FILES: FileItem[] = [
  // Root folders
  {
    id: 'folder_desktop',
    name: 'Escritorio',
    type: 'folder',
    parentId: null,
    path: '/Escritorio',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isSystem: true,
  },
  {
    id: 'folder_documents',
    name: 'Documentos',
    type: 'folder',
    parentId: null,
    path: '/Documentos',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isSystem: true,
  },
  {
    id: 'folder_downloads',
    name: 'Descargas',
    type: 'folder',
    parentId: null,
    path: '/Descargas',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isSystem: true,
  },
  {
    id: 'folder_pictures',
    name: 'Imágenes',
    type: 'folder',
    parentId: null,
    path: '/Imágenes',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isSystem: true,
  },
  {
    id: 'folder_music',
    name: 'Música',
    type: 'folder',
    parentId: null,
    path: '/Música',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isSystem: true,
  },
  // Desktop items
  {
    id: 'file_welcome',
    name: 'Bienvenido a Windows 11.txt',
    type: 'file',
    parentId: 'folder_desktop',
    path: '/Escritorio/Bienvenido a Windows 11.txt',
    extension: 'txt',
    content: `========================================================
BIENVENIDO AL SIMULADOR DE WINDOWS 11
========================================================

¡Hola! Has iniciado sesión en el Windows Desktop Simulator.

Este sistema operativo virtual cuenta con:
- Administrador de ventanas flotantes con arrastre y redimensionado.
- Barra de tareas interactiva con menú de inicio y centro de notificaciones.
- Explorador de archivos con soporte para crear, mover y editar archivos.
- Bloc de notas completo con edición y guardado.
- Calculadora con modo estándar e historial de operaciones.
- Navegador web con navegación por pestañas y marcadores.
- Administrador de tareas con métricas de rendimiento y monitor de procesos.
- Reproductor multimedia con soporte para audio y video.
- Calendario interactivo con agenda de eventos.
- Paint con herramientas de dibujo y descarga en PNG.
- Símbolo del sistema (Terminal) con comandos simulados.
- Papelera de reciclaje con restauración de archivos.
- Panel de Configuración para personalizar fondos, temas y colores.

¡Disfruta explorando todas las aplicaciones!`,
    size: 980,
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'file_guide',
    name: 'Guía de Atajos y Consejos.txt',
    type: 'file',
    parentId: 'folder_desktop',
    path: '/Escritorio/Guía de Atajos y Consejos.txt',
    extension: 'txt',
    content: `CONSEJOS RÁPIDOS:

1. Doble clic en cualquier icono del escritorio para abrir la aplicación.
2. Clic derecho en el escritorio para abrir el Menú Contextual (crear carpetas, archivos de texto, personalizar).
3. Arrastra las ventanas desde la barra de título superior para moverlas libremente.
4. Redimensiona ventanas jalando de los bordes o esquinas.
5. Puedes maximizar una ventana haciendo doble clic en su barra de título.
6. En la barra de tareas inferior tienes el Menú de Inicio, Búsqueda, Configuración Rápida y Notificaciones.
7. Tus cambios en archivos, notas y configuraciones se guardan automáticamente en tu navegador.`,
    size: 620,
    createdAt: new Date(Date.now() - 72000000).toISOString(),
    updatedAt: new Date(Date.now() - 72000000).toISOString(),
  },
  {
    id: 'folder_proyectos_desktop',
    name: 'Mis Proyectos',
    type: 'folder',
    parentId: 'folder_desktop',
    path: '/Escritorio/Mis Proyectos',
    createdAt: new Date(Date.now() - 36000000).toISOString(),
    updatedAt: new Date(Date.now() - 36000000).toISOString(),
  },
  {
    id: 'file_proyectos_info',
    name: 'ideas_2026.txt',
    type: 'file',
    parentId: 'folder_proyectos_desktop',
    path: '/Escritorio/Mis Proyectos/ideas_2026.txt',
    extension: 'txt',
    content: `- Proyecto Sistema Operativo Web: En desarrollo activo.
- Soporte para multitarea fluida y ventanas redimensionables.
- Modo oscuro y fondos Fluent Design completados.`,
    size: 154,
    createdAt: new Date(Date.now() - 18000000).toISOString(),
    updatedAt: new Date(Date.now() - 18000000).toISOString(),
  },
  // Documents items
  {
    id: 'file_doc1',
    name: 'Presupuesto_Anual.txt',
    type: 'file',
    parentId: 'folder_documents',
    path: '/Documentos/Presupuesto_Anual.txt',
    extension: 'txt',
    content: `PRESUPUESTO ESTIMADO 2026
-------------------------
Hardware & Equipos:   $2,400 USD
Licencias de Software:  $750 USD
Servidores & Cloud:    $1,200 USD
Total Estimado:        $4,350 USD`,
    size: 180,
    createdAt: new Date(Date.now() - 120000000).toISOString(),
    updatedAt: new Date(Date.now() - 120000000).toISOString(),
  },
  // Downloads items
  {
    id: 'file_download_manual',
    name: 'manual_windows11.txt',
    type: 'file',
    parentId: 'folder_downloads',
    path: '/Descargas/manual_windows11.txt',
    extension: 'txt',
    content: `Manual de usuario básico de la interfaz de escritorio virtual.`,
    size: 64,
    createdAt: new Date(Date.now() - 50000000).toISOString(),
    updatedAt: new Date(Date.now() - 50000000).toISOString(),
  },
];

const SYSTEM_DESKTOP_ENTRIES: FileItem[] = [
  {
    id: 'folder_juegos',
    name: 'Juegos',
    type: 'folder',
    parentId: 'folder_desktop',
    path: '/Escritorio/Juegos',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
    icon: 'games',
  },
  {
    id: 'game_minesweeper',
    name: 'Buscaminas',
    type: 'file',
    parentId: 'folder_juegos',
    path: '/Escritorio/Juegos/Buscaminas',
    extension: 'app',
    size: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
    icon: 'minesweeper',
    appId: 'minesweeper',
  },
  {
    id: 'game_solitaire',
    name: 'Solitario',
    type: 'file',
    parentId: 'folder_juegos',
    path: '/Escritorio/Juegos/Solitario',
    extension: 'app',
    size: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
    icon: 'solitaire',
    appId: 'solitaire',
  },
  {
    id: 'game_snake',
    name: 'Snake',
    type: 'file',
    parentId: 'folder_juegos',
    path: '/Escritorio/Juegos/Snake',
    extension: 'app',
    size: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
    icon: 'snake',
    appId: 'snake',
  },
  {
    id: 'game_tetris',
    name: 'Tetris',
    type: 'file',
    parentId: 'folder_juegos',
    path: '/Escritorio/Juegos/Tetris',
    extension: 'app',
    size: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
    icon: 'tetris',
    appId: 'tetris',
  },
  {
    id: 'game_pong',
    name: 'Pong',
    type: 'file',
    parentId: 'folder_juegos',
    path: '/Escritorio/Juegos/Pong',
    extension: 'app',
    size: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
    icon: 'pong',
    appId: 'pong',
  },
  {
    id: 'game_vamoscapi',
    name: 'Vamos Capi',
    type: 'file',
    parentId: 'folder_juegos',
    path: '/Escritorio/Juegos/Vamos Capi',
    extension: 'app',
    size: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
    icon: 'vamoscapi',
    appId: 'vamoscapi',
  },
  {
    id: 'folder_comisaria',
    name: 'Comisaria',
    type: 'folder',
    parentId: 'folder_desktop',
    path: '/Escritorio/Comisaria',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
    icon: 'folder',
  },
  {
    id: 'html_croquis_vial',
    name: 'Croquis Vial.html',
    type: 'file',
    parentId: 'folder_comisaria',
    path: '/Escritorio/Comisaria/Croquis Vial.html',
    extension: 'html',
    size: 74814,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
    icon: 'croquis',
    htmlAppId: 'croquis-vial',
    htmlUrl: '/apps/comisaria/Croquis Vial.html',
  },
  {
    id: 'html_libro_sumario',
    name: 'LIBRO DE SUMARIO.html',
    type: 'file',
    parentId: 'folder_comisaria',
    path: '/Escritorio/Comisaria/LIBRO DE SUMARIO.html',
    extension: 'html',
    size: 20796,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
    icon: 'sumario',
    htmlAppId: 'libro-sumario',
    htmlUrl: '/apps/comisaria/LIBRO DE SUMARIO.html',
  },
  {
    id: 'html_servicios_adicionales',
    name: 'SERVICIOS ADICIONALES.html',
    type: 'file',
    parentId: 'folder_comisaria',
    path: '/Escritorio/Comisaria/SERVICIOS ADICIONALES.html',
    extension: 'html',
    size: 35987,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
    icon: 'servicios-adicionales',
    htmlAppId: 'servicios-adicionales',
    htmlUrl: '/apps/comisaria/SERVICIOS ADICIONALES.html',
  },
  {
    id: 'html_servicios_guardias',
    name: 'Servicios y Guardias.html',
    type: 'file',
    parentId: 'folder_comisaria',
    path: '/Escritorio/Comisaria/Servicios y Guardias.html',
    extension: 'html',
    size: 57815,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
    icon: 'servicios-guardias',
    htmlAppId: 'servicios-guardias',
    htmlUrl: '/apps/comisaria/Servicios y Guardias.html',
  },
  {
    id: 'folder_investigacion',
    name: 'Investigacion',
    type: 'folder',
    parentId: 'folder_desktop',
    path: '/Escritorio/Investigacion',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
    icon: 'folder',
  },
  {
    id: 'html_metadatos',
    name: 'Metadatos',
    type: 'file',
    parentId: 'folder_investigacion',
    path: '/Escritorio/Investigacion/Metadatos.html',
    extension: 'html',
    size: 8500,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
    icon: 'metadatos',
    htmlAppId: 'metadatos',
    htmlUrl: '/apps/investigacion/Metadatos.html',
  },
];

const INITIAL_FILES: FileItem[] = [...DEFAULT_FILES, ...SYSTEM_DESKTOP_ENTRIES];

function ensureSystemEntries(files: FileItem[]): { files: FileItem[]; changed: boolean } {
  let changed = false;
  const result = [...files];

  for (const sysEntry of SYSTEM_DESKTOP_ENTRIES) {
    const idx = result.findIndex(f => f.id === sysEntry.id);
    if (idx === -1) {
      result.push(sysEntry);
      changed = true;
    } else {
      const curr = result[idx];
      if (
        curr.isDeleted ||
        curr.parentId !== sysEntry.parentId ||
        curr.htmlUrl !== sysEntry.htmlUrl ||
        curr.htmlAppId !== sysEntry.htmlAppId ||
        curr.appId !== sysEntry.appId ||
        curr.icon !== sysEntry.icon ||
        !curr.isSystem
      ) {
        result[idx] = {
          ...curr,
          parentId: sysEntry.parentId,
          path: sysEntry.path,
          isSystem: true,
          isDeleted: false,
          icon: sysEntry.icon,
          ...(sysEntry.appId ? { appId: sysEntry.appId } : {}),
          ...(sysEntry.htmlAppId ? { htmlAppId: sysEntry.htmlAppId } : {}),
          ...(sysEntry.htmlUrl ? { htmlUrl: sysEntry.htmlUrl } : {}),
        };
        changed = true;
      }
    }
  }

  return { files: result, changed };
}

export class FileSystemService {
  private static currentUserId: string | null = null;

  public static setCurrentUserId(uid: string | null): void {
    this.currentUserId = uid;
  }

  private static getStorageKey(): string {
    return this.currentUserId ? `win11_filesystem_${this.currentUserId}` : STORAGE_KEY;
  }

  public static setStoredFiles(files: FileItem[]): void {
    const ensured = ensureSystemEntries(files);
    this.saveFiles(ensured.files);
  }

  private static getStoredFiles(): FileItem[] {
    try {
      const key = this.getStorageKey();
      const data = localStorage.getItem(key);
      if (data) {
        const parsed: FileItem[] = JSON.parse(data);
        const ensured = ensureSystemEntries(parsed);
        if (ensured.changed) {
          this.saveFiles(ensured.files);
        }
        return ensured.files;
      }
    } catch (e) {
      console.error('Error loading filesystem from localStorage:', e);
    }
    this.saveFiles(INITIAL_FILES);
    return INITIAL_FILES;
  }

  private static saveFiles(files: FileItem[]): void {
    try {
      const key = this.getStorageKey();
      localStorage.setItem(key, JSON.stringify(files));
    } catch (e) {
      console.error('Error saving filesystem to localStorage:', e);
    }
  }

  public static getAllFiles(): FileItem[] {
    return this.getStoredFiles();
  }

  public static getFolderItems(parentId: string | null): FileItem[] {
    const files = this.getStoredFiles();
    return files.filter(f => f.parentId === parentId && !f.isDeleted);
  }

  public static getDesktopItems(): FileItem[] {
    return this.getFolderItems('folder_desktop');
  }

  public static getRecycleBinItems(): FileItem[] {
    const files = this.getStoredFiles();
    return files.filter(f => f.isDeleted);
  }

  public static getItemById(id: string): FileItem | undefined {
    const files = this.getStoredFiles();
    return files.find(f => f.id === id);
  }

  public static createFolder(parentId: string | null, name: string): FileItem {
    const files = this.getStoredFiles();
    const parent = parentId ? files.find(f => f.id === parentId) : null;
    const parentPath = parent ? parent.path : '';
    const newPath = `${parentPath}/${name}`.replace('//', '/');

    const newFolder: FileItem = {
      id: `folder_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      name,
      type: 'folder',
      parentId,
      path: newPath,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    files.push(newFolder);
    this.saveFiles(files);
    return newFolder;
  }

  public static createFile(
    parentId: string | null,
    name: string,
    content: string = '',
    extension: string = 'txt'
  ): FileItem {
    const files = this.getStoredFiles();
    const parent = parentId ? files.find(f => f.id === parentId) : null;
    const parentPath = parent ? parent.path : '';
    const fullName = name.includes('.') ? name : `${name}.${extension}`;
    const newPath = `${parentPath}/${fullName}`.replace('//', '/');

    const newFile: FileItem = {
      id: `file_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      name: fullName,
      type: 'file',
      parentId,
      path: newPath,
      extension: fullName.split('.').pop() || extension,
      content,
      size: new Blob([content]).size,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    files.push(newFile);
    this.saveFiles(files);
    return newFile;
  }

  public static updateFile(id: string, updates: Partial<FileItem>): FileItem | null {
    const files = this.getStoredFiles();
    const index = files.findIndex(f => f.id === id);
    if (index === -1) return null;

    files[index] = {
      ...files[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    this.saveFiles(files);
    return files[index];
  }

  public static updateFileContent(id: string, content: string): FileItem | null {
    const files = this.getStoredFiles();
    const index = files.findIndex(f => f.id === id);
    if (index === -1) return null;

    files[index] = {
      ...files[index],
      content,
      size: new Blob([content]).size,
      updatedAt: new Date().toISOString(),
    };

    this.saveFiles(files);
    return files[index];
  }

  public static renameItem(id: string, newName: string): FileItem | null {
    const files = this.getStoredFiles();
    const index = files.findIndex(f => f.id === id);
    if (index === -1) return null;

    const oldItem = files[index];
    const pathParts = oldItem.path.split('/');
    pathParts[pathParts.length - 1] = newName;
    const newPath = pathParts.join('/');

    files[index] = {
      ...oldItem,
      name: newName,
      path: newPath,
      updatedAt: new Date().toISOString(),
    };

    this.saveFiles(files);
    return files[index];
  }

  public static moveToRecycleBin(id: string): boolean {
    const files = this.getStoredFiles();
    const index = files.findIndex(f => f.id === id);
    if (index === -1) return false;

    // Do not allow deleting system root folders
    if (files[index].isSystem) return false;

    files[index] = {
      ...files[index],
      isDeleted: true,
      updatedAt: new Date().toISOString(),
    };

    this.saveFiles(files);
    return true;
  }

  public static restoreFromRecycleBin(id: string): boolean {
    const files = this.getStoredFiles();
    const index = files.findIndex(f => f.id === id);
    if (index === -1) return false;

    files[index] = {
      ...files[index],
      isDeleted: false,
      updatedAt: new Date().toISOString(),
    };

    this.saveFiles(files);
    return true;
  }

  public static deletePermanently(id: string): boolean {
    let files = this.getStoredFiles();
    const initialLen = files.length;
    files = files.filter(f => f.id !== id);
    if (files.length !== initialLen) {
      this.saveFiles(files);
      return true;
    }
    return false;
  }

  public static emptyRecycleBin(): void {
    const files = this.getStoredFiles().filter(f => !f.isDeleted);
    this.saveFiles(files);
  }

  public static resetToDefault(): void {
    this.saveFiles(INITIAL_FILES);
  }
}
