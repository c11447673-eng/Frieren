// Chat global en tiempo real
class GlobalChat {
  constructor() {
    this.socket = null;
    this.messages = [];
    this.maxMessages = 5; // Solo mostrar últimos 5 mensajes
    this.isConnected = false;
    this.apiUrl = window.API_URL || 'http://localhost:3080';
    this.maxChars = 200; // Límite por defecto, se calculará dinámicamente
    this.mediaRecorder = null;
    this.audioChunks = [];
    this.isRecording = false;
    this.maxAudioDuration = 30000; // 30 segundos máximo
    this.audioTimer = null;
    this.currentStream = null; // Stream actual para poder limpiarlo
    this.messageSentTimes = []; // Para tracking de mensajes enviados
    this.audioElements = new Map(); // Para preservar elementos de audio
    this.recentMessages = []; // Para detectar spam/repetidos
    this.spamWarningShown = false; // Para no mostrar múltiples advertencias
    this.blockedAuthors = new Set(this.loadBlockedAuthors()); // Pseudónimos bloqueados (consistentes del backend)
  }
  
  generatePseudonym() {
    // Lista de personajes históricos femeninos
    const historicalWomen = [
      'María Antonieta de las Nieves',
      'Cleopatra de Alejandría',
      'Juana de Arco',
      'Isabel I de Inglaterra',
      'Catalina la Grande',
      'Frida Kahlo',
      'Marie Curie',
      'Rosa Parks',
      'Amelia Earhart',
      'Coco Chanel',
      'Virginia Woolf',
      'Simone de Beauvoir',
      'Hipatia de Alejandría',
      'Sor Juana Inés de la Cruz',
      'Teresa de Ávila',
      'Hatshepsut',
      'Nefertiti',
      'Boudica',
      'Zenobia de Palmira',
      'Teodora de Bizancio',
      'Leonor de Aquitania',
      'Catalina de Aragón',
      'Ana Bolena',
      'María Estuardo',
      'Isabel de Castilla',
      'Lucrecia Borgia',
      'Artemisia Gentileschi',
      'Sofonisba Anguissola',
      'Hildegarda de Bingen',
      'Christine de Pizan',
      'Margarita de Navarra',
      'Catalina de Médici',
      'Isabel de Valois',
      'María de Médici',
      'Ana de Austria',
      'María Teresa de Austria',
      'Catalina II de Rusia',
      'María Antonieta',
      'Josefina de Beauharnais',
      'Luisa de Mecklemburgo',
      'Victoria de Inglaterra',
      'Sissi de Austria',
      'María Cristina de Habsburgo',
      'Eugenia de Montijo',
      'Alexandra de Rusia',
      'Zita de Borbón-Parma',
      'Grace Kelly',
      'Diana de Gales',
      'Eva Perón',
      'Indira Gandhi',
      'Golda Meir',
      'Margaret Thatcher',
      'Angela Merkel',
      'Rigoberta Menchú',
      'Malala Yousafzai',
      'Greta Thunberg',
      'Serena Williams',
      'Oprah Winfrey',
      'Michelle Obama',
      'Hillary Clinton',
      'Nancy Pelosi',
      'Kamala Harris',
      'Jacinda Ardern',
      'Sanna Marin',
      'Mette Frederiksen',
      'Kaja Kallas',
      'Zuzana Čaputová',
      'Vigdís Finnbogadóttir',
      'Mary Robinson',
      'Tarja Halonen',
      'Dilma Rousseff',
      'Cristina Fernández',
      'Michelle Bachelet',
      'Laura Chinchilla',
      'Portia Simpson-Miller',
      'Ellen Johnson Sirleaf',
      'Joyce Banda',
      'Ameenah Gurib-Fakim',
      'Sahle-Work Zewde',
      'Halimah Yacob',
      'Tsai Ing-wen',
      'Park Geun-hye',
      'Yingluck Shinawatra',
      'Sheikh Hasina',
      'Sirimavo Bandaranaike',
      'Chandrika Kumaratunga',
      'Pratibha Patil',
      'Droupadi Murmu',
      'Corazon Aquino',
      'Gloria Macapagal Arroyo',
      'Megawati Sukarnoputri',
      'Susilo Bambang Yudhoyono',
      'Helle Thorning-Schmidt',
      'Erna Solberg',
      'Theresa May',
      'Nicola Sturgeon',
      'Mia Mottley',
      'Katrín Jakobsdóttir',
      'Sanna Marin',
      'Mette Frederiksen',
      'Kaja Kallas',
      'Ingrida Šimonytė',
      'Maia Sandu',
      'Zuzana Čaputová',
      'Katerina Sakellaropoulou',
      'Ekaterini Sakellaropoulou',
      'Vjosa Osmani',
      'Salome Zurabishvili',
      'Zuzana Čaputová',
      'Kolinda Grabar-Kitarović',
      'Dalia Grybauskaitė',
      'Atifete Jahjaga',
      'Marie-Louise Coleiro Preca',
      'Bidhya Devi Bhandari',
      'Tsai Ing-wen',
      'Halimah Yacob',
      'Hilda Heine',
      'Kersti Kaljulaid',
      'Dalía Grybauskaitė',
      'Dalia Grybauskaitė',
      'Kolinda Grabar-Kitarović',
      'Atifete Jahjaga',
      'Marie-Louise Coleiro Preca',
      'Bidhya Devi Bhandari',
      'Tsai Ing-wen',
      'Halimah Yacob',
      'Hilda Heine',
      'Kersti Kaljulaid'
    ];
    
    // Seleccionar uno aleatorio
    return historicalWomen[Math.floor(Math.random() * historicalWomen.length)];
  }
  
  // Ya no se usa - los pseudónimos vienen del backend

  loadBlockedAuthors() {
    try {
      const blocked = localStorage.getItem('chat_blocked_authors');
      return blocked ? JSON.parse(blocked) : [];
    } catch (error) {
      return [];
    }
  }

  saveBlockedAuthors() {
    try {
      localStorage.setItem('chat_blocked_authors', JSON.stringify(Array.from(this.blockedAuthors)));
    } catch (error) {
      console.error('Error guardando autores bloqueados:', error);
    }
  }

  blockAuthor(author) {
    // Bloquear por pseudónimo (author) - esto es consistente del backend
    if (author && !this.blockedAuthors.has(author)) {
      this.blockedAuthors.add(author);
      this.saveBlockedAuthors();
      console.log('🚫 Autor bloqueado:', author);
      this.showError(`Has bloqueado a ${author}. No verás más mensajes de este usuario.`);
      
      // Re-renderizar mensajes para ocultar los bloqueados
      this.renderMessages();
    }
  }

  isMessageBlocked(message) {
    // Bloquear por pseudónimo (author) - consistente del backend
    if (message.author) {
      return this.blockedAuthors.has(message.author);
    }
    return false;
  }

  init() {
    console.log('🚀 Inicializando chat...');
    console.log('📍 API URL:', this.apiUrl);
    console.log('🔌 Socket.IO disponible:', typeof io !== 'undefined');
    
    // Verificar que el contenedor del chat existe
    const chatContainer = document.querySelector('.chat-container');
    if (!chatContainer) {
      console.warn('⚠️ Contenedor del chat no encontrado, esperando...');
      // Reintentar después de un delay
      setTimeout(() => {
        if (document.querySelector('.chat-container')) {
          this.init();
        } else {
          console.error('❌ Contenedor del chat no encontrado después de esperar');
        }
      }, 500);
      return;
    }
    
    // Calcular límite de caracteres basado en el ancho de la widget
    this.calculateMaxChars();
    
    // Actualizar maxlength del input si existe
    const chatInput = document.getElementById('chat-input');
    if (chatInput) {
      chatInput.setAttribute('maxlength', this.maxChars);
    }
    
    // Recalcular cuando se redimensiona la ventana
    window.addEventListener('resize', () => {
      this.calculateMaxChars();
      const input = document.getElementById('chat-input');
      if (input) {
        input.setAttribute('maxlength', this.maxChars);
      }
    });
    
    // Esperar a que socket.io esté disponible
    if (typeof io === 'undefined') {
      console.warn('⚠️ Socket.IO no está disponible aún, esperando...');
      // Si no está disponible, esperar un poco y reintentar
      let attempts = 0;
      const maxAttempts = 15; // Aumentado a 15 intentos (7.5 segundos)
      const checkIO = setInterval(() => {
        attempts++;
        if (typeof io !== 'undefined') {
          clearInterval(checkIO);
          console.log('✅ Socket.IO cargado, conectando...');
          this.connect();
        } else if (attempts >= maxAttempts) {
          clearInterval(checkIO);
          console.error('❌ Socket.IO no está disponible después de múltiples intentos');
          const messagesContainer = document.getElementById('chat-messages');
          if (messagesContainer) {
            messagesContainer.innerHTML = '<div class="chat-empty" style="color: #e91e63;">Error: Socket.IO no cargó. Por favor, recarga la página (Ctrl+F5 para limpiar cache).</div>';
          }
          this.updateConnectionStatus(false);
        }
      }, 500);
    } else {
      console.log('✅ Socket.IO disponible, conectando...');
      this.connect();
    }
  }

  calculateMaxChars() {
    // Obtener el contenedor del chat
    const chatContainer = document.querySelector('.chat-container');
    if (!chatContainer) {
      // Si no existe, usar límite por defecto
      this.maxChars = 200;
      return;
    }
    
    // Obtener el ancho del contenedor (menos padding)
    const containerWidth = chatContainer.offsetWidth;
    const padding = 30; // Padding izquierdo y derecho aproximado
    const availableWidth = containerWidth - padding;
    
    // Calcular caracteres basado en el ancho disponible
    // Asumimos que un carácter promedio ocupa ~8px (incluyendo espacios)
    // Para caracteres repetidos como "aaaaa", cada carácter ocupa ~6-7px
    // Usamos un promedio conservador de 7px por carácter
    const charWidth = 7;
    const maxCharsByWidth = Math.floor(availableWidth / charWidth);
    
    // Aplicar límites razonables: mínimo 50, máximo 200
    this.maxChars = Math.max(50, Math.min(200, maxCharsByWidth));
    
    console.log(`📏 Límite de caracteres calculado: ${this.maxChars} (ancho disponible: ${availableWidth}px)`);
  }

  async connect() {
    try {
      // Si ya hay un socket conectado o conectándose, cerrarlo primero
      if (this.socket) {
        console.log('🔄 Cerrando conexión anterior antes de reconectar...');
        this.socket.removeAllListeners();
        this.socket.close();
        this.socket = null;
        this.isConnected = false;
      }
      
      // Asegurar que API_URL esté actualizado
      if (window.API_URL) {
        this.apiUrl = window.API_URL;
      }
      
      console.log('🔌 Intentando conectar chat a:', this.apiUrl);
      
      // ===== PROTOCOLO DE SEGURIDAD #48: Obtener token antes de conectar WebSocket =====
      let wsToken = null;
      try {
        const tokenResponse = await fetch(`${this.apiUrl}/api/websocket-token`, {
          method: 'GET',
          credentials: 'include'
        });
        
        if (!tokenResponse.ok) {
          if (tokenResponse.status === 429) {
            const data = await tokenResponse.json();
            const retryAfter = data.retryAfter || 30;
            console.warn(`⚠️ Rate limit WebSocket. Espera ${retryAfter} segundos antes de intentar de nuevo.`);
            this.showError(`Demasiados intentos de conexión. Espera ${retryAfter} segundos.`);
            return;
          }
          throw new Error(`Error obteniendo token: ${tokenResponse.status}`);
        }
        
        const tokenData = await tokenResponse.json();
        wsToken = tokenData.token;
        console.log('✅ Token WebSocket obtenido');
      } catch (error) {
        console.error('❌ Error obteniendo token WebSocket:', error);
        this.showError('Error de autenticación. Por favor, recarga la página.');
        return;
      }
      
      // Conectar a Socket.IO con token
      // IMPORTANTE: Deshabilitar reconexión automática porque el token es one-time use
      // La reconexión se manejará manualmente obteniendo un nuevo token cada vez
      this.socket = io(this.apiUrl, {
        transports: ['websocket', 'polling'],
        reconnection: false, // 🔥 Deshabilitado: el token es one-time use, necesitamos obtener uno nuevo
        timeout: 20000,
        query: {
          token: wsToken // 🔥 Token obligatorio para conectar
        },
        extraHeaders: {
          'X-WebSocket-Token': wsToken // También en headers como backup
        }
      });

      this.socket.on('connect', () => {
        this.isConnected = true;
        this.updateConnectionStatus(true);
        console.log('💬 Chat conectado exitosamente');
        // Limpiar mensaje de "Conectando..." si existe
        const messagesContainer = document.getElementById('chat-messages');
        if (messagesContainer && this.messages.length === 0) {
          messagesContainer.innerHTML = '<div class="chat-empty">No hay mensajes aún. ¡Sé el primero en escribir!</div>';
        }
      });

      this.socket.on('connect_error', async (error) => {
        console.error('❌ Error conectando al chat:', error);
        this.updateConnectionStatus(false);
        const messagesContainer = document.getElementById('chat-messages');
        
        // Cerrar el socket actual para evitar intentos adicionales con el token inválido
        if (this.socket) {
          this.socket.removeAllListeners();
          this.socket.close();
          this.socket = null;
        }
        
        // Si el error es por autenticación o rate limit, esperar cooldown antes de reintentar
        if (error.message && (error.message.includes('token') || error.message.includes('unauthorized') || error.message.includes('rate limit') || error.message.includes('cooldown'))) {
          console.log('🔄 Error de autenticación/rate limit, esperando cooldown de 30s...');
          if (messagesContainer) {
            messagesContainer.innerHTML = '<div class="chat-empty">Esperando 30 segundos antes de reintentar (cooldown)...</div>';
          }
          // Esperar 30 segundos (cooldown) antes de reintentar
          setTimeout(() => {
            this.connect(); // Esto obtendrá un nuevo token automáticamente
          }, 30000);
          return;
        }
        
        if (messagesContainer) {
          messagesContainer.innerHTML = '<div class="chat-empty">Error de conexión. Reintentando en 5 segundos...</div>';
        }
        
        // Para otros errores, reintentar después de 5 segundos con nuevo token
        setTimeout(() => {
          this.connect(); // Esto obtendrá un nuevo token automáticamente
        }, 5000);
      });

      this.socket.on('disconnect', (reason) => {
        this.isConnected = false;
        this.updateConnectionStatus(false);
        console.log('💬 Chat desconectado:', reason);
        
        // Si la desconexión no fue intencional (no fue 'io client disconnect'), intentar reconectar con nuevo token
        if (reason !== 'io client disconnect') {
          console.log('🔄 Intentando reconectar con nuevo token...');
          // Esperar un poco antes de reconectar para evitar spam
          setTimeout(() => {
            this.connect(); // Esto obtendrá un nuevo token automáticamente
          }, 2000);
        }
      });

      // Recibir historial de mensajes
      this.socket.on('chat-history', (messages) => {
        this.messages = messages || [];
        this.renderMessages();
      });

      // Recibir nuevo mensaje
      this.socket.on('chat-message', (message) => {
        this.messages.push(message);
        if (this.messages.length > this.maxMessages) {
          this.messages.shift();
        }
        this.renderMessages();
      });

      // Recibir nuevo mensaje de audio
      this.socket.on('chat-audio', (message) => {
        this.messages.push(message);
        if (this.messages.length > this.maxMessages) {
          this.messages.shift();
        }
        this.renderMessages();
      });

      // Recibir errores
      this.socket.on('chat-error', (error) => {
        this.showError(error.message || 'Error en el chat');
      });

    } catch (error) {
      console.error('Error conectando al chat:', error);
      this.showError('No se pudo conectar al chat');
    }
  }

  sendMessage(message) {
    if (!this.isConnected || !this.socket) {
      this.showError('No estás conectado al chat');
      return;
    }

    if (!message || message.trim().length === 0) {
      return;
    }

    // Usar el límite calculado dinámicamente
    if (message.length > this.maxChars) {
      this.showError(`El mensaje es demasiado largo (máximo ${this.maxChars} caracteres)`);
      return;
    }

    // Validar y bloquear links prohibidos
    if (this.containsProhibitedLinks(message)) {
      this.showError('No se permiten enlaces en el chat');
      return;
    }
    
    // Validar y bloquear palabras prohibidas (Telegram, Signal, etc.)
    if (this.containsProhibitedWords(trimmedMessage)) {
      this.showError('No se permiten referencias a ciertas plataformas en el chat');
      return;
    }

    const trimmedMessage = message.trim();
    const now = Date.now();
    
    // ===== PROTECCIÓN ANTI-SPAM: Detectar mensajes repetidos =====
    // Limpiar mensajes antiguos (más de 1 minuto)
    this.recentMessages = this.recentMessages.filter(msg => (now - msg.timestamp) < 60000);
    
    // Normalizar mensaje para comparación (minúsculas, sin espacios extra)
    const normalizedMessage = trimmedMessage.toLowerCase().replace(/\s+/g, ' ').trim();
    
    // Contar cuántas veces se ha enviado el mismo mensaje en el último minuto
    const sameMessageCount = this.recentMessages.filter(msg => 
      msg.normalized === normalizedMessage
    ).length;
    
    // Si se repite más de 3 veces en 1 minuto, bloquear
    if (sameMessageCount >= 3) {
      if (!this.spamWarningShown) {
        this.showSpamWarning();
        this.spamWarningShown = true;
        // Resetear advertencia después de 2 minutos
        setTimeout(() => {
          this.spamWarningShown = false;
        }, 120000);
      }
      console.warn('🚫 Mensaje repetido bloqueado (spam):', trimmedMessage.substring(0, 50));
      return; // No enviar el mensaje
    }
    
    // Contar mensajes similares (diferencia mínima)
    const similarMessages = this.recentMessages.filter(msg => {
      const similarity = this.calculateSimilarity(msg.normalized, normalizedMessage);
      return similarity > 0.9; // Más del 90% similar
    }).length;
    
    // Si hay muchos mensajes similares, también bloquear
    if (similarMessages >= 5) {
      if (!this.spamWarningShown) {
        this.showSpamWarning();
        this.spamWarningShown = true;
        setTimeout(() => {
          this.spamWarningShown = false;
        }, 120000);
      }
      console.warn('🚫 Muchos mensajes similares bloqueados (spam)');
      return; // No enviar el mensaje
    }
    
    // Agregar mensaje a la lista de recientes
    this.recentMessages.push({
      message: trimmedMessage,
      normalized: normalizedMessage,
      timestamp: now
    });

    this.socket.emit('chat-message', { message: trimmedMessage });
    
    // Trackear mensajes enviados para palpitación
    this.messageSentTimes.push(now);
    // Mantener solo los últimos 2 minutos
    this.messageSentTimes = this.messageSentTimes.filter(time => (now - time) < 120000);
    
    // Verificar si se enviaron 2 mensajes en menos de 1 minuto
    const recentMessageTimes = this.messageSentTimes.filter(time => (now - time) < 60000);
    if (recentMessageTimes.length >= 2) {
      console.log('💓 Activando palpitación del chat (2 mensajes en menos de 1 minuto)');
      this.startTitlePulse();
    }
  }
  
  calculateSimilarity(str1, str2) {
    // Calcular similitud usando distancia de Levenshtein simplificada
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;
    
    if (longer.length === 0) return 1.0;
    
    const distance = this.levenshteinDistance(longer, shorter);
    return (longer.length - distance) / longer.length;
  }
  
  levenshteinDistance(str1, str2) {
    const matrix = [];
    
    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }
    
    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }
    
    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }
    
    return matrix[str2.length][str1.length];
  }
  
  showSpamWarning() {
    const warning = document.createElement('div');
    warning.className = 'chat-spam-warning';
    warning.innerHTML = `
      <div style="display: flex; align-items: center; gap: 12px;">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z" fill="currentColor"/>
        </svg>
        <div>
          <strong style="display: block; margin-bottom: 4px;">⚠️ Mensaje Repetido Detectado</strong>
          <p style="margin: 0; font-size: 0.9rem; opacity: 0.9;">
            Has enviado el mismo mensaje muchas veces. Por favor, espera antes de enviar mensajes repetidos.
          </p>
        </div>
      </div>
    `;
    warning.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: linear-gradient(135deg, #ff9800, #f57c00);
      color: white;
      padding: 16px 20px;
      border-radius: 12px;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
      z-index: 10000;
      max-width: 400px;
      animation: slideInRight 0.3s ease;
    `;
    
    document.body.appendChild(warning);
    
    // Auto-cerrar después de 5 segundos
    setTimeout(() => {
      if (warning.parentNode) {
        warning.style.animation = 'slideInRight 0.3s ease reverse';
        setTimeout(() => warning.remove(), 300);
      }
    }, 5000);
  }

  containsProhibitedLinks(text) {
    // Decodificar entidades HTML (como &#x2F; -> /)
    const decoded = text.replace(/&#x([0-9a-fA-F]+);/gi, (match, hex) => {
      return String.fromCharCode(parseInt(hex, 16));
    }).replace(/&#(\d+);/g, (match, dec) => {
      return String.fromCharCode(parseInt(dec, 10));
    });

    // Detectar URLs (http, https, www, o dominios comunes)
    const urlPattern = /(https?:\/\/|www\.)[^\s]+/gi;
    if (urlPattern.test(decoded) || urlPattern.test(text)) {
      return true; // Bloquear cualquier URL
    }

    // Detectar dominios comunes sin protocolo (solo si parece una URL real)
    const domainPattern = /\b[a-zA-Z0-9-]+\.[a-zA-Z]{2,}(\/[^\s]*)?\b/gi;
    const domainMatches = (decoded.match(domainPattern) || []).concat(text.match(domainPattern) || []);
    if (domainMatches.length > 0) {
      // Verificar que no sea solo una palabra común
      const hasRealDomain = domainMatches.some(match => {
        const parts = match.split('.');
        return parts.length >= 2 && parts[0].length > 0 && parts[1].length >= 2;
      });
      if (hasRealDomain) {
        return true; // Bloquear cualquier dominio
      }
    }

    return false;
  }
  
  containsProhibitedWords(text) {
    // Decodificar entidades HTML
    const decoded = text.replace(/&#x([0-9a-fA-F]+);/gi, (match, hex) => {
      return String.fromCharCode(parseInt(hex, 16));
    }).replace(/&#(\d+);/g, (match, dec) => {
      return String.fromCharCode(parseInt(dec, 10));
    });
    
    // Normalizar texto (minúsculas, sin acentos básicos)
    const normalized = decoded.toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, ''); // Remover acentos
    
    // Palabras prohibidas y sus variantes (solo como palabras completas)
    // Usar \b para límites de palabra (word boundaries)
    const prohibitedPatterns = [
      /\btelegram\b/gi,
      /\btelegrama\b/gi,
      /\btelegra\b/gi,
      /\btelegran\b/gi,
      /\btelegran\b/gi,
      /\bgramtele\b/gi,
      /\bgramtelegram\b/gi,
      /\btelegramgram\b/gi,
      /\btg\b/gi,
      /\bt\.?g\b/gi,
      /\bsignal\b/gi,
      /\bsignalapp\b/gi,
      /\bsig\b/gi,
      /\bt\.?me\b/gi, // t.me (link de Telegram)
      /\btelegram\.me\b/gi,
      /\btelegram\.org\b/gi,
      /\bbuscainfiel\b/gi,
      /\bbusca\s*infiel\b/gi,
      /\bentren\s*a\s*tm\b/gi,
      /\bentren\s*a\s*telegram\b/gi,
      /\bentren\s*a\s*telegrama\b/gi,
      /\bentren\s*a\s*telegran\b/gi,
      /\bentren\s*a\s*tg\b/gi,
      /\bentren\s*a\s*telegr\b/gi
    ];
    
    // Verificar cada patrón
    for (const pattern of prohibitedPatterns) {
      if (pattern.test(normalized) || pattern.test(decoded)) {
        return true;
      }
    }
    
    // Detectar variantes con espacios o caracteres especiales
    const variantPatterns = [
      /\bt\s*e\s*l\s*e\s*g\s*r\s*a\s*m/gi, // t e l e g r a m (con espacios)
      /\bs\s*i\s*g\s*n\s*a\s*l/gi, // s i g n a l (con espacios)
      /\bt\s*\.\s*m\s*e/gi // t . m e (con espacios)
    ];
    
    for (const pattern of variantPatterns) {
      if (pattern.test(normalized) || pattern.test(decoded)) {
        return true;
      }
    }
    
    return false;
  }

  updateConnectionStatus(connected) {
    const statusIndicator = document.getElementById('chat-status');
    if (statusIndicator) {
      statusIndicator.className = `chat-status ${connected ? 'connected' : 'disconnected'}`;
      statusIndicator.textContent = connected ? '● Conectado' : '○ Desconectado';
    }
  }

  showError(message) {
    // Mostrar error temporal
    const errorDiv = document.createElement('div');
    errorDiv.className = 'chat-error-toast';
    errorDiv.textContent = message;
    document.body.appendChild(errorDiv);
    
    setTimeout(() => {
      errorDiv.remove();
    }, 3000);
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  initAudioRecording() {
    const audioBtn = document.getElementById('chat-audio-btn');
    if (!audioBtn) {
      // Si el botón no existe, reintentar después (sin bloquear)
      setTimeout(() => {
        if (document.getElementById('chat-audio-btn')) {
          this.initAudioRecording();
        }
      }, 1000);
      return;
    }

    // Si ya se inicializó, no hacerlo de nuevo
    if (audioBtn.dataset.initialized === 'true') return;
    audioBtn.dataset.initialized = 'true';
    
    console.log('🎤 Botón de audio inicializado (estilo WhatsApp - mantener presionado)');

    let startY = 0;
    let startX = 0;
    let isDragging = false;
    let shouldCancel = false;
    let recordingStarted = false;

    // Función para iniciar grabación
    const startRecording = async (e) => {
      e.preventDefault();
      e.stopPropagation();
      
      // Guardar posición inicial
      startY = e.type.includes('touch') ? e.touches[0].clientY : e.clientY;
      startX = e.type.includes('touch') ? e.touches[0].clientX : e.clientX;
      isDragging = false;
      shouldCancel = false;
      recordingStarted = false;
      
      // REINICIAR COMPLETAMENTE el proceso de grabación
      await this.resetAudioRecording();
      
      try {
        // Obtener un nuevo stream cada vez (no reutilizar)
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        this.startRecording(stream);
        audioBtn.classList.add('recording');
        recordingStarted = true;
        console.log('🎤 Grabando audio... (mantén presionado)');
      } catch (error) {
        console.error('Error accediendo al micrófono:', error);
        this.isRecording = false;
        // No mostrar error si el usuario simplemente cancela
        if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') {
          this.showError('No se pudo acceder al micrófono. Verifica los permisos.');
        }
      }
    };

    // Función para verificar si se arrastra hacia arriba (cancelar)
    const checkDrag = (e) => {
      if (!recordingStarted || !this.isRecording) return;
      
      const currentY = e.type.includes('touch') ? e.touches[0].clientY : e.clientY;
      const currentX = e.type.includes('touch') ? e.touches[0].clientX : e.clientX;
      const deltaY = startY - currentY; // Positivo si arrastra hacia arriba
      const deltaX = Math.abs(currentX - startX);
      
      // Si arrastra más de 50px hacia arriba, cancelar
      if (deltaY > 50 && deltaY > deltaX) {
        if (!shouldCancel) {
          shouldCancel = true;
          isDragging = true;
          audioBtn.classList.add('recording-cancel');
          audioBtn.classList.remove('recording');
          console.log('❌ Grabación cancelada (arrastrado hacia arriba)');
        }
      } else if (shouldCancel && deltaY <= 50) {
        // Volver a la posición normal si vuelve abajo
        shouldCancel = false;
        isDragging = false;
        audioBtn.classList.remove('recording-cancel');
        audioBtn.classList.add('recording');
        console.log('✅ Grabación reanudada');
      }
    };

    // Función para detener grabación
    const stopRecording = (e) => {
      e.preventDefault();
      e.stopPropagation();
      
      if (shouldCancel) {
        // Cancelar grabación
        console.log('🚫 Grabación cancelada por el usuario');
        this.cancelRecording();
        audioBtn.classList.remove('recording-cancel');
      } else if (this.isRecording && recordingStarted) {
        // Enviar audio
        console.log('✅ Enviando audio...');
        this.stopRecording();
      }
      
      audioBtn.classList.remove('recording');
      recordingStarted = false;
      isDragging = false;
      shouldCancel = false;
    };

    // Eventos para mouse (desktop)
    audioBtn.addEventListener('mousedown', startRecording);
    audioBtn.addEventListener('mousemove', checkDrag);
    audioBtn.addEventListener('mouseup', stopRecording);
    audioBtn.addEventListener('mouseleave', stopRecording);

    // Eventos para touch (móvil)
    audioBtn.addEventListener('touchstart', startRecording, { passive: false });
    audioBtn.addEventListener('touchmove', checkDrag, { passive: false });
    audioBtn.addEventListener('touchend', stopRecording, { passive: false });
    audioBtn.addEventListener('touchcancel', stopRecording, { passive: false });
  }
  
  cancelRecording() {
    // Cancelar grabación sin enviar
    this.isRecording = false;
    
    if (this.audioTimer) {
      clearTimeout(this.audioTimer);
      this.audioTimer = null;
    }

    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      try {
        this.mediaRecorder.stop();
      } catch (error) {
        console.error('Error cancelando grabación:', error);
      }
    }
    
    // Limpiar chunks sin procesar
    this.audioChunks = [];
    
    // Limpiar stream
    if (this.currentStream) {
      this.currentStream.getTracks().forEach(track => {
        track.stop();
        track.enabled = false;
      });
      this.currentStream = null;
    }
    
    // Limpiar MediaRecorder
    this.mediaRecorder = null;
    
    // Limpiar botón
    const audioBtn = document.getElementById('chat-audio-btn');
    if (audioBtn) {
      audioBtn.classList.remove('recording', 'recording-cancel');
    }
    
    console.log('🗑️ Grabación cancelada y limpiada');
  }

  // Función para reiniciar completamente el proceso de grabación
  async resetAudioRecording() {
    console.log('🔄 Reiniciando proceso de grabación de audio...');
    
    // 1. Detener grabación si está en curso
    if (this.isRecording) {
      this.isRecording = false;
    }
    
    // 2. Limpiar timer
    if (this.audioTimer) {
      clearTimeout(this.audioTimer);
      this.audioTimer = null;
    }
    
    // 3. Detener y limpiar MediaRecorder
    if (this.mediaRecorder) {
      try {
        if (this.mediaRecorder.state === 'recording') {
          this.mediaRecorder.stop();
        }
      } catch (e) {
        console.warn('Error al detener MediaRecorder:', e);
      }
      // Limpiar referencias
      this.mediaRecorder.ondataavailable = null;
      this.mediaRecorder.onstop = null;
      this.mediaRecorder.onerror = null;
      this.mediaRecorder = null;
    }
    
    // 4. Detener y limpiar stream
    if (this.currentStream) {
      this.currentStream.getTracks().forEach(track => {
        try {
          track.stop();
          track.enabled = false;
        } catch (e) {
          console.warn('Error al detener track:', e);
        }
      });
      this.currentStream = null;
    }
    
    // 5. Limpiar chunks de audio
    this.audioChunks = [];
    
    // 6. Limpiar botón visualmente
    const audioBtn = document.getElementById('chat-audio-btn');
    if (audioBtn) {
      audioBtn.classList.remove('recording');
    }
    
    // 7. Esperar un poco para que todo se limpie
    await new Promise(resolve => setTimeout(resolve, 100));
    
    console.log('✅ Proceso de grabación reiniciado');
  }

  startRecording(stream) {
    // Asegurar que todo esté limpio antes de empezar
    this.isRecording = true;
    this.audioChunks = [];
    this.currentStream = stream; // Guardar referencia al nuevo stream
    
    try {
      // Crear nuevo MediaRecorder con el nuevo stream
      this.mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus'
      });

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          this.audioChunks.push(event.data);
          console.log(`📦 Chunk de audio recibido: ${event.data.size} bytes`);
        }
      };

      this.mediaRecorder.onstop = () => {
        console.log(`🛑 MediaRecorder detenido. Total chunks: ${this.audioChunks.length}`);
        
        // Procesar audio solo si hay chunks
        if (this.audioChunks.length > 0) {
          this.processAudio();
        } else {
          console.warn('⚠️ No hay chunks de audio para procesar');
        }
        
        // Detener el stream después de procesar (con delay para asegurar que el procesamiento termine)
        setTimeout(() => {
          if (this.currentStream) {
            this.currentStream.getTracks().forEach(track => {
              track.stop();
              track.enabled = false;
            });
            this.currentStream = null;
          }
          
          // Limpiar MediaRecorder y resetear estado
          this.mediaRecorder = null;
          this.isRecording = false;
          
          // Limpiar botón
          const audioBtn = document.getElementById('chat-audio-btn');
          if (audioBtn) {
            audioBtn.classList.remove('recording');
          }
        }, 200);
      };

      this.mediaRecorder.onerror = (error) => {
        console.error('❌ Error en MediaRecorder:', error);
        this.isRecording = false;
        if (this.currentStream) {
          this.currentStream.getTracks().forEach(track => track.stop());
          this.currentStream = null;
        }
        this.mediaRecorder = null;
      };

      this.mediaRecorder.start();
      console.log('▶️ MediaRecorder iniciado');

      // Timer para limitar duración
      this.audioTimer = setTimeout(() => {
        if (this.isRecording) {
          console.log('⏱️ Tiempo máximo de grabación alcanzado');
          this.stopRecording();
          const audioBtn = document.getElementById('chat-audio-btn');
          if (audioBtn) audioBtn.classList.remove('recording');
        }
      }, this.maxAudioDuration);

    } catch (error) {
      console.error('❌ Error iniciando grabación:', error);
      this.isRecording = false;
      stream.getTracks().forEach(track => track.stop());
      this.showError('Error al iniciar la grabación');
    }
  }

  stopRecording() {
    if (!this.isRecording && (!this.mediaRecorder || this.mediaRecorder.state === 'inactive')) {
      return;
    }

    this.isRecording = false;
    
    if (this.audioTimer) {
      clearTimeout(this.audioTimer);
      this.audioTimer = null;
    }

    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      try {
        this.mediaRecorder.stop();
      } catch (error) {
        console.error('Error deteniendo grabación:', error);
        // Forzar limpieza si hay error
        this.mediaRecorder = null;
        this.isRecording = false;
        if (this.currentStream) {
          this.currentStream.getTracks().forEach(track => track.stop());
          this.currentStream = null;
        }
      }
    } else if (this.mediaRecorder && this.mediaRecorder.state === 'inactive') {
      // Ya está detenido, solo limpiar
      this.mediaRecorder = null;
      this.isRecording = false;
    }
    
    // Limpiar botón
    const audioBtn = document.getElementById('chat-audio-btn');
    if (audioBtn) {
      audioBtn.classList.remove('recording');
    }
  }

  async processAudio() {
    if (this.audioChunks.length === 0) {
      console.warn('No hay chunks de audio para procesar');
      return;
    }

    try {
      const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm;codecs=opus' });
      
      // Verificar tamaño (máximo 1MB)
      if (audioBlob.size > 1024 * 1024) {
        this.showError('El audio es demasiado grande (máximo 1MB)');
        this.audioChunks = []; // Limpiar chunks
        return;
      }
      
      // Verificar que el blob tenga contenido válido
      if (audioBlob.size === 0) {
        this.showError('El audio está vacío. Intenta grabar de nuevo.');
        this.audioChunks = []; // Limpiar chunks
        return;
      }

      // Convertir a base64
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64Audio = reader.result;
        if (base64Audio && base64Audio.length > 100) { // Verificar que tenga contenido real (más que solo el prefijo data:)
          this.sendAudioMessage(base64Audio);
        } else {
          console.warn('Audio vacío o inválido, no se enviará');
          this.showError('El audio está vacío. Intenta grabar de nuevo.');
        }
        // Limpiar chunks después de enviar
        this.audioChunks = [];
      };
      reader.onerror = () => {
        this.showError('Error procesando el audio');
        this.audioChunks = []; // Limpiar chunks en caso de error
      };
      reader.readAsDataURL(audioBlob);

    } catch (error) {
      console.error('Error procesando audio:', error);
      this.showError('Error al procesar el audio');
      this.audioChunks = []; // Limpiar chunks en caso de error
    }
  }

  sendAudioMessage(base64Audio) {
    if (!this.isConnected || !this.socket) {
      this.showError('No estás conectado al chat');
      return;
    }

    this.socket.emit('chat-audio', { audio: base64Audio });
  }

  sendMessage(message) {
    if (!this.isConnected || !this.socket) {
      this.showError('No estás conectado al chat');
      return;
    }

    if (!message || message.trim().length === 0) {
      return;
    }

    // Usar el límite calculado dinámicamente
    if (message.length > this.maxChars) {
      this.showError(`El mensaje es demasiado largo (máximo ${this.maxChars} caracteres)`);
      return;
    }

    this.socket.emit('chat-message', { message: message.trim() });
    
    // Trackear mensajes enviados para palpitación (ya se hace en la otra función sendMessage)
    // Esta función es un duplicado, pero mantenemos la lógica aquí también por si acaso
    const now = Date.now();
    this.messageSentTimes.push(now);
    this.messageSentTimes = this.messageSentTimes.filter(time => (now - time) < 120000);
    
    const recentMessages = this.messageSentTimes.filter(time => (now - time) < 60000);
    if (recentMessages.length >= 2) {
      console.log('💓 Activando palpitación del chat (2 mensajes en menos de 1 minuto)');
      this.startTitlePulse();
    }
  }
  
  startTitlePulse() {
    const chatTitle = document.querySelector('.chat-title');
    if (chatTitle) {
      chatTitle.classList.add('pulsing');
      // Hacer el título clickeable
      chatTitle.style.cursor = 'pointer';
      chatTitle.title = 'Click para abrir chat completo';
      
      // Agregar listener de click solo una vez
      if (!chatTitle.dataset.clickListenerAdded) {
        chatTitle.dataset.clickListenerAdded = 'true';
        chatTitle.addEventListener('click', () => {
          window.location.href = '/chat.html';
        });
      }
      
      // Mostrar toast informativo solo la primera vez
      if (!localStorage.getItem('chat-pulse-toast-shown')) {
        this.showChatPulseToast();
        localStorage.setItem('chat-pulse-toast-shown', 'true');
      }
    }
  }
  
  showChatPulseToast() {
    const toast = document.createElement('div');
    toast.className = 'chat-pulse-toast';
    toast.innerHTML = `
      <div style="display: flex; align-items: center; gap: 12px;">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z" fill="currentColor"/>
        </svg>
        <div>
          <strong style="display: block; margin-bottom: 4px;">💬 Chat Completo Disponible</strong>
          <p style="margin: 0; font-size: 0.9rem; opacity: 0.9;">
            Haz click en el título del chat para acceder a salas de llamada P2P, chat completo y más funciones.
          </p>
        </div>
      </div>
    `;
    toast.style.cssText = `
      position: fixed;
      bottom: 20px;
      right: 20px;
      background: linear-gradient(135deg, var(--primary-pink), var(--dark-pink));
      color: white;
      padding: 16px 20px;
      border-radius: 12px;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
      z-index: 10000;
      max-width: 400px;
      animation: slideInRight 0.3s ease;
      cursor: pointer;
    `;
    
    // Agregar animación
    const style = document.createElement('style');
    style.textContent = `
      @keyframes slideInRight {
        from {
          transform: translateX(100%);
          opacity: 0;
        }
        to {
          transform: translateX(0);
          opacity: 1;
        }
      }
    `;
    document.head.appendChild(style);
    
    document.body.appendChild(toast);
    
    // Cerrar al hacer click
    toast.addEventListener('click', () => {
      toast.style.animation = 'slideInRight 0.3s ease reverse';
      setTimeout(() => toast.remove(), 300);
    });
    
    // Auto-cerrar después de 8 segundos
    setTimeout(() => {
      if (toast.parentNode) {
        toast.style.animation = 'slideInRight 0.3s ease reverse';
        setTimeout(() => toast.remove(), 300);
      }
    }, 8000);
  }
  
  stopTitlePulse() {
    const chatTitle = document.querySelector('.chat-title');
    if (chatTitle) {
      chatTitle.classList.remove('pulsing');
    }
  }

  renderMessages() {
    const messagesContainer = document.getElementById('chat-messages');
    if (!messagesContainer) return;

    // Preservar estados de audio antes de limpiar
    const audioStates = new Map();
    messagesContainer.querySelectorAll('audio').forEach(audio => {
      const messageId = audio.closest('.chat-message')?.getAttribute('data-message-id');
      if (messageId) {
        audioStates.set(messageId, {
          wasPlaying: !audio.paused,
          currentTime: audio.currentTime,
          volume: audio.volume
        });
      }
    });

    messagesContainer.innerHTML = '';

    if (this.messages.length === 0) {
      messagesContainer.innerHTML = '<div class="chat-empty">No hay mensajes aún. ¡Sé el primero en escribir!</div>';
      return;
    }

    this.messages.forEach(msg => {
      // Omitir mensajes bloqueados
      if (this.isMessageBlocked(msg)) {
        return;
      }

      const messageDiv = document.createElement('div');
      messageDiv.className = 'chat-message';
      messageDiv.setAttribute('data-message-id', msg.id);
      
      const time = new Date(msg.timestamp);
      const timeStr = time.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
      
      // Crear header con botón de bloqueo
      const messageHeader = document.createElement('div');
      messageHeader.className = 'chat-message-header';
      
      const blockButton = document.createElement('button');
      blockButton.className = 'chat-message-block';
      blockButton.title = 'Bloquear mensajes similares';
      blockButton.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8z" fill="currentColor"/>
        </svg>
      `;
      blockButton.addEventListener('click', () => {
        // Bloquear por pseudónimo (author) - consistente del backend
        if (msg.author) {
          this.blockAuthor(msg.author);
        }
      });
      messageHeader.appendChild(blockButton);
      
      // Si es un mensaje de audio
      if (msg.audio) {
        const audioDiv = document.createElement('div');
        audioDiv.className = 'chat-message-audio';
        
        const audioElement = document.createElement('audio');
        audioElement.controls = true;
        audioElement.preload = 'metadata';
        audioElement.style.width = '100%';
        audioElement.style.maxWidth = '300px';
        audioElement.src = msg.audio;
        
        // Restaurar estado del audio si existía
        const savedState = audioStates.get(msg.id);
        if (savedState) {
          audioElement.addEventListener('loadedmetadata', () => {
            audioElement.currentTime = savedState.currentTime;
            audioElement.volume = savedState.volume;
            if (savedState.wasPlaying) {
              audioElement.play().catch(() => {}); // Ignorar errores de autoplay
            }
          }, { once: true });
        }
        
        // Guardar referencia al elemento de audio
        this.audioElements.set(msg.id, audioElement);
        
        // Usar pseudónimo del backend (consistente por usuario)
        const pseudonym = msg.author || 'Usuario Anónimo';
        
        const authorDiv = document.createElement('div');
        authorDiv.className = 'chat-message-author';
        authorDiv.textContent = pseudonym;
        authorDiv.title = 'Este es un apodo anónimo';
        authorDiv.style.cssText = 'font-weight: 600; color: var(--primary-pink); margin-bottom: 4px; cursor: help; font-size: 0.85rem;';
        
        audioDiv.appendChild(audioElement);
        
        const timeDiv = document.createElement('div');
        timeDiv.className = 'chat-message-time';
        timeDiv.textContent = timeStr;
        
        messageDiv.appendChild(messageHeader);
        messageDiv.appendChild(authorDiv);
        messageDiv.appendChild(audioDiv);
        messageDiv.appendChild(timeDiv);
      } else {
        // Mensaje de texto normal
        // Sanitizar mensaje para prevenir caracteres repetidos excesivos
        let messageText = this.escapeHtml(msg.message);
        // Detectar y limitar caracteres repetidos (más de 20 seguidos)
        messageText = messageText.replace(/(.)\1{19,}/g, (match) => {
          return match.charAt(0).repeat(20) + '...'; // Limitar a 20 + "..."
        });
        
        // Usar pseudónimo del backend (consistente por usuario)
        const pseudonym = msg.author || 'Usuario Anónimo';
        
        const authorDiv = document.createElement('div');
        authorDiv.className = 'chat-message-author';
        authorDiv.textContent = pseudonym;
        authorDiv.title = 'Este es un apodo anónimo';
        authorDiv.style.cssText = 'font-weight: 600; color: var(--primary-pink); margin-bottom: 4px; cursor: help; font-size: 0.85rem;';
        
        const contentDiv = document.createElement('div');
        contentDiv.className = 'chat-message-content';
        contentDiv.textContent = messageText;
        
        const timeDiv = document.createElement('div');
        timeDiv.className = 'chat-message-time';
        timeDiv.textContent = timeStr;
        
        messageDiv.appendChild(messageHeader);
        messageDiv.appendChild(authorDiv);
        messageDiv.appendChild(contentDiv);
        messageDiv.appendChild(timeDiv);
      }
      
      messagesContainer.appendChild(messageDiv);
    });

    // Scroll al final solo si no hay audio reproduciéndose
    const isAnyAudioPlaying = Array.from(this.audioElements.values()).some(audio => !audio.paused);
    if (!isAnyAudioPlaying) {
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
  }
}

const globalChat = new GlobalChat();


