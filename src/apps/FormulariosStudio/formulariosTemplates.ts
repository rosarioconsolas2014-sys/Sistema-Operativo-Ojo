import { DocumentTemplate, FormField, PageConfig, ReusableList, TemplateCategory } from './formulariosTypes';

const DEFAULT_PAGE_CONFIG: PageConfig = {
  orientation: 'portrait',
  margins: { top: 20, right: 20, bottom: 20, left: 20 },
  headerText: 'DOCUMENTO GENERADO CON FORMULARIOS STUDIO',
  footerText: 'Documento administrativo configurable · Registro N° {{NRO_CORRELATIVO}}',
  showPageNumbers: true,
  showAutoDateTime: true,
  fontFamily: 'Segoe UI',
  fontSizePt: 11,
};

export const DEFAULT_REUSABLE_LISTS: ReusableList[] = [
  {
    id: 'list_turnos',
    name: 'Turnos de Servicio',
    items: ['Mañana (06:00 - 14:00)', 'Tarde (14:00 - 22:00)', 'Noche (22:00 - 06:00)', 'Guardia 24 hs'],
  },
  {
    id: 'list_estados',
    name: 'Estados de Trámite',
    items: ['Iniciado', 'En verificación', 'Pendiente de firma', 'Aprobado', 'Archivado'],
  },
  {
    id: 'list_dependencias',
    name: 'Áreas / Dependencias',
    items: ['Mesa de Entradas', 'Administración General', 'Recursos Humanos', 'Logística', 'Área Técnica', 'Dirección'],
  },
];

function f(
  id: string,
  type: FormField['type'],
  label: string,
  variableKey: string,
  opts: Partial<FormField> = {},
): FormField {
  return {
    id,
    type,
    label,
    variableKey,
    width: opts.width || 'half',
    required: opts.required ?? false,
    ...opts,
  };
}

function makeTemplate(
  id: string,
  name: string,
  category: TemplateCategory,
  description: string,
  prefix: string,
  fields: FormField[],
  blocks: DocumentTemplate['blocks'],
  favorite = false,
): DocumentTemplate {
  return {
    id,
    name,
    category,
    folder:
      category === 'administrativas'
        ? 'Administrativas'
        : category === 'institucionales'
          ? 'Institucionales'
          : 'Modelos Policiales Editables',
    description,
    favorite,
    isBuiltIn: true,
    correlativeEnabled: true,
    correlativePrefix: prefix,
    correlativeNext: 1,
    pageConfig: { ...DEFAULT_PAGE_CONFIG },
    fields,
    blocks,
    updatedAt: '2026-11-15T00:00:00.000Z',
  };
}

const COMMON_PERSON_FIELDS: FormField[] = [
  f('f_nom', 'short_text', 'Nombre', 'NOMBRE', { required: true, section: 'Datos de la persona' }),
  f('f_ape', 'short_text', 'Apellido', 'APELLIDO', { required: true, section: 'Datos de la persona' }),
  f('f_dni', 'dni', 'DNI', 'DNI', { required: true, placeholder: 'Ej: 34567890', section: 'Datos de la persona' }),
  f('f_dom', 'address', 'Domicilio', 'DOMICILIO', { width: 'half', section: 'Datos de la persona' }),
  f('f_tel', 'phone', 'Teléfono', 'TELEFONO', { width: 'half', section: 'Datos de la persona' }),
  f('f_fec', 'date', 'Fecha', 'FECHA', { required: true, section: 'Referencia temporal' }),
  f('f_hor', 'time', 'Hora', 'HORA', { section: 'Referencia temporal' }),
];

export const BUILTIN_TEMPLATES: DocumentTemplate[] = [
  // ===================== ADMINISTRATIVAS (7) =====================
  makeTemplate(
    'tpl_admin_nota',
    'Nota administrativa',
    'administrativas',
    'Nota formal dirigida a autoridades o áreas internas con cuerpo y firma.',
    'NOTA-',
    [
      f('n1', 'short_text', 'Destinatario / Área', 'DESTINATARIO', { required: true, width: 'full' }),
      f('n2', 'short_text', 'Asunto', 'ASUNTO', { required: true, width: 'full' }),
      ...COMMON_PERSON_FIELDS,
      f('n3', 'long_text', 'Cuerpo de la nota', 'CUERPO', { required: true, width: 'full' }),
      f('n4', 'long_text', 'Observaciones', 'OBSERVACIONES', { width: 'full' }),
      f('n5', 'signature', 'Firma del solicitante', 'FIRMA', { width: 'full' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: 'NOTA ADMINISTRATIVA N° {{NRO_CORRELATIVO}}', subtitle: 'Fecha: {{FECHA}} · Hora: {{HORA}}' },
      { id: 'b2', type: 'paragraph', content: 'A: {{DESTINATARIO}}\nRef.: {{ASUNTO}}', align: 'left' },
      { id: 'b3', type: 'divider', content: '' },
      { id: 'b4', type: 'paragraph', content: 'Por medio de la presente, quien suscribe {{NOMBRE}} {{APELLIDO}}, DNI {{DNI}}, con domicilio en {{DOMICILIO}} y teléfono {{TELEFONO}}, se dirige a Ud. a fin de exponer lo siguiente:\n\n{{CUERPO}}', align: 'justify' },
      { id: 'b5', type: 'paragraph', content: 'Observaciones adicionales: {{OBSERVACIONES}}', align: 'left' },
      { id: 'b6', type: 'signature_block', content: '{{NOMBRE}} {{APELLIDO}}\nDNI {{DNI}}', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma y aclaración' },
    ],
    true,
  ),

  makeTemplate(
    'tpl_admin_solicitud',
    'Solicitud',
    'administrativas',
    'Formulario de solicitud formal con motivo, fundamentación y documentación.',
    'SOL-',
    [
      ...COMMON_PERSON_FIELDS,
      f('s1', 'email', 'Correo electrónico', 'EMAIL', { width: 'half' }),
      f('s2', 'select', 'Tipo de solicitud', 'TIPO_SOLICITUD', {
        required: true,
        options: ['Licencia / Permiso', 'Certificación', 'Equipamiento / Insumos', 'Acceso / Credencial', 'Otro requerimiento'],
      }),
      f('s3', 'long_text', 'Detalle y fundamentación', 'OBSERVACIONES', { required: true, width: 'full' }),
      f('s4', 'checkbox', 'Documentación adjunta', 'ADJUNTOS', {
        width: 'full',
        options: ['Copia de DNI', 'Comprobante de domicilio', 'Nota aval', 'Anexo técnico'],
      }),
      f('s5', 'signature', 'Firma', 'FIRMA', { width: 'full' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: 'SOLICITUD FORMAL N° {{NRO_CORRELATIVO}}', subtitle: 'Registro: {{FECHA}} {{HORA}}' },
      { id: 'b2', type: 'subtitle', content: 'Tipo: {{TIPO_SOLICITUD}}' },
      { id: 'b3', type: 'paragraph', content: 'Solicitante: {{NOMBRE}} {{APELLIDO}} (DNI {{DNI}})\nDomicilio: {{DOMICILIO}} · Teléfono: {{TELEFONO}} · Email: {{EMAIL}}' },
      { id: 'b4', type: 'divider', content: '' },
      { id: 'b5', type: 'paragraph', content: 'Fundamentación:\n{{OBSERVACIONES}}\n\nDocumentación declarada: {{ADJUNTOS}}', align: 'justify' },
      { id: 'b6', type: 'signature_block', content: '{{NOMBRE}} {{APELLIDO}} — DNI {{DNI}}', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma del solicitante' },
    ],
  ),

  makeTemplate(
    'tpl_admin_constancia',
    'Constancia',
    'administrativas',
    'Constancia general emitida a favor de un interesado con validez declarada.',
    'CONST-',
    [
      ...COMMON_PERSON_FIELDS,
      f('c1', 'short_text', 'Organismo / Entidad emisora', 'EMISOR', { required: true, width: 'full', defaultValue: 'Administración Central' }),
      f('c2', 'long_text', 'Hecho o situación que se hace constar', 'DETALLE', { required: true, width: 'full' }),
      f('c3', 'short_text', 'Autoridad o responsable que extiende', 'RESPONSABLE', { required: true, width: 'full' }),
      f('c4', 'signature', 'Firma autorizada', 'FIRMA', { width: 'full' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: '{{EMISOR}}', subtitle: 'Constancia N° {{NRO_CORRELATIVO}}' },
      { id: 'b2', type: 'title', content: 'CONSTANCIA', align: 'center' },
      { id: 'b3', type: 'paragraph', content: 'Por la presente se deja constancia de que {{NOMBRE}} {{APELLIDO}}, titular del DNI N° {{DNI}}, domiciliado/a en {{DOMICILIO}}, registra lo siguiente:\n\n{{DETALLE}}', align: 'justify' },
      { id: 'b4', type: 'paragraph', content: 'Se extiende la presente constancia en fecha {{FECHA}} a las {{HORA}} horas para ser presentada ante quien corresponda.' },
      { id: 'b5', type: 'signature_block', content: '{{RESPONSABLE}}', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma y sello responsable' },
    ],
    true,
  ),

  makeTemplate(
    'tpl_admin_certificado',
    'Certificado',
    'administrativas',
    'Certificado institucional de asistencia, capacitación o acreditación.',
    'CERT-',
    [
      f('ce1', 'short_text', 'Institución otorgante', 'INSTITUCION', { required: true, width: 'full', defaultValue: 'Centro de Capacitación y Gestión' }),
      f('ce2', 'short_text', 'Nombre', 'NOMBRE', { required: true }),
      f('ce3', 'short_text', 'Apellido', 'APELLIDO', { required: true }),
      f('ce4', 'dni', 'DNI', 'DNI', { required: true }),
      f('ce5', 'short_text', 'Motivo / Curso / Acreditación', 'MOTIVO', { required: true, width: 'full' }),
      f('ce6', 'number', 'Carga horaria (hs)', 'CARGA_HORARIA', { width: 'half', defaultValue: '20' }),
      f('ce7', 'date', 'Fecha de emisión', 'FECHA', { required: true }),
      f('ce8', 'signature', 'Firma de Dirección', 'FIRMA', { width: 'full' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: '{{INSTITUCION}}', subtitle: 'Certificado Oficial N° {{NRO_CORRELATIVO}}' },
      { id: 'b2', type: 'title', content: 'CERTIFICADO', align: 'center' },
      { id: 'b3', type: 'paragraph', content: 'Se certifica que {{NOMBRE}} {{APELLIDO}} (DNI N° {{DNI}}) ha cumplido satisfactoriamente con:\n\n{{MOTIVO}}\n\nAcreditando una carga horaria total de {{CARGA_HORARIA}} horas.', align: 'center' },
      { id: 'b4', type: 'paragraph', content: 'Expedido el {{FECHA}}.', align: 'center' },
      { id: 'b5', type: 'signature_block', content: 'Dirección Académica / Administrativa', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma autorizada' },
    ],
  ),

  makeTemplate(
    'tpl_admin_recibo',
    'Recibo',
    'administrativas',
    'Recibo de pago o entrega con tabla de conceptos y total calculado automáticamente.',
    'REC-',
    [
      ...COMMON_PERSON_FIELDS,
      f('r1', 'radio', 'Medio de pago', 'MEDIO_PAGO', { required: true, options: ['Efectivo', 'Transferencia bancaria', 'Cheque', 'Otro'], width: 'full' }),
      f('r2', 'table', 'Detalle de conceptos', 'ITEMS', {
        width: 'full',
        columns: ['Concepto', 'Cantidad', 'Importe'],
      }),
      f('r3', 'calculated', 'Total calculado ($)', 'TOTAL', {
        width: 'half',
        formula: 'SUMA(ITEMS.Importe)',
      }),
      f('r4', 'short_text', 'Observaciones', 'OBSERVACIONES', { width: 'half' }),
      f('r5', 'signature', 'Firma quien recibe', 'FIRMA', { width: 'full' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: 'RECIBO N° {{NRO_CORRELATIVO}}', subtitle: 'Fecha: {{FECHA}} · Hora: {{HORA}}' },
      { id: 'b2', type: 'paragraph', content: 'Recibimos de {{NOMBRE}} {{APELLIDO}} (DNI {{DNI}}), domicilio {{DOMICILIO}}, mediante {{MEDIO_PAGO}}, el importe correspondiente al siguiente detalle:' },
      { id: 'b3', type: 'table', content: 'Detalle de conceptos', tableVariableKey: 'ITEMS' },
      { id: 'b4', type: 'subtitle', content: 'TOTAL: $ {{TOTAL}}', align: 'right' },
      { id: 'b5', type: 'paragraph', content: 'Observaciones: {{OBSERVACIONES}}' },
      { id: 'b6', type: 'signature_block', content: 'Firma y aclaración', signatureVariableKey: 'FIRMA', signatureCaption: 'Recibí conforme' },
    ],
  ),

  makeTemplate(
    'tpl_admin_planilla',
    'Planilla de registro',
    'administrativas',
    'Planilla multipropósito con tabla dinámica editable para control operativo.',
    'PLAN-',
    [
      f('p1', 'short_text', 'Título de la planilla', 'TITULO_PLANILLA', { required: true, width: 'full', defaultValue: 'Control Diario de Ingresos y Trámites' }),
      f('p2', 'select', 'Área / Dependencia', 'AREA', { required: true, reusableListId: 'list_dependencias' }),
      f('p3', 'date', 'Fecha', 'FECHA', { required: true }),
      f('p4', 'short_text', 'Responsable de carga', 'RESPONSABLE', { required: true, width: 'full' }),
      f('p5', 'table', 'Registros de la planilla', 'REGISTROS', {
        width: 'full',
        columns: ['N°', 'Apellido y Nombre', 'DNI', 'Hora', 'Motivo / Observación'],
      }),
      f('p6', 'calculated', 'Total de registros', 'TOTAL_REGISTROS', { width: 'half', formula: 'CONTAR(REGISTROS)' }),
      f('p7', 'signature', 'Firma responsable', 'FIRMA', { width: 'half' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: 'PLANILLA DE REGISTRO N° {{NRO_CORRELATIVO}}', subtitle: '{{AREA}} · Fecha: {{FECHA}}' },
      { id: 'b2', type: 'title', content: '{{TITULO_PLANILLA}}' },
      { id: 'b3', type: 'table', content: 'Registros', tableVariableKey: 'REGISTROS' },
      { id: 'b4', type: 'paragraph', content: 'Cantidad total de registros asentados: {{TOTAL_REGISTROS}}\nResponsable: {{RESPONSABLE}}' },
      { id: 'b5', type: 'signature_block', content: '{{RESPONSABLE}}', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma del responsable' },
    ],
  ),

  makeTemplate(
    'tpl_admin_ficha',
    'Ficha personal',
    'administrativas',
    'Ficha individual con fotografía, datos personales, contacto y firma.',
    'FICHA-',
    [
      ...COMMON_PERSON_FIELDS,
      f('fp1', 'email', 'Correo electrónico', 'EMAIL'),
      f('fp2', 'date', 'Fecha de nacimiento', 'FECHA_NAC'),
      f('fp3', 'short_text', 'Cargo / Función', 'CARGO'),
      f('fp4', 'select', 'Área asignada', 'AREA', { reusableListId: 'list_dependencias' }),
      f('fp5', 'photo', 'Fotografía de perfil', 'FOTO', { width: 'half' }),
      f('fp6', 'signature', 'Firma del titular', 'FIRMA', { width: 'half' }),
      f('fp7', 'long_text', 'Observaciones médicas o administrativas', 'OBSERVACIONES', { width: 'full' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: 'FICHA PERSONAL N° {{NRO_CORRELATIVO}}', subtitle: 'Alta / Actualización: {{FECHA}}' },
      { id: 'b2', type: 'photo_block', content: 'Fotografía del titular', photoVariableKey: 'FOTO', photoCaption: '{{APELLIDO}}, {{NOMBRE}}' },
      { id: 'b3', type: 'paragraph', content: 'Apellido y Nombre: {{APELLIDO}}, {{NOMBRE}}\nDNI: {{DNI}} · Fecha de nacimiento: {{FECHA_NAC}}\nDomicilio: {{DOMICILIO}}\nTeléfono: {{TELEFONO}} · Email: {{EMAIL}}\nCargo: {{CARGO}} · Área: {{AREA}}' },
      { id: 'b4', type: 'divider', content: '' },
      { id: 'b5', type: 'paragraph', content: 'Observaciones:\n{{OBSERVACIONES}}' },
      { id: 'b6', type: 'signature_block', content: '{{NOMBRE}} {{APELLIDO}} — DNI {{DNI}}', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma del titular' },
    ],
  ),

  // ===================== INSTITUCIONALES (7) =====================
  makeTemplate(
    'tpl_inst_acta',
    'Acta',
    'institucionales',
    'Acta general de reunión, asamblea o constatación administrativa.',
    'ACTA-',
    [
      f('ia1', 'short_text', 'Lugar', 'LUGAR', { required: true, width: 'full' }),
      ...COMMON_PERSON_FIELDS,
      f('ia2', 'long_text', 'Participantes / Presentes', 'PARTICIPANTES', { width: 'full' }),
      f('ia3', 'long_text', 'Desarrollo / Acuerdos', 'DESARROLLO', { required: true, width: 'full' }),
      f('ia4', 'signature', 'Firma de cierre', 'FIRMA', { width: 'full' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: 'ACTA N° {{NRO_CORRELATIVO}}', subtitle: '{{LUGAR}} · {{FECHA}} {{HORA}}' },
      { id: 'b2', type: 'paragraph', content: 'En {{LUGAR}}, siendo las {{HORA}} horas del día {{FECHA}}, en presencia de {{NOMBRE}} {{APELLIDO}} (DNI {{DNI}}) y los participantes: {{PARTICIPANTES}}, se labra la presente acta:', align: 'justify' },
      { id: 'b3', type: 'paragraph', content: '{{DESARROLLO}}', align: 'justify' },
      { id: 'b4', type: 'paragraph', content: 'No habiendo más asuntos por tratar, se da lectura y ratificación al pie.' },
      { id: 'b5', type: 'signature_block', content: '{{NOMBRE}} {{APELLIDO}} — DNI {{DNI}}', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma y aclaración' },
    ],
    true,
  ),

  makeTemplate(
    'tpl_inst_informe',
    'Informe',
    'institucionales',
    'Informe técnico o de gestión estructurado con antecedentes y conclusiones.',
    'INF-',
    [
      f('ii1', 'short_text', 'Área emisora', 'AREA', { required: true }),
      f('ii2', 'short_text', 'Destinatario', 'DESTINATARIO', { required: true }),
      ...COMMON_PERSON_FIELDS,
      f('ii3', 'short_text', 'Objeto del informe', 'OBJETO', { required: true, width: 'full' }),
      f('ii4', 'long_text', 'Antecedentes y análisis', 'ANALISIS', { required: true, width: 'full' }),
      f('ii5', 'long_text', 'Conclusiones y recomendaciones', 'OBSERVACIONES', { required: true, width: 'full' }),
      f('ii6', 'signature', 'Firma del informante', 'FIRMA', { width: 'full' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: 'INFORME N° {{NRO_CORRELATIVO}}', subtitle: 'Área: {{AREA}} · Fecha: {{FECHA}}' },
      { id: 'b2', type: 'paragraph', content: 'Para: {{DESTINATARIO}}\nDe: {{NOMBRE}} {{APELLIDO}} (DNI {{DNI}})\nObjeto: {{OBJETO}}' },
      { id: 'b3', type: 'divider', content: '' },
      { id: 'b4', type: 'subtitle', content: '1. Análisis y Desarrollo' },
      { id: 'b5', type: 'paragraph', content: '{{ANALISIS}}', align: 'justify' },
      { id: 'b6', type: 'subtitle', content: '2. Conclusiones' },
      { id: 'b7', type: 'paragraph', content: '{{OBSERVACIONES}}', align: 'justify' },
      { id: 'b8', type: 'signature_block', content: '{{NOMBRE}} {{APELLIDO}}', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma responsable' },
    ],
  ),

  makeTemplate(
    'tpl_inst_novedades',
    'Registro de novedades',
    'institucionales',
    'Parte diario de novedades por turno con detalle horario.',
    'NOV-',
    [
      f('rn1', 'select', 'Turno', 'TURNO', { required: true, reusableListId: 'list_turnos' }),
      f('rn2', 'select', 'Dependencia', 'AREA', { required: true, reusableListId: 'list_dependencias' }),
      ...COMMON_PERSON_FIELDS,
      f('rn3', 'table', 'Novedades registradas', 'NOVEDADES', {
        width: 'full',
        columns: ['Hora', 'Sector', 'Descripción de novedad', 'Acción tomada'],
      }),
      f('rn4', 'long_text', 'Observaciones de relevo', 'OBSERVACIONES', { width: 'full' }),
      f('rn5', 'signature', 'Firma jefe de turno', 'FIRMA', { width: 'full' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: 'REGISTRO DE NOVEDADES N° {{NRO_CORRELATIVO}}', subtitle: '{{AREA}} · {{TURNO}} · {{FECHA}}' },
      { id: 'b2', type: 'paragraph', content: 'Responsable de guardia/turno: {{NOMBRE}} {{APELLIDO}} (DNI {{DNI}})' },
      { id: 'b3', type: 'table', content: 'Detalle de novedades', tableVariableKey: 'NOVEDADES' },
      { id: 'b4', type: 'paragraph', content: 'Observaciones de cierre/relevo: {{OBSERVACIONES}}' },
      { id: 'b5', type: 'signature_block', content: '{{NOMBRE}} {{APELLIDO}}', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma responsable de turno' },
    ],
  ),

  makeTemplate(
    'tpl_inst_notificacion',
    'Notificación',
    'institucionales',
    'Cédula o constancia de notificación institucional con acuse de recibo.',
    'NOTIF-',
    [
      ...COMMON_PERSON_FIELDS,
      f('no1', 'short_text', 'Expediente / Referencia', 'REFERENCIA', { required: true, width: 'full' }),
      f('no2', 'long_text', 'Texto de la notificación', 'CUERPO', { required: true, width: 'full' }),
      f('no3', 'signature', 'Firma del notificado', 'FIRMA', { width: 'full' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: 'NOTIFICACIÓN N° {{NRO_CORRELATIVO}}', subtitle: 'Ref.: {{REFERENCIA}}' },
      { id: 'b2', type: 'paragraph', content: 'En fecha {{FECHA}} a las {{HORA}} horas, se notifica formalmente a {{NOMBRE}} {{APELLIDO}}, DNI {{DNI}}, domiciliado/a en {{DOMICILIO}}, de lo siguiente:\n\n{{CUERPO}}', align: 'justify' },
      { id: 'b3', type: 'signature_block', content: '{{NOMBRE}} {{APELLIDO}} — DNI {{DNI}}', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma de notificación recibida' },
    ],
  ),

  makeTemplate(
    'tpl_inst_inventario',
    'Inventario',
    'institucionales',
    'Planilla de inventario patrimonial con cantidades calculadas y estado.',
    'INV-',
    [
      f('iv1', 'select', 'Sector inventariado', 'AREA', { required: true, reusableListId: 'list_dependencias' }),
      f('iv2', 'short_text', 'Responsable del relevamiento', 'NOMBRE', { required: true }),
      f('iv3', 'dni', 'DNI Responsable', 'DNI', { required: true }),
      f('iv4', 'date', 'Fecha de relevamiento', 'FECHA', { required: true }),
      f('iv5', 'table', 'Detalle de bienes', 'BIENES', {
        width: 'full',
        columns: ['Código', 'Descripción del bien', 'Cantidad', 'Estado'],
      }),
      f('iv6', 'calculated', 'Unidades totales inventariadas', 'TOTAL_BIENES', { width: 'half', formula: 'SUMA(BIENES.Cantidad)' }),
      f('iv7', 'long_text', 'Observaciones', 'OBSERVACIONES', { width: 'full' }),
      f('iv8', 'signature', 'Firma responsable', 'FIRMA', { width: 'full' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: 'ACTA DE INVENTARIO N° {{NRO_CORRELATIVO}}', subtitle: 'Sector: {{AREA}} · Fecha: {{FECHA}}' },
      { id: 'b2', type: 'paragraph', content: 'Responsable del relevamiento: {{NOMBRE}} (DNI {{DNI}})' },
      { id: 'b3', type: 'table', content: 'Bienes relevados', tableVariableKey: 'BIENES' },
      { id: 'b4', type: 'subtitle', content: 'Total de unidades contabilizadas: {{TOTAL_BIENES}}' },
      { id: 'b5', type: 'paragraph', content: 'Observaciones: {{OBSERVACIONES}}' },
      { id: 'b6', type: 'signature_block', content: '{{NOMBRE}} — DNI {{DNI}}', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma del responsable' },
    ],
  ),

  makeTemplate(
    'tpl_inst_asistencia',
    'Planilla de asistencia',
    'institucionales',
    'Registro de asistencia con horarios de entrada, salida y firma.',
    'ASIST-',
    [
      f('as1', 'short_text', 'Actividad / Reunión / Capacitación', 'ACTIVIDAD', { required: true, width: 'full' }),
      f('as2', 'date', 'Fecha', 'FECHA', { required: true }),
      f('as3', 'short_text', 'Coordinador / Responsable', 'NOMBRE', { required: true }),
      f('as4', 'table', 'Lista de asistentes', 'ASISTENTES', {
        width: 'full',
        columns: ['Apellido y Nombre', 'DNI', 'Área', 'Ingreso', 'Egreso'],
      }),
      f('as5', 'calculated', 'Total asistentes', 'TOTAL_ASISTENTES', { width: 'half', formula: 'CONTAR(ASISTENTES)' }),
      f('as6', 'signature', 'Firma del coordinador', 'FIRMA', { width: 'half' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: 'PLANILLA DE ASISTENCIA N° {{NRO_CORRELATIVO}}', subtitle: 'Fecha: {{FECHA}}' },
      { id: 'b2', type: 'subtitle', content: '{{ACTIVIDAD}}' },
      { id: 'b3', type: 'table', content: 'Asistentes', tableVariableKey: 'ASISTENTES' },
      { id: 'b4', type: 'paragraph', content: 'Asistentes totales registrados: {{TOTAL_ASISTENTES}} · Coordinador: {{NOMBRE}}' },
      { id: 'b5', type: 'signature_block', content: '{{NOMBRE}}', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma de validación' },
    ],
  ),

  makeTemplate(
    'tpl_inst_entrega',
    'Registro de entrega y devolución',
    'institucionales',
    'Comprobante de préstamo, entrega o devolución de equipos e insumos.',
    'ENT-',
    [
      ...COMMON_PERSON_FIELDS,
      f('ed1', 'radio', 'Tipo de movimiento', 'MOVIMIENTO', { required: true, options: ['Entrega', 'Devolución'], width: 'full' }),
      f('ed2', 'table', 'Elementos entregados/devueltos', 'ELEMENTOS', {
        width: 'full',
        columns: ['Elemento / Serie', 'Cantidad', 'Estado', 'Observación'],
      }),
      f('ed3', 'long_text', 'Observaciones generales', 'OBSERVACIONES', { width: 'full' }),
      f('ed4', 'signature', 'Firma quien recibe/devuelve', 'FIRMA', { width: 'full' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: 'REGISTRO DE {{MOVIMIENTO}} N° {{NRO_CORRELATIVO}}', subtitle: 'Fecha: {{FECHA}} · Hora: {{HORA}}' },
      { id: 'b2', type: 'paragraph', content: 'Persona interviniente: {{NOMBRE}} {{APELLIDO}} (DNI {{DNI}}) · Domicilio: {{DOMICILIO}} · Tel: {{TELEFONO}}' },
      { id: 'b3', type: 'table', content: 'Detalle de elementos', tableVariableKey: 'ELEMENTOS' },
      { id: 'b4', type: 'paragraph', content: 'Observaciones: {{OBSERVACIONES}}' },
      { id: 'b5', type: 'signature_block', content: '{{NOMBRE}} {{APELLIDO}} — DNI {{DNI}}', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma conforme' },
    ],
  ),

  // ===================== POLICIALES (7 MODELOS EDITABLES) =====================
  makeTemplate(
    'tpl_pol_procedimiento',
    'Acta de procedimiento',
    'policiales',
    'Modelo editable de acta de procedimiento para prácticas, simulacros y borradores configurables.',
    'PROC-',
    [
      f('pp1', 'info', 'Modelo editable de referencia', 'AVISO', {
        width: 'full',
        defaultValue: 'Plantilla configurable: no sustituye formularios oficiales ni procedimientos normativos vigentes.',
      }),
      f('pp2', 'short_text', 'Dependencia interviniente', 'DEPENDENCIA', { required: true, width: 'full' }),
      f('pp3', 'short_text', 'Lugar del hecho / Dirección', 'LUGAR', { required: true, width: 'full' }),
      ...COMMON_PERSON_FIELDS,
      f('pp4', 'short_text', 'Personal actuante / Jerarquía', 'ACTUANTE', { required: true, width: 'full' }),
      f('pp5', 'long_text', 'Relato circunstanciado del procedimiento', 'RELATO', { required: true, width: 'full' }),
      f('pp6', 'long_text', 'Elementos y observaciones', 'OBSERVACIONES', { width: 'full' }),
      f('pp7', 'signature', 'Firma', 'FIRMA', { width: 'full' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: 'ACTA DE PROCEDIMIENTO (MODELO EDITABLE) N° {{NRO_CORRELATIVO}}', subtitle: '{{DEPENDENCIA}} · {{FECHA}} {{HORA}}' },
      { id: 'b2', type: 'paragraph', content: 'En {{LUGAR}}, siendo las {{HORA}} horas del día {{FECHA}}, el personal actuante {{ACTUANTE}} deja constancia de la intervención vinculada a {{NOMBRE}} {{APELLIDO}}, DNI {{DNI}}, domicilio {{DOMICILIO}}:', align: 'justify' },
      { id: 'b3', type: 'paragraph', content: '{{RELATO}}', align: 'justify' },
      { id: 'b4', type: 'paragraph', content: 'Observaciones / Secuestros: {{OBSERVACIONES}}' },
      { id: 'b5', type: 'signature_block', content: '{{ACTUANTE}}\nInterviniente', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma y aclaración' },
    ],
    true,
  ),

  makeTemplate(
    'tpl_pol_constatacion',
    'Acta de constatación',
    'policiales',
    'Modelo editable para documentar constataciones visuales, daños o estado de lugar.',
    'CONSTAT-',
    [
      f('pc1', 'info', 'Modelo editable de referencia', 'AVISO', {
        width: 'full',
        defaultValue: 'Modelo editable configurable. No reemplaza actas o formularios normativos oficiales.',
      }),
      f('pc2', 'short_text', 'Lugar constatado', 'LUGAR', { required: true, width: 'full' }),
      ...COMMON_PERSON_FIELDS,
      f('pc3', 'long_text', 'Descripción de lo constatado', 'DESCRIPCION', { required: true, width: 'full' }),
      f('pc4', 'photo', 'Registro fotográfico adjunto', 'FOTO', { width: 'half' }),
      f('pc5', 'signature', 'Firma', 'FIRMA', { width: 'half' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: 'ACTA DE CONSTATACIÓN (MODELO) N° {{NRO_CORRELATIVO}}', subtitle: '{{FECHA}} {{HORA}} · {{LUGAR}}' },
      { id: 'b2', type: 'paragraph', content: 'Se deja constancia en {{LUGAR}}, fecha {{FECHA}} a las {{HORA}} hs, en presencia de {{NOMBRE}} {{APELLIDO}} (DNI {{DNI}}), de los siguientes extremos constatados:\n\n{{DESCRIPCION}}', align: 'justify' },
      { id: 'b3', type: 'photo_block', content: 'Evidencia visual adjunta', photoVariableKey: 'FOTO', photoCaption: 'Registro fotográfico de constatación' },
      { id: 'b4', type: 'signature_block', content: '{{NOMBRE}} {{APELLIDO}} — DNI {{DNI}}', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma' },
    ],
  ),

  makeTemplate(
    'tpl_pol_identificacion',
    'Ficha de identificación',
    'policiales',
    'Modelo editable de ficha individual con fotografía, señas y datos de contacto.',
    'IDENT-',
    [
      ...COMMON_PERSON_FIELDS,
      f('pi1', 'short_text', 'Nacionalidad', 'NACIONALIDAD'),
      f('pi2', 'date', 'Fecha de nacimiento', 'FECHA_NAC'),
      f('pi3', 'long_text', 'Señas particulares / Características', 'SENAS', { width: 'full' }),
      f('pi4', 'photo', 'Fotografía', 'FOTO', { width: 'half' }),
      f('pi5', 'signature', 'Firma', 'FIRMA', { width: 'half' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: 'FICHA DE IDENTIFICACIÓN (MODELO) N° {{NRO_CORRELATIVO}}', subtitle: 'Fecha: {{FECHA}} · Hora: {{HORA}}' },
      { id: 'b2', type: 'photo_block', content: 'Fotografía', photoVariableKey: 'FOTO', photoCaption: '{{APELLIDO}}, {{NOMBRE}}' },
      { id: 'b3', type: 'paragraph', content: 'Apellido y Nombre: {{APELLIDO}}, {{NOMBRE}}\nDNI: {{DNI}} · Nacionalidad: {{NACIONALIDAD}} · Nac.: {{FECHA_NAC}}\nDomicilio: {{DOMICILIO}} · Teléfono: {{TELEFONO}}\n\nSeñas particulares: {{SENAS}}' },
      { id: 'b4', type: 'signature_block', content: '{{NOMBRE}} {{APELLIDO}}', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma de identificación' },
    ],
  ),

  makeTemplate(
    'tpl_pol_intervencion',
    'Informe de intervención',
    'policiales',
    'Modelo editable para resumir actuaciones e intervenciones ante jefatura.',
    'INTERV-',
    [
      f('pv1', 'short_text', 'Dependencia / Unidad', 'DEPENDENCIA', { required: true }),
      f('pv2', 'short_text', 'Destinatario / Superioridad', 'DESTINATARIO', { required: true }),
      ...COMMON_PERSON_FIELDS,
      f('pv3', 'long_text', 'Síntesis de la intervención', 'SINTESIS', { required: true, width: 'full' }),
      f('pv4', 'long_text', 'Resultado / Disposición adoptada', 'OBSERVACIONES', { width: 'full' }),
      f('pv5', 'signature', 'Firma del informante', 'FIRMA', { width: 'full' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: 'INFORME DE INTERVENCIÓN (MODELO) N° {{NRO_CORRELATIVO}}', subtitle: '{{DEPENDENCIA}} · {{FECHA}} {{HORA}}' },
      { id: 'b2', type: 'paragraph', content: 'Elevado a: {{DESTINATARIO}}\nInformante: {{NOMBRE}} {{APELLIDO}} (DNI {{DNI}})' },
      { id: 'b3', type: 'divider', content: '' },
      { id: 'b4', type: 'paragraph', content: 'Síntesis de hechos:\n{{SINTESIS}}\n\nResultado / Observaciones:\n{{OBSERVACIONES}}', align: 'justify' },
      { id: 'b5', type: 'signature_block', content: '{{NOMBRE}} {{APELLIDO}}', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma del personal interviniente' },
    ],
  ),

  makeTemplate(
    'tpl_pol_actuaciones',
    'Registro de actuaciones',
    'policiales',
    'Modelo editable para llevar seguimiento cronológico de actuaciones y pases.',
    'ACTUAC-',
    [
      f('pa1', 'short_text', 'Carátula / Referencia', 'CARATULA', { required: true, width: 'full' }),
      f('pa2', 'short_text', 'Dependencia', 'DEPENDENCIA', { required: true }),
      f('pa3', 'date', 'Fecha de apertura', 'FECHA', { required: true }),
      f('pa4', 'table', 'Movimientos y diligencias', 'DILIGENCIAS', {
        width: 'full',
        columns: ['Fecha', 'Hora', 'Diligencia realizada', 'Responsable'],
      }),
      f('pa5', 'calculated', 'Cantidad de diligencias', 'TOTAL_DILIGENCIAS', { width: 'half', formula: 'CONTAR(DILIGENCIAS)' }),
      f('pa6', 'signature', 'Firma responsable', 'FIRMA', { width: 'half' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: 'REGISTRO DE ACTUACIONES (MODELO) N° {{NRO_CORRELATIVO}}', subtitle: '{{DEPENDENCIA}} · Apertura: {{FECHA}}' },
      { id: 'b2', type: 'subtitle', content: 'Referencia: {{CARATULA}}' },
      { id: 'b3', type: 'table', content: 'Historial de diligencias', tableVariableKey: 'DILIGENCIAS' },
      { id: 'b4', type: 'paragraph', content: 'Total de actuaciones registradas: {{TOTAL_DILIGENCIAS}}' },
      { id: 'b5', type: 'signature_block', content: 'Responsable de registro', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma y sello' },
    ],
  ),

  makeTemplate(
    'tpl_pol_servicios',
    'Planilla de servicios',
    'policiales',
    'Modelo editable para asignación de puestos, horarios y personal de servicio.',
    'SERV-',
    [
      f('ps1', 'short_text', 'Unidad / Jurisdicción', 'DEPENDENCIA', { required: true }),
      f('ps2', 'select', 'Turno', 'TURNO', { required: true, reusableListId: 'list_turnos' }),
      f('ps3', 'date', 'Fecha de servicio', 'FECHA', { required: true }),
      f('ps4', 'short_text', 'Encargado del servicio', 'NOMBRE', { required: true }),
      f('ps5', 'table', 'Asignación de puestos y personal', 'PUESTOS', {
        width: 'full',
        columns: ['Puesto / Objetivo', 'Personal asignado', 'Horario', 'Novedades'],
      }),
      f('ps6', 'signature', 'Firma del encargado', 'FIRMA', { width: 'full' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: 'PLANILLA DE SERVICIOS (MODELO) N° {{NRO_CORRELATIVO}}', subtitle: '{{DEPENDENCIA}} · {{TURNO}} · {{FECHA}}' },
      { id: 'b2', type: 'paragraph', content: 'Encargado de servicio: {{NOMBRE}}' },
      { id: 'b3', type: 'table', content: 'Distribución de servicio', tableVariableKey: 'PUESTOS' },
      { id: 'b4', type: 'signature_block', content: '{{NOMBRE}}', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma del encargado' },
    ],
  ),

  makeTemplate(
    'tpl_pol_const_notif',
    'Constancia de notificación',
    'policiales',
    'Modelo editable de constancia de comparendo o notificación personal.',
    'CNOT-',
    [
      ...COMMON_PERSON_FIELDS,
      f('pn1', 'short_text', 'Causa / Actuación de referencia', 'REFERENCIA', { required: true, width: 'full' }),
      f('pn2', 'long_text', 'Contenido de la notificación', 'CONTENIDO', { required: true, width: 'full' }),
      f('pn3', 'signature', 'Firma del notificado', 'FIRMA', { width: 'full' }),
    ],
    [
      { id: 'b1', type: 'header_banner', content: 'CONSTANCIA DE NOTIFICACIÓN (MODELO) N° {{NRO_CORRELATIVO}}', subtitle: 'Ref.: {{REFERENCIA}}' },
      { id: 'b2', type: 'paragraph', content: 'En fecha {{FECHA}} siendo las {{HORA}} horas, se procede a notificar a {{NOMBRE}} {{APELLIDO}}, DNI N° {{DNI}}, domiciliado/a en {{DOMICILIO}}, teléfono {{TELEFONO}}, haciendo saber:\n\n{{CONTENIDO}}', align: 'justify' },
      { id: 'b3', type: 'signature_block', content: '{{NOMBRE}} {{APELLIDO}} — DNI {{DNI}}', signatureVariableKey: 'FIRMA', signatureCaption: 'Firma del notificado' },
    ],
  ),
];
