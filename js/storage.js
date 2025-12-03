// Sistema de almacenamiento IndexedDB con chunks distribuidos
class RNIStorage {
  constructor() {
    this.db = null;
    this.dbName = 'RNI_DB';
    this.version = 2;
  }

  async init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        if (!db.objectStoreNames.contains('chunks')) {
          const chunkStore = db.createObjectStore('chunks', { keyPath: 'hash' });
          chunkStore.createIndex('country', 'country', { unique: false });
          chunkStore.createIndex('index', 'index', { unique: false });
        }

        if (!db.objectStoreNames.contains('records')) {
          db.createObjectStore('records', { keyPath: 'id' });
        }

        if (!db.objectStoreNames.contains('threads')) {
          db.createObjectStore('threads', { keyPath: 'recordId' });
        }

        if (!db.objectStoreNames.contains('sync')) {
          const syncStore = db.createObjectStore('sync', { keyPath: 'country' });
          syncStore.createIndex('timestamp', 'timestamp', { unique: false });
        }
      };
    });
  }

  async saveChunk(chunk) {
    const tx = this.db.transaction(['chunks'], 'readwrite');
    const store = tx.objectStore('chunks');
    await store.put({
      hash: chunk.hash,
      country: chunk.country,
      index: chunk.index,
      data: chunk.data,
      createdAt: chunk.createdAt
    });
  }

  async getChunk(hash) {
    const tx = this.db.transaction(['chunks'], 'readonly');
    const store = tx.objectStore('chunks');
    return new Promise((resolve) => {
      const request = store.get(hash);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    });
  }

  async getAllChunkHashes(country) {
    const tx = this.db.transaction(['chunks'], 'readonly');
    const store = tx.objectStore('chunks');
    const index = store.index('country');
    
    return new Promise((resolve) => {
      const request = index.getAll(country);
      request.onsuccess = () => {
        const chunks = request.result || [];
        resolve(chunks.map(c => c.hash));
      };
      request.onerror = () => resolve([]);
    });
  }

  async mergeChunkData(country) {
    const tx = this.db.transaction(['chunks'], 'readonly');
    const store = tx.objectStore('chunks');
    const index = store.index('country');
    
    return new Promise((resolve) => {
      const request = index.getAll(country);
      request.onsuccess = () => {
        const chunks = request.result || [];
        const allRecords = [];
        
        chunks.sort((a, b) => a.index - b.index);
        chunks.forEach(chunk => {
          if (chunk.data && Array.isArray(chunk.data)) {
            allRecords.push(...chunk.data);
          }
        });
        
        // Eliminar duplicados por ID
        const uniqueRecords = [];
        const seenIds = new Set();
        
        allRecords.forEach(record => {
          if (!seenIds.has(record.id)) {
            seenIds.add(record.id);
            uniqueRecords.push(record);
          }
        });
        
        resolve(uniqueRecords);
      };
      request.onerror = () => resolve([]);
    });
  }

  async saveRecords(country, records) {
    const tx = this.db.transaction(['records'], 'readwrite');
    const store = tx.objectStore('records');
    
    for (const record of records) {
      await store.put({ ...record, country });
    }
  }

  async getRecords(country) {
    const tx = this.db.transaction(['records'], 'readonly');
    const store = tx.objectStore('records');
    
    return new Promise((resolve) => {
      const request = store.getAll();
      request.onsuccess = () => {
        const allRecords = request.result || [];
        const countryRecords = allRecords.filter(r => r.country === country);
        resolve(countryRecords);
      };
      request.onerror = () => resolve([]);
    });
  }

  async getRecordById(country, recordId) {
    const tx = this.db.transaction(['records'], 'readonly');
    const store = tx.objectStore('records');
    
    return new Promise((resolve) => {
      const request = store.get(recordId);
      request.onsuccess = () => {
        const record = request.result;
        if (record && record.country === country) {
          resolve(record);
        } else {
          resolve(null);
        }
      };
      request.onerror = () => resolve(null);
    });
  }

  async saveThread(recordId, thread) {
    const tx = this.db.transaction(['threads'], 'readwrite');
    const store = tx.objectStore('threads');
    await store.put({ recordId, ...thread });
  }

  async getThread(recordId) {
    const tx = this.db.transaction(['threads'], 'readonly');
    const store = tx.objectStore('threads');
    return new Promise((resolve) => {
      const request = store.get(recordId);
      request.onsuccess = () => {
        const result = request.result;
        if (result) {
          delete result.recordId;
        }
        resolve(result || { comments: [], votes: { approve: 0, reject: 0 } });
      };
      request.onerror = () => resolve({ comments: [], votes: { approve: 0, reject: 0 } });
    });
  }

  async cleanupOldChunks(maxAge = 7 * 24 * 60 * 60 * 1000) {
    const tx = this.db.transaction(['chunks'], 'readwrite');
    const store = tx.objectStore('chunks');
    const cutoff = Date.now() - maxAge;
    
    return new Promise((resolve) => {
      const request = store.openCursor();
      request.onsuccess = (event) => {
        const cursor = event.target.result;
        if (cursor) {
          if (cursor.value.createdAt < cutoff) {
            cursor.delete();
          }
          cursor.continue();
        } else {
          resolve();
        }
      };
      request.onerror = () => resolve();
    });
  }

  async saveLikes(likes) {
    try {
      localStorage.setItem('discover_likes', JSON.stringify(likes));
    } catch (error) {
      console.error('Error guardando likes:', error);
    }
  }

  async getLikes() {
    try {
      const stored = localStorage.getItem('discover_likes');
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error('Error obteniendo likes:', error);
      return [];
    }
  }
}

const Storage = new RNIStorage();

