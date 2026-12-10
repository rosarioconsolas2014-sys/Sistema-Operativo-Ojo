import React from 'react';

interface HtmlAppViewerProps {
  meta?: {
    url?: string;
    customTitle?: string;
    htmlAppId?: string;
  };
}

export const HtmlAppViewer: React.FC<HtmlAppViewerProps> = ({ meta }) => {
  const src = meta?.url ? encodeURI(meta.url) : 'about:blank';
  const title = meta?.customTitle || 'Aplicación HTML';

  return (
    <div className="flex-1 w-full h-full bg-white overflow-hidden flex flex-col">
      <iframe
        src={src}
        title={title}
        className="w-full h-full border-0 flex-1 bg-white"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-downloads"
      />
    </div>
  );
};
