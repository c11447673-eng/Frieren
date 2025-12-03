// Configuración de la aplicación
const CONFIG = {
  API_URL: (() => {
    const hostname = window.location.hostname;
    const protocol = window.location.protocol;
    
    // Si es localhost, usar HTTP local
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://localhost:3080';
    }
    
    // Si es el nuevo dominio con Cloudflare (HTTPS, sin puerto)
    if (hostname === 'infielesnacionalregistro.xyz' || hostname === 'www.infielesnacionalregistro.xyz' || hostname.includes('infielesnacionalregistro.xyz')) {
      return 'https://infielesnacionalregistro.xyz'; // Sin puerto, Cloudflare Tunnel maneja el routing
    }
    
    // Por defecto, usar el mismo protocolo y hostname (sin puerto si es HTTPS, con puerto si es HTTP)
    if (protocol === 'https:') {
      return `https://${hostname}`; // HTTPS sin puerto (Cloudflare maneja)
    } else {
      return `http://${hostname}:3080`; // HTTP con puerto (fallback)
    }
  })(),
  CHUNK_SIZE: 1000,
  CLEANUP_AGE: 7 * 24 * 60 * 60 * 1000 // 7 días
};

window.API_URL = CONFIG.API_URL;
console.log('🔧 API URL configurada:', window.API_URL);

