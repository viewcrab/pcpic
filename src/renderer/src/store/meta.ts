import { create } from 'zustand'
import type { AlbumRecord, TagRecord } from '@shared/meta'
import { useUi } from './ui'
import { useLibrary } from './library'

interface MetaStore {
  albums: AlbumRecord[]
  tags: TagRecord[]
  load: () => Promise<void>
  createAlbum: (name: string) => Promise<AlbumRecord>
  renameAlbum: (id: string, name: string) => Promise<void>
  deleteAlbum: (id: string) => Promise<void>
  assignToAlbum: (ids: string[], albumId: string | null) => Promise<number>
  createTag: (name: string, color: string) => Promise<TagRecord>
  deleteTag: (id: number) => Promise<void>
  addTagToImages: (ids: string[], tagId: number) => Promise<number>
}

export const useMeta = create<MetaStore>((set, get) => ({
  albums: [],
  tags: [],

  load: async () => {
    if (!window.api?.listAlbums) return
    try {
      const [albums, tags] = await Promise.all([
        window.api.listAlbums(),
        window.api.listTags()
      ])
      set({ albums, tags })
    } catch (error) {
      console.error('[meta] load failed', error)
    }
  },

  createAlbum: async (name) => {
    const album = await window.api.createAlbum(name)
    await get().load()
    return album
  },

  renameAlbum: async (id, name) => {
    await window.api.renameAlbum(id, name)
    await get().load()
  },

  deleteAlbum: async (id) => {
    await window.api.deleteAlbum(id)
    await get().load()
    if (useUi.getState().activeNav === `album:${id}`) {
      useUi.setState({ activeNav: 'all' })
    }
  },

  assignToAlbum: async (ids, albumId) => {
    const changed = await window.api.assignAlbum(ids, albumId)
    await get().load()
    await useLibrary.getState().load()
    return changed
  },

  createTag: async (name, color) => {
    const tag = await window.api.createTag(name, color)
    await get().load()
    return tag
  },

  deleteTag: async (id) => {
    await window.api.deleteTag(id)
    await get().load()
    if (useUi.getState().activeNav === `tag:${id}`) {
      useUi.setState({ activeNav: 'all' })
    }
  },

  addTagToImages: async (ids, tagId) => {
    const changed = await window.api.addTag(ids, tagId)
    await get().load()
    await useLibrary.getState().load()
    return changed
  }
}))
