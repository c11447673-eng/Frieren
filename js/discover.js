// Sistema de descubrimiento con preferencias y matching algorítmico
class DiscoverManager {
  constructor() {
    this.preferences = this.loadPreferences();
    this.currentRecord = null;
    this.seenRecords = new Set();
    this.likedRecords = [];
    this.dislikedRecords = [];
  }

  loadPreferences() {
    try {
      const stored = localStorage.getItem('discover_preferences');
      return stored ? JSON.parse(stored) : {
        likedKeywords: [],
        likedHasLinks: false,
        likedHasPhotos: false,
        likedDepartments: [],
        likedAges: [],
        likedOccupations: []
      };
    } catch (error) {
      return {
        likedKeywords: [],
        likedHasLinks: false,
        likedHasPhotos: false,
        likedDepartments: [],
        likedAges: [],
        likedOccupations: []
      };
    }
  }

  savePreferences() {
    try {
      localStorage.setItem('discover_preferences', JSON.stringify(this.preferences));
    } catch (error) {
      console.error('Error guardando preferencias:', error);
    }
  }

  // Extraer palabras clave de una descripción o texto
  extractKeywords(text) {
    if (!text) return [];
    const words = text.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 3); // Solo palabras de más de 3 caracteres
    return [...new Set(words)]; // Eliminar duplicados
  }

  // Calcular similitud entre dos conjuntos de palabras
  calculateSimilarity(keywords1, keywords2) {
    if (keywords1.length === 0 || keywords2.length === 0) return 0;
    const intersection = keywords1.filter(k => keywords2.includes(k));
    const union = [...new Set([...keywords1, ...keywords2])];
    return intersection.length / union.length; // Jaccard similarity
  }

  // Calcular score de matching para un registro
  calculateMatchScore(record) {
    let score = 0;
    const recordKeywords = this.extractKeywords(record.descripcion || '');
    
    // PRIORIZAR REGISTROS CON MÁS DATOS (peso: 30%)
    let dataCompleteness = 0;
    if (record.foto) dataCompleteness += 0.15;
    if (record.instagram) dataCompleteness += 0.1;
    if (record.descripcion || record.datosAdicionales) {
      const descLength = (record.descripcion || record.datosAdicionales || '').length;
      dataCompleteness += Math.min(0.15, descLength / 500); // Más texto = más score, hasta 0.15
    }
    if (record.pruebas && record.pruebas.length > 0) dataCompleteness += 0.1;
    if (record.ocupacion) dataCompleteness += 0.05;
    if (record.ets) dataCompleteness += 0.05;
    if (record.tiempoRelacion) dataCompleteness += 0.05;
    if (record.periodoInfidelidad) dataCompleteness += 0.05;
    score += dataCompleteness * 0.3;
    
    // Si el usuario ha dado dislike a mucho texto, reducir score de registros con mucho texto
    const hasDislikedLongText = this.dislikedRecords.length > 0 && 
      this.dislikedRecords.some(id => {
        const dislikedRecord = this.allRecords?.find(r => r.id === id);
        if (!dislikedRecord) return false;
        const text = (dislikedRecord.descripcion || dislikedRecord.datosAdicionales || '');
        return text.length > 200;
      });
    
    if (hasDislikedLongText) {
      const currentText = (record.descripcion || record.datosAdicionales || '').length;
      if (currentText > 200) {
        score *= 0.5; // Reducir score si tiene mucho texto y el usuario no le gusta
      }
    }
    
    // Matching por palabras clave (peso: 25%)
    if (this.preferences.likedKeywords.length > 0) {
      const keywordScore = this.calculateSimilarity(
        this.preferences.likedKeywords,
        recordKeywords
      );
      score += keywordScore * 0.25;
    }
    
    // Matching por links (peso: 10%)
    if (this.preferences.likedHasLinks) {
      if (record.instagram || record.foto) {
        score += 0.1;
      }
    }
    
    // Matching por fotos (peso: 10%)
    if (this.preferences.likedHasPhotos) {
      if (record.foto) {
        score += 0.1;
      }
    }
    
    // Matching por departamento (peso: 8%)
    if (this.preferences.likedDepartments.length > 0) {
      if (this.preferences.likedDepartments.includes(record.departamento)) {
        score += 0.08;
      }
    }
    
    // Matching por edad (peso: 7%)
    if (this.preferences.likedAges.length > 0) {
      const age = parseInt(record.edad);
      if (!isNaN(age) && this.preferences.likedAges.includes(age)) {
        score += 0.07;
      }
    }
    
    // Matching por ocupación (peso: 10%)
    if (this.preferences.likedOccupations.length > 0) {
      if (this.preferences.likedOccupations.includes(record.ocupacion)) {
        score += 0.1;
      }
    }
    
    return score;
  }

  // Actualizar preferencias basado en un like
  updatePreferencesFromLike(record) {
    // Extraer keywords de la descripción
    const keywords = this.extractKeywords(record.descripcion || '');
    keywords.forEach(keyword => {
      if (!this.preferences.likedKeywords.includes(keyword)) {
        this.preferences.likedKeywords.push(keyword);
      }
    });
    
    // Actualizar preferencias de links y fotos
    if (record.instagram || record.foto) {
      this.preferences.likedHasLinks = true;
    }
    if (record.foto) {
      this.preferences.likedHasPhotos = true;
    }
    
    // Actualizar preferencias de departamento
    if (record.departamento && !this.preferences.likedDepartments.includes(record.departamento)) {
      this.preferences.likedDepartments.push(record.departamento);
    }
    
    // Actualizar preferencias de edad
    const age = parseInt(record.edad);
    if (!isNaN(age) && !this.preferences.likedAges.includes(age)) {
      this.preferences.likedAges.push(age);
    }
    
    // Actualizar preferencias de ocupación
    if (record.ocupacion && !this.preferences.likedOccupations.includes(record.ocupacion)) {
      this.preferences.likedOccupations.push(record.ocupacion);
    }
    
    // Limitar el tamaño de las preferencias para evitar que crezcan demasiado
    if (this.preferences.likedKeywords.length > 100) {
      this.preferences.likedKeywords = this.preferences.likedKeywords.slice(-100);
    }
    if (this.preferences.likedDepartments.length > 20) {
      this.preferences.likedDepartments = this.preferences.likedDepartments.slice(-20);
    }
    if (this.preferences.likedAges.length > 20) {
      this.preferences.likedAges = this.preferences.likedAges.slice(-20);
    }
    if (this.preferences.likedOccupations.length > 20) {
      this.preferences.likedOccupations = this.preferences.likedOccupations.slice(-20);
    }
    
    this.savePreferences();
  }

  // Obtener siguiente registro para mostrar (mezcla de random y preferencias)
  async getNextRecord(country) {
    try {
      // Obtener todos los registros disponibles (IndexedDB + MongoDB)
      const indexedRecords = await Storage.getRecords(country);
      const chunkRecords = await Storage.mergeChunkData(country);
      
      // Combinar y deduplicar
      const allRecords = [...indexedRecords];
      const recordIds = new Set(indexedRecords.map(r => r.id));
      chunkRecords.forEach(r => {
        if (!recordIds.has(r.id)) {
          allRecords.push(r);
          recordIds.add(r.id);
        }
      });
      
      // Guardar para uso en calculateMatchScore
      this.allRecords = allRecords;
      
      // Filtrar registros ya vistos
      const unseenRecords = allRecords.filter(r => !this.seenRecords.has(r.id));
      
      if (unseenRecords.length === 0) {
        // Si no hay más registros sin ver, resetear
        this.seenRecords.clear();
        // Priorizar registros con más datos al resetear
        const recordsWithData = allRecords.filter(r => {
          const hasData = r.foto || r.instagram || (r.descripcion || r.datosAdicionales || '').length > 50;
          return hasData;
        });
        if (recordsWithData.length > 0) {
          return recordsWithData[Math.floor(Math.random() * recordsWithData.length)];
        }
        return allRecords[Math.floor(Math.random() * allRecords.length)];
      }
      
      // Calcular scores de matching para todos los registros no vistos
      const scoredRecords = unseenRecords.map(record => ({
        record,
        score: this.calculateMatchScore(record),
        random: Math.random() // Factor aleatorio
      }));
      
      // Ordenar por score combinado (80% matching/prioridad de datos, 20% random)
      scoredRecords.sort((a, b) => {
        const scoreA = a.score * 0.8 + a.random * 0.2;
        const scoreB = b.score * 0.8 + b.random * 0.2;
        return scoreB - scoreA;
      });
      
      // Seleccionar uno de los top 5 (para mantener variedad)
      const topRecords = scoredRecords.slice(0, Math.min(5, scoredRecords.length));
      const selected = topRecords[Math.floor(Math.random() * topRecords.length)];
      
      // Marcar como visto
      this.markAsSeen(selected.record.id);
      
      return selected.record;
    } catch (error) {
      console.error('Error obteniendo siguiente registro:', error);
      return null;
    }
  }

  // Marcar registro como visto
  markAsSeen(recordId) {
    this.seenRecords.add(recordId);
  }

  // Manejar like
  async handleLike(record) {
    this.likedRecords.push(record.id);
    this.markAsSeen(record.id);
    this.updatePreferencesFromLike(record);
    
    // Guardar like en IndexedDB para uso futuro
    try {
      const likes = await Storage.getLikes() || [];
      if (!likes.includes(record.id)) {
        likes.push(record.id);
        await Storage.saveLikes(likes);
      }
    } catch (error) {
      console.error('Error guardando like:', error);
    }
  }

  // Manejar dislike
  async handleDislike(record) {
    this.dislikedRecords.push(record.id);
    this.markAsSeen(record.id);
  }

  // Obtener registros populares (basado en likes de todos los usuarios)
  async getPopularRecords(country, limit = 10) {
    try {
      const apiUrl = window.API_URL || 'http://localhost:3080';
      
      // Intentar obtener desde MongoDB (tiene contadores de votos)
      try {
        const response = await fetch(`${apiUrl}/api/records/popular?country=${country}&limit=${limit}`);
        if (response.ok) {
          const data = await response.json();
          return data.records || [];
        }
      } catch (error) {
        console.log('No se pudo obtener populares desde MongoDB, usando IndexedDB:', error);
      }
      
      // Fallback: usar IndexedDB y ordenar por cantidad de likes locales
      const indexedRecords = await Storage.getRecords(country);
      const chunkRecords = await Storage.mergeChunkData(country);
      
      const allRecords = [...indexedRecords];
      const recordIds = new Set(indexedRecords.map(r => r.id));
      chunkRecords.forEach(r => {
        if (!recordIds.has(r.id)) {
          allRecords.push(r);
        }
      });
      
      // Ordenar aleatoriamente si no hay datos de votos
      return allRecords.sort(() => Math.random() - 0.5).slice(0, limit);
    } catch (error) {
      console.error('Error obteniendo registros populares:', error);
      return [];
    }
  }
}

// Exportar para uso global
window.DiscoverManager = DiscoverManager;

