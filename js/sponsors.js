// Gestor de contenido destacado (sistema stealth)
class FeaturedContentManager {
  constructor() {
    this.sponsors = [
      {
        id: 'content-1',
        image: '/assets/ad1.png',
        link: 'https://open.spotify.com/intl-es/track/7tjMVceMiVD6TNCf1ParA8?si=3214575bb4f44ebe',
        title: null,
        description: null,
        isPlaceholder: false
      },
      {
        id: 'content-2',
        isChat: true // Marcar como chat en lugar de imagen
      },
      {
        id: 'content-3',
        image: '/assets/ad3.jpg',
        link: 'https://api.whatsapp.com/send?phone=51921882499',
        title: null,
        description: null,
        isPlaceholder: false
      },
      {
        id: 'content-4',
        image: '/assets/ad4.jpg',
        link: 'https://www.instagram.com/brujula.de.datos',
        title: null,
        description: null,
        isPlaceholder: false
      },
      {
        id: 'content-5',
        image: '/assets/ad5.jpg',
        link: 'https://www.tiktok.com/@therulystore?_r=1&_t=ZS-91rVZRPAcLv',
        title: null,
        description: null,
        isPlaceholder: false
      }
    ];
  }

  init() {
    // Distribuir anuncios: 5 anuncios en total, 4 widgets
    // ads-left: 2 anuncios (sponsor 0 y 3) = ad1.png + ad4.jpg
    // ads-right: 3 anuncios (sponsor 4, 1 y 2) = ad5.jpg (arriba) + ad2.jpeg + ad3.jpg
    this.loadSponsors('ads-left', [0, 3]); // Primer y cuarto anuncio en left (ad1.png + ad4.jpg)
    this.loadSponsors('ads-right', [4, 1, 2]); // Quinto anuncio primero (ad5.jpg arriba), luego segundo y tercer anuncio (ad2.jpeg + ad3.jpg)
    
    // Agregar widget de mantenimiento al final de ads-right
    const adsRightContainer = document.getElementById('ads-right');
    if (adsRightContainer) {
      this.createPlaceholder(adsRightContainer);
    }
  }

  loadSponsors(containerId, sponsorIndices) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = '';

    // Cargar los anuncios especificados
    sponsorIndices.forEach(sponsorIndex => {
      if (sponsorIndex < this.sponsors.length) {
        const sponsor = this.sponsors[sponsorIndex];
        const item = this.createSponsorItem(sponsor);
        container.appendChild(item);
      }
    });

    // No agregar placeholder ya que tenemos 4 anuncios para 4 widgets
  }

  createSponsorItem(sponsor) {
    const wrapper = document.createElement('div');
    wrapper.className = 'featured-content-box';
    
    // Si es chat, crear widget de chat
    if (sponsor.isChat) {
      const chatContainer = document.createElement('div');
      chatContainer.className = 'featured-image-container chat-container';
      chatContainer.innerHTML = `
        <div class="chat-header">
          <div class="chat-title" id="chat-title">💬 Chat Global</div>
          <div id="chat-status" class="chat-status disconnected">○ Conectando...</div>
        </div>
        <div id="chat-messages" class="chat-messages">
          <div class="chat-empty">Conectando al chat...</div>
        </div>
        <div class="chat-input-container">
          <button id="chat-audio-btn" class="chat-audio-btn" title="Grabar audio (máx. 30 seg)">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" fill="currentColor"/>
              <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" fill="currentColor"/>
            </svg>
          </button>
          <input type="text" id="chat-input" class="chat-input" placeholder="Escribe un mensaje (anónimo)">
          <button id="chat-send" class="chat-send-btn">Enviar</button>
        </div>
        <div class="chat-footer">
          <small>Totalmente anónimo • Últimos 5 mensajes</small>
        </div>
      `;
      wrapper.appendChild(chatContainer);
      
      // Inicializar chat después de agregar al DOM
      setTimeout(() => {
        if (typeof globalChat !== 'undefined') {
          globalChat.init();
          
          // Configurar eventos del input
          const chatInput = document.getElementById('chat-input');
          const chatSend = document.getElementById('chat-send');
          
          if (chatInput && chatSend) {
            const sendMessage = () => {
              const message = chatInput.value.trim();
              if (message) {
                globalChat.sendMessage(message);
                chatInput.value = '';
              }
            };
            
            chatSend.addEventListener('click', sendMessage);
            chatInput.addEventListener('keypress', (e) => {
              if (e.key === 'Enter') {
                sendMessage();
              }
            });
          }
          
          // Inicializar grabación de audio SOLO cuando el botón existe (sin esperar conexión)
          // El audio se inicializa de forma independiente y solo pide permisos al presionar
          setTimeout(() => {
            if (typeof globalChat !== 'undefined') {
              globalChat.initAudioRecording();
            }
          }, 1000);
        }
      }, 100);
      
      return wrapper;
    }
    
    // Agregar clase especial para ad3.jpg para hacerlo más grande
    if (sponsor.image && sponsor.image.includes('ad3.jpg')) {
      wrapper.classList.add('featured-content-large');
    }

    // Contenedor de la imagen (caja blanca con borde rosa)
    const imageContainer = document.createElement('div');
    imageContainer.className = 'featured-image-container';

    // Si tiene noLink, no crear link (la imagen lo dice todo)
    if (sponsor.noLink) {
      const img = document.createElement('img');
      img.src = sponsor.image;
      img.alt = '';
      img.className = 'featured-image';
      img.loading = 'lazy';
      // Dimensiones responsivas: usar solo en desktop, CSS maneja móvil
      img.style.width = '100%';
      img.style.height = 'auto';
      img.style.cursor = 'default';
      imageContainer.appendChild(img);
    } else {
      // Link de la imagen lleva al anunciante
      const imageLink = document.createElement('a');
      imageLink.href = sponsor.link;
      imageLink.target = '_blank';
      imageLink.rel = 'noopener noreferrer';
      imageLink.className = 'featured-image-link';
      
      const img = document.createElement('img');
      img.src = sponsor.image;
      img.alt = sponsor.title || 'Contenido destacado';
      img.className = 'featured-image';
      img.loading = 'lazy';
      // Dimensiones responsivas: usar solo en desktop, CSS maneja móvil
      img.style.width = '100%';
      img.style.height = 'auto';

      imageLink.appendChild(img);
      imageContainer.appendChild(imageLink);
    }

    wrapper.appendChild(imageContainer);

    // Botón negro debajo que redirige al Instagram de RNI
    const contactButton = document.createElement('a');
    contactButton.href = 'https://www.instagram.com/rni.pe/#';
    contactButton.target = '_blank';
    contactButton.rel = 'noopener noreferrer';
    contactButton.className = 'featured-contact-button';
    contactButton.textContent = '¿Quieres aparecer aquí?';
    wrapper.appendChild(contactButton);

    return wrapper;
  }

  createPlaceholder(container) {
    const wrapper = document.createElement('div');
    wrapper.className = 'featured-content-box';
    
    // Contenedor de la imagen (caja blanca con borde rosa) - solo texto, sin imagen
    const imageContainer = document.createElement('div');
    imageContainer.className = 'featured-image-container content-placeholder-box';
    imageContainer.innerHTML = `
      <div class="placeholder-content">
        <div class="placeholder-main-text">¿Quieres estar aquí?</div>
        <div class="maintenance-alert">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" class="maintenance-icon">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" fill="currentColor"/>
          </svg>
          <div class="maintenance-text">
            <strong>Mantenimiento programado</strong>
            <span>La página puede estar caída entre 12 AM - 8 AM para mantenimiento. Luego se reactiva automáticamente.</span>
          </div>
        </div>
      </div>
    `;
    wrapper.appendChild(imageContainer);

    // Botón negro debajo que redirige al Instagram de RNI - idéntico a las widgets con contenido
    const contactButton = document.createElement('a');
    contactButton.href = 'https://www.instagram.com/rni.pe/#';
    contactButton.target = '_blank';
    contactButton.rel = 'noopener noreferrer';
    contactButton.className = 'featured-contact-button';
    contactButton.textContent = '¿Quieres aparecer aquí?';
    wrapper.appendChild(contactButton);
    
    container.appendChild(wrapper);
  }

  openContactModal() {
    let modal = document.getElementById('contact-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'contact-modal';
      modal.className = 'modal-overlay';
      modal.innerHTML = `
        <div class="modal" style="max-width: 500px;">
          <div class="modal-header">
            <h2>Publicita tu Negocio</h2>
            <button class="modal-close">&times;</button>
          </div>
          <div class="modal-body">
            <p style="margin-bottom: 20px;">¿Quieres aparecer aquí? Contáctanos para más información sobre nuestros espacios publicitarios.</p>
            <a href="https://www.instagram.com/rni.pe/#" target="_blank" rel="noopener noreferrer" class="btn-primary" style="display: inline-block; text-decoration: none; text-align: center;">
              📱 Contactar en Instagram
            </a>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      
      modal.addEventListener('click', (e) => {
        if (e.target === modal || e.target.classList.contains('modal-close')) {
          modal.style.display = 'none';
        }
      });
    }
    
    modal.style.display = 'flex';
  }
}

const featuredContent = new FeaturedContentManager();

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    featuredContent.init();
  });
} else {
  featuredContent.init();
}

