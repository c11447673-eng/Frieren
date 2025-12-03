// Sistema de geolocalización sin librerías externas
// Usa la API nativa del navegador para obtener coordenadas
class GeolocationBlock {
  constructor() {
    this.allowedCountries = ['PE', 'MX', 'CO', 'AR', 'CL', 'ES']; // Países permitidos
    this.blockedRegions = []; // Regiones bloqueadas (opcional)
    this.cacheKey = 'geolocation_cache';
    this.cacheExpiry = 24 * 60 * 60 * 1000; // 24 horas
  }

  // Obtener país aproximado desde coordenadas (sin API externa)
  // Usa una aproximación simple basada en rangos de lat/lng
  getCountryFromCoordinates(lat, lng) {
    // Aproximación simple por rangos de coordenadas
    // Perú
    if (lat >= -18.0 && lat <= 0.0 && lng >= -81.0 && lng <= -68.0) {
      return 'PE';
    }
    // México
    if (lat >= 14.0 && lat <= 32.0 && lng >= -118.0 && lng <= -86.0) {
      return 'MX';
    }
    // Colombia
    if (lat >= 4.0 && lat <= 12.0 && lng >= -79.0 && lng <= -66.0) {
      return 'CO';
    }
    // Argentina
    if (lat >= -55.0 && lat <= -21.0 && lng >= -73.0 && lng <= -53.0) {
      return 'AR';
    }
    // Chile
    if (lat >= -56.0 && lat <= -17.0 && lng >= -75.0 && lng <= -66.0) {
      return 'CL';
    }
    // España
    if (lat >= 36.0 && lat <= 44.0 && lng >= -9.0 && lng <= 4.0) {
      return 'ES';
    }
    
    // Si no coincide con ningún país permitido, retornar null
    return null;
  }

  // Verificar si las coordenadas están en un país permitido
  isAllowed(lat, lng) {
    const country = this.getCountryFromCoordinates(lat, lng);
    if (!country) {
      return false;
    }
    return this.allowedCountries.includes(country);
  }

  // Obtener geolocalización del navegador
  async getLocation() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocalización no soportada por el navegador'));
        return;
      }

      // Opciones: alta precisión, timeout de 10 segundos, cache de 5 minutos
      const options = {
        enableHighAccuracy: false, // No necesitamos alta precisión
        timeout: 10000,
        maximumAge: 5 * 60 * 1000 // Cache de 5 minutos
      };

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracy: position.coords.accuracy
          });
        },
        (error) => {
          // Si el usuario deniega, permitir acceso pero registrar
          if (error.code === error.PERMISSION_DENIED) {
            console.warn('⚠️ Geolocalización denegada por el usuario');
            // Permitir acceso pero marcar como no verificado
            resolve({ denied: true });
          } else {
            reject(error);
          }
        },
        options
      );
    });
  }

  // Verificar acceso geográfico
  async checkAccess() {
    try {
      // Verificar cache primero
      const cached = this.getCachedResult();
      if (cached) {
        return cached;
      }

      // Obtener ubicación
      const location = await this.getLocation();
      
      // Si el usuario denegó, permitir acceso (no bloquear)
      if (location.denied) {
        const result = { allowed: true, reason: 'permission_denied', cached: false };
        this.cacheResult(result);
        return result;
      }

      // Verificar si está en país permitido
      const allowed = this.isAllowed(location.lat, location.lng);
      const country = this.getCountryFromCoordinates(location.lat, location.lng);
      
      const result = {
        allowed,
        country,
        coordinates: { lat: location.lat, lng: location.lng },
        cached: false
      };

      // Cachear resultado
      this.cacheResult(result);
      
      return result;
    } catch (error) {
      console.error('Error en geolocalización:', error);
      // En caso de error, permitir acceso (no bloquear)
      return { allowed: true, reason: 'error', error: error.message };
    }
  }

  // Cachear resultado
  cacheResult(result) {
    try {
      const cacheData = {
        result,
        timestamp: Date.now()
      };
      localStorage.setItem(this.cacheKey, JSON.stringify(cacheData));
    } catch (error) {
      console.error('Error guardando cache:', error);
    }
  }

  // Obtener resultado del cache
  getCachedResult() {
    try {
      const cached = localStorage.getItem(this.cacheKey);
      if (!cached) return null;

      const cacheData = JSON.parse(cached);
      const age = Date.now() - cacheData.timestamp;

      // Si el cache es válido (menos de 24 horas)
      if (age < this.cacheExpiry) {
        return { ...cacheData.result, cached: true };
      }

      // Cache expirado
      localStorage.removeItem(this.cacheKey);
      return null;
    } catch (error) {
      console.error('Error leyendo cache:', error);
      return null;
    }
  }

  // Inicializar y verificar acceso
  async init() {
    const result = await this.checkAccess();
    
    if (!result.allowed && !result.denied && !result.reason) {
      // Bloquear acceso si no está en país permitido
      this.showBlockMessage(result.country);
      return false;
    }

    return true;
  }

  // Mostrar mensaje de bloqueo
  showBlockMessage(detectedCountry) {
    document.body.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: center; min-height: 100vh; background: linear-gradient(135deg, #f8b4d9, #e91e63); padding: 20px;">
        <div style="background: white; border-radius: 20px; padding: 40px; max-width: 500px; text-align: center; box-shadow: 0 10px 40px rgba(0,0,0,0.2);">
          <h1 style="color: #e91e63; margin-bottom: 20px;">Acceso Restringido</h1>
          <p style="color: #333; margin-bottom: 20px;">
            Este servicio está disponible solo en ciertos países.
          </p>
          ${detectedCountry ? `<p style="color: #666; font-size: 0.9rem;">País detectado: ${detectedCountry}</p>` : ''}
          <p style="color: #666; font-size: 0.9rem; margin-top: 20px;">
            Si crees que esto es un error, contacta al administrador.
          </p>
        </div>
      </div>
    `;
  }
}

// Exportar para uso global
window.GeolocationBlock = GeolocationBlock;

