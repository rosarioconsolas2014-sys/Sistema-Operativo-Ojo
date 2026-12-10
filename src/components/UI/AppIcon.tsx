import React, { useId } from 'react';
import {
  Folder,
  FileText,
  Calculator,
  Globe,
  Activity,
  PlayCircle,
  Calendar,
  Palette,
  Terminal,
  Trash2,
  Settings,
  HelpCircle,
  File,
  Bomb,
  Gamepad2,
  Layers,
  CircleDot,
  QrCode,
  ScanText,
  Map as MapIcon,
  BookOpen,
  ShieldAlert,
  ClipboardList,
  FileSearch,
} from 'lucide-react';
import { LibreOfficeIcon } from './LibreOfficeIcons';
import { OCRStudioIcon } from '../../apps/OCRStudio/OCRStudioIcon';
import { FormulariosStudioIcon } from '../../apps/FormulariosStudio/FormulariosStudioIcon';
import { WebcamTestIcon } from '../../apps/WebcamTest/WebcamTestIcon';
import { VoiceStudioIcon } from '../../apps/VoiceStudio/VoiceStudioIcon';
import { FileDeskIcon } from '../../apps/FileDesk/FileDeskIcon';

interface AppIconProps {
  name: string;
  className?: string;
  size?: number;
}

export const WindowsLogo: React.FC<{ size?: number; className?: string }> = ({ size = 20, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
  >
    <path d="M2.5 3.5h8.8v8.4H2.5zm9.8 0H21.5v8.4h-9.2zM2.5 12.9h8.8v8.4H2.5zm9.8 0H21.5v8.4h-9.2z" />
  </svg>
);

export const TestRedIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => {
  const gradId = `testred-bg-${useId().replace(/:/g, '')}`;
  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} role="img" aria-label="Test Red" fill="none">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#06b6d4" />
            <stop offset="55%" stopColor="#2563eb" />
            <stop offset="100%" stopColor="#7c3aed" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${gradId})`} />
        <path
          d="M17 42A17 17 0 0 1 47 42"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M11 32H21L26 20L33 43L39 27L43 32H53"
          stroke="#ffffff"
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="32" cy="16" r="3.5" fill="#67e8f9" />
      </svg>
    </div>
  );
};

export const AppIcon: React.FC<AppIconProps> = ({ name, className = '', size = 24 }) => {
  switch (name) {
    case 'windows':
      return <WindowsLogo size={size} className={className} />;
    case 'folder':
      return (
        <div className="relative inline-flex items-center justify-center">
          <Folder size={size} className={`text-amber-500 fill-amber-400/30 ${className}`} />
        </div>
      );
    case 'file-text':
      return (
        <div className="relative inline-flex items-center justify-center">
          <FileText size={size} className={`text-blue-500 fill-blue-100 dark:fill-blue-950 ${className}`} />
        </div>
      );
    case 'calculator':
      return (
        <div className="relative inline-flex items-center justify-center">
          <Calculator size={size} className={`text-emerald-500 ${className}`} />
        </div>
      );
    case 'globe':
      return (
        <div className="relative inline-flex items-center justify-center">
          <Globe size={size} className={`text-cyan-500 ${className}`} />
        </div>
      );
    case 'activity':
      return (
        <div className="relative inline-flex items-center justify-center">
          <Activity size={size} className={`text-teal-500 ${className}`} />
        </div>
      );
    case 'play-circle':
      return (
        <div className="relative inline-flex items-center justify-center">
          <PlayCircle size={size} className={`text-rose-500 fill-rose-500/20 ${className}`} />
        </div>
      );
    case 'mediaviewer':
      return (
        <div className="relative inline-flex items-center justify-center">
          <svg width={size} height={size} viewBox="0 0 32 32" className={className} fill="none">
            <rect x="3" y="4" width="20" height="22" rx="3.5" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.5" />
            <rect x="8" y="8" width="21" height="19" rx="3.5" fill="#ffffff" stroke="#2563eb" strokeWidth="1.5" />
            <path d="M11 23L15.5 17.5L19.5 21.5L22.5 18.5L26 23H11Z" fill="#0ea5e9" />
            <circle cx="14.5" cy="13.5" r="2" fill="#f59e0b" />
            <rect x="19" y="12" width="7" height="2" rx="1" fill="#cbd5e1" />
            <rect x="19" y="15.5" width="5" height="1.8" rx="0.9" fill="#cbd5e1" />
          </svg>
        </div>
      );
    case 'testred':
      return <TestRedIcon size={size} className={className} />;
    case 'calendar':
      return (
        <div className="relative inline-flex items-center justify-center">
          <Calendar size={size} className={`text-indigo-500 ${className}`} />
        </div>
      );
    case 'palette':
      return (
        <div className="relative inline-flex items-center justify-center">
          <Palette size={size} className={`text-fuchsia-500 ${className}`} />
        </div>
      );
    case 'terminal':
      return (
        <div className="relative inline-flex items-center justify-center">
          <Terminal size={size} className={`text-slate-800 dark:text-slate-200 ${className}`} />
        </div>
      );
    case 'trash-2':
      return (
        <div className="relative inline-flex items-center justify-center">
          <Trash2 size={size} className={`text-slate-600 dark:text-slate-400 ${className}`} />
        </div>
      );
    case 'settings':
      return (
        <div className="relative inline-flex items-center justify-center">
          <Settings size={size} className={`text-slate-700 dark:text-slate-300 ${className}`} />
        </div>
      );
    case 'file':
      return (
        <div className="relative inline-flex items-center justify-center">
          <File size={size} className={`text-slate-500 ${className}`} />
        </div>
      );
    case 'minesweeper':
      return (
        <div className="relative inline-flex items-center justify-center p-0.5 rounded-sm bg-gradient-to-br from-slate-200 to-slate-400 dark:from-slate-700 dark:to-slate-800 shadow-xs">
          <Bomb size={size} className={`text-rose-500 dark:text-rose-400 ${className}`} />
        </div>
      );
    case 'solitaire':
      return (
        <div className="relative inline-flex items-center justify-center">
          <svg width={size} height={size} viewBox="0 0 24 24" className={className} fill="none">
            <rect x="3" y="2" width="14" height="18" rx="2" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
            <rect x="7" y="4" width="14" height="18" rx="2" fill="#f8fafc" stroke="#dc2626" strokeWidth="1.5" />
            <text x="10" y="11" fill="#dc2626" fontSize="7" fontWeight="bold" fontFamily="sans-serif">A</text>
            <text x="14" y="16" fill="#dc2626" fontSize="10" fontWeight="bold">♥</text>
          </svg>
        </div>
      );
    case 'snake':
      return (
        <div className="relative inline-flex items-center justify-center">
          <svg width={size} height={size} viewBox="0 0 24 24" className={className} fill="none">
            <rect width="24" height="24" rx="4" fill="#064e3b" />
            <circle cx="8" cy="8" r="3" fill="#10b981" />
            <circle cx="14" cy="8" r="3" fill="#34d399" />
            <circle cx="14" cy="14" r="3" fill="#6ee7b7" />
            <circle cx="8" cy="14" r="3" fill="#a7f3d0" />
            <circle cx="16" cy="16" r="2.5" fill="#f43f5e" />
          </svg>
        </div>
      );
    case 'tetris':
      return (
        <div className="relative inline-flex items-center justify-center">
          <svg width={size} height={size} viewBox="0 0 24 24" className={className}>
            <rect x="2" y="2" width="20" height="20" rx="3" fill="#0f172a" />
            <rect x="4" y="12" width="5" height="5" rx="1" fill="#06b6d4" />
            <rect x="9.5" y="12" width="5" height="5" rx="1" fill="#06b6d4" />
            <rect x="15" y="12" width="5" height="5" rx="1" fill="#06b6d4" />
            <rect x="9.5" y="6.5" width="5" height="5" rx="1" fill="#a855f7" />
            <rect x="4" y="6.5" width="5" height="5" rx="1" fill="#eab308" />
          </svg>
        </div>
      );
    case 'pong':
      return (
        <div className="relative inline-flex items-center justify-center">
          <svg width={size} height={size} viewBox="0 0 24 24" className={className}>
            <rect width="24" height="24" rx="4" fill="#090d16" />
            <line x1="12" y1="2" x2="12" y2="22" stroke="#334155" strokeWidth="1.5" strokeDasharray="2 2" />
            <rect x="3" y="6" width="2" height="7" rx="1" fill="#38bdf8" />
            <rect x="19" y="11" width="2" height="7" rx="1" fill="#f43f5e" />
            <circle cx="10" cy="10" r="1.5" fill="#ffffff" />
          </svg>
        </div>
      );
    case 'vamoscapi':
      return (
        <div
          className={`relative inline-flex items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-fuchsia-600 via-pink-500 to-orange-500 p-0.5 shadow-sm ${className}`}
          style={{ width: size, height: size }}
        >
          <div className="w-full h-full rounded-[6px] overflow-hidden bg-white flex items-center justify-center">
            <img
              src="/assets/aistudio/images_827690c6.jpg"
              alt="Vamos Capi"
              className="w-full h-full object-cover object-top"
            />
          </div>
        </div>
      );
    case 'gamepad':
    case 'games':
      return (
        <div className="relative inline-flex items-center justify-center">
          <Gamepad2 size={size} className={`text-violet-500 ${className}`} />
        </div>
      );
    case 'ocr':
      return (
        <div className="relative inline-flex items-center justify-center p-1 rounded-lg bg-blue-600/15 text-blue-600 dark:text-blue-400">
          <ScanText size={size * 0.85} className={className} />
        </div>
      );
    case 'ocrstudio':
      return <OCRStudioIcon size={size} className={className} />;
    case 'formulariosstudio':
      return <FormulariosStudioIcon size={size} className={className} />;
    case 'webcamtest':
      return <WebcamTestIcon size={size} className={className} />;
    case 'voicestudio':
      return <VoiceStudioIcon size={size} className={className} />;
    case 'filedesk':
      return <FileDeskIcon size={size} className={className} />;
    case 'qrstudio':
      return (
        <div className="relative inline-flex items-center justify-center p-1 rounded-lg bg-slate-800/15 dark:bg-white/10 text-slate-800 dark:text-slate-100">
          <QrCode size={size * 0.85} className={className} />
        </div>
      );
    case 'croquis':
      return (
        <div className="relative inline-flex items-center justify-center p-1 rounded-lg bg-red-600/15 text-red-600 dark:text-red-400">
          <MapIcon size={size * 0.85} className={className} />
        </div>
      );
    case 'sumario':
      return (
        <div className="relative inline-flex items-center justify-center p-1 rounded-lg bg-indigo-600/15 text-indigo-600 dark:text-indigo-400">
          <BookOpen size={size * 0.85} className={className} />
        </div>
      );
    case 'servicios-adicionales':
      return (
        <div className="relative inline-flex items-center justify-center p-1 rounded-lg bg-emerald-600/15 text-emerald-600 dark:text-emerald-400">
          <ShieldAlert size={size * 0.85} className={className} />
        </div>
      );
    case 'servicios-guardias':
      return (
        <div className="relative inline-flex items-center justify-center p-1 rounded-lg bg-amber-600/15 text-amber-600 dark:text-amber-400">
          <ClipboardList size={size * 0.85} className={className} />
        </div>
      );
    case 'metadatos':
      return (
        <div className="relative inline-flex items-center justify-center p-1 rounded-lg bg-cyan-600/15 text-cyan-600 dark:text-cyan-400">
          <FileSearch size={size * 0.85} className={className} />
        </div>
      );
    case 'libreoffice':
    case 'writer':
    case 'calc':
    case 'impress':
    case 'draw':
    case 'base':
    case 'math':
      return <LibreOfficeIcon app={name} size={size} className={className} />;
    default:
      return <HelpCircle size={size} className={`text-slate-500 ${className}`} />;
  }
};
