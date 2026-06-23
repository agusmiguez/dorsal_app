import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CollectionItem, ScanResult, Jersey } from "../domain/types";

interface DorsalState {
  // Collection
  collection: CollectionItem[];
  addToCollection: (item: CollectionItem) => void;
  removeFromCollection: (id: string) => void;
  isInCollection: (jerseyId: string) => boolean;

  // Current scan result (passed between Scan → Result screens)
  lastScanResult: ScanResult | null;
  setLastScanResult: (result: ScanResult | null) => void;

  // Recent scans (shown in Scan screen)
  recentJerseys: Jersey[];
  addRecentJersey: (jersey: Jersey) => void;

  // Item abierto en el detalle de la vitrina (null = mostrando la lista)
  selectedCollectionItem: CollectionItem | null;
  setSelectedCollectionItem: (item: CollectionItem | null) => void;
}

export const useDorsalStore = create<DorsalState>()(
  persist(
    (set, get) => ({
      collection: [],

      addToCollection: (item) =>
        set((s) => ({
          collection: s.collection.some((c) => c.id === item.id)
            ? s.collection
            : [item, ...s.collection],
        })),

      removeFromCollection: (id) =>
        set((s) => ({
          collection: s.collection.filter((c) => c.id !== id),
        })),

      isInCollection: (jerseyId) =>
        get().collection.some((c) => c.jersey_id === jerseyId),

      lastScanResult: null,
      setLastScanResult: (result) => set({ lastScanResult: result }),

      recentJerseys: [],
      addRecentJersey: (jersey) =>
        set((s) => {
          const filtered = s.recentJerseys.filter((j) => j.id !== jersey.id);
          return { recentJerseys: [jersey, ...filtered].slice(0, 8) };
        }),

      selectedCollectionItem: null,
      setSelectedCollectionItem: (item) => set({ selectedCollectionItem: item }),
    }),
    {
      name: "dorsal-storage",
      // Only persist collection and recents — not ephemeral scan state
      partialize: (s) => ({
        collection: s.collection,
        recentJerseys: s.recentJerseys,
      }),
    }
  )
);
