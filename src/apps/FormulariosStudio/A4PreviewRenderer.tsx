import React from 'react';
import { DocumentBlock, FormField, PageConfig } from './formulariosTypes';
import {
  getTodayIsoDate,
  interpolateText,
  paginateBlocksForA4,
  resolveBlockTableData,
} from './formulariosEngine';

interface A4PreviewRendererProps {
  blocks: DocumentBlock[];
  pageConfig: PageConfig;
  values: Record<string, unknown>;
  fields: FormField[];
  correlativeNumber: string;
  zoom?: number;
}

export const A4PreviewRenderer: React.FC<A4PreviewRendererProps> = ({
  blocks,
  pageConfig,
  values,
  fields,
  correlativeNumber,
  zoom = 0.85,
}) => {
  const pages = paginateBlocksForA4(blocks, pageConfig, values, fields);
  const isPortrait = pageConfig.orientation === 'portrait';
  const widthMm = isPortrait ? 210 : 297;
  const minHeightMm = isPortrait ? 297 : 210;

  const headerText = interpolateText(pageConfig.headerText, values);
  const footerText = interpolateText(pageConfig.footerText, values);

  const renderBlock = (block: DocumentBlock) => {
    switch (block.type) {
      case 'header_banner':
        return (
          <div
            key={block.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              background: '#f1f5f9',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              padding: '10px 14px',
              marginBottom: '12px',
            }}
          >
            {pageConfig.logoDataUrl && (
              <img
                src={pageConfig.logoDataUrl}
                alt="Logo institucional"
                style={{ width: '44px', height: '44px', objectFit: 'contain', flexShrink: 0 }}
              />
            )}
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: `${pageConfig.fontSizePt + 2}pt`,
                  color: '#0f172a',
                }}
              >
                {interpolateText(block.content, values)}
              </div>
              {block.subtitle && (
                <div
                  style={{
                    fontSize: `${Math.max(8, pageConfig.fontSizePt - 2)}pt`,
                    color: '#475569',
                    marginTop: '2px',
                  }}
                >
                  {interpolateText(block.subtitle, values)}
                </div>
              )}
            </div>
          </div>
        );

      case 'title':
        return (
          <h1
            key={block.id}
            style={{
              margin: '6px 0 10px',
              fontSize: `${pageConfig.fontSizePt + 5}pt`,
              fontWeight: 700,
              textAlign: block.align || 'left',
              color: '#0f172a',
            }}
          >
            {interpolateText(block.content, values)}
          </h1>
        );

      case 'subtitle':
        return (
          <h2
            key={block.id}
            style={{
              margin: '8px 0 6px',
              fontSize: `${pageConfig.fontSizePt + 1.5}pt`,
              fontWeight: 600,
              textAlign: block.align || 'left',
              color: '#1e293b',
            }}
          >
            {interpolateText(block.content, values)}
          </h2>
        );

      case 'divider':
        return (
          <hr
            key={block.id}
            style={{
              border: 'none',
              borderTop: '1px solid #cbd5e1',
              margin: '10px 0',
            }}
          />
        );

      case 'paragraph':
        return (
          <p
            key={block.id}
            style={{
              margin: '6px 0',
              lineHeight: 1.48,
              textAlign: block.align || 'left',
              whiteSpace: 'pre-wrap',
            }}
          >
            {interpolateText(block.content, values)}
          </p>
        );

      case 'table': {
        const { columns, rows } = resolveBlockTableData(block, values, fields);
        return (
          <div key={block.id} style={{ margin: '8px 0 12px' }}>
            {block.content && (
              <div style={{ fontWeight: 600, marginBottom: '4px', fontSize: `${pageConfig.fontSizePt}pt` }}>
                {interpolateText(block.content, values)}
              </div>
            )}
            <table className="fstudio-a4-table">
              <thead>
                <tr>
                  {columns.map((c, idx) => (
                    <th key={idx}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, rIdx) => (
                  <tr key={rIdx}>
                    {columns.map((_, cIdx) => (
                      <td key={cIdx}>{r[cIdx] ?? ''}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }

      case 'signature_block': {
        const sigUrl = block.signatureVariableKey
          ? String(values[block.signatureVariableKey] || '')
          : '';
        return (
          <div
            key={block.id}
            style={{
              margin: '18px auto 8px',
              textAlign: 'center',
              maxWidth: '250px',
            }}
          >
            {sigUrl ? (
              <img
                src={sigUrl}
                alt="Firma"
                style={{
                  maxHeight: '58px',
                  maxWidth: '180px',
                  objectFit: 'contain',
                  display: 'block',
                  margin: '0 auto 4px',
                }}
              />
            ) : (
              <div style={{ height: '42px' }} />
            )}
            <div
              style={{
                borderTop: '1px solid #475569',
                paddingTop: '4px',
                fontWeight: 600,
                fontSize: `${Math.max(8.5, pageConfig.fontSizePt - 1)}pt`,
              }}
            >
              {interpolateText(block.signatureCaption || 'Firma y aclaración', values)}
            </div>
            {block.content && (
              <div
                style={{
                  fontSize: `${Math.max(8, pageConfig.fontSizePt - 2)}pt`,
                  color: '#475569',
                  whiteSpace: 'pre-wrap',
                }}
              >
                {interpolateText(block.content, values)}
              </div>
            )}
          </div>
        );
      }

      case 'photo_block': {
        const photoUrl = block.photoVariableKey
          ? String(values[block.photoVariableKey] || '')
          : '';
        return (
          <div key={block.id} style={{ margin: '10px auto', textAlign: 'center' }}>
            {photoUrl ? (
              <img
                src={photoUrl}
                alt="Foto"
                style={{
                  maxHeight: '130px',
                  maxWidth: '210px',
                  borderRadius: '4px',
                  border: '1px solid #cbd5e1',
                  objectFit: 'contain',
                  display: 'inline-block',
                }}
              />
            ) : (
              <div
                style={{
                  width: '150px',
                  height: '100px',
                  border: '1px dashed #94a3b8',
                  borderRadius: '4px',
                  margin: '0 auto',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#94a3b8',
                  fontSize: '9pt',
                }}
              >
                Sin fotografía
              </div>
            )}
            <div
              style={{
                fontSize: `${Math.max(8, pageConfig.fontSizePt - 1.5)}pt`,
                color: '#475569',
                marginTop: '4px',
              }}
            >
              {interpolateText(block.photoCaption || block.content, values)}
            </div>
          </div>
        );
      }

      default:
        return null;
    }
  };

  return (
    <div className="fstudio-a4-stage">
      {pages.map((pageBlocks, pageIdx) => (
        <div
          key={pageIdx}
          style={{
            width: `${widthMm * zoom}mm`,
            minHeight: `${minHeightMm * zoom}mm`,
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <div
            className="fstudio-a4-page"
            style={{
              width: `${widthMm}mm`,
              minHeight: `${minHeightMm}mm`,
              padding: `${pageConfig.margins.top}mm ${pageConfig.margins.right}mm ${pageConfig.margins.bottom}mm ${pageConfig.margins.left}mm`,
              fontFamily: `'${pageConfig.fontFamily}', sans-serif`,
              fontSize: `${pageConfig.fontSizePt}pt`,
              transform: `scale(${zoom})`,
              transformOrigin: 'top center',
            }}
          >
            {/* Header */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '8pt',
                color: '#64748b',
                borderBottom: '1px solid #e2e8f0',
                paddingBottom: '4px',
                marginBottom: '10px',
              }}
            >
              <span>{headerText}</span>
              <span>
                {pageConfig.showAutoDateTime
                  ? `${correlativeNumber} · ${getTodayIsoDate()}`
                  : ''}
              </span>
            </div>

            {/* Body Blocks */}
            <div style={{ flex: 1 }}>{pageBlocks.map(renderBlock)}</div>

            {/* Footer */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '8pt',
                color: '#64748b',
                borderTop: '1px solid #e2e8f0',
                paddingTop: '4px',
                marginTop: '12px',
              }}
            >
              <span>{footerText}</span>
              <span>
                {pageConfig.showPageNumbers
                  ? `Página ${pageIdx + 1} de ${pages.length}`
                  : ''}
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
