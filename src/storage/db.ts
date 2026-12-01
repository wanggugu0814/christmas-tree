import type { GreetingSettings, PhotoRecord, ThemeId, TrackRecord } from '../types';

const DB_NAME = 'christmas-tree-studio-v1';
const DB_VERSION = 1;
const STORE_PHOTOS = 'photos';
const STORE_TRACKS = 'tracks';
const STORE_META = 'meta';

interface MetaEntry {
  key: string;
  value: unknown;
}

class TreeStorage {
  private dbPromise: Promise<IDBDatabase | null> | null = null;
  private memoryMode = false;
  private memPhotos = new Map<string, PhotoRecord>();
  private memTracks = new Map<string, TrackRecord>();
  private memMeta = new Map<string, unknown>();

  public isMemoryFallback(): boolean {
    return this.memoryMode;
  }

  private open(): Promise<IDBDatabase | null> {
    if (this.memoryMode) return Promise.resolve(null);
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') {
        this.memoryMode = true;
        resolve(null);
        return;
      }

      try {
        let settled = false;
        const finish = (db: IDBDatabase | null, fallback: boolean) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          if (fallback) this.memoryMode = true;
          resolve(db);
        };

        const timer = window.setTimeout(() => {
          finish(null, true);
        }, 5000);

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
            db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains(STORE_TRACKS)) {
            db.createObjectStore(STORE_TRACKS, { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains(STORE_META)) {
            db.createObjectStore(STORE_META, { keyPath: 'key' });
          }
        };

        request.onsuccess = () => finish(request.result, false);
        request.onerror = () => finish(null, true);
        request.onblocked = () => finish(null, true);
      } catch {
        this.memoryMode = true;
        resolve(null);
      }
    });

    return this.dbPromise;
  }

  private async runTx<T>(
    storeName: string,
    mode: IDBTransactionMode,
    op: (store: IDBObjectStore) => IDBRequest<T>
  ): Promise<T> {
    const db = await this.open();
    if (!db) {
      throw new Error('IDB_UNAVAILABLE');
    }

    return new Promise<T>((resolve, reject) => {
      try {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = op(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('IDB request failed'));
      } catch (err) {
        reject(err);
      }
    });
  }

  public async getAllPhotos(): Promise<PhotoRecord[]> {
    try {
      const list = await this.runTx<PhotoRecord[]>(STORE_PHOTOS, 'readonly', (s) => s.getAll());
      return list.sort((a, b) => a.createdAt - b.createdAt);
    } catch {
      this.memoryMode = true;
      return Array.from(this.memPhotos.values()).sort((a, b) => a.createdAt - b.createdAt);
    }
  }

  public async getPhotoById(id: string): Promise<PhotoRecord | undefined> {
    try {
      return await this.runTx<PhotoRecord | undefined>(STORE_PHOTOS, 'readonly', (s) => s.get(id));
    } catch {
      this.memoryMode = true;
      return this.memPhotos.get(id);
    }
  }

  public async putPhoto(record: PhotoRecord): Promise<void> {
    this.memPhotos.set(record.id, record);
    try {
      await this.runTx(STORE_PHOTOS, 'readwrite', (s) => s.put(record));
    } catch {
      this.memoryMode = true;
    }
  }

  public async deletePhoto(id: string): Promise<void> {
    this.memPhotos.delete(id);
    try {
      await this.runTx(STORE_PHOTOS, 'readwrite', (s) => s.delete(id));
    } catch {
      this.memoryMode = true;
    }
  }

  public async getAllCustomTracks(): Promise<TrackRecord[]> {
    try {
      const list = await this.runTx<TrackRecord[]>(STORE_TRACKS, 'readonly', (s) => s.getAll());
      return list.sort((a, b) => a.createdAt - b.createdAt);
    } catch {
      this.memoryMode = true;
      return Array.from(this.memTracks.values()).sort((a, b) => a.createdAt - b.createdAt);
    }
  }

  public async putCustomTrack(record: TrackRecord): Promise<void> {
    this.memTracks.set(record.id, record);
    try {
      await this.runTx(STORE_TRACKS, 'readwrite', (s) => s.put(record));
    } catch {
      this.memoryMode = true;
    }
  }

  public async deleteCustomTrack(id: string): Promise<void> {
    this.memTracks.delete(id);
    try {
      await this.runTx(STORE_TRACKS, 'readwrite', (s) => s.delete(id));
    } catch {
      this.memoryMode = true;
    }
  }

  public async getMeta<T>(key: string): Promise<T | undefined> {
    try {
      const entry = await this.runTx<MetaEntry | undefined>(STORE_META, 'readonly', (s) =>
        s.get(key)
      );
      return entry?.value as T | undefined;
    } catch {
      this.memoryMode = true;
      return this.memMeta.get(key) as T | undefined;
    }
  }

  public async setMeta(key: string, value: unknown): Promise<void> {
    this.memMeta.set(key, value);
    try {
      await this.runTx(STORE_META, 'readwrite', (s) => s.put({ key, value }));
    } catch {
      this.memoryMode = true;
    }
  }

  public async loadGreeting(): Promise<GreetingSettings | undefined> {
    return this.getMeta<GreetingSettings>('greeting');
  }

  public async saveGreeting(greeting: GreetingSettings): Promise<void> {
    await this.setMeta('greeting', greeting);
  }

  public async loadTheme(): Promise<ThemeId | undefined> {
    return this.getMeta<ThemeId>('theme');
  }

  public async saveTheme(theme: ThemeId): Promise<void> {
    await this.setMeta('theme', theme);
  }
}

export const treeStorage = new TreeStorage();
