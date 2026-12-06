import { create } from 'zustand';

import { POI } from '../domain/entities/POI';
import { IPoiRepository } from '../domain/repositories/IPoiRepository';

interface PoiState {
  pois: POI[];
  loading: boolean;

  setPois: (pois: POI[]) => void;

  addPoiOptimistic: (
    poi: POI,
    repository: IPoiRepository
  ) => Promise<boolean>;
}

export const usePoiStore = create<PoiState>((set, get) => ({
  pois: [],
  loading: false,

  setPois: (pois) => set({ pois }),

  addPoiOptimistic: async (poi, repository) => {
    set((state) => ({
      pois: [poi, ...state.pois],
    }));

    try {
      await repository.save(poi);
      return true;
    } catch (error) {
      console.error('SQLite error:', error);

      set((state) => ({
        pois: state.pois.filter((item) => item.id !== poi.id),
      }));

      return false;
    }
  },
}));