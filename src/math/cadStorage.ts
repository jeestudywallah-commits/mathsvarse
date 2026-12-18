import { CadProjectRecord, CadSavedAsset } from './cadTypes';

const DB_NAME = 'MathVerseCreatorDB';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_ASSETS = 'saved_assets';
const FALLBACK_PROJECTS_KEY = 'mathverse_creator_projects_v1';
const FALLBACK_ASSETS_KEY = 'mathverse_creator_assets_v1';
const ACTIVE_PROJECT_KEY = 'mathverse_creator_active_id_v1';

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
          db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_ASSETS)) {
          db.createObjectStore(STORE_ASSETS, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readFallback<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeFallback<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export function getActiveProjectId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_PROJECT_KEY);
  } catch {
    return null;
  }
}

export function setActiveProjectId(id: string): void {
  try {
    localStorage.setItem(ACTIVE_PROJECT_KEY, id);
  } catch {
    // ignore
  }
}

export async function listCadProjects(): Promise<CadProjectRecord[]> {
  const db = await openDb();
  if (!db) {
    return readFallback<CadProjectRecord>(FALLBACK_PROJECTS_KEY).sort((a, b) => b.updatedAt - a.updatedAt);
  }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_PROJECTS, 'readonly');
    const store = tx.objectStore(STORE_PROJECTS);
    const req = store.getAll();
    req.onsuccess = () => {
      const list = (req.result as CadProjectRecord[]) ?? [];
      resolve(list.sort((a, b) => b.updatedAt - a.updatedAt));
    };
    req.onerror = () => resolve([]);
  });
}

export async function saveCadProject(project: CadProjectRecord): Promise<void> {
  const record: CadProjectRecord = {
    ...project,
    updatedAt: Date.now(),
    history: project.history.slice(0, 16),
  };
  setActiveProjectId(record.id);

  const db = await openDb();
  if (!db) {
    const list = readFallback<CadProjectRecord>(FALLBACK_PROJECTS_KEY).filter((p) => p.id !== record.id);
    writeFallback(FALLBACK_PROJECTS_KEY, [record, ...list].slice(0, 24));
    return;
  }
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_PROJECTS, 'readwrite');
    tx.objectStore(STORE_PROJECTS).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function deleteCadProject(id: string): Promise<void> {
  const db = await openDb();
  if (!db) {
    const list = readFallback<CadProjectRecord>(FALLBACK_PROJECTS_KEY).filter((p) => p.id !== id);
    writeFallback(FALLBACK_PROJECTS_KEY, list);
    return;
  }
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_PROJECTS, 'readwrite');
    tx.objectStore(STORE_PROJECTS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function listSavedCadAssets(): Promise<CadSavedAsset[]> {
  const db = await openDb();
  if (!db) {
    return readFallback<CadSavedAsset>(FALLBACK_ASSETS_KEY).sort((a, b) => b.savedAt - a.savedAt);
  }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_ASSETS, 'readonly');
    const req = tx.objectStore(STORE_ASSETS).getAll();
    req.onsuccess = () => {
      const list = (req.result as CadSavedAsset[]) ?? [];
      resolve(list.sort((a, b) => b.savedAt - a.savedAt));
    };
    req.onerror = () => resolve([]);
  });
}

export async function saveCadAsset(asset: CadSavedAsset): Promise<void> {
  const db = await openDb();
  if (!db) {
    const list = readFallback<CadSavedAsset>(FALLBACK_ASSETS_KEY).filter((a) => a.id !== asset.id);
    writeFallback(FALLBACK_ASSETS_KEY, [asset, ...list].slice(0, 30));
    return;
  }
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_ASSETS, 'readwrite');
    tx.objectStore(STORE_ASSETS).put(asset);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function deleteCadAsset(id: string): Promise<void> {
  const db = await openDb();
  if (!db) {
    const list = readFallback<CadSavedAsset>(FALLBACK_ASSETS_KEY).filter((a) => a.id !== id);
    writeFallback(FALLBACK_ASSETS_KEY, list);
    return;
  }
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_ASSETS, 'readwrite');
    tx.objectStore(STORE_ASSETS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export function exportProjectJsonFile(project: CadProjectRecord): void {
  const json = JSON.stringify(project, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'design'}.mv3d.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
