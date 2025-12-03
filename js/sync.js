// Sistema de sincronización con chunks distribuidos
class RNISync {
  constructor() {
    this.apiUrl = window.API_URL || 'http://localhost:3080';
    this.userId = this.getOrCreateUserId();
  }

  getOrCreateUserId() {
    let userId = localStorage.getItem('userId');
    if (!userId) {
      userId = 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
      localStorage.setItem('userId', userId);
    }
    return userId;
  }

  async syncChunks(country) {
    try {
      // Obtener hashes de chunks que ya tenemos
      const existingHashes = await Storage.getAllChunkHashes(country);
      
      // Asegurar que hashes es un array
      const hashesArray = Array.isArray(existingHashes) ? existingHashes : [];
      
      console.log(`🔄 Sincronizando chunks para ${country}, ya tenemos ${hashesArray.length} chunks`);
      
      // Obtener lista de chunks disponibles del servidor
      // Crear AbortController para timeout más largo (60 segundos)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000); // 60 segundos
      
      let response;
      try {
        response = await fetch(`${this.apiUrl}/api/sync/chunks`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ country, hashes: hashesArray }),
          signal: controller.signal
        });
        
        clearTimeout(timeoutId);
      } catch (fetchError) {
        clearTimeout(timeoutId);
        if (fetchError.name === 'AbortError') {
          throw new Error('Sync timeout: La operación tardó demasiado. Intenta de nuevo.');
        }
        throw fetchError;
      }

      if (!response.ok) {
        // Intentar obtener más información del error
        let errorMessage = `HTTP ${response.status}`;
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorMessage;
        } catch (e) {
          errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        }
        throw new Error(`Sync failed: ${errorMessage}`);
      }

      const data = await response.json();
      const missingChunks = data.chunks || [];
      
      console.log(`📦 Chunks disponibles en servidor: ${missingChunks.length} nuevos`);
      
      if (missingChunks.length === 0) {
        return { success: true, newChunks: 0, message: 'Ya tienes todos los chunks' };
      }

      // Descargar chunks faltantes
      let downloaded = 0;
      let errors = 0;
      
      for (const chunkMeta of missingChunks) {
        try {
          const chunkResponse = await fetch(`${this.apiUrl}/api/chunks/${chunkMeta.hash}`, {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' }
          });
          
          if (chunkResponse.ok) {
            const chunk = await chunkResponse.json();
            await Storage.saveChunk(chunk);
            downloaded++;
          } else {
            console.warn(`⚠️ No se pudo descargar chunk ${chunkMeta.hash}: HTTP ${chunkResponse.status}`);
            errors++;
          }
        } catch (error) {
          console.error(`❌ Error descargando chunk ${chunkMeta.hash}:`, error);
          errors++;
        }
      }

      console.log(`✅ Descargados ${downloaded} chunks, ${errors} errores`);

      // Reconstruir registros desde chunks
      if (downloaded > 0) {
        const records = await Storage.mergeChunkData(country);
        await Storage.saveRecords(country, records);
        console.log(`💾 Guardados ${records.length} registros desde chunks`);
      }

      // Limpiar chunks antiguos (más de 7 días sin usar)
      await Storage.cleanupOldChunks();

      return { 
        success: true, 
        newChunks: downloaded,
        errors: errors,
        message: downloaded > 0 ? `Descargados ${downloaded} nuevos chunks` : 'No hay nuevos chunks'
      };
    } catch (error) {
      console.error('❌ Sync error:', error);
      return { 
        success: false, 
        error: error.message || 'Error desconocido en sincronización',
        details: error.stack
      };
    }
  }

  async submitRecord(country, recordData) {
    try {
      // Generar ID si no existe
      if (!recordData.id) {
        recordData.id = this.generateId();
      }
      
      const record = {
        ...recordData,
        creatorId: this.userId,
        createdAt: Date.now()
      };

      // Crear AbortController para timeout (60 segundos)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000);
      
      let response;
      try {
        response = await fetch(`${this.apiUrl}/api/records`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({ country, record }),
          signal: controller.signal,
          credentials: 'include' // Incluir cookies si las hay
        });
        
        clearTimeout(timeoutId);
      } catch (fetchError) {
        clearTimeout(timeoutId);
        if (fetchError.name === 'AbortError') {
          throw new Error('Timeout: La operación tardó demasiado. Intenta de nuevo.');
        }
        if (fetchError.message && fetchError.message.includes('NetworkError')) {
          throw new Error('Error de red: No se pudo conectar al servidor. Verifica tu conexión.');
        }
        throw fetchError;
      }

      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}`;
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorMessage;
        } catch (e) {
          errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        }
        throw new Error(errorMessage);
      }

      const result = await response.json();
      
      if (result.success && result.record) {
        // Guardar localmente
        await Storage.saveRecords(country, [result.record]);
        return { success: true, record: result.record };
      } else {
        throw new Error('Respuesta inválida del servidor');
      }
    } catch (error) {
      console.error('Submit error:', error);
      return { success: false, error: error.message || 'Error al enviar registro' };
    }
  }

  async submitVote(country, recordId, vote, reason = null) {
    try {
      const response = await fetch(`${this.apiUrl}/api/votes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          country,
          recordId,
          vote,
          reason, // Para denuncias: razón de la denuncia
          userId: this.userId
        })
      });

      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}`;
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorMessage;
        } catch (e) {
          errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        }
        throw new Error(errorMessage);
      }

      const result = await response.json();
      return { success: true, data: result };
    } catch (error) {
      console.error('Vote error:', error);
      return { success: false, error: error.message || 'Error al votar' };
    }
  }

  async submitComment(country, recordId, comment, proofs) {
    try {
      // Validar y limpiar pruebas
      let proofArray = [];
      if (proofs) {
        proofArray = proofs.split(',')
          .map(p => p.trim())
          .filter(p => p)
          .filter(p => {
            if (p.startsWith('/assets/')) return true;
            try {
              const url = new URL(p);
              return url.protocol === 'http:' || url.protocol === 'https:';
            } catch {
              return false;
            }
          })
          .slice(0, 10); // Máximo 10
      }

      const commentData = {
        id: this.generateId(),
        text: comment.substring(0, 2000), // Limitar longitud
        userId: this.userId,
        timestamp: Date.now(),
        proofs: proofArray
      };

      const response = await fetch(`${this.apiUrl}/api/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          country,
          recordId,
          comment: commentData
        })
      });

      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}`;
        let friendlyMessage = null;
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorMessage;
          friendlyMessage = errorData.friendlyMessage || null;
        } catch (e) {
          errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        }
        const error = new Error(errorMessage);
        if (friendlyMessage) {
          error.friendlyMessage = friendlyMessage;
        }
        throw error;
      }

      const result = await response.json();
      return { success: true, comment: result.comment || commentData };
    } catch (error) {
      console.error('Comment error:', error);
      return { 
        success: false, 
        error: error.message,
        friendlyMessage: error.friendlyMessage || null
      };
    }
  }

  async getThread(recordId) {
    try {
      const response = await fetch(`${this.apiUrl}/api/threads/${recordId}`);
      if (response.ok) {
        const data = await response.json();
        return data.thread;
      }
    } catch (error) {
      console.error('Error obteniendo thread:', error);
    }
    return { comments: [], votes: { approve: 0, reject: 0 } };
  }

  generateId() {
    return 'rec_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }
}

const Sync = new RNISync();

