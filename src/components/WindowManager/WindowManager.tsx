import React, { Suspense, lazy } from 'react';
import { useOS } from '../../context/OSContext';
import { Window } from './Window';
import { ExplorerApp } from '../../apps/Explorer/ExplorerApp';
import { NotepadApp } from '../../apps/Notepad/NotepadApp';
import { CalculatorApp } from '../../apps/Calculator/CalculatorApp';
import { BrowserApp } from '../../apps/Browser/BrowserApp';
import { TaskManagerApp } from '../../apps/TaskManager/TaskManagerApp';
import { MediaPlayerApp } from '../../apps/MediaPlayer/MediaPlayerApp';
import { MediaViewerApp } from '../../apps/MediaViewer/MediaViewerApp';
import { CalendarApp } from '../../apps/Calendar/CalendarApp';
import { TerminalApp } from '../../apps/Terminal/TerminalApp';
import { RecycleBinApp } from '../../apps/RecycleBin/RecycleBinApp';
import { SettingsApp } from '../../apps/Settings/SettingsApp';
import { LibreOfficeApp } from '../../apps/LibreOffice/LibreOfficeApp';
import { WriterApp } from '../../apps/LibreOffice/WriterApp';
import { CalcApp } from '../../apps/LibreOffice/CalcApp';
import { ImpressApp } from '../../apps/LibreOffice/ImpressApp';
import { DrawApp } from '../../apps/LibreOffice/DrawApp';
import { BaseApp } from '../../apps/LibreOffice/BaseApp';
import { MathApp } from '../../apps/LibreOffice/MathApp';
import { MinesweeperApp } from '../../apps/Games/MinesweeperApp';
import { SolitaireApp } from '../../apps/Games/SolitaireApp';
import { SnakeApp } from '../../apps/Games/SnakeApp';
import { TetrisApp } from '../../apps/Games/TetrisApp';
import { PongApp } from '../../apps/Games/PongApp';
import { VamosCapiApp } from '../../apps/Games/VamosCapiApp';
import { HtmlAppViewer } from '../../apps/HtmlApp/HtmlAppViewer';
import { TestRedApp } from '../../apps/TestRed/TestRedApp';

const PaintApp = lazy(() =>
  import('../../apps/Paint/PaintApp').then((m) => ({ default: m.PaintApp })),
);
const OCRStudioApp = lazy(() =>
  import('../../apps/OCRStudio/OCRStudioApp').then((m) => ({
    default: m.OCRStudioApp,
  })),
);
const FormulariosStudioApp = lazy(() =>
  import('../../apps/FormulariosStudio/FormulariosStudioApp').then((m) => ({
    default: m.FormulariosStudioApp,
  })),
);
const WebcamTestApp = lazy(() =>
  import('../../apps/WebcamTest/WebcamTestApp').then((m) => ({
    default: m.WebcamTestApp,
  })),
);
const VoiceStudioApp = lazy(() =>
  import('../../apps/VoiceStudio/VoiceStudioApp').then((m) => ({
    default: m.VoiceStudioApp,
  })),
);
const FileDeskApp = lazy(() =>
  import('../../apps/FileDesk/FileDeskApp').then((m) => ({
    default: m.FileDeskApp,
  })),
);

const LazyAppFallback: React.FC = () => (
  <div className="flex-1 flex items-center justify-center bg-slate-50 text-slate-500 text-xs">
    Cargando aplicación...
  </div>
);

export const WindowManager: React.FC = () => {
  const { windows } = useOS();

  const renderAppContent = (win: typeof windows[0]) => {
    switch (win.appId) {
      case 'explorer':
        return <ExplorerApp windowId={win.id} meta={win.meta} />;
      case 'notepad':
        return <NotepadApp windowId={win.id} meta={win.meta} />;
      case 'calculator':
        return <CalculatorApp />;
      case 'browser':
        return <BrowserApp meta={win.meta} />;
      case 'taskmanager':
        return <TaskManagerApp />;
      case 'mediaplayer':
        return <MediaPlayerApp meta={win.meta} />;
      case 'mediaviewer':
        return <MediaViewerApp meta={win.meta} />;
      case 'calendar':
        return <CalendarApp />;
      case 'paint':
        return (
          <Suspense fallback={<LazyAppFallback />}>
            <PaintApp meta={win.meta} />
          </Suspense>
        );
      case 'terminal':
        return <TerminalApp windowId={win.id} />;
      case 'recyclebin':
        return <RecycleBinApp />;
      case 'settings':
        return <SettingsApp meta={win.meta} />;
      case 'libreoffice':
        return <LibreOfficeApp />;
      case 'writer':
        return <WriterApp meta={win.meta} />;
      case 'calc':
        return <CalcApp meta={win.meta} />;
      case 'impress':
        return <ImpressApp meta={win.meta} />;
      case 'draw':
        return <DrawApp meta={win.meta} />;
      case 'base':
        return <BaseApp meta={win.meta} />;
      case 'math':
        return <MathApp meta={win.meta} />;
      case 'minesweeper':
        return <MinesweeperApp />;
      case 'solitaire':
        return <SolitaireApp />;
      case 'snake':
        return <SnakeApp />;
      case 'tetris':
        return <TetrisApp />;
      case 'pong':
        return <PongApp />;
      case 'vamoscapi':
        return <VamosCapiApp />;
      case 'htmlapp':
        return <HtmlAppViewer meta={win.meta} />;
      case 'testred':
        return <TestRedApp />;
      case 'ocrstudio':
        return (
          <Suspense fallback={<LazyAppFallback />}>
            <OCRStudioApp />
          </Suspense>
        );
      case 'formulariosstudio':
        return (
          <Suspense fallback={<LazyAppFallback />}>
            <FormulariosStudioApp />
          </Suspense>
        );
      case 'webcamtest':
        return (
          <Suspense fallback={<LazyAppFallback />}>
            <WebcamTestApp />
          </Suspense>
        );
      case 'voicestudio':
        return (
          <Suspense fallback={<LazyAppFallback />}>
            <VoiceStudioApp />
          </Suspense>
        );
      case 'filedesk':
        return (
          <Suspense fallback={<LazyAppFallback />}>
            <FileDeskApp />
          </Suspense>
        );
      default:
        return (
          <div className="flex-1 flex items-center justify-center p-6 text-slate-500">
            Aplicación no encontrada
          </div>
        );
    }
  };

  return (
    <div id="window-manager-root" className="pointer-events-none">
      {windows.map((win) => (
        <div key={win.id} className="pointer-events-auto">
          <Window window={win}>
            {renderAppContent(win)}
          </Window>
        </div>
      ))}
    </div>
  );
};
