import React from 'react';
import { FileItem } from '../../types/os';
import { AppIcon } from './AppIcon';
import {
  classifyFile,
  FileClassification,
  useImageThumbnail,
} from '../../utils/fileVisuals';
import {
  FileText,
  FileSpreadsheet,
  FileVideo,
  FileAudio,
  FileCode,
  FileArchive,
  FileImage,
  FileJson,
  File,
  Link2,
  Presentation,
  Table2,
  Code2,
} from 'lucide-react';

interface FileThumbnailOrIconProps {
  file: FileItem;
  size: number;
  variant?: 'desktop' | 'grid' | 'compact';
  showExtBadge?: boolean;
}

const DifferentiatedFileIcon: React.FC<{
  classification: FileClassification;
  size: number;
  showExtBadge?: boolean;
}> = ({ classification, size, showExtBadge = true }) => {
  const { category, badgeText, accentColor } = classification;
  const isCompact = size <= 24;

  // Compact icon mode (Lista / Detalles)
  if (isCompact) {
    const iconProps = { size, strokeWidth: 2, style: { color: accentColor } };
    switch (category) {
      case 'image':
        return <FileImage {...iconProps} />;
      case 'pdf':
        return <FileText {...iconProps} />;
      case 'text':
      case 'markdown':
      case 'rtf':
      case 'document':
        return <FileText {...iconProps} />;
      case 'spreadsheet':
      case 'csv':
        return <FileSpreadsheet {...iconProps} />;
      case 'presentation':
        return <Presentation {...iconProps} />;
      case 'json':
        return <FileJson {...iconProps} />;
      case 'xml':
      case 'code':
        return <FileCode {...iconProps} />;
      case 'video':
        return <FileVideo {...iconProps} />;
      case 'audio':
        return <FileAudio {...iconProps} />;
      case 'archive':
        return <FileArchive {...iconProps} />;
      case 'shortcut':
        return <Link2 {...iconProps} />;
      default:
        return <File {...iconProps} />;
    }
  }

  // Medium / Large Windows 11 Document Card Icon with Folded Corner, Glyphs & Badge
  const glyphSize = Math.max(14, Math.round(size * 0.42));

  const renderGlyph = () => {
    switch (category) {
      case 'image':
        return <FileImage size={glyphSize} style={{ color: accentColor }} strokeWidth={1.9} />;
      case 'pdf':
        return (
          <svg width={glyphSize} height={glyphSize} viewBox="0 0 24 24" fill="none">
            <path
              d="M12 4.5C11.2 4.5 10.6 5.4 10.9 6.6C11.3 8.1 12.6 10.2 14.3 12.1C15.9 13.8 17.6 14.9 18.7 14.7C19.6 14.5 19.7 13.5 18.8 13C17.4 12.3 14.8 12.9 12.1 14.1C9.5 15.2 6.8 16.9 5.5 18.3C4.8 19.1 5.3 19.9 6.2 19.6C7.6 19 9.3 16.9 10.8 14C12.3 11.2 13.1 8 13.1 6C13.1 5 12.6 4.5 12 4.5Z"
              stroke="#E5484D"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        );
      case 'markdown':
        return (
          <div
            className="font-extrabold tracking-tight leading-none flex items-center gap-0.5"
            style={{ color: accentColor, fontSize: Math.max(11, Math.round(size * 0.27)) }}
          >
            <span>M</span>
            <span className="text-[0.8em]">↓</span>
          </div>
        );
      case 'rtf':
        return (
          <div
            className="font-serif font-bold leading-none flex items-baseline gap-0.5"
            style={{ color: accentColor, fontSize: Math.max(12, Math.round(size * 0.32)) }}
          >
            <span>A</span>
            <span className="font-sans text-[0.55em] opacity-80">≡</span>
          </div>
        );
      case 'document':
        return (
          <div
            className="font-bold leading-none flex items-center justify-center rounded-sm px-1 py-0.5 text-white"
            style={{
              backgroundColor: accentColor,
              fontSize: Math.max(10, Math.round(size * 0.25)),
            }}
          >
            W
          </div>
        );
      case 'text':
        return (
          <div className="flex flex-col gap-[3px] w-[58%]">
            <div className="h-[2.5px] w-full rounded-full" style={{ backgroundColor: accentColor }} />
            <div className="h-[2.5px] w-5/6 rounded-full opacity-75" style={{ backgroundColor: accentColor }} />
            <div className="h-[2.5px] w-4/6 rounded-full opacity-60" style={{ backgroundColor: accentColor }} />
          </div>
        );
      case 'csv':
        return <Table2 size={glyphSize} style={{ color: accentColor }} strokeWidth={2} />;
      case 'spreadsheet':
        return <FileSpreadsheet size={glyphSize} style={{ color: accentColor }} strokeWidth={1.9} />;
      case 'presentation':
        return <Presentation size={glyphSize} style={{ color: accentColor }} strokeWidth={1.9} />;
      case 'json':
        return <FileJson size={glyphSize} style={{ color: accentColor }} strokeWidth={1.9} />;
      case 'xml':
        return <Code2 size={glyphSize} style={{ color: accentColor }} strokeWidth={2} />;
      case 'video':
        return <FileVideo size={glyphSize} style={{ color: accentColor }} strokeWidth={1.9} />;
      case 'audio':
        return <FileAudio size={glyphSize} style={{ color: accentColor }} strokeWidth={1.9} />;
      case 'code':
        return <FileCode size={glyphSize} style={{ color: accentColor }} strokeWidth={1.9} />;
      case 'archive':
        return <FileArchive size={glyphSize} style={{ color: accentColor }} strokeWidth={1.9} />;
      case 'shortcut':
        return <Link2 size={glyphSize} style={{ color: accentColor }} strokeWidth={1.9} />;
      default:
        return <File size={glyphSize} style={{ color: accentColor }} strokeWidth={1.9} />;
    }
  };

  const docWidth = Math.round(size * 0.82);
  const docHeight = Math.round(size * 0.96);

  return (
    <div
      className="relative flex items-center justify-center select-none"
      style={{ width: size, height: size }}
    >
      {/* Document Sheet Body */}
      <div
        className="relative flex flex-col items-center justify-center rounded-md bg-white dark:bg-slate-800 border border-slate-300/90 dark:border-slate-600/80 shadow-xs overflow-hidden"
        style={{
          width: docWidth,
          height: docHeight,
        }}
      >
        {/* Top Accent Strip */}
        <div
          className="absolute top-0 inset-x-0 h-[3px]"
          style={{ backgroundColor: accentColor }}
        />

        {/* Folded Top-Right Corner */}
        <div
          className="absolute top-0 right-0 w-2.5 h-2.5 bg-slate-200/90 dark:bg-slate-700 border-b border-l border-slate-300/80 dark:border-slate-600/80 rounded-bl-[3px]"
        />

        {/* Center Category Glyph */}
        <div className="flex-1 w-full flex items-center justify-center pt-1 pb-2.5">
          {renderGlyph()}
        </div>

        {/* Bottom Extension Pill */}
        {showExtBadge && badgeText && (
          <div
            className="absolute bottom-0.5 inset-x-1 rounded-[3px] text-center font-bold uppercase tracking-wider text-white leading-tight py-[1px] truncate"
            style={{
              backgroundColor: accentColor,
              fontSize: size >= 54 ? '9px' : size >= 40 ? '8px' : '7px',
            }}
          >
            {badgeText}
          </div>
        )}
      </div>
    </div>
  );
};

export const FileThumbnailOrIcon: React.FC<FileThumbnailOrIconProps> = ({
  file,
  size,
  variant = 'grid',
  showExtBadge = true,
}) => {
  const classification = classifyFile(file);
  const thumb = useImageThumbnail(file, classification);

  // Preserve custom app / htmlapp / folder icons
  if (file.type === 'folder') {
    return <AppIcon name={file.icon || 'folder'} size={size} />;
  }

  if (file.appId || file.htmlAppId) {
    return <AppIcon name={file.icon || 'globe'} size={size} />;
  }

  // Real Image Thumbnail
  if (classification.category === 'image' && thumb.status === 'ready' && thumb.url) {
    const isCompact = variant === 'compact' || size <= 24;
    const radiusClass = isCompact ? 'rounded-[4px]' : 'rounded-md';
    const fitClass = thumb.isTransparentOrVector ? 'object-contain p-0.5' : 'object-cover';

    return (
      <div
        className={`relative overflow-hidden ${radiusClass} bg-slate-200/70 dark:bg-slate-800/80 border border-black/15 dark:border-white/20 shadow-xs flex items-center justify-center shrink-0`}
        style={{ width: size, height: size }}
      >
        <img
          src={thumb.url}
          alt={file.name}
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={thumb.markBroken}
          className={`w-full h-full ${fitClass} select-none`}
        />

        {!isCompact && showExtBadge && classification.badgeText && size >= 40 && (
          <span
            className="absolute bottom-0.5 right-0.5 px-1 py-[0.5px] rounded-[3px] text-[8px] font-bold uppercase tracking-wide text-white bg-slate-950/70 backdrop-blur-[2px] border border-white/15 leading-tight pointer-events-none"
          >
            {classification.badgeText}
          </span>
        )}
      </div>
    );
  }

  // Fallback for loading/broken images OR differentiated document/media icon
  return (
    <DifferentiatedFileIcon
      classification={classification}
      size={size}
      showExtBadge={showExtBadge}
    />
  );
};
