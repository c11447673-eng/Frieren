// Aplicación de descubrimiento que usa IndexedDB y DiscoverManager
class DiscoverApp {
  constructor() {
    this.currentCountry = localStorage.getItem('selectedCountry') || 'PE';
    this.discoverManager = new DiscoverManager();
    this.currentRecord = null;
  }

  async init() {
    // Ocultar loading screen si existe
    const loadingOverlay = document.getElementById('loading-overlay');
    if (loadingOverlay) {
      loadingOverlay.style.display = 'none';
    }

    // Verificar acceso geográfico (sin bloquear si falla)
    if (window.GeolocationBlock) {
      try {
        const geoBlock = new GeolocationBlock();
        const isAllowed = await geoBlock.init();
        if (!isAllowed) {
          return; // Bloqueado
        }
      } catch (error) {
        console.warn('Error en verificación geográfica:', error);
        // Continuar de todas formas
      }
    }

    // Inicializar Storage
    try {
      await Storage.init();
    } catch (error) {
      console.error('Error inicializando Storage:', error);
    }

    // Configurar selectores de país
    this.setupCountrySelector();

    // Cargar primer registro
    await this.loadNextRecord();

    // Configurar botones
    this.setupButtons();
  }

  setupCountrySelector() {
    const countrySelect = document.getElementById('country-select');
    if (countrySelect) {
      countrySelect.value = this.currentCountry;
      countrySelect.addEventListener('change', async (e) => {
        this.currentCountry = e.target.value;
        localStorage.setItem('selectedCountry', this.currentCountry);
        await this.loadNextRecord();
      });
    }
  }

  setupButtons() {
    const btnLike = document.getElementById('btn-like');
    const btnDislike = document.getElementById('btn-dislike');

    if (btnLike) {
      btnLike.addEventListener('click', () => this.handleLike());
    }

    if (btnDislike) {
      btnDislike.addEventListener('click', () => this.handleDislike());
    }
  }

  async loadNextRecord() {
    try {
      // Obtener siguiente registro usando DiscoverManager
      const record = await this.discoverManager.getNextRecord(this.currentCountry);
      
      if (record) {
        this.currentRecord = record;
        this.renderRecord(record);
      } else {
        this.showEmptyState();
      }
    } catch (error) {
      console.error('Error cargando siguiente registro:', error);
      this.showEmptyState();
    }
  }

  renderRecord(record) {
    const card = document.getElementById('discover-card');
    if (!card) return;

    const fotoUrl = record.foto || '';
    // Instagram oculto para proteger privacidad

    // Escapar HTML para prevenir XSS
    const escapeHtml = (text) => {
      if (!text) return '';
      const div = document.createElement('div');
      div.textContent = text;
      return div.innerHTML;
    };

    // Función para abreviar nombres (primera letra de cada palabra)
    const abbreviateName = (name) => {
      if (!name || typeof name !== 'string') return '';
      const words = name.trim().split(/\s+/).filter(w => w.length > 0);
      if (words.length === 0) return '';
      return words.map(word => {
        const firstChar = word.charAt(0).toUpperCase();
        return firstChar ? `${firstChar}.` : '';
      }).join(' ').trim();
    };

    // Usar requestAnimationFrame para transición suave y evitar reseteo de CSS
    requestAnimationFrame(() => {
      // Agregar clase de transición
      card.style.opacity = '0';
      card.style.transform = 'scale(0.95)';
      card.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
      
      setTimeout(() => {
        card.innerHTML = `
          <!-- Foto de perfil oculta para proteger privacidad -->
          <div class="card-photo-placeholder" style="display: none;">
            <span>📷</span>
          </div>
          
          <div class="card-content">
            <div class="card-header">
              <div>
                <h2 class="card-name">${abbreviateName(record.nombres || '')} ${abbreviateName(record.apellidos || '')}</h2>
                ${record.edad ? `<div class="card-age">${escapeHtml(record.edad)} años</div>` : ''}
              </div>
            </div>
            
            ${record.departamento || record.distrito ? `
              <div class="card-location">
                📍 ${escapeHtml(record.departamento || '')}${record.departamento && record.distrito ? ', ' : ''}${escapeHtml(record.distrito || '')}
              </div>
            ` : ''}
            
            <div class="card-info-grid">
              ${record.ocupacion ? `
                <div class="card-info-item">
                  <div class="card-info-label">Ocupación</div>
                  <div class="card-info-value">${escapeHtml(record.ocupacion)}</div>
                </div>
              ` : ''}
            </div>
            
            ${(record.descripcion || record.datosAdicionales) ? `
              <div class="card-description">
                <div class="card-description-text">${escapeHtml(record.descripcion || record.datosAdicionales || '')}</div>
              </div>
            ` : ''}
            
            <!-- Botones de votación -->
            <div class="card-vote-actions">
              <button class="card-vote-btn card-vote-approve" onclick="discoverApp.handleVote('approve')" title="Aprobar">
                <span class="vote-icon">👍</span>
                <span class="vote-text">Aprobar</span>
              </button>
              <button class="card-vote-btn card-vote-reject" onclick="discoverApp.handleVote('reject')" title="Rechazar">
                <span class="vote-icon">👎</span>
                <span class="vote-text">Rechazar</span>
              </button>
            </div>
            
            <!-- Botón ver chisme completo -->
            <div class="card-view-full">
              <a href="/details.html?id=${escapeHtml(record.id)}&country=${escapeHtml(this.currentCountry)}" 
                 class="btn-view-full" 
                 title="Ver todos los detalles, comentarios y pruebas">
                Ver el chisme completo →
              </a>
            </div>
          </div>
        `;
        
        // Restaurar opacidad después de actualizar contenido
        requestAnimationFrame(() => {
          card.style.opacity = '1';
          card.style.transform = 'scale(1)';
        });
      }, 100);
    });
  }

  showEmptyState() {
    const card = document.getElementById('discover-card');
    if (!card) return;

    card.innerHTML = `
      <div class="card-empty">
        <div class="card-empty-icon">💔</div>
        <div class="card-empty-text">No hay más registros para mostrar</div>
        <div class="card-empty-hint">
          Intenta cambiar de país o espera a que se carguen más datos.
        </div>
      </div>
    `;
  }

  async handleLike() {
    if (!this.currentRecord) return;

    await this.discoverManager.handleLike(this.currentRecord);
    await this.loadNextRecord();
  }

  async handleDislike() {
    if (!this.currentRecord) return;

    await this.discoverManager.handleDislike(this.currentRecord);
    await this.loadNextRecord();
  }

  async handleVote(type) {
    if (!this.currentRecord || !this.currentRecord.id) return;
    
    // Prevenir doble envío
    if (this.isVoting) {
      return;
    }
    
    this.isVoting = true;
    
    // Mostrar loading
    const card = document.getElementById('discover-card');
    const loadingOverlay = document.createElement('div');
    loadingOverlay.id = 'discover-loading';
    loadingOverlay.style.cssText = `
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(255, 255, 255, 0.95);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
      border-radius: 20px;
    `;
    loadingOverlay.innerHTML = `
      <div style="text-align: center;">
        <div style="font-size: 2rem; margin-bottom: 10px;">⏳</div>
        <div style="color: var(--primary-pink); font-weight: 600;">Cargando...</div>
      </div>
    `;
    if (card) {
      card.style.position = 'relative';
      card.appendChild(loadingOverlay);
    }
    
    // Deshabilitar botones
    const approveBtn = document.querySelector('.card-vote-approve');
    const rejectBtn = document.querySelector('.card-vote-reject');
    if (approveBtn) approveBtn.disabled = true;
    if (rejectBtn) rejectBtn.disabled = true;
    
    try {
      const sync = new RNISync();
      
      // submitVote espera: (country, recordId, vote)
      const result = await sync.submitVote(this.currentCountry, this.currentRecord.id, type);
      
      if (result.success) {
        // Mostrar feedback visual
        const btn = type === 'approve' 
          ? document.querySelector('.card-vote-approve')
          : document.querySelector('.card-vote-reject');
        
        if (btn) {
          btn.style.transform = 'scale(0.9)';
          setTimeout(() => {
            btn.style.transform = 'scale(1)';
          }, 200);
        }
        
        // Mostrar toast de éxito
        this.showToast(`Voto ${type === 'approve' ? 'aprobado' : 'rechazado'} correctamente`, 'success');
      } else {
        this.showToast(`Error: ${result.error || 'Error al votar'}`, 'error');
      }
    } catch (error) {
      console.error('Error en voto:', error);
      this.showToast('Error al votar', 'error');
    } finally {
      // Remover loading y rehabilitar botones
      const loading = document.getElementById('discover-loading');
      if (loading) loading.remove();
      if (approveBtn) approveBtn.disabled = false;
      if (rejectBtn) rejectBtn.disabled = false;
      this.isVoting = false;
    }
  }

  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 3000);
  }
}

// Función global para abrir modal de imagen
window.openImageModal = function(imageUrl) {
  const modal = document.getElementById('image-modal');
  const modalImg = document.getElementById('modal-image');
  if (modal && modalImg) {
    modalImg.src = imageUrl;
    modal.style.display = 'block';
  }
};

// Inicializar cuando el DOM esté listo
let discoverApp;
document.addEventListener('DOMContentLoaded', async () => {
  discoverApp = new DiscoverApp();
  await discoverApp.init();
});

