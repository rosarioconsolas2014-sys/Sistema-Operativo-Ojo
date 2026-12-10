import { HtmlAppLaunchInfo } from '../types/os';

export const HTML_APPS: Record<string, HtmlAppLaunchInfo> = {
  'croquis-vial': {
    htmlAppId: 'croquis-vial',
    name: 'Croquis Vial.html',
    url: '/apps/comisaria/Croquis Vial.html',
    icon: 'croquis',
  },
  'libro-sumario': {
    htmlAppId: 'libro-sumario',
    name: 'LIBRO DE SUMARIO.html',
    url: '/apps/comisaria/LIBRO DE SUMARIO.html',
    icon: 'sumario',
  },
  'servicios-adicionales': {
    htmlAppId: 'servicios-adicionales',
    name: 'SERVICIOS ADICIONALES.html',
    url: '/apps/comisaria/SERVICIOS ADICIONALES.html',
    icon: 'servicios-adicionales',
  },
  'servicios-guardias': {
    htmlAppId: 'servicios-guardias',
    name: 'Servicios y Guardias.html',
    url: '/apps/comisaria/Servicios y Guardias.html',
    icon: 'servicios-guardias',
  },
  metadatos: {
    htmlAppId: 'metadatos',
    name: 'Metadatos',
    url: '/apps/investigacion/Metadatos.html',
    icon: 'metadatos',
  },
  ocr: {
    htmlAppId: 'ocr',
    name: 'OCR',
    url: '/apps/ocr.html',
    icon: 'ocr',
  },
  'qr-studio': {
    htmlAppId: 'qr-studio',
    name: 'QR Studio',
    url: '/apps/Qr Studio.html',
    icon: 'qrstudio',
  },
};
