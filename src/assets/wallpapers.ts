/**
 * Centralized Wallpaper Assets Registry for Windows Desktop Simulator.
 * Direct ES module imports ensure Vite processes, bundles, hashes,
 * and serves all wallpaper images in both local dev and production builds.
 */

// Windows 11 Official
import wpBloomLight from './images/win11_bloom_light_1794310927808.jpg';
import wpBloomDark from './images/win11_bloom_dark_1794310928656.jpg';
import wpSunrise from './images/win11_sunrise_landscape_1794310929885.jpg';

// Tecnología e Innovación
import wpTechCircuits from './images/tech_circuits_wallpaper_1794315652439.jpg';
import wpAiNeural from './images/ai_neural_wallpaper_1794315652942.jpg';
import wpCyberSecurity from './images/cyber_security_wallpaper_1794315652612.jpg';
import wpCodeSoftware from './images/code_software_wallpaper_1794315665300.jpg';
import wpDatacenterServers from './images/datacenter_servers_wallpaper_1794315708979.jpg';
import wpSmartCity from './images/smart_city_wallpaper_1794315665846.jpg';
import wpDataScience from './images/data_science_wallpaper_1794315665999.jpg';
import wpMonitoringCenter from './images/monitoring_center_wallpaper_1794315679864.jpg';

// Gobierno de Santa Fe
import wpSantafeFlag from './images/santafe_flag_wallpaper_1794315693381.jpg';
import wpSantafeMap from './images/santafe_map_wallpaper_1794315695628.jpg';
import wpMonumentoBandera from './images/monumento_bandera_wallpaper_1794315679975.jpg';
import wpPuenteRosario from './images/puente_rosario_wallpaper_1794315679656.jpg';
import wpRioParana from './images/rio_parana_wallpaper_1794315695040.jpg';
import wpGobiernoModerno from './images/gobierno_moderno_wallpaper_1794315708711.jpg';
import wpInvencible from './images/capi_wallpaper.svg';
import wpCapi from './images/capi_wallpaper_clean_1794567580072.jpg';
import wpVamosCapi from './images/vamos_capi_wallpaper.svg';

// Start Button Category Icons
import santaFeStartLogo from './images/logo-login-2024.png';
import techStartIcon from './images/tech-innovation-start.svg';

export const START_BUTTON_ASSETS = {
  santa_fe: santaFeStartLogo,
  tecnologia: techStartIcon,
};

export const WALLPAPER_IMAGES = {
  // Windows
  bloom_light: wpBloomLight,
  bloom_dark: wpBloomDark,
  sunrise: wpSunrise,

  // Tecnología
  tech_circuits: wpTechCircuits,
  tech_ai: wpAiNeural,
  tech_cybersecurity: wpCyberSecurity,
  tech_software: wpCodeSoftware,
  tech_datacenter: wpDatacenterServers,
  tech_smartcity: wpSmartCity,
  tech_datascience: wpDataScience,
  tech_monitoring: wpMonitoringCenter,

  // Santa Fe
  sf_bandera: wpSantafeFlag,
  sf_mapa: wpSantafeMap,
  sf_monumento: wpMonumentoBandera,
  sf_puente: wpPuenteRosario,
  sf_parana: wpRioParana,
  sf_gobierno: wpGobiernoModerno,
  sf_invencible: wpInvencible,
  sf_capi: wpCapi,
  sf_vamos_capi: wpVamosCapi,
};

// Map of filenames to imported bundle URLs for backward compatibility with existing saved settings
const FILENAME_TO_URL: Record<string, string> = {
  'win11_bloom_light_1794310927808.jpg': wpBloomLight,
  'win11_bloom_dark_1794310928656.jpg': wpBloomDark,
  'win11_sunrise_landscape_1794310929885.jpg': wpSunrise,
  'tech_circuits_wallpaper_1794315652439.jpg': wpTechCircuits,
  'ai_neural_wallpaper_1794315652942.jpg': wpAiNeural,
  'cyber_security_wallpaper_1794315652612.jpg': wpCyberSecurity,
  'code_software_wallpaper_1794315665300.jpg': wpCodeSoftware,
  'datacenter_servers_wallpaper_1794315708979.jpg': wpDatacenterServers,
  'smart_city_wallpaper_1794315665846.jpg': wpSmartCity,
  'data_science_wallpaper_1794315665999.jpg': wpDataScience,
  'monitoring_center_wallpaper_1794315679864.jpg': wpMonitoringCenter,
  'santafe_flag_wallpaper_1794315693381.jpg': wpSantafeFlag,
  'santafe_map_wallpaper_1794315695628.jpg': wpSantafeMap,
  'monumento_bandera_wallpaper_1794315679975.jpg': wpMonumentoBandera,
  'puente_rosario_wallpaper_1794315679656.jpg': wpPuenteRosario,
  'rio_parana_wallpaper_1794315695040.jpg': wpRioParana,
  'gobierno_moderno_wallpaper_1794315708711.jpg': wpGobiernoModerno,
  'capi_wallpaper.svg': wpInvencible,
  'capi_wallpaper_clean_1794567580072.jpg': wpCapi,
  'vamos_capi_wallpaper.svg': wpVamosCapi,
};

/**
 * Resolves any wallpaper value (legacy /src/assets path, filename, ID, external URL, or gradient)
 * to its definitive Vite-processed production URL.
 */
export function resolveWallpaperUrl(value?: string | null): string {
  if (!value) {
    return wpBloomLight;
  }

  // Gradients and data URLs can be used directly as CSS backgrounds
  if (
    value.startsWith('linear-gradient') ||
    value.startsWith('radial-gradient') ||
    value.startsWith('data:') ||
    value.startsWith('blob:')
  ) {
    return value;
  }

  // Remote URLs (HTTPS / intranet)
  if (value.startsWith('http://') || value.startsWith('https://')) {
    return value;
  }

  // Check if value is a known ID
  if (value in WALLPAPER_IMAGES) {
    return WALLPAPER_IMAGES[value as keyof typeof WALLPAPER_IMAGES];
  }

  // Extract filename if it was stored as a path like /src/assets/images/... or /wallpapers/...
  const filename = value.split('/').pop()?.split('?')[0];
  if (filename && filename in FILENAME_TO_URL) {
    return FILENAME_TO_URL[filename];
  }

  // Return original value if no mapping found
  return value;
}
