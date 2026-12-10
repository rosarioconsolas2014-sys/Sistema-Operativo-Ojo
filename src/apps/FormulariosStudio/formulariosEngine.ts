import { jsPDF } from 'jspdf';
import {
  AlignmentType,
  BorderStyle,
  convertMillimetersToTwip,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  PageNumber,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import {
  DocumentBlock,
  DocumentTemplate,
  FormField,
  FormRecord,
  GeneratedDocument,
  PageConfig,
  ReusableList,
} from './formulariosTypes';
import { BUILTIN_TEMPLATES, DEFAULT_REUSABLE_LISTS } from './formulariosTemplates';

const TEMPLATES_KEY = 'win11_fstudio_templates_v1';
const HISTORY_KEY = 'win11_fstudio_history_v1';
const LISTS_KEY = 'win11_fstudio_lists_v1';
const DRAFT_KEY = 'win11_fstudio_draft_v1';

export interface StudioDraftState {
  templateId: string;
  docTitle: string;
  folder: string;
  records: FormRecord[];
  activeRecordIndex: number;
  updatedAt: string;
}

// ==================== PERSISTENCE ====================

export function loadTemplates(): DocumentTemplate[] {
  try {
    const raw = localStorage.getItem(TEMPLATES_KEY);
    if (!raw) return BUILTIN_TEMPLATES.map((t) => ({ ...t }));
    const parsed = JSON.parse(raw) as DocumentTemplate[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return BUILTIN_TEMPLATES.map((t) => ({ ...t }));
    }
    const byId = new Map<string, DocumentTemplate>();
    BUILTIN_TEMPLATES.forEach((t) => byId.set(t.id, { ...t }));
    parsed.forEach((t) => {
      if (t && t.id) byId.set(t.id, t);
    });
    return Array.from(byId.values());
  } catch {
    return BUILTIN_TEMPLATES.map((t) => ({ ...t }));
  }
}

export function saveTemplates(templates: DocumentTemplate[]): void {
  try {
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(templates));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function loadHistory(): GeneratedDocument[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistory(docs: GeneratedDocument[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(docs));
  } catch {
    // ignore storage quota errors
  }
}

export function loadReusableLists(): ReusableList[] {
  try {
    const raw = localStorage.getItem(LISTS_KEY);
    if (!raw) return DEFAULT_REUSABLE_LISTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_REUSABLE_LISTS;
  } catch {
    return DEFAULT_REUSABLE_LISTS;
  }
}

export function saveReusableLists(lists: ReusableList[]): void {
  try {
    localStorage.setItem(LISTS_KEY, JSON.stringify(lists));
  } catch {
    // ignore
  }
}

export function loadDraft(): StudioDraftState | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StudioDraftState;
  } catch {
    return null;
  }
}

export function saveDraft(draft: StudioDraftState): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // ignore
  }
}

// ==================== DATE, CORRELATIVE & HELPERS ====================

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentTimeHM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function formatCorrelative(prefix: string, nextNum: number): string {
  return `${prefix || 'DOC-'}${String(Math.max(1, nextNum)).padStart(5, '0')}`;
}

export function createRecordFromTemplate(template: DocumentTemplate): FormRecord {
  const values: Record<string, unknown> = {};
  const today = getTodayIsoDate();
  const nowHM = getCurrentTimeHM();

  for (const field of template.fields) {
    if (field.type === 'divider' || field.type === 'heading' || field.type === 'info') {
      continue;
    }
    if (field.type === 'table') {
      const colCount = Math.max(1, field.columns?.length || 3);
      values[field.variableKey] = [Array.from({ length: colCount }, () => '')];
    } else if (field.type === 'checkbox') {
      values[field.variableKey] = field.defaultValue
        ? field.defaultValue.split(',').map((s) => s.trim()).filter(Boolean)
        : [];
    } else if (field.type === 'date') {
      values[field.variableKey] = field.defaultValue || (field.variableKey === 'FECHA' ? today : '');
    } else if (field.type === 'time') {
      values[field.variableKey] = field.defaultValue || (field.variableKey === 'HORA' ? nowHM : '');
    } else {
      values[field.variableKey] = field.defaultValue ?? '';
    }
  }

  return {
    id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    values,
  };
}

// ==================== FORMULA ENGINE (SAFE PARSER) ====================

function parseLocaleNumber(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  const s = String(val ?? '').trim();
  if (!s) return 0;
  // Handle "1.234,56" vs "1234.56"
  const cleaned = s.replace(/[^0-9,.-]/g, '');
  if (!cleaned) return 0;
  let normalized = cleaned;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    normalized = cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')
      ? cleaned.replace(/\./g, '').replace(',', '.')
      : cleaned.replace(/,/g, '');
  } else if (cleaned.includes(',')) {
    normalized = cleaned.replace(',', '.');
  }
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
}

function getTableRows(rawVal: unknown): string[][] {
  if (Array.isArray(rawVal)) {
    return rawVal.map((row) => (Array.isArray(row) ? row.map((c) => String(c ?? '')) : []));
  }
  return [];
}

function evaluateArithmeticExpression(expr: string): number {
  let pos = 0;
  const str = expr.replace(/\s+/g, '');

  const parseExpr = (): number => {
    let left = parseTerm();
    while (pos < str.length && (str[pos] === '+' || str[pos] === '-')) {
      const op = str[pos++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parseFactor();
    while (pos < str.length && (str[pos] === '*' || str[pos] === '/')) {
      const op = str[pos++];
      const right = parseFactor();
      if (op === '*') left = left * right;
      else left = right === 0 ? 0 : left / right;
    }
    return left;
  };

  const parseFactor = (): number => {
    if (pos < str.length && str[pos] === '+') {
      pos++;
      return parseFactor();
    }
    if (pos < str.length && str[pos] === '-') {
      pos++;
      return -parseFactor();
    }
    if (pos < str.length && str[pos] === '(') {
      pos++;
      const val = parseExpr();
      if (pos < str.length && str[pos] === ')') pos++;
      return val;
    }
    const start = pos;
    while (pos < str.length && /[0-9.]/.test(str[pos])) pos++;
    const numStr = str.slice(start, pos);
    const n = Number(numStr);
    return Number.isFinite(n) ? n : 0;
  };

  const result = parseExpr();
  return Number.isFinite(result) ? Math.round(result * 100) / 100 : 0;
}

export function evaluateFormula(
  formula: string,
  fields: FormField[],
  values: Record<string, unknown>,
): string {
  const trimmed = (formula || '').trim();
  if (!trimmed) return '0';

  // SUMA(TABLE_KEY.ColName)
  const sumaMatch = trimmed.match(/^SUMA\(\s*([A-Za-z0-9_]+)\.([^)]+)\s*\)$/i);
  if (sumaMatch) {
    const [, tableKey, colRef] = sumaMatch;
    const field = fields.find((f) => f.variableKey.toUpperCase() === tableKey.toUpperCase());
    const rows = getTableRows(values[field?.variableKey || tableKey]);
    const cols = field?.columns || [];
    let colIdx = cols.findIndex((c) => c.trim().toLowerCase() === colRef.trim().toLowerCase());
    if (colIdx < 0 && /^\d+$/.test(colRef.trim())) {
      colIdx = Math.max(0, Number(colRef.trim()) - 1);
    }
    if (colIdx < 0) colIdx = cols.length > 0 ? cols.length - 1 : 0;
    const sum = rows.reduce((acc, row) => acc + parseLocaleNumber(row[colIdx]), 0);
    const rounded = Math.round(sum * 100) / 100;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
  }

  // CONTAR(TABLE_KEY)
  const contarMatch = trimmed.match(/^CONTAR\(\s*([A-Za-z0-9_]+)\s*\)$/i);
  if (contarMatch) {
    const [, tableKey] = contarMatch;
    const field = fields.find((f) => f.variableKey.toUpperCase() === tableKey.toUpperCase());
    const rows = getTableRows(values[field?.variableKey || tableKey]);
    const nonEmptyCount = rows.filter((r) => r.some((cell) => cell.trim() !== '')).length;
    return String(nonEmptyCount);
  }

  // Generic arithmetic using {{VAR}} or VAR
  let expr = trimmed.replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (_, k) =>
    String(parseLocaleNumber(values[k])),
  );
  expr = expr.replace(/\b([A-Za-z_][A-Za-z0-9_]*)\b/g, (key) => {
    if (key in values) return String(parseLocaleNumber(values[key]));
    return '0';
  });

  if (/^[0-9+\-*/().\s]+$/.test(expr)) {
    const res = evaluateArithmeticExpression(expr);
    return Number.isInteger(res) ? String(res) : res.toFixed(2);
  }

  return '0';
}

export function computeRecordValues(
  template: DocumentTemplate,
  rawValues: Record<string, unknown>,
  correlativeNumber: string,
): Record<string, unknown> {
  const computed: Record<string, unknown> = {
    ...rawValues,
    NRO_CORRELATIVO: correlativeNumber,
    FECHA_ACTUAL: getTodayIsoDate(),
    HORA_ACTUAL: getCurrentTimeHM(),
  };

  for (const field of template.fields) {
    if (field.type === 'calculated' && field.formula) {
      computed[field.variableKey] = evaluateFormula(field.formula, template.fields, computed);
    }
  }
  return computed;
}

// ==================== CONDITIONAL VISIBILITY & VALIDATION ====================

function normalizeValueAsString(val: unknown): string {
  if (Array.isArray(val)) return val.join(', ');
  if (val === null || val === undefined) return '';
  return String(val);
}

export function isFieldVisible(field: FormField, values: Record<string, unknown>): boolean {
  const rule = field.conditional;
  if (!rule || !rule.fieldKey) return true;
  const actual = normalizeValueAsString(values[rule.fieldKey]).trim().toLowerCase();
  const target = (rule.value || '').trim().toLowerCase();

  switch (rule.operator) {
    case 'not_empty':
      return actual.length > 0;
    case 'equals':
      return actual === target;
    case 'not_equals':
      return actual !== target;
    case 'contains':
      return actual.includes(target);
    default:
      return true;
  }
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  summary: string[];
}

export function validateRecord(
  template: DocumentTemplate,
  values: Record<string, unknown>,
): ValidationResult {
  const errors: Record<string, string> = {};
  const summary: string[] = [];

  for (const field of template.fields) {
    if (
      field.type === 'divider' ||
      field.type === 'heading' ||
      field.type === 'info' ||
      field.type === 'calculated'
    ) {
      continue;
    }
    if (!isFieldVisible(field, values)) continue;

    const raw = values[field.variableKey];

    if (field.type === 'table') {
      const rows = getTableRows(raw);
      const hasContent = rows.some((r) => r.some((c) => c.trim() !== ''));
      if (field.required && !hasContent) {
        const msg = `La tabla "${field.label}" debe contener al menos una fila completa.`;
        errors[field.variableKey] = msg;
        summary.push(msg);
      }
      continue;
    }

    if (field.type === 'checkbox') {
      const arr = Array.isArray(raw) ? raw : [];
      if (field.required && arr.length === 0) {
        const msg = `Seleccioná al menos una opción en "${field.label}".`;
        errors[field.variableKey] = msg;
        summary.push(msg);
      }
      continue;
    }

    const strVal = normalizeValueAsString(raw).trim();

    if (field.required && !strVal) {
      const msg = `El campo "${field.label}" es obligatorio.`;
      errors[field.variableKey] = msg;
      summary.push(msg);
      continue;
    }

    if (!strVal) continue;

    if (field.type === 'dni') {
      const digits = strVal.replace(/[\s.-]/g, '');
      if (!/^\d{7,9}$/.test(digits)) {
        const msg = `"${field.label}" debe tener entre 7 y 9 dígitos numéricos.`;
        errors[field.variableKey] = msg;
        summary.push(msg);
      }
    }

    if (field.type === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(strVal)) {
        const msg = `"${field.label}" no tiene un formato de correo válido.`;
        errors[field.variableKey] = msg;
        summary.push(msg);
      }
    }

    if (field.type === 'date') {
      if (Number.isNaN(Date.parse(strVal))) {
        const msg = `"${field.label}" debe ser una fecha válida.`;
        errors[field.variableKey] = msg;
        summary.push(msg);
      }
    }

    if (field.type === 'number') {
      const n = Number(strVal.replace(',', '.'));
      if (Number.isNaN(n)) {
        const msg = `"${field.label}" debe ser numérico.`;
        errors[field.variableKey] = msg;
        summary.push(msg);
      } else {
        if (field.validation?.min !== undefined && n < field.validation.min) {
          const msg = `"${field.label}" no puede ser menor a ${field.validation.min}.`;
          errors[field.variableKey] = msg;
          summary.push(msg);
        }
        if (field.validation?.max !== undefined && n > field.validation.max) {
          const msg = `"${field.label}" no puede superar ${field.validation.max}.`;
          errors[field.variableKey] = msg;
          summary.push(msg);
        }
      }
    }

    if (field.validation?.minLength && strVal.length < field.validation.minLength) {
      const msg = `"${field.label}" requiere al menos ${field.validation.minLength} caracteres.`;
      errors[field.variableKey] = msg;
      summary.push(msg);
    }

    if (field.validation?.maxLength && strVal.length > field.validation.maxLength) {
      const msg = `"${field.label}" admite como máximo ${field.validation.maxLength} caracteres.`;
      errors[field.variableKey] = msg;
      summary.push(msg);
    }
  }

  return {
    valid: summary.length === 0,
    errors,
    summary,
  };
}

// ==================== VARIABLE INTERPOLATION ====================

export function interpolateText(text: string, values: Record<string, unknown>): string {
  if (!text) return '';
  return text.replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (_, key: string) => {
    const exact = values[key];
    const found =
      exact !== undefined
        ? exact
        : Object.entries(values).find(([k]) => k.toUpperCase() === key.toUpperCase())?.[1];
    if (found === undefined || found === null) return '';
    if (Array.isArray(found)) {
      if (found.length > 0 && Array.isArray(found[0])) return '';
      return found.join(', ');
    }
    return String(found);
  });
}

export function resolveBlockTableData(
  block: DocumentBlock,
  values: Record<string, unknown>,
  fields: FormField[],
): { columns: string[]; rows: string[][] } {
  if (block.tableVariableKey) {
    const field = fields.find(
      (f) => f.variableKey.toUpperCase() === block.tableVariableKey?.toUpperCase(),
    );
    const columns = field?.columns && field.columns.length > 0 ? field.columns : ['Columna 1', 'Columna 2', 'Columna 3'];
    const rows = getTableRows(values[field?.variableKey || block.tableVariableKey]);
    const cleanRows = rows.length > 0 ? rows : [columns.map(() => '—')];
    return { columns, rows: cleanRows };
  }
  const staticRows = block.staticRows || [['Columna 1', 'Columna 2'], ['', '']];
  const columns = staticRows[0] || ['Columna 1', 'Columna 2'];
  const rows = staticRows.slice(1);
  return {
    columns,
    rows: rows.map((r) => r.map((c) => interpolateText(c, values))),
  };
}

// ==================== A4 PAGINATION PLANNER ====================

function estimateBlockHeightMm(
  block: DocumentBlock,
  values: Record<string, unknown>,
  fields: FormField[],
  pageConfig: PageConfig,
): number {
  const usableWidthMm =
    (pageConfig.orientation === 'portrait' ? 210 : 297) -
    pageConfig.margins.left -
    pageConfig.margins.right;
  const charsPerLine = Math.max(40, Math.floor((usableWidthMm / (pageConfig.fontSizePt * 0.22))));
  const lineH = Math.max(4.5, pageConfig.fontSizePt * 0.45);

  switch (block.type) {
    case 'page_break':
      return 0;
    case 'header_banner':
      return 24;
    case 'title':
      return 12;
    case 'subtitle':
      return 9;
    case 'divider':
      return 5;
    case 'paragraph': {
      const txt = interpolateText(block.content, values);
      const lines = txt.split('\n').reduce((sum, l) => sum + Math.max(1, Math.ceil(l.length / charsPerLine)), 0);
      return lines * lineH + 4;
    }
    case 'table': {
      const { rows } = resolveBlockTableData(block, values, fields);
      return 14 + rows.length * 8;
    }
    case 'signature_block':
      return 34;
    case 'photo_block':
      return 52;
    default:
      return 12;
  }
}

export function paginateBlocksForA4(
  blocks: DocumentBlock[],
  pageConfig: PageConfig,
  values: Record<string, unknown>,
  fields: FormField[],
): DocumentBlock[][] {
  const pageHeightMm = pageConfig.orientation === 'portrait' ? 297 : 210;
  const headerFooterReserveMm = 20;
  const maxBodyMm = Math.max(
    80,
    pageHeightMm - pageConfig.margins.top - pageConfig.margins.bottom - headerFooterReserveMm,
  );

  const pages: DocumentBlock[][] = [[]];
  let usedMm = 0;

  for (const block of blocks) {
    if (block.type === 'page_break') {
      pages.push([]);
      usedMm = 0;
      continue;
    }
    const est = estimateBlockHeightMm(block, values, fields, pageConfig);
    const currentPage = pages[pages.length - 1];
    if (currentPage.length > 0 && usedMm + est > maxBodyMm) {
      pages.push([block]);
      usedMm = est;
    } else {
      currentPage.push(block);
      usedMm += est;
    }
  }

  return pages.filter((p, idx) => p.length > 0 || idx === 0);
}

// ==================== BATCH CSV / JSON IMPORT ====================

export function parseBatchRecordsText(
  rawText: string,
  template: DocumentTemplate,
): FormRecord[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  // Try JSON array
  if (trimmed.startsWith('[')) {
    try {
      const arr = JSON.parse(trimmed);
      if (Array.isArray(arr)) {
        return arr
          .filter((item) => item && typeof item === 'object')
          .map((item) => {
            const base = createRecordFromTemplate(template);
            Object.entries(item as Record<string, unknown>).forEach(([k, v]) => {
              base.values[k] = v;
            });
            return base;
          });
      }
    } catch {
      // fall through to CSV
    }
  }

  // Parse CSV / semicolon / tab separated
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const sep = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ',';
  const headers = lines[0].split(sep).map((h) => h.trim().replace(/^"|"$/g, ''));

  const keyByHeader = headers.map((h) => {
    const found = template.fields.find(
      (f) =>
        f.variableKey.toLowerCase() === h.toLowerCase() ||
        f.label.toLowerCase() === h.toLowerCase(),
    );
    return found ? found.variableKey : h.toUpperCase().replace(/\s+/g, '_');
  });

  return lines.slice(1).map((line) => {
    const cells = line.split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));
    const rec = createRecordFromTemplate(template);
    keyByHeader.forEach((key, idx) => {
      if (cells[idx] !== undefined && cells[idx] !== '') {
        rec.values[key] = cells[idx];
      }
    });
    return rec;
  });
}

// ==================== EXPORTS: DOWNLOAD HELPER ====================

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function sanitizeFilename(name: string): string {
  return (name || 'documento')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 80);
}

// ==================== EXPORT: PDF (jsPDF) ====================

function parseDataUrlImage(dataUrl: string): { format: 'PNG' | 'JPEG'; base64: string; bytes: Uint8Array; docxType: 'png' | 'jpg' } | null {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i);
  if (!match) return null;
  const rawType = match[1].toLowerCase();
  const base64 = match[2];
  try {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const isPng = rawType === 'png';
    return {
      format: isPng ? 'PNG' : 'JPEG',
      base64,
      bytes,
      docxType: isPng ? 'png' : 'jpg',
    };
  } catch {
    return null;
  }
}

export function exportGeneratedDocAsPdf(doc: GeneratedDocument, fields: FormField[]): void {
  const { pageConfig, blocks, values } = doc;
  const isPortrait = pageConfig.orientation === 'portrait';
  const pdf = new jsPDF({
    orientation: isPortrait ? 'portrait' : 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = isPortrait ? 210 : 297;
  const pageH = isPortrait ? 297 : 210;
  const mL = pageConfig.margins.left;
  const mR = pageConfig.margins.right;
  const mT = pageConfig.margins.top;
  const mB = pageConfig.margins.bottom;
  const contentW = pageW - mL - mR;
  const maxY = pageH - mB - 10;

  const fontMap: Record<PageConfig['fontFamily'], 'helvetica' | 'times'> = {
    'Segoe UI': 'helvetica',
    Arial: 'helvetica',
    Georgia: 'times',
    'Times New Roman': 'times',
  };
  const pdfFont = fontMap[pageConfig.fontFamily] || 'helvetica';
  const baseFontSize = pageConfig.fontSizePt || 11;

  let y = mT + 8;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > maxY) {
      pdf.addPage();
      y = mT + 8;
    }
  };

  for (const block of blocks) {
    if (block.type === 'page_break') {
      pdf.addPage();
      y = mT + 8;
      continue;
    }

    if (block.type === 'header_banner') {
      ensureSpace(22);
      pdf.setFillColor(241, 245, 249);
      pdf.setDrawColor(203, 213, 225);
      pdf.roundedRect(mL, y, contentW, 18, 2, 2, 'FD');

      let textX = mL + 4;
      if (pageConfig.logoDataUrl) {
        const img = parseDataUrlImage(pageConfig.logoDataUrl);
        if (img) {
          try {
            pdf.addImage(pageConfig.logoDataUrl, img.format, mL + 3, y + 2, 14, 14);
            textX = mL + 20;
          } catch {
            // ignore image failure
          }
        }
      }

      pdf.setFont(pdfFont, 'bold');
      pdf.setFontSize(baseFontSize + 2);
      pdf.setTextColor(15, 23, 42);
      pdf.text(interpolateText(block.content, values), textX, y + 7.5, {
        maxWidth: contentW - (textX - mL) - 4,
      });

      if (block.subtitle) {
        pdf.setFont(pdfFont, 'normal');
        pdf.setFontSize(Math.max(8, baseFontSize - 2));
        pdf.setTextColor(71, 85, 105);
        pdf.text(interpolateText(block.subtitle, values), textX, y + 13.5, {
          maxWidth: contentW - (textX - mL) - 4,
        });
      }
      y += 22;
      continue;
    }

    if (block.type === 'title') {
      ensureSpace(12);
      pdf.setFont(pdfFont, 'bold');
      pdf.setFontSize(baseFontSize + 5);
      pdf.setTextColor(15, 23, 42);
      const titleText = interpolateText(block.content, values);
      const align = block.align === 'center' ? 'center' : block.align === 'right' ? 'right' : 'left';
      const xPos = align === 'center' ? pageW / 2 : align === 'right' ? pageW - mR : mL;
      const lines = pdf.splitTextToSize(titleText, contentW) as string[];
      pdf.text(lines, xPos, y + 5, { align });
      y += lines.length * 6.5 + 4;
      continue;
    }

    if (block.type === 'subtitle') {
      ensureSpace(10);
      pdf.setFont(pdfFont, 'bold');
      pdf.setFontSize(baseFontSize + 1.5);
      pdf.setTextColor(30, 41, 59);
      const subText = interpolateText(block.content, values);
      const align = block.align === 'center' ? 'center' : block.align === 'right' ? 'right' : 'left';
      const xPos = align === 'center' ? pageW / 2 : align === 'right' ? pageW - mR : mL;
      const lines = pdf.splitTextToSize(subText, contentW) as string[];
      pdf.text(lines, xPos, y + 4.5, { align });
      y += lines.length * 5.2 + 3;
      continue;
    }

    if (block.type === 'divider') {
      ensureSpace(6);
      pdf.setDrawColor(203, 213, 225);
      pdf.setLineWidth(0.35);
      pdf.line(mL, y + 2.5, pageW - mR, y + 2.5);
      y += 6;
      continue;
    }

    if (block.type === 'paragraph') {
      pdf.setFont(pdfFont, 'normal');
      pdf.setFontSize(baseFontSize);
      pdf.setTextColor(15, 23, 42);
      const text = interpolateText(block.content, values);
      const paras = text.split('\n');
      const lineStep = baseFontSize * 0.44;

      for (const para of paras) {
        if (!para.trim()) {
          y += lineStep * 0.7;
          continue;
        }
        const lines = pdf.splitTextToSize(para, contentW) as string[];
        for (const line of lines) {
          ensureSpace(lineStep + 2);
          const align = block.align === 'center' ? 'center' : block.align === 'right' ? 'right' : 'left';
          const xPos = align === 'center' ? pageW / 2 : align === 'right' ? pageW - mR : mL;
          pdf.text(line, xPos, y + 4, { align });
          y += lineStep;
        }
        y += 1.5;
      }
      y += 2;
      continue;
    }

    if (block.type === 'table') {
      const { columns, rows } = resolveBlockTableData(block, values, fields);
      const colCount = Math.max(1, columns.length);
      const colW = contentW / colCount;

      if (block.content) {
        ensureSpace(8);
        pdf.setFont(pdfFont, 'bold');
        pdf.setFontSize(Math.max(9, baseFontSize - 1));
        pdf.setTextColor(51, 65, 85);
        pdf.text(interpolateText(block.content, values), mL, y + 4);
        y += 6;
      }

      const drawHeaderRow = () => {
        ensureSpace(10);
        pdf.setFillColor(241, 245, 249);
        pdf.setDrawColor(148, 163, 184);
        pdf.setFont(pdfFont, 'bold');
        pdf.setFontSize(Math.max(8, baseFontSize - 1.5));
        pdf.setTextColor(15, 23, 42);
        const rowH = 7.5;
        columns.forEach((col, i) => {
          const cx = mL + i * colW;
          pdf.rect(cx, y, colW, rowH, 'FD');
          pdf.text(String(col || ''), cx + 2, y + 5, { maxWidth: colW - 4 });
        });
        y += rowH;
      };

      drawHeaderRow();

      pdf.setFont(pdfFont, 'normal');
      pdf.setFontSize(Math.max(8, baseFontSize - 1.5));
      for (const row of rows) {
        const cellLines = columns.map((_, idx) =>
          pdf.splitTextToSize(String(row[idx] ?? ''), colW - 4) as string[],
        );
        const maxLines = Math.max(1, ...cellLines.map((l) => l.length));
        const rowH = Math.max(7, maxLines * 4.2 + 2.5);
        if (y + rowH > maxY) {
          pdf.addPage();
          y = mT + 8;
          drawHeaderRow();
          pdf.setFont(pdfFont, 'normal');
          pdf.setFontSize(Math.max(8, baseFontSize - 1.5));
        }
        columns.forEach((_, i) => {
          const cx = mL + i * colW;
          pdf.setDrawColor(203, 213, 225);
          pdf.rect(cx, y, colW, rowH, 'D');
          pdf.text(cellLines[i], cx + 2, y + 4.5);
        });
        y += rowH;
      }
      y += 4;
      continue;
    }

    if (block.type === 'signature_block') {
      ensureSpace(34);
      const sigDataUrl = block.signatureVariableKey
        ? String(values[block.signatureVariableKey] || '')
        : '';
      const boxW = 64;
      const centerX = pageW / 2;
      if (sigDataUrl) {
        const img = parseDataUrlImage(sigDataUrl);
        if (img) {
          try {
            pdf.addImage(sigDataUrl, img.format, centerX - 24, y + 1, 48, 18);
          } catch {
            // ignore
          }
        }
      }
      pdf.setDrawColor(100, 116, 139);
      pdf.line(centerX - boxW / 2, y + 21, centerX + boxW / 2, y + 21);
      pdf.setFont(pdfFont, 'bold');
      pdf.setFontSize(Math.max(8.5, baseFontSize - 1));
      pdf.setTextColor(15, 23, 42);
      const caption = interpolateText(block.signatureCaption || 'Firma y aclaración', values);
      pdf.text(caption, centerX, y + 25.5, { align: 'center' });
      const subText = interpolateText(block.content, values);
      if (subText) {
        pdf.setFont(pdfFont, 'normal');
        pdf.setFontSize(Math.max(8, baseFontSize - 2));
        pdf.setTextColor(71, 85, 105);
        pdf.text(subText.replace(/\n/g, ' · '), centerX, y + 30, { align: 'center' });
      }
      y += 34;
      continue;
    }

    if (block.type === 'photo_block') {
      const photoUrl = block.photoVariableKey ? String(values[block.photoVariableKey] || '') : '';
      ensureSpace(48);
      if (photoUrl) {
        const img = parseDataUrlImage(photoUrl);
        if (img) {
          try {
            pdf.addImage(photoUrl, img.format, pageW / 2 - 22, y + 2, 44, 34);
          } catch {
            // ignore
          }
        }
      } else {
        pdf.setDrawColor(203, 213, 225);
        pdf.rect(pageW / 2 - 22, y + 2, 44, 34, 'D');
        pdf.setFont(pdfFont, 'normal');
        pdf.setFontSize(8);
        pdf.setTextColor(148, 163, 184);
        pdf.text('Sin fotografía', pageW / 2, y + 20, { align: 'center' });
      }
      pdf.setFont(pdfFont, 'normal');
      pdf.setFontSize(Math.max(8, baseFontSize - 1.5));
      pdf.setTextColor(71, 85, 105);
      pdf.text(interpolateText(block.photoCaption || block.content, values), pageW / 2, y + 41, {
        align: 'center',
      });
      y += 46;
    }
  }

  // Apply headers, footers & page numbers across all pages
  const totalPages = pdf.getNumberOfPages();
  const headerStr = interpolateText(pageConfig.headerText, values);
  const footerStr = interpolateText(pageConfig.footerText, values);

  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    pdf.setFont(pdfFont, 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 139);

    if (headerStr) {
      pdf.text(headerStr, mL, Math.max(8, mT - 4));
    }
    if (pageConfig.showAutoDateTime) {
      pdf.text(`${doc.correlativeNumber} · ${getTodayIsoDate()}`, pageW - mR, Math.max(8, mT - 4), {
        align: 'right',
      });
    }
    if (footerStr) {
      pdf.text(footerStr, mL, pageH - Math.max(6, mB - 6));
    }
    if (pageConfig.showPageNumbers) {
      pdf.text(`Página ${p} de ${totalPages}`, pageW - mR, pageH - Math.max(6, mB - 6), {
        align: 'right',
      });
    }
  }

  pdf.save(`${sanitizeFilename(doc.title)}.pdf`);
}

// ==================== EXPORT: DOCX (docx) ====================

function mapDocxAlignment(align?: DocumentBlock['align']) {
  switch (align) {
    case 'center':
      return AlignmentType.CENTER;
    case 'right':
      return AlignmentType.RIGHT;
    case 'justify':
      return AlignmentType.JUSTIFIED;
    default:
      return AlignmentType.LEFT;
  }
}

export async function exportGeneratedDocAsDocx(
  doc: GeneratedDocument,
  fields: FormField[],
): Promise<void> {
  const { pageConfig, blocks, values } = doc;
  const children: Array<Paragraph | Table> = [];
  const halfPtSize = (pageConfig.fontSizePt || 11) * 2;
  const font = pageConfig.fontFamily || 'Segoe UI';

  for (const block of blocks) {
    if (block.type === 'page_break') {
      children.push(new Paragraph({ children: [new PageBreak()] }));
      continue;
    }

    if (block.type === 'header_banner') {
      const cells: TableCell[] = [];
      if (pageConfig.logoDataUrl) {
        const parsedLogo = parseDataUrlImage(pageConfig.logoDataUrl);
        if (parsedLogo) {
          cells.push(
            new TableCell({
              width: { size: 15, type: WidthType.PERCENTAGE },
              shading: { fill: 'F1F5F9', type: ShadingType.CLEAR },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new ImageRun({
                      type: parsedLogo.docxType,
                      data: parsedLogo.bytes,
                      transformation: { width: 52, height: 52 },
                    }),
                  ],
                }),
              ],
            }),
          );
        }
      }
      cells.push(
        new TableCell({
          width: { size: cells.length > 0 ? 85 : 100, type: WidthType.PERCENTAGE },
          shading: { fill: 'F1F5F9', type: ShadingType.CLEAR },
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: interpolateText(block.content, values),
                  bold: true,
                  size: halfPtSize + 4,
                  font,
                }),
              ],
            }),
            ...(block.subtitle
              ? [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: interpolateText(block.subtitle, values),
                        size: Math.max(16, halfPtSize - 4),
                        color: '475569',
                        font,
                      }),
                    ],
                  }),
                ]
              : []),
          ],
        }),
      );

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [new TableRow({ children: cells })],
        }),
      );
      children.push(new Paragraph({ text: '', spacing: { after: 140 } }));
      continue;
    }

    if (block.type === 'title') {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          alignment: mapDocxAlignment(block.align),
          spacing: { before: 120, after: 120 },
          children: [
            new TextRun({
              text: interpolateText(block.content, values),
              bold: true,
              size: halfPtSize + 10,
              font,
            }),
          ],
        }),
      );
      continue;
    }

    if (block.type === 'subtitle') {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          alignment: mapDocxAlignment(block.align),
          spacing: { before: 100, after: 80 },
          children: [
            new TextRun({
              text: interpolateText(block.content, values),
              bold: true,
              size: halfPtSize + 3,
              font,
            }),
          ],
        }),
      );
      continue;
    }

    if (block.type === 'divider') {
      children.push(
        new Paragraph({
          border: {
            bottom: { color: 'CBD5E1', space: 1, style: BorderStyle.SINGLE, size: 6 },
          },
          spacing: { before: 80, after: 120 },
        }),
      );
      continue;
    }

    if (block.type === 'paragraph') {
      const txt = interpolateText(block.content, values);
      const lines = txt.split('\n');
      for (const line of lines) {
        children.push(
          new Paragraph({
            alignment: mapDocxAlignment(block.align),
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: line,
                size: halfPtSize,
                font,
              }),
            ],
          }),
        );
      }
      continue;
    }

    if (block.type === 'table') {
      const { columns, rows } = resolveBlockTableData(block, values, fields);
      if (block.content) {
        children.push(
          new Paragraph({
            spacing: { before: 100, after: 60 },
            children: [new TextRun({ text: interpolateText(block.content, values), bold: true, size: halfPtSize, font })],
          }),
        );
      }
      const headerRow = new TableRow({
        tableHeader: true,
        children: columns.map(
          (c) =>
            new TableCell({
              shading: { fill: 'F1F5F9', type: ShadingType.CLEAR },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: c, bold: true, size: Math.max(16, halfPtSize - 2), font })],
                }),
              ],
            }),
        ),
      });
      const bodyRows = rows.map(
        (r) =>
          new TableRow({
            children: columns.map(
              (_, i) =>
                new TableCell({
                  children: [
                    new Paragraph({
                      children: [
                        new TextRun({
                          text: String(r[i] ?? ''),
                          size: Math.max(16, halfPtSize - 2),
                          font,
                        }),
                      ],
                    }),
                  ],
                }),
            ),
          }),
      );
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [headerRow, ...bodyRows],
        }),
      );
      children.push(new Paragraph({ text: '', spacing: { after: 120 } }));
      continue;
    }

    if (block.type === 'signature_block') {
      const sigUrl = block.signatureVariableKey ? String(values[block.signatureVariableKey] || '') : '';
      const parsedSig = sigUrl ? parseDataUrlImage(sigUrl) : null;
      if (parsedSig) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 160, after: 40 },
            children: [
              new ImageRun({
                type: parsedSig.docxType,
                data: parsedSig.bytes,
                transformation: { width: 170, height: 64 },
              }),
            ],
          }),
        );
      } else {
        children.push(new Paragraph({ text: '', spacing: { before: 240 } }));
      }
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: '______________________________', size: halfPtSize, font })],
        }),
      );
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              text: interpolateText(block.signatureCaption || 'Firma y aclaración', values),
              bold: true,
              size: Math.max(16, halfPtSize - 2),
              font,
            }),
          ],
        }),
      );
      const sub = interpolateText(block.content, values);
      if (sub) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 140 },
            children: [
              new TextRun({
                text: sub.replace(/\n/g, ' · '),
                size: Math.max(16, halfPtSize - 4),
                color: '475569',
                font,
              }),
            ],
          }),
        );
      }
      continue;
    }

    if (block.type === 'photo_block') {
      const photoUrl = block.photoVariableKey ? String(values[block.photoVariableKey] || '') : '';
      const parsedPhoto = photoUrl ? parseDataUrlImage(photoUrl) : null;
      if (parsedPhoto) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 120, after: 40 },
            children: [
              new ImageRun({
                type: parsedPhoto.docxType,
                data: parsedPhoto.bytes,
                transformation: { width: 170, height: 130 },
              }),
            ],
          }),
        );
      }
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 120 },
          children: [
            new TextRun({
              text: interpolateText(block.photoCaption || block.content, values),
              italics: true,
              size: Math.max(16, halfPtSize - 2),
              color: '475569',
              font,
            }),
          ],
        }),
      );
    }
  }

  const isPortrait = pageConfig.orientation === 'portrait';
  const headerText = interpolateText(pageConfig.headerText, values);
  const footerText = interpolateText(pageConfig.footerText, values);

  const wordDoc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(isPortrait ? 210 : 297),
              height: convertMillimetersToTwip(isPortrait ? 297 : 210),
              orientation: isPortrait ? PageOrientation.PORTRAIT : PageOrientation.LANDSCAPE,
            },
            margin: {
              top: convertMillimetersToTwip(pageConfig.margins.top),
              right: convertMillimetersToTwip(pageConfig.margins.right),
              bottom: convertMillimetersToTwip(pageConfig.margins.bottom),
              left: convertMillimetersToTwip(pageConfig.margins.left),
            },
          },
        },
        headers: headerText
          ? {
              default: new Header({
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: headerText, size: 16, color: '64748B', font })],
                  }),
                ],
              }),
            }
          : undefined,
        footers:
          footerText || pageConfig.showPageNumbers
            ? {
                default: new Footer({
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.RIGHT,
                      children: [
                        ...(footerText
                          ? [new TextRun({ text: `${footerText}   `, size: 16, color: '64748B', font })]
                          : []),
                        ...(pageConfig.showPageNumbers
                          ? [
                              new TextRun({
                                children: ['Página ', PageNumber.CURRENT, ' de ', PageNumber.TOTAL_PAGES],
                                size: 16,
                                color: '64748B',
                                font,
                              }),
                            ]
                          : []),
                      ],
                    }),
                  ],
                }),
              }
            : undefined,
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(wordDoc);
  triggerDownload(blob, `${sanitizeFilename(doc.title)}.docx`);
}

// ==================== EXPORT: HTML, TXT & A4 PRINT ====================

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildPrintableHtml(doc: GeneratedDocument, fields: FormField[]): string {
  const { pageConfig, blocks, values } = doc;
  const pages = paginateBlocksForA4(blocks, pageConfig, values, fields);
  const headerStr = escapeHtml(interpolateText(pageConfig.headerText, values));
  const footerStr = escapeHtml(interpolateText(pageConfig.footerText, values));

  const renderBlockHtml = (block: DocumentBlock): string => {
    switch (block.type) {
      case 'header_banner':
        return `
          <div style="display:flex;align-items:center;gap:12px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;padding:10px 14px;margin-bottom:14px;">
            ${pageConfig.logoDataUrl ? `<img src="${pageConfig.logoDataUrl}" style="width:46px;height:46px;object-fit:contain;" />` : ''}
            <div>
              <div style="font-weight:700;font-size:${pageConfig.fontSizePt + 2}pt;color:#0f172a;">${escapeHtml(interpolateText(block.content, values))}</div>
              ${block.subtitle ? `<div style="font-size:${Math.max(8.5, pageConfig.fontSizePt - 2)}pt;color:#475569;margin-top:2px;">${escapeHtml(interpolateText(block.subtitle, values))}</div>` : ''}
            </div>
          </div>`;
      case 'title':
        return `<h1 style="margin:8px 0 10px;font-size:${pageConfig.fontSizePt + 5}pt;text-align:${block.align || 'left'};">${escapeHtml(interpolateText(block.content, values))}</h1>`;
      case 'subtitle':
        return `<h2 style="margin:8px 0 6px;font-size:${pageConfig.fontSizePt + 1.5}pt;text-align:${block.align || 'left'};color:#1e293b;">${escapeHtml(interpolateText(block.content, values))}</h2>`;
      case 'divider':
        return `<hr style="border:none;border-top:1px solid #cbd5e1;margin:10px 0;" />`;
      case 'paragraph':
        return `<p style="margin:6px 0;line-height:1.48;text-align:${block.align || 'left'};white-space:pre-wrap;">${escapeHtml(interpolateText(block.content, values))}</p>`;
      case 'table': {
        const { columns, rows } = resolveBlockTableData(block, values, fields);
        return `
          ${block.content ? `<div style="font-weight:600;margin:8px 0 4px;">${escapeHtml(interpolateText(block.content, values))}</div>` : ''}
          <table style="width:100%;border-collapse:collapse;margin:6px 0 12px;font-size:${Math.max(8.5, pageConfig.fontSizePt - 1)}pt;">
            <thead>
              <tr>${columns.map((c) => `<th style="border:1px solid #94a3b8;background:#f1f5f9;padding:5px 7px;text-align:left;">${escapeHtml(c)}</th>`).join('')}</tr>
            </thead>
            <tbody>
              ${rows.map((r) => `<tr>${columns.map((_, i) => `<td style="border:1px solid #cbd5e1;padding:5px 7px;">${escapeHtml(String(r[i] ?? ''))}</td>`).join('')}</tr>`).join('')}
            </tbody>
          </table>`;
      }
      case 'signature_block': {
        const sig = block.signatureVariableKey ? String(values[block.signatureVariableKey] || '') : '';
        return `
          <div style="margin:18px auto 8px;text-align:center;max-width:260px;">
            ${sig ? `<img src="${sig}" style="max-height:64px;max-width:200px;object-fit:contain;display:block;margin:0 auto 4px;" />` : '<div style="height:44px;"></div>'}
            <div style="border-top:1px solid #475569;padding-top:4px;font-weight:600;font-size:${Math.max(8.5, pageConfig.fontSizePt - 1)}pt;">${escapeHtml(interpolateText(block.signatureCaption || 'Firma', values))}</div>
            ${block.content ? `<div style="font-size:${Math.max(8, pageConfig.fontSizePt - 2)}pt;color:#475569;white-space:pre-wrap;">${escapeHtml(interpolateText(block.content, values))}</div>` : ''}
          </div>`;
      }
      case 'photo_block': {
        const photo = block.photoVariableKey ? String(values[block.photoVariableKey] || '') : '';
        return `
          <div style="margin:10px auto;text-align:center;">
            ${photo ? `<img src="${photo}" style="max-height:140px;max-width:220px;border:1px solid #cbd5e1;border-radius:4px;object-fit:contain;" />` : '<div style="width:160px;height:110px;border:1px dashed #94a3b8;margin:0 auto;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:9pt;">Sin fotografía</div>'}
            <div style="font-size:${Math.max(8, pageConfig.fontSizePt - 1.5)}pt;color:#475569;margin-top:4px;">${escapeHtml(interpolateText(block.photoCaption || block.content, values))}</div>
          </div>`;
      }
      default:
        return '';
    }
  };

  const wMm = pageConfig.orientation === 'portrait' ? 210 : 297;
  const hMm = pageConfig.orientation === 'portrait' ? 297 : 210;

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(doc.title)}</title>
  <style>
    @page { size: A4 ${pageConfig.orientation}; margin: 0; }
    body { margin: 0; padding: 0; font-family: '${pageConfig.fontFamily}', sans-serif; font-size: ${pageConfig.fontSizePt}pt; color: #0f172a; background: #fff; }
    .a4-sheet {
      width: ${wMm}mm;
      min-height: ${hMm}mm;
      box-sizing: border-box;
      padding: ${pageConfig.margins.top}mm ${pageConfig.margins.right}mm ${pageConfig.margins.bottom}mm ${pageConfig.margins.left}mm;
      display: flex;
      flex-direction: column;
      page-break-after: always;
    }
    .a4-sheet:last-child { page-break-after: auto; }
    .hdr { display:flex; justify-content:space-between; font-size:8pt; color:#64748b; border-bottom:1px solid #e2e8f0; padding-bottom:4px; margin-bottom:10px; }
    .ftr { display:flex; justify-content:space-between; font-size:8pt; color:#64748b; border-top:1px solid #e2e8f0; padding-top:4px; margin-top:auto; }
    .cnt { flex:1; }
  </style>
</head>
<body>
  ${pages
    .map(
      (pageBlocks, idx) => `
    <section class="a4-sheet">
      <div class="hdr">
        <span>${headerStr}</span>
        <span>${pageConfig.showAutoDateTime ? escapeHtml(`${doc.correlativeNumber} · ${getTodayIsoDate()}`) : ''}</span>
      </div>
      <div class="cnt">${pageBlocks.map(renderBlockHtml).join('')}</div>
      <div class="ftr">
        <span>${footerStr}</span>
        <span>${pageConfig.showPageNumbers ? `Página ${idx + 1} de ${pages.length}` : ''}</span>
      </div>
    </section>`,
    )
    .join('')}
</body>
</html>`;
}

export function exportGeneratedDocAsHtml(doc: GeneratedDocument, fields: FormField[]): void {
  const html = buildPrintableHtml(doc, fields);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFilename(doc.title)}.html`);
}

export function exportGeneratedDocAsTxt(doc: GeneratedDocument, fields: FormField[]): void {
  const { blocks, values, pageConfig } = doc;
  const parts: string[] = [];
  if (pageConfig.headerText) parts.push(interpolateText(pageConfig.headerText, values));
  parts.push(`Documento: ${doc.title} | N° ${doc.correlativeNumber}`);
  parts.push('='.repeat(60));

  for (const block of blocks) {
    if (block.type === 'page_break') {
      parts.push('\n--- SALTO DE PÁGINA ---\n');
    } else if (block.type === 'divider') {
      parts.push('-'.repeat(48));
    } else if (block.type === 'table') {
      const { columns, rows } = resolveBlockTableData(block, values, fields);
      if (block.content) parts.push(interpolateText(block.content, values));
      parts.push(columns.join(' | '));
      rows.forEach((r) => parts.push(r.join(' | ')));
    } else if (block.type === 'signature_block') {
      parts.push(`\n[Firma: ${interpolateText(block.signatureCaption || 'Firma', values)}]`);
      if (block.content) parts.push(interpolateText(block.content, values));
    } else if (block.type === 'photo_block') {
      parts.push(`[Fotografía adjunta: ${interpolateText(block.photoCaption || block.content, values)}]`);
    } else {
      parts.push(interpolateText(block.content, values));
      if (block.subtitle) parts.push(interpolateText(block.subtitle, values));
    }
  }

  if (pageConfig.footerText) {
    parts.push('='.repeat(60));
    parts.push(interpolateText(pageConfig.footerText, values));
  }

  const blob = new Blob([parts.join('\n\n')], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFilename(doc.title)}.txt`);
}

export function printGeneratedDocA4(doc: GeneratedDocument, fields: FormField[]): void {
  const html = buildPrintableHtml(doc, fields);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!iframeDoc) {
    document.body.removeChild(iframe);
    return;
  }

  iframeDoc.open();
  iframeDoc.write(html);
  iframeDoc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1000);
    }
  }, 200);
}
