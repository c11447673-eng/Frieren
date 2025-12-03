// Aplicación principal
class RNIApp {
  constructor() {
    this.currentCountry = localStorage.getItem('selectedCountry') || 'PE';
    this.records = [];
    this.filteredRecords = [];
    this.currentPage = 1;
    this.pageSize = 25;
    this.filters = null;
    this.hasRenderedInitial = false;
    this.progressInterval = null;
    this.searchTimeout = null;
    this.renderTimeout = null;
    this.isLoading = false;
    this.mongoOffset = 0;
    this.mongoLimit = 2000; // Cargar 2000 registros a la vez (aumentado para cargar todos los datos)
    this.hasMoreMongoData = true;
    this.mongoTotal = 0; // Total de registros disponibles en MongoDB
    this.isSubmittingRecord = false; // Prevenir doble envío de registros
    this.lastRecordSubmitTime = 0; // Timestamp del último registro enviado
    this.minRecordSubmitInterval = 5000; // Mínimo 5 segundos entre registros
    this.currentSortField = null; // Campo actual de ordenamiento
    this.sortDirection = 'asc'; // Dirección de ordenamiento: 'asc' o 'desc'
    this.searchIndex = null; // Índice de búsqueda para búsquedas rápidas
    this.searchCache = new Map(); // Cache de resultados de búsqueda
    this.lastSearchQuery = ''; // Última query de búsqueda
  }

  async init() {
    try {
      // Verificar acceso geográfico (sin bloquear si falla)
      if (window.GeolocationBlock) {
        try {
          const geoBlock = new GeolocationBlock();
          await geoBlock.init(); // Esto bloqueará si no está permitido
        } catch (error) {
          console.warn('Error en verificación geográfica:', error);
          // Continuar de todas formas
        }
      }
      
      // Inicializar storage (esperar pero no bloquear UI)
      await Storage.init();
      
      // Inicializar filtros
      this.filters = new FiltersManager(this);
      this.filters.init();
      
      this.setupEventListeners();
      this.setupCountrySelector();
      
      // Cargar datos de forma asíncrona (sin bloquear UI)
      // Usar requestIdleCallback para no usar CPU cuando el navegador está ocupado
      if (window.requestIdleCallback) {
        requestIdleCallback(() => this.loadCountryData(), { timeout: 500 });
      } else {
        // Fallback: usar setTimeout con delay mínimo
        setTimeout(() => this.loadCountryData(), 50);
      }
    } catch (error) {
      console.error('Error crítico inicializando app:', error);
      // Intentar cargar datos de todas formas
      if (window.requestIdleCallback) {
        requestIdleCallback(() => this.loadCountryData(), { timeout: 1000 });
      } else {
        setTimeout(() => this.loadCountryData(), 100);
      }
    }
  }

  setupEventListeners() {
    const btnSync = document.getElementById('btn-sync');
    if (btnSync) {
      btnSync.addEventListener('click', () => this.handleSync());
    }

    const btnNew = document.getElementById('btn-new-record');
    if (btnNew) {
      // Prevenir múltiples listeners
      btnNew.onclick = null;
      btnNew.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.openNewRecordModal();
      }, { once: false });
    }

    // Manejar formulario de términos y condiciones
    const formTerms = document.getElementById('form-terms-acceptance');
    if (formTerms) {
      formTerms.addEventListener('submit', (e) => {
        e.preventDefault();
        const accept1 = document.getElementById('accept-terms-1');
        const accept2 = document.getElementById('accept-terms-2');
        
        if (accept1 && accept1.checked && accept2 && accept2.checked) {
          // Guardar aceptación en localStorage
          localStorage.setItem('termsAccepted', 'true');
          localStorage.setItem('termsAcceptedDate', new Date().toISOString());
          
          // Cerrar modal de términos y abrir formulario de nuevo registro
          this.openNewRecordForm();
        } else {
          this.showToast('Debes aceptar ambos términos para continuar', 'warning');
        }
      });
    }

    // Botón cancelar en modal de términos
    const btnCancelTerms = document.getElementById('btn-cancel-terms');
    if (btnCancelTerms) {
      btnCancelTerms.addEventListener('click', () => {
        const termsOverlay = document.getElementById('modal-terms-overlay');
        if (termsOverlay) {
          termsOverlay.style.display = 'none';
        }
      });
    }

    // Cerrar modal de términos al hacer clic fuera
    const termsOverlay = document.getElementById('modal-terms-overlay');
    if (termsOverlay) {
      termsOverlay.addEventListener('click', (e) => {
        if (e.target === termsOverlay) {
          termsOverlay.style.display = 'none';
        }
      });
    }

    const searchInput = document.getElementById('search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.handleSearch(e.target.value);
        const btnClear = document.getElementById('btn-clear-search');
        if (btnClear) {
          btnClear.style.display = e.target.value ? 'block' : 'none';
        }
      });
    }

    const btnClearSearch = document.getElementById('btn-clear-search');
    if (btnClearSearch) {
      btnClearSearch.addEventListener('click', () => this.clearSearch());
    }

    // Cerrar modales
    document.querySelectorAll('.modal-close').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const overlay = document.getElementById('modal-overlay');
        if (overlay) {
          overlay.style.display = 'none';
        }
      });
    });
    
    // Cerrar modal al hacer click fuera
    const overlay = document.getElementById('modal-overlay');
    if (overlay) {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          overlay.style.display = 'none';
        }
      });
    }
    
    // Botón cancelar
    const btnCancel = document.querySelector('#form-new-record button[type="button"].btn-secondary');
    if (btnCancel) {
      btnCancel.addEventListener('click', () => {
        const overlay = document.getElementById('modal-overlay');
        if (overlay) {
          overlay.style.display = 'none';
        }
      });
    }

    // Quick filters
    document.querySelectorAll('.quick-filter-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const filter = e.target.closest('.quick-filter-btn').getAttribute('data-filter');
        this.applyQuickFilter(filter, e.target.closest('.quick-filter-btn'));
      });
    });

    // Sortable headers - remover listeners anteriores para evitar duplicados
    document.querySelectorAll('.sortable').forEach(header => {
      // Clonar el header para remover listeners anteriores
      const newHeader = header.cloneNode(true);
      header.parentNode.replaceChild(newHeader, header);
    });
    
    // Agregar listeners a los nuevos headers
    document.querySelectorAll('.sortable').forEach(header => {
      header.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const sortField = header.getAttribute('data-sort') || e.target.getAttribute('data-sort');
        if (sortField) {
          this.sortBy(sortField);
        }
      });
    });

    const formNew = document.getElementById('form-new-record');
    if (formNew) {
      formNew.addEventListener('submit', (e) => this.handleNewRecord(e));
    }

    // Image uploader simple
    this.setupImageUploader();
  }

  setupImageUploader() {
    const btnNew = document.getElementById('btn-new-record');
    if (btnNew) {
      btnNew.addEventListener('click', () => {
        setTimeout(() => {
          const fotoUrlInput = document.getElementById('foto-url-input');
          const fotoFinal = document.getElementById('foto-final');
          if (fotoUrlInput && fotoFinal) {
            fotoUrlInput.addEventListener('input', (e) => {
              fotoFinal.value = e.target.value;
            });
          }
        }, 100);
      });
    }
  }

  applyQuickFilter(filter, buttonElement) {
    // Actualizar botones activos
    document.querySelectorAll('.quick-filter-btn').forEach(btn => {
      btn.classList.remove('active');
    });
    if (buttonElement) {
      buttonElement.classList.add('active');
    }

    // Aplicar filtro
    if (filter === 'all') {
      this.filteredRecords = [...this.records];
    } else if (filter === 'recent') {
      this.filteredRecords = [...this.records].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    } else if (filter === 'popular') {
      this.filteredRecords = [...this.records];
    } else if (filter === 'oldest') {
      this.filteredRecords = [...this.records].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    }

    this.currentPage = 1;
    this.hasRenderedInitial = false; // Reset para lazy loading
    this.renderTable();
  }

  sortBy(field) {
    // Si se hace click en el mismo campo, invertir dirección
    if (this.currentSortField === field) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.currentSortField = field;
      this.sortDirection = 'asc';
    }
    
    this.filteredRecords.sort((a, b) => {
      let aVal, bVal;
      
      // Manejar campos especiales
      if (field === 'foto') {
        // Ordenar por si tiene foto o no
        aVal = (a.foto && a.foto.trim()) ? 1 : 0;
        bVal = (b.foto && b.foto.trim()) ? 1 : 0;
      } else if (field === 'votes') {
        // Ordenar por número de votos (usar el campo voteCount si existe, o calcular desde thread)
        aVal = a.voteCount || (a.threadVotes ? (a.threadVotes.approve || 0) + (a.threadVotes.reject || 0) : 0);
        bVal = b.voteCount || (b.threadVotes ? (b.threadVotes.approve || 0) + (b.threadVotes.reject || 0) : 0);
      } else if (field === 'instagram') {
        // Ordenar por si tiene instagram o no
        aVal = (a.instagram && a.instagram.trim()) ? 1 : 0;
        bVal = (b.instagram && b.instagram.trim()) ? 1 : 0;
      } else {
        // Campo normal
        aVal = a[field] || '';
        bVal = b[field] || '';
      }
      
      let result;
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        result = aVal.localeCompare(bVal);
      } else {
        result = (aVal || 0) - (bVal || 0);
      }
      
      // Aplicar dirección de ordenamiento
      return this.sortDirection === 'asc' ? result : -result;
    });
    
    // Actualizar indicadores visuales en los headers
    this.updateSortIndicators(field);
    
    this.hasRenderedInitial = false; // Reset para lazy loading
    this.currentPage = 1; // Reset a primera página
    this.renderTable();
    this.updatePagination();
  }

  updateSortIndicators(activeField) {
    // Remover indicadores de todos los headers
    document.querySelectorAll('.sortable').forEach(header => {
      header.classList.remove('sort-asc', 'sort-desc');
      // Remover flechas si existen
      const arrow = header.querySelector('.sort-arrow');
      if (arrow) arrow.remove();
    });
    
    // Agregar indicador al header activo
    const activeHeader = document.querySelector(`[data-sort="${activeField}"]`);
    if (activeHeader) {
      activeHeader.classList.add(this.sortDirection === 'asc' ? 'sort-asc' : 'sort-desc');
      // Agregar flecha visual
      const arrow = document.createElement('span');
      arrow.className = 'sort-arrow';
      arrow.textContent = this.sortDirection === 'asc' ? ' ▲' : ' ▼';
      arrow.style.marginLeft = '5px';
      arrow.style.fontSize = '0.8em';
      activeHeader.appendChild(arrow);
    }
  }

  setupCountrySelector() {
    const selector = document.getElementById('country-select');
    if (selector) {
      selector.value = this.currentCountry;
      selector.addEventListener('change', (e) => {
        this.currentCountry = e.target.value;
        localStorage.setItem('selectedCountry', this.currentCountry);
        this.loadCountryData();
      });
    }
  }

  async loadCountryData() {
    if (this.isLoading) return; // Evitar múltiples cargas simultáneas
    this.isLoading = true;
    
    // Mostrar progress bar
    this.showProgressBar();
    
    // Resetear paginación de MongoDB
    this.mongoOffset = 0;
    this.hasMoreMongoData = true;
    
    try {
      console.log('📥 Cargando datos desde IndexedDB y MongoDB...');
      // Primero intentar cargar desde IndexedDB local (más rápido)
      try {
        let records = await Storage.getRecords(this.currentCountry);
        
        // Si hay datos locales, mostrarlos inmediatamente
        if (records.length > 0) {
          // También incluir registros de chunks
          const chunkRecords = await Storage.mergeChunkData(this.currentCountry);
          
          // Combinar registros de IndexedDB con chunks (sin duplicados)
          const allRecords = [...records];
          const recordIds = new Set(records.map(r => r.id));
          
          chunkRecords.forEach(chunkRecord => {
            if (!recordIds.has(chunkRecord.id)) {
              allRecords.push(chunkRecord);
              recordIds.add(chunkRecord.id);
            }
          });
          
          // Actualizar UI inmediatamente (IndexedDB es rápido, no necesita requestAnimationFrame)
          this.records = allRecords;
          this.filteredRecords = [...allRecords];
          // Invalidar índice de búsqueda cuando se actualizan los registros
          this.searchIndex = null;
          this.searchCache.clear();
          // Reconstruir índice de búsqueda en background
          if (window.requestIdleCallback) {
            requestIdleCallback(() => this.buildSearchIndex(), { timeout: 1000 });
          } else {
            setTimeout(() => this.buildSearchIndex(), 500);
          }
          this.renderTable();
          this.updateResultsCount();
          this.hideProgressBar();
          console.log(`📊 Cargados ${allRecords.length} registros desde IndexedDB local (${records.length} directos + ${chunkRecords.length - records.length} de chunks)`);
          
          // Cargar desde MongoDB en background de forma incremental (solo agrega, no borra)
          // Usar requestIdleCallback para no usar CPU cuando el navegador está ocupado
          if (window.requestIdleCallback) {
            requestIdleCallback(() => this.loadFromMongoDBIncremental(), { timeout: 2000 });
          } else {
            setTimeout(() => this.loadFromMongoDBIncremental(), 1000);
          }
          this.isLoading = false;
          return;
        }
      } catch (error) {
        console.log('No hay datos locales, cargando desde MongoDB...');
      }
      
      // Si no hay datos locales, cargar desde MongoDB de forma incremental
      // Pero primero mostrar la progress bar
      this.showProgressBar();
      await this.loadFromMongoDBIncremental();
    } catch (error) {
      console.error('❌ Error en loadCountryData:', error);
      this.hideProgressBar();
      // Solo mostrar empty state si realmente no hay datos después de intentar cargar
      if (this.records.length === 0) {
        this.showEmptyState();
      }
    } finally {
      this.isLoading = false;
    }
  }

  // Carga incremental desde MongoDB (chunks pequeños)
  async loadFromMongoDBIncremental() {
    if (!this.hasMoreMongoData) return; // Ya no hay más datos
    
    const apiUrl = window.API_URL || 'http://localhost:3080';
    
    try {
      // Crear AbortController para timeout (aumentado para cargar más datos)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000); // 60 segundos
      
      // Cargar chunk de registros
      const response = await fetch(`${apiUrl}/api/records?country=${this.currentCountry}&limit=${this.mongoLimit}&offset=${this.mongoOffset}`, {
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (response.ok) {
        const data = await response.json();
        const newRecords = data.records || [];
        
        // Actualizar total de registros disponibles
        if (data.total !== undefined) {
          this.mongoTotal = data.total;
        }
        
        console.log(`✅ Chunk recibido de MongoDB: ${newRecords.length} registros de ${this.mongoTotal} totales (offset: ${this.mongoOffset})`);
        
        if (newRecords.length > 0) {
          // Verificar si hay más datos usando el total del servidor
          const currentLoaded = this.mongoOffset + newRecords.length;
          this.hasMoreMongoData = currentLoaded < this.mongoTotal;
          
          console.log(`📊 Progreso: ${currentLoaded} / ${this.mongoTotal} registros cargados`);
          
          // Obtener registros existentes de IndexedDB (incluyendo chunks)
          const existingRecords = await Storage.getRecords(this.currentCountry);
          const chunkRecords = await Storage.mergeChunkData(this.currentCountry);
          
          // Combinar todos los registros existentes
          const allExisting = [...existingRecords];
          chunkRecords.forEach(chunkRecord => {
            if (!allExisting.find(r => r.id === chunkRecord.id)) {
              allExisting.push(chunkRecord);
            }
          });
          
          // Crear mapa de registros existentes por ID
          const existingMap = new Map();
          allExisting.forEach(r => existingMap.set(r.id, r));
          
          // Merge: agregar/actualizar registros de MongoDB, mantener los que no están en MongoDB
          const mongoMap = new Map();
          newRecords.forEach(r => mongoMap.set(r.id, r));
          
          // Agregar todos los registros existentes que no están en MongoDB
          existingMap.forEach((record, id) => {
            if (!mongoMap.has(id)) {
              mongoMap.set(id, record); // Mantener registros que no están en MongoDB
            }
          });
          
          // Agregar/actualizar con registros de MongoDB
          newRecords.forEach(record => {
            mongoMap.set(record.id, record);
          });
          
          // Convertir mapa a array
          const mergedRecords = Array.from(mongoMap.values());
          
          // Guardar INMEDIATAMENTE los nuevos/actualizados de MongoDB en IndexedDB (no borra los existentes)
          // Esto es crítico para que los datos estén disponibles localmente
          try {
            await Storage.saveRecords(this.currentCountry, newRecords);
            console.log(`💾 Guardados ${newRecords.length} registros en IndexedDB`);
          } catch (err) {
            console.error('Error guardando registros:', err);
          }
          
          // Actualizar registros y UI (sin requestAnimationFrame para que sea más rápido)
          this.records = mergedRecords;
          this.filteredRecords = [...mergedRecords];
          // Invalidar índice de búsqueda cuando se actualizan los registros
          this.searchIndex = null;
          this.searchCache.clear();
          // Reconstruir índice de búsqueda en background
          if (window.requestIdleCallback) {
            requestIdleCallback(() => this.buildSearchIndex(), { timeout: 1000 });
          } else {
            setTimeout(() => this.buildSearchIndex(), 500);
          }
          this.renderTable();
          this.updateResultsCount();
          
          // Ocultar progress bar solo si ya tenemos datos mostrados
          if (this.records.length > 0) {
            this.hideProgressBar();
          }
          
          console.log(`✅ Tabla actualizada: ${newRecords.length} nuevos de MongoDB + ${allExisting.length} existentes = ${mergedRecords.length} total`);
          
          // Cargar votos en background (baja prioridad)
          if (window.requestIdleCallback) {
            requestIdleCallback(() => this.loadVotesForRecords(this.records.slice(0, this.pageSize)), { timeout: 3000 });
          } else {
            setTimeout(() => this.loadVotesForRecords(this.records.slice(0, this.pageSize)), 1000);
          }
          
          // Si hay más datos, cargar el siguiente chunk inmediatamente (sin delay para cargar todos rápido)
          if (this.hasMoreMongoData) {
            this.mongoOffset += this.mongoLimit;
            
            // Cargar siguiente chunk inmediatamente para cargar todos los datos
            // Usar setTimeout con delay mínimo para no bloquear el UI
            setTimeout(() => this.loadFromMongoDBIncremental(), 50);
          } else {
            // No hay más datos, ocultar progress bar
            console.log(`✅ Todos los registros cargados: ${this.records.length} totales`);
            this.hideProgressBar();
            if (this.records.length === 0) {
              this.showEmptyState();
            }
          }
          return;
        } else {
          // No hay más registros
          this.hasMoreMongoData = false;
          this.hideProgressBar();
          if (this.records.length === 0) {
            this.showEmptyState();
          }
        }
      } else {
        console.log(`⚠️ Error HTTP ${response.status} al cargar desde MongoDB`);
        this.hasMoreMongoData = false;
        this.hideProgressBar();
        if (this.records.length === 0) {
          this.showEmptyState();
        }
      }
    } catch (fetchError) {
      if (fetchError.name === 'AbortError' || fetchError.message?.includes('aborted')) {
        console.log('⏱️ Timeout al cargar desde MongoDB');
      } else {
        console.error('❌ Error cargando desde MongoDB:', fetchError);
      }
      this.hasMoreMongoData = false;
      this.hideProgressBar();
      if (this.records.length === 0) {
        this.showEmptyState();
      }
    }
  }

  showProgressBar() {
    const tbody = document.getElementById('table-body');
    if (!tbody) return;
    
    tbody.innerHTML = `
      <tr>
        <td colspan="10" style="padding: 40px;">
          <div style="text-align: center;">
            <div class="progress-bar-container" style="max-width: 400px; margin: 0 auto;">
              <div class="progress-bar" id="table-progress-bar">
                <div class="progress-bar-fill" id="table-progress-fill"></div>
              </div>
              <p style="margin-top: 15px; color: var(--elegant-black); font-size: 0.9rem;">Cargando datos...</p>
            </div>
          </div>
        </td>
      </tr>
    `;
    
    // Animar progress bar (optimizado para usar menos CPU)
    const progressFill = document.getElementById('table-progress-fill');
    if (progressFill) {
      let progressValue = 0;
      const interval = setInterval(() => {
        progressValue += Math.random() * 10; // Reducido para usar menos CPU
        if (progressValue > 85) progressValue = 85; // No llegar al 100% hasta que cargue
        progressFill.style.width = progressValue + '%';
      }, 300); // Aumentado a 300ms para usar menos CPU
      
      // Guardar interval para limpiarlo después
      this.progressInterval = interval;
    }
  }

  hideProgressBar() {
    // Método seguro que no causa errores si no existe
    try {
      if (this.progressInterval) {
        clearInterval(this.progressInterval);
        this.progressInterval = null;
      }
      
      const progressFill = document.getElementById('table-progress-fill');
      if (progressFill) {
        progressFill.style.width = '100%';
      }
    } catch (error) {
      // Silenciar errores
    }
  }

  showEmptyState() {
    const tbody = document.getElementById('table-body');
    if (!tbody) return;
    
    // Solo mostrar empty state si realmente no hay datos Y no está cargando
    if (this.records.length === 0 && !this.isLoading && !this.hasMoreMongoData) {
      tbody.innerHTML = `
        <tr class="empty-state">
          <td colspan="10">
            <div class="empty-message">
              <span class="empty-icon">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="width: 32px; height: 32px;">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="currentColor"/>
                </svg>
              </span>
              <p>No hay registros aún</p>
            </div>
          </td>
        </tr>
      `;
    }
  }
  
  updateResultsCount() {
    const countEl = document.getElementById('results-count');
    if (countEl) {
      countEl.textContent = `${this.filteredRecords.length} resultado${this.filteredRecords.length !== 1 ? 's' : ''}`;
    }
  }

  async handleSync() {
    const btn = document.getElementById('btn-sync');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span class="icon">⏳</span><span class="btn-text">Sincronizando...</span>';
    }

    try {
      const result = await Sync.syncChunks(this.currentCountry);
      
      if (result.success) {
        this.showToast(`✅ Sincronizado: ${result.newChunks} nuevos chunks`, 'success');
        
        // Recargar datos inmediatamente
        await this.loadCountryData();
        
        // Invalidar cache y hacer hard refresh
        setTimeout(async () => {
          // 1. Limpiar cache de service workers
          if ('caches' in window) {
            try {
              const cacheNames = await caches.keys();
              await Promise.all(cacheNames.map(name => caches.delete(name)));
            } catch (e) {
              console.warn('Error limpiando cache:', e);
            }
          }
          
          // 2. Limpiar localStorage de timestamps de cache
          sessionStorage.removeItem('serverStartTime');
          localStorage.removeItem('divulga-popup-closed');
          
          // 3. Forzar recarga sin caché usando múltiples métodos
          const url = new URL(window.location.href);
          url.searchParams.set('_refresh', Date.now().toString());
          url.searchParams.set('_nocache', '1');
          
          // 4. Intentar usar fetch con no-cache para invalidar recursos
          try {
            await fetch(window.location.href, {
              method: 'GET',
              cache: 'no-store',
              headers: {
                'Cache-Control': 'no-cache, no-store, must-revalidate',
                'Pragma': 'no-cache'
              }
            });
          } catch (e) {
            // Ignorar errores de fetch
          }
          
          // 5. Hard refresh: usar location.replace para evitar historial
          // Agregar timestamp para forzar recarga
          const separator = url.search ? '&' : '?';
          window.location.replace(url.toString() + separator + 't=' + Date.now());
          
          // 6. Si location.replace no funciona, forzar reload
          setTimeout(() => {
            // Método alternativo: usar location.reload con timestamp
            if (window.location.search) {
              window.location.search += '&_force=' + Date.now();
            } else {
              window.location.search = '?_force=' + Date.now();
            }
          }, 100);
        }, 1000); // Reducido de 1500ms a 1000ms
      } else {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = '<span class="icon">🔄</span><span class="btn-text">Sincronizar</span>';
        }
        this.showToast(`❌ Error: ${result.error}`, 'error');
      }
    } catch (error) {
      console.error('Error en sincronización:', error);
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<span class="icon">🔄</span><span class="btn-text">Sincronizar</span>';
      }
      this.showToast(`❌ Error: ${error.message || 'Error desconocido'}`, 'error');
    }
  }

  // Construir índice de búsqueda optimizado (busca en TODOS los campos)
  buildSearchIndex() {
    if (this.searchIndex && this.searchIndex.size > 0 && this.records.length > 0) {
      // Verificar si el índice está actualizado
      const firstRecordId = this.records[0]?.id;
      const indexSample = Array.from(this.searchIndex.values())[0];
      if (indexSample && indexSample.has(0)) {
        return; // Índice ya está construido y actualizado
      }
    }
    
    const startTime = performance.now();
    this.searchIndex = new Map();
    
    // Crear índice invertido para búsqueda rápida en TODOS los campos
    this.records.forEach((record, index) => {
      // Normalizar y tokenizar TODOS los campos de búsqueda
      const searchableText = [
        record.nombres || '',
        record.apellidos || '',
        record.departamento || '',
        record.distrito || '',
        record.ocupacion || '',
        record.instagram || '',
        record.datosAdicionales || '',
        record.descripcion || '',
        record.ets || '',
        record.tiempoRelacion || '',
        record.periodoInfidelidad || ''
      ]
        .join(' ')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, ''); // Remover acentos
      
      // Crear tokens (palabras) de 2+ caracteres
      const tokens = searchableText
        .split(/\s+/)
        .filter(token => token.length >= 2)
        .map(token => token.substring(0, 30)); // Limitar longitud
      
      // Agregar también n-grams (substrings) para búsqueda parcial
      const ngrams = new Set();
      tokens.forEach(token => {
        // Agregar el token completo
        ngrams.add(token);
        // Agregar prefijos de 3+ caracteres para búsqueda parcial
        for (let i = 3; i <= Math.min(token.length, 20); i++) {
          ngrams.add(token.substring(0, i));
        }
      });
      
      // Indexar por cada token/ngram
      ngrams.forEach(token => {
        if (!this.searchIndex.has(token)) {
          this.searchIndex.set(token, new Set());
        }
        this.searchIndex.get(token).add(index);
      });
    });
    
    const endTime = performance.now();
    if (this.records.length > 0) {
      console.log(`🔍 Índice de búsqueda construido en ${(endTime - startTime).toFixed(2)}ms para ${this.records.length} registros`);
    }
  }

  // Calcular score de relevancia para un registro
  calculateRelevanceScore(record, query, queryTokens) {
    let score = 0;
    const queryLower = query.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    
    // Normalizar campos del registro
    const nombres = (record.nombres || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const apellidos = (record.apellidos || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const fullName = `${nombres} ${apellidos}`.trim();
    const ocupacion = (record.ocupacion || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const instagram = (record.instagram || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const departamento = (record.departamento || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const distrito = (record.distrito || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    
    // 1. Coincidencia exacta en nombre completo (máxima prioridad: 1000 puntos)
    if (fullName === queryLower) {
      score += 1000;
    } else if (fullName.includes(queryLower)) {
      score += 500;
    }
    
    // 2. Coincidencia exacta en apellidos (muy alta prioridad: 800 puntos)
    if (apellidos === queryLower) {
      score += 800;
    } else if (apellidos.includes(queryLower)) {
      score += 400;
    }
    
    // 3. Coincidencia exacta en nombres (alta prioridad: 600 puntos)
    if (nombres === queryLower) {
      score += 600;
    } else if (nombres.includes(queryLower)) {
      score += 300;
    }
    
    // 4. Todos los tokens están en el nombre completo (alta prioridad: 500 puntos)
    const allTokensInName = queryTokens.every(token => fullName.includes(token));
    if (allTokensInName) {
      score += 500;
      // Bonus si están en orden
      const nameTokens = fullName.split(/\s+/);
      let tokenOrder = 0;
      let lastIndex = -1;
      queryTokens.forEach(token => {
        const idx = nameTokens.findIndex(t => t.includes(token));
        if (idx > lastIndex) {
          tokenOrder++;
          lastIndex = idx;
        }
      });
      if (tokenOrder === queryTokens.length) {
        score += 200; // Bonus por orden correcto
      }
    }
    
    // 5. Coincidencia en apellidos con tokens (alta prioridad: 400 puntos)
    const allTokensInApellidos = queryTokens.every(token => apellidos.includes(token));
    if (allTokensInApellidos) {
      score += 400;
    }
    
    // 6. Coincidencia en nombres con tokens (media-alta prioridad: 300 puntos)
    const allTokensInNombres = queryTokens.every(token => nombres.includes(token));
    if (allTokensInNombres) {
      score += 300;
    }
    
    // 7. Coincidencia en Instagram (media prioridad: 200 puntos)
    if (instagram.includes(queryLower)) {
      score += 200;
    }
    
    // 8. Coincidencia en ocupación (media prioridad: 150 puntos)
    if (ocupacion.includes(queryLower)) {
      score += 150;
    }
    
    // 9. Coincidencia en departamento/distrito (baja prioridad: 50 puntos)
    if (departamento.includes(queryLower) || distrito.includes(queryLower)) {
      score += 50;
    }
    
    // 10. Penalizar si solo coincide parcialmente (menos tokens encontrados)
    const tokensFound = queryTokens.filter(token => 
      fullName.includes(token) || 
      apellidos.includes(token) || 
      nombres.includes(token)
    ).length;
    const tokenRatio = tokensFound / queryTokens.length;
    score *= tokenRatio; // Reducir score si no todos los tokens están presentes
    
    return score;
  }

  // Búsqueda optimizada usando índice con ordenamiento por relevancia (busca en TODOS los campos)
  performFastSearch(query) {
    if (!query || query.trim() === '') {
      return this.records;
    }
    
    // Verificar cache
    const cacheKey = query.toLowerCase().trim();
    if (this.searchCache.has(cacheKey)) {
      const cached = this.searchCache.get(cacheKey);
      return cached.map(idx => this.records[idx]).filter(r => r); // Filtrar undefined
    }
    
    // Construir índice si no existe
    if (!this.searchIndex || this.searchIndex.size === 0) {
      this.buildSearchIndex();
    }
    
    const searchTerm = query
      .toLowerCase()
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, ''); // Remover acentos
    
    if (searchTerm.length < 2) {
      return this.records;
    }
    
    // Tokenizar la query
    const queryTokens = searchTerm
      .split(/\s+/)
      .filter(token => token.length >= 2)
      .map(token => token.substring(0, 30));
    
    if (queryTokens.length === 0) {
      return this.records;
    }
    
    // Búsqueda por intersección de tokens (AND) - todos los tokens deben estar presentes
    let resultIndices = null;
    
    queryTokens.forEach(token => {
      // Buscar token exacto y también prefijos
      let tokenIndices = this.searchIndex.get(token);
      
      // Si no encuentra el token exacto, buscar prefijos
      if (!tokenIndices && token.length >= 3) {
        for (let len = token.length; len >= 3; len--) {
          const prefix = token.substring(0, len);
          tokenIndices = this.searchIndex.get(prefix);
          if (tokenIndices) break;
        }
      }
      
      if (tokenIndices) {
        if (resultIndices === null) {
          resultIndices = new Set(tokenIndices);
        } else {
          // Intersección: solo mantener índices que están en ambos sets
          resultIndices = new Set([...resultIndices].filter(idx => tokenIndices.has(idx)));
        }
      } else {
        // Si un token no existe, no hay resultados
        resultIndices = new Set();
      }
    });
    
    // Si no hay resultados por tokens, intentar búsqueda parcial (fuzzy) en TODOS los campos
    if (!resultIndices || resultIndices.size === 0) {
      // Búsqueda fallback: buscar substrings en el texto completo de TODOS los campos
      const results = this.records.filter(record => {
        const searchableText = [
          record.nombres || '',
          record.apellidos || '',
          record.departamento || '',
          record.distrito || '',
          record.ocupacion || '',
          record.instagram || '',
          record.datosAdicionales || '',
          record.descripcion || '',
          record.ets || '',
          record.tiempoRelacion || '',
          record.periodoInfidelidad || ''
        ]
          .join(' ')
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        
        return searchableText.includes(searchTerm);
      });
      
      // Calcular scores y ordenar por relevancia
      const scoredResults = results.map(record => ({
        record,
        score: this.calculateRelevanceScore(record, searchTerm, queryTokens)
      })).sort((a, b) => b.score - a.score);
      
      const finalResults = scoredResults.map(item => item.record);
      
      // Cachear resultado
      if (this.searchCache.size > 100) {
        const entries = Array.from(this.searchCache.entries()).slice(-50);
        this.searchCache.clear();
        entries.forEach(([key, value]) => this.searchCache.set(key, value));
      }
      this.searchCache.set(cacheKey, finalResults.map((_, idx) => this.records.indexOf(finalResults[idx])));
      
      return finalResults;
    }
    
    // Convertir índices a registros y calcular scores de relevancia
    const scoredResults = Array.from(resultIndices)
      .map(idx => {
        const record = this.records[idx];
        if (!record) return null;
        return {
          record,
          score: this.calculateRelevanceScore(record, searchTerm, queryTokens)
        };
      })
      .filter(item => item !== null)
      .sort((a, b) => b.score - a.score); // Ordenar por score descendente
    
    const results = scoredResults.map(item => item.record);
    
    // Cachear resultado (guardar índices, no objetos)
    if (this.searchCache.size > 100) {
      const entries = Array.from(this.searchCache.entries()).slice(-50);
      this.searchCache.clear();
      entries.forEach(([key, value]) => this.searchCache.set(key, value));
    }
    this.searchCache.set(cacheKey, Array.from(resultIndices));
    
    return results;
  }

  handleSearch(query) {
    const trimmedQuery = query.trim();
    
    // Si la búsqueda está vacía, mostrar todos los registros
    if (!trimmedQuery) {
      if (this.searchTimeout) {
        clearTimeout(this.searchTimeout);
        this.searchTimeout = null;
      }
      this.filteredRecords = [...this.records];
      this.currentPage = 1;
      this.hasRenderedInitial = false;
      this.renderTable();
      this.updateResultsCount();
      this.lastSearchQuery = '';
      return;
    }
    
    // Si es la misma query, no buscar de nuevo
    if (trimmedQuery === this.lastSearchQuery) {
      return;
    }
    
    // Debounce: esperar 200ms antes de buscar (reducido de 300ms)
    if (this.searchTimeout) {
      clearTimeout(this.searchTimeout);
    }
    
    this.searchTimeout = setTimeout(() => {
      // Usar requestIdleCallback para no bloquear el UI
      const performSearch = () => {
        const startTime = performance.now();
        this.filteredRecords = this.performFastSearch(trimmedQuery);
        const endTime = performance.now();
        
        if (this.filteredRecords.length !== this.records.length) {
          console.log(`🔍 Búsqueda completada en ${(endTime - startTime).toFixed(2)}ms: ${this.filteredRecords.length} resultados de ${this.records.length} registros`);
        }
        
        this.currentPage = 1;
        this.hasRenderedInitial = false;
        this.lastSearchQuery = trimmedQuery;
        
        // Renderizar en el siguiente frame para no bloquear
        requestAnimationFrame(() => {
          this.renderTable();
          this.updateResultsCount();
        });
      };
      
      if (window.requestIdleCallback && this.records.length > 100) {
        requestIdleCallback(performSearch, { timeout: 100 });
      } else {
        performSearch();
      }
    }, 200);
  }

  clearSearch() {
    const searchInput = document.getElementById('search-input');
    const btnClear = document.getElementById('btn-clear-search');
    if (searchInput) {
      searchInput.value = '';
      this.handleSearch('');
    }
    if (btnClear) {
      btnClear.style.display = 'none';
    }
  }

  renderTable() {
    const tbody = document.getElementById('table-body');
    if (!tbody) return;

    // Lazy loading: renderizar solo los primeros registros inicialmente
    const initialLoad = this.currentPage === 1 && !this.hasRenderedInitial;
    const recordsToRender = initialLoad 
      ? this.filteredRecords.slice(0, this.pageSize) 
      : this.filteredRecords.slice((this.currentPage - 1) * this.pageSize, this.currentPage * this.pageSize);

    if (recordsToRender.length === 0 && this.filteredRecords.length === 0) {
      this.showEmptyState();
      return;
    }

    tbody.innerHTML = recordsToRender.map(record => {
      // Si el registro está oculto, no mostrar imágenes
      const isHidden = record.hidden === true;
      const fotoUrl = isHidden ? null : (record.foto && record.foto.startsWith('/assets/') 
        ? record.foto 
        : (record.foto || ''));
      
      // Instagram link con icono - mostrar solo username
      let instagramCell = '-';
      if (record.instagram) {
        // Extraer username limpio
        let username = record.instagram;
        let instagramUrl = '';
        
        if (username.startsWith('http')) {
          // Es una URL completa, extraer username
          try {
            const url = new URL(username);
            if (url.hostname.includes('instagram.com')) {
              const pathParts = url.pathname.split('/').filter(p => p);
              username = pathParts[0] || username;
              instagramUrl = username.startsWith('@') 
                ? `https://www.instagram.com/${username.substring(1)}/`
                : `https://www.instagram.com/${username}/`;
            } else if (url.hostname.includes('facebook.com')) {
              username = url.pathname.split('/').filter(p => p)[0] || 'facebook';
              instagramUrl = username;
            } else {
              instagramUrl = username;
              username = username.replace(/^https?:\/\//, '').substring(0, 20);
            }
          } catch (e) {
            instagramUrl = username;
            username = username.replace(/^https?:\/\//, '').substring(0, 20);
          }
        } else {
          // Es solo username
          username = username.replace('@', '');
          instagramUrl = username.includes('facebook.com') 
            ? `https://${username}`
            : `https://www.instagram.com/${username}/`;
        }
        
        // Mostrar solo el username con icono
        const displayName = username.length > 15 ? username.substring(0, 15) + '...' : username;
        instagramCell = `
          <a href="${instagramUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-flex; align-items: center; gap: 5px; text-decoration: none; color: var(--primary-pink);" title="${record.instagram}">
            <span>📷</span>
            <span>@${displayName}</span>
          </a>
        `;
      }
      
      return `
        <tr>
          <td>${fotoUrl && !isHidden ? `<img src="${fotoUrl}" alt="Foto" style="width: 50px; height: 50px; object-fit: cover; border-radius: 50%;" loading="lazy">` : (isHidden ? '🚫' : '📷')}</td>
          <td class="name-clickable" style="cursor: pointer; color: var(--primary-pink); text-decoration: underline;" data-record-id="${record.id}">${record.nombres || '-'}</td>
          <td>${record.apellidos || '-'}</td>
          <td>${record.departamento || '-'}</td>
          <td>${record.distrito || '-'}</td>
          <td>${record.edad || '-'}</td>
          <td>${instagramCell}</td>
          <td>${record.ocupacion || '-'}</td>
          <td class="votes-count" data-record-id="${record.id}">-</td>
          <td><button class="btn-secondary view-details-btn" data-record-id="${record.id}">Ver</button></td>
        </tr>
      `;
    }).join('');

    // Botón Ver
    tbody.querySelectorAll('.view-details-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const recordId = e.target.getAttribute('data-record-id');
        this.viewDetails(recordId);
      });
    });
    
    // Click en nombre para mostrar card modal
    tbody.querySelectorAll('.name-clickable').forEach(cell => {
      cell.addEventListener('click', (e) => {
        const recordId = e.target.getAttribute('data-record-id');
        this.showRecordCard(recordId);
      });
    });

    // Si es la primera carga, marcar como renderizado y cargar más en background
    if (initialLoad) {
      this.hasRenderedInitial = true;
      // Cargar más registros en background usando requestIdleCallback (baja prioridad CPU)
      if (window.requestIdleCallback) {
        requestIdleCallback(() => this.loadMoreRecordsLazy(), { timeout: 2000 });
      } else {
        setTimeout(() => this.loadMoreRecordsLazy(), 2000);
      }
    }
    
    this.updatePagination();
    
    // Cargar votos solo para los registros visibles (baja prioridad)
    if (window.requestIdleCallback) {
      requestIdleCallback(() => this.loadVotesForRecords(recordsToRender), { timeout: 1000 });
    } else {
      setTimeout(() => this.loadVotesForRecords(recordsToRender), 500);
    }
  }

  loadMoreRecordsLazy() {
    // Cargar más registros si hay más páginas
    if (this.filteredRecords.length > this.pageSize) {
      // Pre-cargar la siguiente página
      const nextPageRecords = this.filteredRecords.slice(this.pageSize, this.pageSize * 2);
      if (nextPageRecords.length > 0) {
        // Pre-cargar votos para la siguiente página
        this.loadVotesForRecords(nextPageRecords);
      }
    }
  }

  async loadVotesForRecords(records) {
    if (!records || records.length === 0) return;
    
    // Limitar a máximo 25 registros por vez para no sobrecargar CPU
    const limitedRecords = records.slice(0, 25);
    const apiUrl = window.API_URL || 'http://localhost:3080';
    const recordIds = limitedRecords.map(r => r.id);
    
    try {
      // Intentar cargar desde MongoDB usando batch endpoint
      try {
        const response = await fetch(`${apiUrl}/api/threads/batch`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ recordIds })
        });
        
        if (response.ok) {
          const data = await response.json();
          const threads = data.threads || {};
          
          // Actualizar la columna de votos (usar requestAnimationFrame para no bloquear)
          requestAnimationFrame(() => {
            recordIds.forEach(recordId => {
              const thread = threads[recordId];
              const totalVotes = thread 
                ? (thread.votes?.approve || 0) + (thread.votes?.reject || 0)
                : 0;
              
              const cell = document.querySelector(`.votes-count[data-record-id="${recordId}"]`);
              if (cell) {
                cell.textContent = totalVotes > 0 ? totalVotes : '-';
              }
            });
          });
          return;
        }
      } catch (error) {
        // Silenciar errores de red para no sobrecargar
        if (error.name !== 'AbortError') {
          console.log('No se pudo cargar desde MongoDB, usando IndexedDB:', error);
        }
      }
      
      // Fallback: IndexedDB (cargar en batches pequeños para no bloquear)
      const batchSize = 10;
      for (let i = 0; i < recordIds.length; i += batchSize) {
        const batch = recordIds.slice(i, i + batchSize);
        
        // Usar requestIdleCallback para cargar en batches sin bloquear
        if (window.requestIdleCallback) {
          await new Promise(resolve => {
            requestIdleCallback(async () => {
              const votePromises = batch.map(async (recordId) => {
                try {
                  const thread = await Storage.getThread(recordId);
                  const totalVotes = (thread?.votes?.approve || 0) + (thread?.votes?.reject || 0);
                  return { recordId, totalVotes };
                } catch (error) {
                  return { recordId, totalVotes: 0 };
                }
              });
              
              const votes = await Promise.all(votePromises);
              
              // Actualizar UI en el siguiente frame
              requestAnimationFrame(() => {
                votes.forEach(({ recordId, totalVotes }) => {
                  const cell = document.querySelector(`.votes-count[data-record-id="${recordId}"]`);
                  if (cell) {
                    cell.textContent = totalVotes > 0 ? totalVotes : '-';
                  }
                });
              });
              
              resolve();
            }, { timeout: 1000 });
          });
        } else {
          // Fallback sin requestIdleCallback
          const votePromises = batch.map(async (recordId) => {
            try {
              const thread = await Storage.getThread(recordId);
              const totalVotes = (thread?.votes?.approve || 0) + (thread?.votes?.reject || 0);
              return { recordId, totalVotes };
            } catch (error) {
              return { recordId, totalVotes: 0 };
            }
          });
          
          const votes = await Promise.all(votePromises);
          
          requestAnimationFrame(() => {
            votes.forEach(({ recordId, totalVotes }) => {
              const cell = document.querySelector(`.votes-count[data-record-id="${recordId}"]`);
              if (cell) {
                cell.textContent = totalVotes > 0 ? totalVotes : '-';
              }
            });
          });
          
          // Pequeño delay entre batches
          await new Promise(resolve => setTimeout(resolve, 50));
        }
      }
    } catch (error) {
      console.error('Error cargando votos:', error);
    }
  }

  updatePagination() {
    const total = this.filteredRecords.length;
    const totalPages = Math.ceil(total / this.pageSize);
    const start = total > 0 ? Math.min((this.currentPage - 1) * this.pageSize + 1, total) : 0;
    const end = Math.min(this.currentPage * this.pageSize, total);
    
    // Actualizar texto de información
    const info = document.getElementById('pagination-info-text');
    if (info) {
      info.textContent = `Mostrando ${start} - ${end} de ${total} registros`;
    }
    
    // Actualizar botones de navegación
    const btnFirst = document.getElementById('btn-first-page');
    const btnPrev = document.getElementById('btn-prev-page');
    const btnNext = document.getElementById('btn-next-page');
    const btnLast = document.getElementById('btn-last-page');
    
    if (btnFirst) {
      btnFirst.disabled = this.currentPage === 1;
      btnFirst.style.opacity = this.currentPage === 1 ? '0.5' : '1';
      btnFirst.style.cursor = this.currentPage === 1 ? 'not-allowed' : 'pointer';
    }
    
    if (btnPrev) {
      btnPrev.disabled = this.currentPage === 1;
      btnPrev.style.opacity = this.currentPage === 1 ? '0.5' : '1';
      btnPrev.style.cursor = this.currentPage === 1 ? 'not-allowed' : 'pointer';
    }
    
    if (btnNext) {
      btnNext.disabled = this.currentPage >= totalPages;
      btnNext.style.opacity = this.currentPage >= totalPages ? '0.5' : '1';
      btnNext.style.cursor = this.currentPage >= totalPages ? 'not-allowed' : 'pointer';
    }
    
    if (btnLast) {
      btnLast.disabled = this.currentPage >= totalPages;
      btnLast.style.opacity = this.currentPage >= totalPages ? '0.5' : '1';
      btnLast.style.cursor = this.currentPage >= totalPages ? 'not-allowed' : 'pointer';
    }
    
    // Generar números de página
    this.renderPageNumbers(totalPages);
    
    // Cargar más datos de MongoDB si es necesario (de forma inteligente)
    this.loadMoreIfNeeded();
  }

  renderPageNumbers(totalPages) {
    const container = document.getElementById('pagination-pages');
    if (!container) return;
    
    container.innerHTML = '';
    
    if (totalPages === 0) return;
    
    // Mostrar máximo 7 números de página
    let startPage = Math.max(1, this.currentPage - 3);
    let endPage = Math.min(totalPages, this.currentPage + 3);
    
    // Ajustar si estamos cerca del inicio o final
    if (endPage - startPage < 6) {
      if (startPage === 1) {
        endPage = Math.min(totalPages, 7);
      } else if (endPage === totalPages) {
        startPage = Math.max(1, totalPages - 6);
      }
    }
    
    // Botón "..." al inicio si es necesario
    if (startPage > 1) {
      const ellipsis = document.createElement('span');
      ellipsis.className = 'pagination-ellipsis';
      ellipsis.textContent = '...';
      container.appendChild(ellipsis);
    }
    
    // Números de página
    for (let i = startPage; i <= endPage; i++) {
      const pageBtn = document.createElement('button');
      pageBtn.className = `pagination-page-btn ${i === this.currentPage ? 'active' : ''}`;
      pageBtn.textContent = i;
      pageBtn.onclick = () => this.goToPage(i);
      container.appendChild(pageBtn);
    }
    
    // Botón "..." al final si es necesario
    if (endPage < totalPages) {
      const ellipsis = document.createElement('span');
      ellipsis.className = 'pagination-ellipsis';
      ellipsis.textContent = '...';
      container.appendChild(ellipsis);
    }
  }

  goToPage(page) {
    const totalPages = Math.ceil(this.filteredRecords.length / this.pageSize);
    if (page < 1 || page > totalPages) return;
    
    this.currentPage = page;
    this.hasRenderedInitial = false; // Resetear lazy loading
    this.renderTable();
    this.updatePagination();
    
    // Scroll suave hacia arriba
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  previousPage() {
    if (this.currentPage > 1) {
      this.goToPage(this.currentPage - 1);
    }
  }

  nextPage() {
    const totalPages = Math.ceil(this.filteredRecords.length / this.pageSize);
    if (this.currentPage < totalPages) {
      this.goToPage(this.currentPage + 1);
    }
  }

  goToLastPage() {
    const totalPages = Math.ceil(this.filteredRecords.length / this.pageSize);
    if (totalPages > 0) {
      this.goToPage(totalPages);
    }
  }

  changePageSize(newSize) {
    const newPageSize = parseInt(newSize);
    if (newPageSize > 0) {
      this.pageSize = newPageSize;
      this.currentPage = 1; // Resetear a primera página
      this.hasRenderedInitial = false; // Resetear lazy loading
      this.renderTable();
      this.updatePagination();
    }
  }

  // Cargar más datos de MongoDB de forma inteligente si el usuario está cerca del final
  async loadMoreIfNeeded() {
    const totalPages = Math.ceil(this.filteredRecords.length / this.pageSize);
    const pagesFromEnd = totalPages - this.currentPage;
    
    // Si el usuario está en las últimas 3 páginas y hay más datos en MongoDB, cargar más
    if (pagesFromEnd <= 3 && this.hasMoreMongoData && !this.isLoading) {
      // Cargar en background sin bloquear UI
      if (window.requestIdleCallback) {
        requestIdleCallback(() => this.loadFromMongoDBIncremental(), { timeout: 3000 });
      } else {
        setTimeout(() => this.loadFromMongoDBIncremental(), 2000);
      }
    }
  }

  openNewRecordModal() {
    // Verificar si ya aceptó los términos
    const termsAccepted = localStorage.getItem('termsAccepted') === 'true';
    
    if (!termsAccepted) {
      // Mostrar modal de términos primero
      const termsOverlay = document.getElementById('modal-terms-overlay');
      if (termsOverlay) {
        termsOverlay.style.display = 'flex';
      }
      return;
    }
    
    // Si ya aceptó, abrir directamente el modal de nueva anécdota
    this.openNewRecordForm();
  }

  openNewRecordForm() {
    // Cerrar cualquier otro modal abierto
    const threadModal = document.getElementById('modal-thread');
    if (threadModal) {
      threadModal.style.display = 'none';
    }
    
    // Cerrar modal de términos si está abierto
    const termsOverlay = document.getElementById('modal-terms-overlay');
    if (termsOverlay) {
      termsOverlay.style.display = 'none';
    }
    
    // Abrir solo el modal de nueva anécdota
    const overlay = document.getElementById('modal-overlay');
    if (overlay) {
      // Asegurar que el modal-thread esté cerrado
      overlay.style.display = 'flex';
    }
  }

  async handleNewRecord(e) {
    e.preventDefault();
    
    // Prevenir doble envío
    if (this.isSubmittingRecord) {
      this.showToast('Espera un momento, tu registro se está enviando...', 'warning');
      return;
    }

    const now = Date.now();
    const timeSinceLastSubmit = now - this.lastRecordSubmitTime;
    if (timeSinceLastSubmit < this.minRecordSubmitInterval) {
      const waitTime = Math.ceil((this.minRecordSubmitInterval - timeSinceLastSubmit) / 1000);
      this.showToast(`Espera ${waitTime} segundo${waitTime > 1 ? 's' : ''} antes de crear otro registro`, 'warning');
      return;
    }

    const formData = new FormData(e.target);
    const recordData = {
      nombres: formData.get('nombres'),
      apellidos: formData.get('apellidos'),
      foto: formData.get('foto') || document.getElementById('foto-final')?.value,
      instagram: formData.get('instagram'),
      departamento: formData.get('departamento'),
      distrito: formData.get('distrito'),
      edad: parseInt(formData.get('edad')),
      ocupacion: formData.get('ocupacion'),
      ets: formData.get('ets'),
      tiempoRelacion: formData.get('tiempoRelacion'),
      periodoInfidelidad: formData.get('periodoInfidelidad'),
      datosAdicionales: formData.get('datosAdicionales'),
      pruebas: formData.get('pruebas') ? formData.get('pruebas').split(',').map(p => p.trim()) : []
    };

    // Deshabilitar botón de envío
    const submitButton = e.target.querySelector('button[type="submit"]');
    const originalButtonText = submitButton ? submitButton.textContent : '';
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = 'Enviando...';
    }

    this.isSubmittingRecord = true;
    this.lastRecordSubmitTime = now;

    try {
      const result = await Sync.submitRecord(this.currentCountry, recordData);
      
      if (result.success) {
        this.showToast('✅ Registro creado', 'success');
        e.target.reset();
        const modal = document.getElementById('modal-new-record');
        if (modal) modal.style.display = 'none';
        await this.loadCountryData();
      } else {
        this.showToast(`❌ Error: ${result.error}`, 'error');
      }
    } catch (error) {
      console.error('Error creando registro:', error);
      this.showToast('❌ Error al crear registro', 'error');
    } finally {
      // Rehabilitar botón después de un delay
      setTimeout(() => {
        this.isSubmittingRecord = false;
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.textContent = originalButtonText;
        }
      }, this.minRecordSubmitInterval);
    }
  }

  viewDetails(recordId) {
    // Cerrar modal de nueva anécdota si está abierto
    const overlay = document.getElementById('modal-overlay');
    if (overlay) {
      overlay.style.display = 'none';
    }
    
    // Ir a la página de detalles
    window.location.href = `/details.html?id=${recordId}&country=${this.currentCountry}`;
  }

  async showRecordCard(recordId) {
    // Buscar el registro
    let record = this.records.find(r => r.id === recordId);
    
    if (!record) {
      // Intentar cargar desde IndexedDB o MongoDB
      try {
        const records = await Storage.getRecords(this.currentCountry);
        record = records.find(r => r.id === recordId);
        
        if (!record) {
          // Intentar desde chunks
          const chunkRecords = await Storage.mergeChunkData(this.currentCountry);
          record = chunkRecords.find(r => r.id === recordId);
        }
      } catch (error) {
        console.error('Error cargando registro:', error);
      }
    }
    
    if (!record) {
      this.showToast('Registro no encontrado', 'error');
      return;
    }
    
    this.displayRecordCard(record);
  }

  displayRecordCard(record) {
    // Crear o actualizar modal card
    let cardModal = document.getElementById('record-card-modal');
    if (!cardModal) {
      cardModal = document.createElement('div');
      cardModal.id = 'record-card-modal';
      cardModal.className = 'modal-overlay';
      cardModal.innerHTML = `
        <div class="modal" style="max-width: 600px;">
          <div class="modal-header">
            <h2>Resumen del Caso</h2>
            <button class="modal-close">&times;</button>
          </div>
          <div class="modal-body" id="record-card-content"></div>
        </div>
      `;
      document.body.appendChild(cardModal);
      
      // Cerrar modal
      cardModal.querySelector('.modal-close').addEventListener('click', () => {
        cardModal.style.display = 'none';
      });
      cardModal.addEventListener('click', (e) => {
        if (e.target === cardModal) {
          cardModal.style.display = 'none';
        }
      });
    }
    
    const content = document.getElementById('record-card-content');
    const fotoUrl = record.foto && record.foto.startsWith('/assets/') 
      ? record.foto 
      : (record.foto || '');
    
    const instagramLink = record.instagram 
      ? (record.instagram.startsWith('http') 
        ? record.instagram 
        : `https://www.instagram.com/${record.instagram.replace('@', '')}/`)
      : null;
    
    content.innerHTML = `
      <div style="text-align: center; margin-bottom: 20px;">
        ${fotoUrl ? `<img src="${fotoUrl}" alt="Foto" style="width: 120px; height: 120px; object-fit: cover; border-radius: 50%; border: 3px solid var(--primary-pink);">` : '<div style="width: 120px; height: 120px; border-radius: 50%; background: var(--soft-pink); display: flex; align-items: center; justify-content: center; font-size: 3rem; margin: 0 auto;">📷</div>'}
        <h3 style="margin: 15px 0 5px 0;">${record.nombres || ''} ${record.apellidos || ''}</h3>
        ${instagramLink ? `<a href="${instagramLink}" target="_blank" rel="noopener" style="display: inline-flex; align-items: center; gap: 5px; color: var(--primary-pink); text-decoration: none; margin-top: 5px;"><span>📷</span> <span>${record.instagram}</span></a>` : ''}
      </div>
      
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 20px;">
        <div>
          <strong>📍 Ubicación</strong>
          <p style="margin: 5px 0; color: #666;">${record.departamento || '-'}, ${record.distrito || '-'}</p>
        </div>
        <div>
          <strong>👤 Información</strong>
          <p style="margin: 5px 0; color: #666;">Edad: ${record.edad || '-'}</p>
          <p style="margin: 5px 0; color: #666;">Ocupación: ${record.ocupacion || '-'}</p>
        </div>
      </div>
      
      ${record.datosAdicionales ? `
        <div style="margin-bottom: 20px;">
          <strong>📝 Datos Adicionales</strong>
          <p style="margin: 5px 0; color: #666; line-height: 1.6;">${record.datosAdicionales}</p>
        </div>
      ` : ''}
      
      <div style="display: flex; gap: 10px; margin-top: 20px;">
        <button class="btn-primary view-full-details-btn" data-record-id="${record.id}" style="flex: 1;">
          Ver Todo el Chisme
        </button>
        <button class="btn-secondary" onclick="document.getElementById('record-card-modal').style.display='none'" style="flex: 1;">
          Cerrar
        </button>
      </div>
    `;
    
    // Event listener para el botón "Ver Todo el Chisme"
    const btnFull = content.querySelector('.view-full-details-btn');
    if (btnFull) {
      btnFull.addEventListener('click', () => {
        const recordId = btnFull.getAttribute('data-record-id');
        window.location.href = `/details.html?id=${recordId}&country=${this.currentCountry}`;
      });
    }
    
    cardModal.style.display = 'flex';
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

const app = new RNIApp();

// Exponer métodos de paginación globalmente para los onclick del HTML
window.Pagination = {
  goToPage: (page) => app.goToPage(page),
  previousPage: () => app.previousPage(),
  nextPage: () => app.nextPage(),
  goToLastPage: () => app.goToLastPage(),
  changePageSize: (size) => app.changePageSize(size)
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => app.init());
} else {
  app.init();
}
