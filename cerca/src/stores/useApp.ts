import { create } from 'zustand';
import { DEFAULT_FILTERS, type Filters, type Profile } from '../domain/types';
import { createRepository } from '../services';
import { getCurrentLocation } from '../services/location';
import type { Repository } from '../services/repository';

interface AppState {
  repo: Repository;
  ready: boolean;
  me: Profile | null;
  locationApproximate: boolean;
  filters: Filters;
  init(): Promise<void>;
  saveProfile(p: Profile): Promise<void>;
  refreshLocation(): Promise<void>;
  setFilters(f: Filters): void;
  signOut(): Promise<void>;
}

export const useApp = create<AppState>((set, get) => ({
  repo: createRepository(),
  ready: false,
  me: null,
  locationApproximate: false,
  filters: DEFAULT_FILTERS,

  async init() {
    try {
      const me = await get().repo.loadMe();
      // La ubicación va ANTES de publicar `me`: así la cuadrícula nunca carga sin posición.
      if (me) await get().refreshLocation().catch((e) => console.warn('location', e));
      set({ me });
    } catch (e) {
      console.warn('init', e);
    } finally {
      set({ ready: true });
    }
  },

  async saveProfile(p) {
    const saved = await get().repo.saveMe(p);
    await get().refreshLocation().catch((e) => console.warn('location', e));
    set({ me: saved });
  },

  async refreshLocation() {
    const { loc, approximate } = await getCurrentLocation();
    await get().repo.updateLocation(loc);
    set({ locationApproximate: approximate });
  },

  setFilters(filters) {
    set({ filters });
  },

  async signOut() {
    await get().repo.signOut();
    set({ me: null, filters: DEFAULT_FILTERS });
  },
}));
