import { collection, doc, getDocs, getDoc, setDoc, updateDoc, deleteDoc, query, orderBy } from 'firebase/firestore';
import { db } from './config';
import { Virus } from '@/types';

const COLLECTION_NAME = 'viruses';
const CACHE_KEY = 'virusgo_viruses_cache_v1';
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

let virusesMemoryCache: Virus[] | null = null;
let virusesMemoryCacheTs = 0;

export const invalidateVirusesCache = () => {
  virusesMemoryCache = null;
  virusesMemoryCacheTs = 0;
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.removeItem(CACHE_KEY);
    } catch {
      // ignore storage errors
    }
  }
};

export const getViruses = async (forceRefresh = false): Promise<Virus[]> => {
  const now = Date.now();

  if (!forceRefresh) {
    // 1. Check in-memory cache (0ms, 0 Firestore reads)
    if (virusesMemoryCache && now - virusesMemoryCacheTs < CACHE_TTL_MS) {
      return virusesMemoryCache;
    }

    // 2. Check sessionStorage cache (survives page reloads, 0 Firestore reads)
    if (typeof window !== 'undefined') {
      try {
        const raw = sessionStorage.getItem(CACHE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { ts: number; data: Virus[] };
          if (parsed?.data && Array.isArray(parsed.data) && now - parsed.ts < CACHE_TTL_MS) {
            virusesMemoryCache = parsed.data;
            virusesMemoryCacheTs = parsed.ts;
            return parsed.data;
          }
        }
      } catch {
        // ignore parse/storage errors
      }
    }
  }

  // 3. Fallback to Firestore & populate caches
  const q = query(collection(db, COLLECTION_NAME), orderBy('virusName'));
  const snapshot = await getDocs(q);
  const data = snapshot.docs.map(doc => ({ ...doc.data(), virusID: doc.id } as Virus));

  virusesMemoryCache = data;
  virusesMemoryCacheTs = now;
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: now, data }));
    } catch {
      // ignore quota exceeded
    }
  }
  return data;
};

export const getVirus = async (id: string): Promise<Virus | null> => {
  // Check in-memory cache first (0 Firestore reads!)
  if (virusesMemoryCache && Date.now() - virusesMemoryCacheTs < CACHE_TTL_MS) {
    const found = virusesMemoryCache.find((v) => v.virusID === id);
    if (found) return found;
  }

  const docRef = doc(db, COLLECTION_NAME, id);
  const snapshot = await getDoc(docRef);
  if (snapshot.exists()) {
    return { ...snapshot.data(), virusID: snapshot.id } as Virus;
  }
  return null;
};

export const createVirus = async (virusData: Omit<Virus, 'virusID'>): Promise<string> => {
  const docRef = doc(collection(db, COLLECTION_NAME)); // auto-generate ID
  await setDoc(docRef, { ...virusData, virusID: docRef.id });
  invalidateVirusesCache();
  return docRef.id;
};

export const updateVirus = async (id: string, virusData: Partial<Virus>): Promise<void> => {
  const docRef = doc(db, COLLECTION_NAME, id);
  await updateDoc(docRef, virusData);
  invalidateVirusesCache();
};

export const deleteVirus = async (id: string): Promise<void> => {
  const docRef = doc(db, COLLECTION_NAME, id);
  await deleteDoc(docRef);
  invalidateVirusesCache();
};
