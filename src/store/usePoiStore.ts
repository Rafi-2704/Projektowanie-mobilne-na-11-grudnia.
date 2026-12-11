import { create } from 'zustand';

import { POI } from '../domain/entities/POI';
import { IPoiRepository } from '../domain/repositories/IPoiRepository';
import { ISavedPoiRepository } from '../domain/repositories/ISavedPoiRepository';
import { ExpoLocationService } from '../infrastructure/location/ExpoLocationService';
import { SQLitePoiRepository } from '../infrastructure/storage/SQLitePoiRepository';
import { SqliteProgressRepository } from '../infrastructure/storage/SqliteProgressRepository';
import { SqliteSavedPoiRepository } from '../infrastructure/storage/SqliteSavedPoiRepository';
import { DiscoverPOIUseCase } from '../use-cases/DiscoverPOIUseCase';

const progressRepository = new SqliteProgressRepository();
const poiRepository = new SQLitePoiRepository();
const savedRepository: ISavedPoiRepository = new SqliteSavedPoiRepository();
const locationService = new ExpoLocationService();
const discoverPOI = new DiscoverPOIUseCase(poiRepository, progressRepository, locationService);

interface PoiState {
  pois: POI[];
  savedIds: string[];
  discoveredIds: string[];
  loading: boolean;
  setPois: (pois: POI[]) => void;
  setLoading: (loading: boolean) => void;
  setDiscoveredIds: (ids: string[]) => void;
  setSavedIds: (ids: string[]) => void;
  /** Loads the progress and bookmarks of the signed-in user. */
  loadUserData: (userId: string) => Promise<void>;
  /** Clears per-user state on logout. */
  resetUserData: () => void;
  toggleSaved: (userId: string, poiId: string) => Promise<void>;
  discoverOptimistic: (userId: string, poiId: string) => Promise<boolean>;
  addPoiOptimistic: (poi: POI, repository: IPoiRepository) => Promise<boolean>;
}

export const usePoiStore = create<PoiState>((set, get) => ({
  pois: [],
  savedIds: [],
  discoveredIds: [],
  loading: false,
  setPois: (pois) => set({ pois }),
  setLoading: (loading) => set({ loading }),
  setDiscoveredIds: (ids) => set({ discoveredIds: ids }),
  setSavedIds: (ids) => set({ savedIds: ids }),

  loadUserData: async (userId) => {
    const [progress, savedIds] = await Promise.all([
      progressRepository.getProgress(userId),
      savedRepository.getSavedIds(userId),
    ]);
    set({ discoveredIds: progress.discoveredPOIs, savedIds });
  },

  resetUserData: () => set({ discoveredIds: [], savedIds: [] }),

  // Optimistic UI: the heart changes at once; on a write error the previous state returns.
  toggleSaved: async (userId, poiId) => {
    const before = get().savedIds;
    const wasSaved = before.includes(poiId);
    set({ savedIds: wasSaved ? before.filter((id) => id !== poiId) : [poiId, ...before] });
    try {
      if (wasSaved) {
        await savedRepository.remove(userId, poiId);
      } else {
        await savedRepository.save(userId, poiId);
      }
    } catch (error: unknown) {
      set({ savedIds: before });
      console.error('Nie udało się zapisać kolekcji — przywrócono poprzedni stan.', error);
    }
  },

  // Optimistic UI: the POI is marked discovered at once; DiscoverPOIUseCase then re-checks
  // GPS (≤ 25 m) and saves the discovery. Any error rolls the state back.
  discoverOptimistic: async (userId, poiId) => {
    const before = get().discoveredIds;
    if (before.includes(poiId)) return true;
    set({ discoveredIds: [...before, poiId] });
    try {
      await discoverPOI.execute(userId, poiId);
      return true;
    } catch (error: unknown) {
      set({ discoveredIds: before });
      console.error('Nie udało się zapisać odkrycia — przywrócono poprzedni stan.', error);
      return false;
    }
  },

  addPoiOptimistic: async (poi, repository) => {
    set((state) => ({ pois: [poi, ...state.pois] }));
    try {
      await repository.save(poi);
      return true;
    } catch (error) {
      console.error('SQLite error:', error);
      set((state) => ({ pois: state.pois.filter((item) => item.id !== poi.id) }));
      return false;
    }
  },
}));
