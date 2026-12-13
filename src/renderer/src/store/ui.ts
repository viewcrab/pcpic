import { create } from 'zustand'

export type ViewMode = 'grid' | 'masonry' | 'list'
export type SortKey = 'date' | 'name' | 'size' | 'similar'
export type SettingsTab =
  | 'general'
  | 'ai'
  | 'models'
  | 'import'
  | 'privacy'
  | 'shortcuts'
  | 'about'

interface UiState {
  activeNav: string
  settingsOpen: boolean
  faceLibraryOpen: boolean
  settingsTab: SettingsTab
  viewMode: ViewMode
  sortKey: SortKey
  selected: string[]
  toast: string | null
  viewerId: string | null

  setActiveNav: (nav: string) => void
  openSettings: (tab?: SettingsTab) => void
  closeSettings: () => void
  openFaceLibrary: () => void
  closeFaceLibrary: () => void
  setSettingsTab: (tab: SettingsTab) => void
  setViewMode: (mode: ViewMode) => void
  setSortKey: (key: SortKey) => void
  toggleSelect: (id: string) => void
  clearSelection: () => void
  showToast: (message: string) => void
  hideToast: () => void
  openViewer: (id: string) => void
  closeViewer: () => void
}

let toastTimer: ReturnType<typeof setTimeout> | null = null

export const useUi = create<UiState>((set) => ({
  activeNav: 'all',
  settingsOpen: false,
  faceLibraryOpen: false,
  settingsTab: 'general',
  viewMode: 'masonry',
  sortKey: 'date',
  selected: [],
  toast: null,
  viewerId: null,

  setActiveNav: (nav) => set({ activeNav: nav }),
  openSettings: (tab) =>
    set((state) => ({
      settingsOpen: true,
      faceLibraryOpen: false,
      settingsTab: tab ?? state.settingsTab
    })),
  closeSettings: () => set({ settingsOpen: false }),
  openFaceLibrary: () => set({ faceLibraryOpen: true, settingsOpen: false }),
  closeFaceLibrary: () => set({ faceLibraryOpen: false }),
  setSettingsTab: (tab) => set({ settingsTab: tab }),
  setViewMode: (mode) => set({ viewMode: mode }),
  setSortKey: (key) => set({ sortKey: key }),
  toggleSelect: (id) =>
    set((state) => ({
      selected: state.selected.includes(id)
        ? state.selected.filter((item) => item !== id)
        : [...state.selected, id]
    })),
  clearSelection: () => set({ selected: [] }),
  showToast: (message) => {
    if (toastTimer) clearTimeout(toastTimer)
    set({ toast: message })
    toastTimer = setTimeout(() => set({ toast: null }), 2200)
  },
  hideToast: () => set({ toast: null }),
  openViewer: (id) => set({ viewerId: id }),
  closeViewer: () => set({ viewerId: null })
}))
