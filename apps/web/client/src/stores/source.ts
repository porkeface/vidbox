import { create } from 'zustand';

interface SourceStore {
  activeSourceId: string | null;
  setActiveSourceId: (id: string | null) => void;
}

export const useSourceStore = create<SourceStore>((set) => ({
  activeSourceId: null,
  setActiveSourceId: (id) => set({ activeSourceId: id }),
}));
