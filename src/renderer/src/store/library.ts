import { create } from 'zustand'
import type {
  CaptionProgress,
  DeleteMode,
  ImageItem,
  ImportProgress,
  LibraryCounts
} from '@shared/library'
import { useUi, type SortKey } from './ui'

function sortItems(
  items: ImageItem[],
  key: SortKey,
  scores: Record<string, number>
): ImageItem[] {
  const list = [...items]
  if (key === 'name') {
    list.sort((a, b) => a.filename.localeCompare(b.filename, 'zh-Hans-CN'))
  } else if (key === 'size') {
    list.sort((a, b) => b.size - a.size)
  } else if (key === 'similar' && Object.keys(scores).length > 0) {
    list.sort((a, b) => (scores[b.id] ?? -1) - (scores[a.id] ?? -1))
  } else {
    list.sort((a, b) => b.importedAt - a.importedAt)
  }
  return list
}

interface LibraryStore {
  items: ImageItem[]
  total: number
  counts: LibraryCounts
  loading: boolean
  importing: ImportProgress | null
  searchQuery: string | null
  searchScores: Record<string, number>
  searching: boolean
  load: (nav?: string) => Promise<void>
  resort: (key: SortKey) => void
  refreshCounts: () => Promise<void>
  importImages: (mode: 'files' | 'folder') => Promise<void>
  setProgress: (progress: ImportProgress | null) => void
  applyCaption: (progress: CaptionProgress) => void
  toggleFavorite: (id: string) => Promise<void>
  searchText: (query: string) => Promise<void>
  searchSimilar: (id: string) => Promise<void>
  searchByImageFile: (file: File) => Promise<void>
  pickAndSearchImage: () => Promise<void>
  clearSearch: () => Promise<void>
  deleteSelected: (mode: DeleteMode) => Promise<void>
}

const EMPTY_COUNTS: LibraryCounts = { all: 0, favorites: 0, recent: 0 }

export const useLibrary = create<LibraryStore>((set, get) => ({
  items: [],
  total: 0,
  counts: EMPTY_COUNTS,
  loading: false,
  importing: null,
  searchQuery: null,
  searchScores: {},
  searching: false,

  load: async (nav) => {
    if (!window.api?.listImages) return
    const activeNav = nav ?? useUi.getState().activeNav
    set({
      loading: true,
      searchQuery: null,
      searchScores: {},
      searching: false
    })
    try {
      const page = await window.api.listImages(activeNav)
      set({
        items: sortItems(page.items, useUi.getState().sortKey, {}),
        total: page.total
      })
    } catch (error) {
      console.error('[library] load failed', error)
      set({ items: [], total: 0 })
    } finally {
      set({ loading: false })
    }
    await get().refreshCounts()
  },

  resort: (key) =>
    set((state) => ({
      items: sortItems(state.items, key, state.searchScores)
    })),

  refreshCounts: async () => {
    if (!window.api?.getCounts) return
    try {
      const counts = await window.api.getCounts()
      set({ counts })
    } catch (error) {
      console.error('[library] counts failed', error)
    }
  },

  importImages: async (mode) => {
    if (!window.api?.importImages) return
    set({ importing: { total: 0, processed: 0, imported: 0, skipped: 0, failed: 0 } })
    try {
      const summary = await window.api.importImages(mode)
      set({ importing: null })
      if (summary.canceled) return

      await get().load()
      const toast = useUi.getState().showToast
      if (summary.imported > 0) {
        const skipped = summary.skipped ? `，跳过 ${summary.skipped} 张重复` : ''
        const failed = summary.failed ? `，失败 ${summary.failed} 张` : ''
        toast(`已导入 ${summary.imported} 张${skipped}${failed}`)
      } else if (summary.skipped > 0) {
        toast(`没有新图片，跳过 ${summary.skipped} 张重复`)
      } else if (summary.failed > 0) {
        toast(`导入失败：${summary.errors[0] ?? '未知错误'}`)
      } else {
        toast('没有找到可导入的图片')
      }
    } catch (error) {
      set({ importing: null })
      useUi.getState().showToast(`导入失败：${(error as Error).message}`)
    }
  },

  setProgress: (progress) => set({ importing: progress }),

  applyCaption: (progress) =>
    set((state) => ({
      items: state.items.map((item) =>
        item.id === progress.id
          ? {
              ...item,
              caption: progress.caption ?? item.caption,
              aiState: progress.caption ? 'done' : 'failed'
            }
          : item
      )
    })),

  toggleFavorite: async (id) => {
    const item = get().items.find((entry) => entry.id === id)
    if (!item) return
    const next = !item.favorite
    await window.api.setFavorite(id, next)
    set((state) => ({
      items: state.items.map((entry) =>
        entry.id === id ? { ...entry, favorite: next } : entry
      )
    }))
    await get().refreshCounts()
  },

  searchText: async (query) => {
    const trimmed = query.trim()
    if (!trimmed) {
      await get().clearSearch()
      return
    }
    set({ searching: true })
    try {
      const result = await window.api.searchText(trimmed)
      set({
        items: result.items,
        total: result.items.length,
        searchQuery: trimmed,
        searchScores: result.scores
      })
      useUi.setState({ selected: [], sortKey: 'similar' })
      if (result.items.length === 0) useUi.getState().showToast('没有找到相关的图片')
    } catch (error) {
      useUi
        .getState()
        .showToast(`搜索失败：${(error as Error).message}（向量库是否已就绪？）`)
    } finally {
      set({ searching: false })
    }
  },

  searchSimilar: async (id) => {
    set({ searching: true })
    try {
      const result = await window.api.searchSimilarImage(id)
      set({
        items: result.items,
        total: result.items.length,
        searchQuery: '以图搜图',
        searchScores: result.scores
      })
      useUi.setState({ selected: [], sortKey: 'similar' })
      if (result.items.length === 0) useUi.getState().showToast('没有找到相似的图片')
    } catch (error) {
      useUi
        .getState()
        .showToast(`搜索失败：${(error as Error).message}（向量库是否已就绪？）`)
    } finally {
      set({ searching: false })
    }
  },

  searchByImageFile: async (file) => {
    const looksLikeImage =
      file.type.startsWith('image/') ||
      /\.(jpe?g|png|webp|gif|bmp|tiff?|avif)$/i.test(file.name)
    if (!looksLikeImage) {
      useUi.getState().showToast('请拖入图片文件')
      return
    }
    set({ searching: true })
    try {
      const data = new Uint8Array(await file.arrayBuffer())
      const result = await window.api.searchByImageData(data)
      set({
        items: result.items,
        total: result.items.length,
        searchQuery: '以图搜图',
        searchScores: result.scores,
        searching: false
      })
      useUi.setState({ selected: [], sortKey: 'similar' })
      if (result.items.length === 0) {
        useUi.getState().showToast('没有找到相似的图片')
      }
    } catch (error) {
      set({ searching: false })
      useUi
        .getState()
        .showToast(`图片搜索失败：${(error as Error).message}`)
    }
  },

  pickAndSearchImage: async () => {
    set({ searching: true })
    try {
      const result = await window.api.pickImageSearch()
      if (!result) {
        set({ searching: false })
        return
      }
      set({
        items: result.items,
        total: result.items.length,
        searchQuery: '以图搜图',
        searchScores: result.scores,
        searching: false
      })
      useUi.setState({ selected: [], sortKey: 'similar' })
      if (result.items.length === 0) {
        useUi.getState().showToast('没有找到相似的图片')
      }
    } catch (error) {
      set({ searching: false })
      useUi
        .getState()
        .showToast(`图片搜索失败：${(error as Error).message}`)
    }
  },

  clearSearch: async () => {
    set({ searchQuery: null, searchScores: {}, searching: false })
    useUi.setState({ sortKey: 'date' })
    await get().load()
  },

  deleteSelected: async (mode) => {
    const ids = [...useUi.getState().selected]
    if (ids.length === 0) return
    const deleted = await window.api.deleteImages(ids, mode)
    useUi.setState({ selected: [] })
    await get().load()
    useUi
      .getState()
      .showToast(
        mode === 'purge'
          ? `已彻底删除 ${deleted} 张图片（含源文件）`
          : `已将 ${deleted} 张图片移出库（文件保留）`
      )
  }
}))
