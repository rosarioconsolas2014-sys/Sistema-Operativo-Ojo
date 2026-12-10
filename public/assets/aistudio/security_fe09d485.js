const WINDOWS_RESERVED_RE = /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(\..*)?$/i;

export function generateDeviceId() {
  const array = new Uint32Array(1);
  let num = 0;
  while (num < 100000000 || num > 999999999) {
    crypto.getRandomValues(array);
    num = 100000000 + (array[0] % 900000000);
  }
  return String(num);
}

export function generatePairingCode() {
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  const code = 100000 + (array[0] % 900000);
  return String(code);
}

export function formatDeviceId(id) {
  const digits = String(id || '').replace(/\D/g, '').slice(0, 9);
  if (digits.length !== 9) return digits || '000 000 000';
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 9)}`;
}

export function normalizeTargetQuery(input) {
  const trimmed = String(input || '').trim();
  const digits = trimmed.replace(/[\s-]/g, '');
  if (/^\d{9}$/.test(digits)) {
    return { type: 'id', value: digits };
  }
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(trimmed)) {
    return { type: 'ip', value: trimmed };
  }
  return { type: 'unknown', value: trimmed };
}

export function sanitizeRelativePath(rawPath) {
  if (typeof rawPath !== 'string') return 'archivo';
  const segments = rawPath
    .replace(/\\/g, '/')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .split('/')
    .filter((seg) => seg && seg !== '.' && seg !== '..')
    .map((seg) => {
      let clean = seg.replace(/[<>:"|?*]/g, '_').trim();
      if (!clean || WINDOWS_RESERVED_RE.test(clean)) {
        clean = `_${clean || 'archivo'}`;
      }
      return clean.slice(0, 180);
    })
    .filter(Boolean);

  return segments.length > 0 ? segments.join('/') : 'archivo';
}

export function resolveSafeFilename(filename, existingSet, policy = 'rename') {
  const cleanName = sanitizeRelativePath(filename).split('/').pop() || 'archivo';
  if (!existingSet || !existingSet.has(cleanName) || policy === 'overwrite') {
    return cleanName;
  }

  const lastDot = cleanName.lastIndexOf('.');
  const stem = lastDot > 0 ? cleanName.slice(0, lastDot) : cleanName;
  const ext = lastDot > 0 ? cleanName.slice(lastDot) : '';

  let counter = 1;
  let candidate = `${stem} (${counter})${ext}`;
  while (existingSet.has(candidate)) {
    counter += 1;
    candidate = `${stem} (${counter})${ext}`;
  }
  return candidate;
}

export function detectSystemInfo() {
  const ua = navigator.userAgent || '';
  const platform = navigator.userAgentData?.platform || navigator.platform || '';

  let os = 'Sistema de Escritorio';
  if (/Win/i.test(platform) || /Windows/i.test(ua)) {
    os = 'Windows 11 / 10';
  } else if (/Mac/i.test(platform) || /Macintosh/i.test(ua)) {
    os = 'macOS';
  } else if (/CrOS/i.test(ua)) {
    os = 'ChromeOS';
  } else if (/Linux/i.test(platform) || /Linux/i.test(ua)) {
    os = 'Linux';
  } else if (/Android/i.test(ua)) {
    os = 'Android';
  } else if (/iPhone|iPad/i.test(ua)) {
    os = 'iOS / iPadOS';
  }

  const shortOs = os.split(' ')[0];
  const supportsDirectoryPicker =
    typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';

  return {
    os,
    defaultDeviceName: `PC-${shortOs}`,
    supportsDirectoryPicker,
  };
}

export function formatBytes(bytes) {
  const num = Number(bytes) || 0;
  if (num === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(num) / Math.log(k)), sizes.length - 1);
  const value = num / Math.pow(k, i);
  return `${value >= 100 || i === 0 ? value.toFixed(0) : value.toFixed(2)} ${sizes[i]}`;
}

export function formatSpeed(bytesPerSec) {
  const num = Number(bytesPerSec) || 0;
  if (num <= 0) return '0 KB/s';
  return `${formatBytes(num)}/s`;
}

export function formatEta(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  if (!Number.isFinite(s) || s === 0) return '—';
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const remS = s % 60;
  if (m < 60) return `${m}m ${remS}s`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  return `${h}h ${remM}m`;
}

export function formatDateTime(isoString) {
  if (!isoString) return '—';
  try {
    return new Intl.DateTimeFormat('es-ES', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export function formatRelativeTime(isoString) {
  if (!isoString) return 'Nunca';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoString).getTime()) / 1000));
  if (diffSec < 15) return 'Ahora mismo';
  if (diffSec < 60) return `Hace ${diffSec} s`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `Hace ${min} min`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `Hace ${hr} h`;
  return formatDateTime(isoString);
}

// Recursively read dropped files and folders via webkitGetAsEntry
export async function extractFilesFromDataTransfer(dataTransfer) {
  const collected = [];

  async function readEntry(entry, prefix = '') {
    if (!entry) return;
    if (entry.isFile) {
      await new Promise((resolve) => {
        entry.file(
          (file) => {
            const rel = prefix ? `${prefix}/${file.name}` : file.name;
            collected.push({
              file,
              relativePath: sanitizeRelativePath(rel),
            });
            resolve();
          },
          () => resolve()
        );
      });
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      const dirPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
      const readAllEntries = async () => {
        const batch = await new Promise((resolve) => {
          reader.readEntries(
            (entries) => resolve(entries || []),
            () => resolve([])
          );
        });
        if (batch.length === 0) return;
        for (const child of batch) {
          await readEntry(child, dirPrefix);
        }
        await readAllEntries();
      };
      await readAllEntries();
    }
  }

  const items = Array.from(dataTransfer?.items || []);
  const entries = items
    .map((item) => (typeof item.webkitGetAsEntry === 'function' ? item.webkitGetAsEntry() : null))
    .filter(Boolean);

  if (entries.length > 0) {
    for (const entry of entries) {
      await readEntry(entry, '');
    }
    return collected;
  }

  const files = Array.from(dataTransfer?.files || []);
  return files.map((file) => ({
    file,
    relativePath: sanitizeRelativePath(file.webkitRelativePath || file.name),
  }));
}

export function normalizeFileList(fileList) {
  return Array.from(fileList || []).map((file) => ({
    file,
    relativePath: sanitizeRelativePath(file.webkitRelativePath || file.name),
  }));
}
