import { create } from "zustand";

interface UiState {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;

  activePlatform: string | null;
  setActivePlatform: (platform: string | null) => void;

  composeDraft: string;
  setComposeDraft: (draft: string) => void;
}

export const useUiStore = create<UiState>((set) => ({
  sidebarOpen: true,
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),

  activePlatform: null,
  setActivePlatform: (platform) => set({ activePlatform: platform }),

  composeDraft: "",
  setComposeDraft: (draft) => set({ composeDraft: draft }),
}));
