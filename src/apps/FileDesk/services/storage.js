import { detectSystemInfo, generateDeviceId } from '../utils/security.js';

const STORAGE_KEYS = {
  IDENTITY: 'filedesk_identity_v1',
  SETTINGS: 'filedesk_settings_v1',
  FAVORITES: 'filedesk_favorites_v1',
  TRUSTED: 'filedesk_trusted_v1',
  BLOCKED: 'filedesk_blocked_v1',
  HISTORY: 'filedesk_history_v1',
};

function safeReadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeWriteJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadIdentity() {
  const sys = detectSystemInfo();
  const saved = safeReadJson(STORAGE_KEYS.IDENTITY, null);
  if (saved && /^\d{9}$/.test(saved.deviceId)) {
    return {
      deviceId: saved.deviceId,
      deviceName: saved.deviceName || sys.defaultDeviceName,
      userName: saved.userName || 'Usuario local',
      os: sys.os,
      status: ['available', 'busy', 'authorized_only'].includes(saved.status)
        ? saved.status
        : 'available',
    };
  }
  const fresh = {
    deviceId: generateDeviceId(),
    deviceName: sys.defaultDeviceName,
    userName: 'Usuario local',
    os: sys.os,
    status: 'available',
  };
  safeWriteJson(STORAGE_KEYS.IDENTITY, fresh);
  return fresh;
}

export function saveIdentity(identity) {
  safeWriteJson(STORAGE_KEYS.IDENTITY, identity);
}

export function loadSettings() {
  const defaults = {
    theme: 'light',
    downloadFolderLabel: 'Descargas del navegador (automático)',
    overwritePolicy: 'rename', // 'rename' | 'overwrite'
    requirePairingCode: true,
    autoAcceptTrusted: false,
    lanDiscovery: true,
    preferP2P: true,
    customStunUrl: 'stun:stun.l.google.com:19302',
    customTurnUrl: '',
    customTurnUser: '',
    customTurnPass: '',
  };
  const saved = safeReadJson(STORAGE_KEYS.SETTINGS, {});
  return { ...defaults, ...saved };
}

export function saveSettings(settings) {
  safeWriteJson(STORAGE_KEYS.SETTINGS, settings);
}

export function loadFavorites() {
  return safeReadJson(STORAGE_KEYS.FAVORITES, []);
}

export function saveFavorites(favorites) {
  safeWriteJson(STORAGE_KEYS.FAVORITES, favorites);
}

export function loadTrustedDevices() {
  return safeReadJson(STORAGE_KEYS.TRUSTED, []);
}

export function saveTrustedDevices(trusted) {
  safeWriteJson(STORAGE_KEYS.TRUSTED, trusted);
}

export function loadBlockedDevices() {
  return safeReadJson(STORAGE_KEYS.BLOCKED, []);
}

export function saveBlockedDevices(blocked) {
  safeWriteJson(STORAGE_KEYS.BLOCKED, blocked);
}

export function loadHistory() {
  return safeReadJson(STORAGE_KEYS.HISTORY, []);
}

export function saveHistory(history) {
  safeWriteJson(STORAGE_KEYS.HISTORY, history.slice(0, 300));
}
