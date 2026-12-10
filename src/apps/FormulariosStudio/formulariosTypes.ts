export type TemplateCategory =
  | 'administrativas'
  | 'institucionales'
  | 'policiales'
  | 'personalizadas';

export type FieldType =
  | 'short_text'
  | 'long_text'
  | 'number'
  | 'date'
  | 'time'
  | 'dni'
  | 'address'
  | 'phone'
  | 'email'
  | 'select'
  | 'checkbox'
  | 'radio'
  | 'signature'
  | 'photo'
  | 'table'
  | 'divider'
  | 'heading'
  | 'info'
  | 'calculated';

export type FieldWidth = 'full' | 'half' | 'third';

export interface FieldValidation {
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string;
}

export interface ConditionalRule {
  fieldKey: string;
  operator: 'equals' | 'not_equals' | 'not_empty' | 'contains';
  value: string;
}

export interface FormField {
  id: string;
  type: FieldType;
  label: string;
  variableKey: string;
  width: FieldWidth;
  section?: string;
  placeholder?: string;
  defaultValue?: string;
  required?: boolean;
  helperText?: string;
  options?: string[];
  reusableListId?: string;
  columns?: string[];
  formula?: string;
  validation?: FieldValidation;
  conditional?: ConditionalRule;
}

export type DocumentBlockType =
  | 'header_banner'
  | 'title'
  | 'subtitle'
  | 'paragraph'
  | 'table'
  | 'divider'
  | 'signature_block'
  | 'photo_block'
  | 'page_break';

export interface DocumentBlock {
  id: string;
  type: DocumentBlockType;
  content: string;
  subtitle?: string;
  align?: 'left' | 'center' | 'right' | 'justify';
  tableVariableKey?: string;
  staticRows?: string[][];
  signatureVariableKey?: string;
  signatureCaption?: string;
  photoVariableKey?: string;
  photoCaption?: string;
}

export interface PageConfig {
  orientation: 'portrait' | 'landscape';
  margins: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
  headerText: string;
  footerText: string;
  showPageNumbers: boolean;
  showAutoDateTime: boolean;
  logoDataUrl?: string;
  fontFamily: 'Segoe UI' | 'Georgia' | 'Arial' | 'Times New Roman';
  fontSizePt: number;
}

export interface DocumentTemplate {
  id: string;
  name: string;
  category: TemplateCategory;
  folder: string;
  description: string;
  favorite?: boolean;
  isBuiltIn?: boolean;
  correlativeEnabled: boolean;
  correlativePrefix: string;
  correlativeNext: number;
  pageConfig: PageConfig;
  fields: FormField[];
  blocks: DocumentBlock[];
  updatedAt: string;
}

export interface FormRecord {
  id: string;
  values: Record<string, unknown>;
}

export interface GeneratedDocument {
  id: string;
  title: string;
  templateId: string;
  templateName: string;
  category: TemplateCategory;
  folder: string;
  correlativeNumber: string;
  createdAt: string;
  updatedAt: string;
  values: Record<string, unknown>;
  pageConfig: PageConfig;
  blocks: DocumentBlock[];
}

export interface ReusableList {
  id: string;
  name: string;
  items: string[];
}

export type StudioView =
  | 'home'
  | 'library'
  | 'designer'
  | 'template_editor'
  | 'generator'
  | 'history'
  | 'lists';
