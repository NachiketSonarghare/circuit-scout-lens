import type { Board } from "@/components/BoardCanvas";
import type { BomItem } from "./bom";
import type { CircuitComponent } from "./circuit";
import type { CircuitTrace } from "./trace";

export interface SavedProject {
  id: string;
  name: string;
  notes: string;
  circuitType?: string;
  boardSummary: string;
  board: Board | null;
  extraViews: Board[];
  components: CircuitComponent[];
  trace: CircuitTrace | null;
  bom: BomItem[];
  createdAt: string;
  updatedAt: string;
}

const DB_NAME = "circuitlens-projects-db";
const STORE_NAME = "projects";
const FALLBACK_KEY = "circuitlens-projects-v1";
const PENDING_OPEN_KEY = "circuitlens-open-project-id";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB open failed"));
  });
}

function readFallback(): SavedProject[] {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedProject[]) : [];
  } catch {
    return [];
  }
}

function writeFallback(projects: SavedProject[]): void {
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(projects));
  } catch {
    // Ignore storage quota errors
  }
}

export async function listProjects(): Promise<SavedProject[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = (req.result as SavedProject[]).sort((a, b) =>
          b.updatedAt.localeCompare(a.updatedAt),
        );
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return readFallback().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}

export async function getProject(id: string): Promise<SavedProject | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as SavedProject | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return readFallback().find((p) => p.id === id) ?? null;
  }
}

export async function saveProject(project: SavedProject): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(project);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const all = readFallback().filter((p) => p.id !== project.id);
    writeFallback([project, ...all]);
  }
}

export async function deleteProject(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    writeFallback(readFallback().filter((p) => p.id !== id));
  }
}

export function setPendingProjectId(id: string): void {
  try {
    sessionStorage.setItem(PENDING_OPEN_KEY, id);
  } catch {
    // ignore
  }
}

export function consumePendingProjectId(): string | null {
  try {
    const id = sessionStorage.getItem(PENDING_OPEN_KEY);
    if (id) sessionStorage.removeItem(PENDING_OPEN_KEY);
    return id;
  } catch {
    return null;
  }
}
