import {
  FolderOpen,
  Globe,
  Laptop,
  RefreshCw,
  Shield,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { formatDeviceId } from '../utils/security.js';

export default function SettingsView({
  identity,
  onSaveIdentity,
  onRegenerateDeviceId,
  settings,
  onUpdateSettings,
  directoryHandle,
  directoryLabel,
  supportsDirectoryPicker,
  onPickDirectory,
  trustedDevices,
  blockedDevices,
  onRemoveTrusted,
  onRemoveBlocked,
}) {
  const [deviceName, setDeviceName] = useState(identity.deviceName);
  const [userName, setUserName] = useState(identity.userName);
  const [savedMsg, setSavedMsg] = useState(false);

  const handleSaveProfile = (e) => {
    e.preventDefault();
    onSaveIdentity({
      ...identity,
      deviceName: deviceName.trim() || identity.deviceName,
      userName: userName.trim() || identity.userName,
    });
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* 1. Device Identity */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-[#161B22]">
        <div className="flex items-center gap-2.5">
          <Laptop className="h-5 w-5 text-[#D92B3A]" />
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
            Identidad del equipo
          </h2>
        </div>

        <form onSubmit={handleSaveProfile} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="settings-device-name"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Nombre del dispositivo
            </label>
            <input
              id="settings-device-name"
              type="text"
              maxLength={48}
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-[#D92B3A] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0D1117] dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="settings-user-name"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Nombre de usuario visible
            </label>
            <input
              id="settings-user-name"
              type="text"
              maxLength={40}
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-[#D92B3A] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0D1117] dark:text-slate-100"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 sm:col-span-2 pt-2">
            <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
              <span>
                ID asignado:{' '}
                <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatDeviceId(identity.deviceId)}
                </strong>
              </span>
              <button
                type="button"
                onClick={onRegenerateDeviceId}
                className="inline-flex items-center gap-1 font-medium text-[#D92B3A] hover:underline"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Generar nuevo ID</span>
              </button>
            </div>

            <div className="flex items-center gap-3">
              {savedMsg && (
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  Cambios guardados
                </span>
              )}
              <button
                type="submit"
                className="rounded-xl bg-[#D92B3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C0202E]"
              >
                Guardar identidad
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* 2. Downloads & Overwrite Protection */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-[#161B22]">
        <div className="flex items-center gap-2.5">
          <FolderOpen className="h-5 w-5 text-[#D92B3A]" />
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
            Carpeta de descargas y protección de archivos
          </h2>
        </div>

        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Carpeta de destino predeterminada
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {directoryHandle ? directoryLabel : 'Descargas estándar del navegador'}
              </p>
            </div>
            {supportsDirectoryPicker && (
              <button
                type="button"
                onClick={onPickDirectory}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                Seleccionar carpeta
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Protección contra sobrescritura accidental
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Define qué hacer cuando un archivo recibido ya existe en la carpeta de destino.
              </p>
            </div>
            <select
              value={settings.overwritePolicy}
              onChange={(e) => onUpdateSettings({ overwritePolicy: e.target.value })}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-[#0D1117] dark:text-slate-100"
            >
              <option value="rename">Renombrar automáticamente (archivo (1).ext)</option>
              <option value="overwrite">Permitir reemplazo directo</option>
            </select>
          </div>
        </div>
      </section>

      {/* 3. Security & Authorization */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-[#161B22]">
        <div className="flex items-center gap-2.5">
          <Shield className="h-5 w-5 text-[#D92B3A]" />
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
            Seguridad y dispositivos autorizados
          </h2>
        </div>

        <div className="mt-5 space-y-4 divide-y divide-slate-100 dark:divide-slate-800">
          <label className="flex items-center justify-between gap-4 pt-1 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Exigir código de vinculación temporal (6 dígitos)
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Los equipos desconocidos deberán introducir tu código temporal para solicitar conexión.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.requirePairingCode}
              onChange={(e) => onUpdateSettings({ requirePairingCode: e.target.checked })}
              className="h-4 w-4 accent-[#D92B3A]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 pt-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Aceptar conexiones de dispositivos autorizados automáticamente
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                La autorización de cada transferencia de archivos sigue mostrándose para tu seguridad.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.autoAcceptTrusted}
              onChange={(e) => onUpdateSettings({ autoAcceptTrusted: e.target.checked })}
              className="h-4 w-4 accent-[#D92B3A]"
            />
          </label>

          {/* Authorized & Blocked Lists */}
          <div className="grid grid-cols-1 gap-6 pt-5 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Equipos autorizados ({trustedDevices.length})
              </h3>
              {trustedDevices.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">Ningún dispositivo autorizado aún.</p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200/80 dark:divide-slate-800 dark:border-slate-800">
                  {trustedDevices.map((d) => (
                    <li key={d.deviceId} className="flex items-center justify-between px-3 py-2 text-xs">
                      <span>
                        <strong className="text-slate-800 dark:text-slate-200">{d.deviceName}</strong>{' '}
                        <span className="font-mono text-slate-500">
                          ({formatDeviceId(d.deviceId)})
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveTrusted(d.deviceId)}
                        className="text-rose-600 hover:text-rose-700"
                        title="Revocar autorización"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Equipos bloqueados ({blockedDevices.length})
              </h3>
              {blockedDevices.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">Ningún dispositivo bloqueado.</p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200/80 dark:divide-slate-800 dark:border-slate-800">
                  {blockedDevices.map((d) => (
                    <li key={d.deviceId} className="flex items-center justify-between px-3 py-2 text-xs">
                      <span>
                        <strong className="text-slate-800 dark:text-slate-200">{d.deviceName}</strong>{' '}
                        <span className="font-mono text-slate-500">
                          ({formatDeviceId(d.deviceId)})
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveBlocked(d.deviceId)}
                        className="text-slate-600 hover:underline dark:text-slate-300"
                      >
                        Desbloquear
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Network & Appearance */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-[#161B22]">
        <div className="flex items-center gap-2.5">
          <Globe className="h-5 w-5 text-[#D92B3A]" />
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
            Red, WebRTC y apariencia
          </h2>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex items-center justify-between gap-4 rounded-xl border border-slate-200/80 p-3.5 dark:border-slate-800 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Preferir transferencia P2P directa (WebRTC)
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Si falla el NAT, cambia automáticamente al servidor intermediario Relay.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.preferP2P}
              onChange={(e) => onUpdateSettings({ preferP2P: e.target.checked })}
              className="h-4 w-4 accent-[#D92B3A]"
            />
          </label>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200/80 p-3.5 dark:border-slate-800">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Tema visual</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Colores claros u oscuros estilo Windows 11
              </p>
            </div>
            <select
              value={settings.theme}
              onChange={(e) => onUpdateSettings({ theme: e.target.value })}
              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-[#0D1117] dark:text-slate-100"
            >
              <option value="light">Claro</option>
              <option value="dark">Oscuro</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="custom-stun-url"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Servidor STUN (WebRTC ICE)
            </label>
            <input
              id="custom-stun-url"
              type="text"
              value={settings.customStunUrl}
              onChange={(e) => onUpdateSettings({ customStunUrl: e.target.value })}
              placeholder="stun:stun.l.google.com:19302"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 font-mono text-xs text-slate-900 focus:border-[#D92B3A] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0D1117] dark:text-slate-100"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
