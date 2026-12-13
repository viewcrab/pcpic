import { contextBridge, ipcRenderer } from 'electron'
import type { PicVaultApi } from '../shared/api'
import type { AppSettings, ModelSecrets } from '../shared/settings'
import type {
  CaptionProgress,
  ImportProgress,
  VectorProgress
} from '../shared/library'
import type { ModelDownloadProgress } from '../shared/models'

const api: PicVaultApi = {
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node
  },
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (patch: Partial<AppSettings>, secrets?: ModelSecrets) =>
    ipcRenderer.invoke('settings:save', patch, secrets),
  resetSettings: () => ipcRenderer.invoke('settings:reset'),
  testLlm: (baseUrl, apiKey, role) =>
    ipcRenderer.invoke('llm:test', { baseUrl, apiKey, role }),

  listImages: (nav) => ipcRenderer.invoke('images:list', nav),
  getCounts: () => ipcRenderer.invoke('images:counts'),
  importImages: (mode) => ipcRenderer.invoke('images:import', mode),
  importPaths: (paths) => ipcRenderer.invoke('images:import-paths', paths),
  setFavorite: (id, favorite) => ipcRenderer.invoke('images:favorite', id, favorite),
  deleteImages: (ids, mode) => ipcRenderer.invoke('images:delete', ids, mode),
  onImportProgress: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, progress: ImportProgress) =>
      callback(progress)
    ipcRenderer.on('images:import-progress', listener)
    return () => ipcRenderer.removeListener('images:import-progress', listener)
  },

  captionPending: () => ipcRenderer.invoke('ai:caption-pending'),
  onCaptionProgress: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, progress: CaptionProgress) =>
      callback(progress)
    ipcRenderer.on('caption:progress', listener)
    return () => ipcRenderer.removeListener('caption:progress', listener)
  },

  indexVectors: () => ipcRenderer.invoke('vectors:index-pending'),
  rebuildImageVectors: () => ipcRenderer.invoke('vectors:rebuild-images'),
  vectorStats: () => ipcRenderer.invoke('vectors:stats'),
  searchText: (query) => ipcRenderer.invoke('search:text', query),
  searchSimilarImage: (id) => ipcRenderer.invoke('search:image', id),
  pickImageSearch: () => ipcRenderer.invoke('search:pick-image'),
  searchByImageData: (data) => ipcRenderer.invoke('search:image-data', data),
  onVectorProgress: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, progress: VectorProgress) =>
      callback(progress)
    ipcRenderer.on('vectors:progress', listener)
    return () => ipcRenderer.removeListener('vectors:progress', listener)
  },

  listPersons: () => ipcRenderer.invoke('persons:list'),
  enrollPerson: (input) => ipcRenderer.invoke('persons:enroll', input),
  deletePerson: (id) => ipcRenderer.invoke('persons:delete', id),

  listAlbums: () => ipcRenderer.invoke('meta:albums:list'),
  createAlbum: (name) => ipcRenderer.invoke('meta:albums:create', name),
  renameAlbum: (id, name) => ipcRenderer.invoke('meta:albums:rename', id, name),
  deleteAlbum: (id) => ipcRenderer.invoke('meta:albums:delete', id),
  assignAlbum: (ids, albumId) =>
    ipcRenderer.invoke('meta:albums:assign', ids, albumId),
  listTags: () => ipcRenderer.invoke('meta:tags:list'),
  createTag: (name, color) => ipcRenderer.invoke('meta:tags:create', name, color),
  deleteTag: (id) => ipcRenderer.invoke('meta:tags:delete', id),
  addTag: (ids, tagId) => ipcRenderer.invoke('meta:tags:add', ids, tagId),

  pickDirectory: (defaultPath) =>
    ipcRenderer.invoke('dialog:pick-directory', defaultPath),
  openPath: (target) => ipcRenderer.invoke('system:open-path', target),
  exportImages: (format, targetPath) =>
    ipcRenderer.invoke('export:images', format, targetPath),

  getGpuInfo: () => ipcRenderer.invoke('system:gpu'),
  modelsStatus: () => ipcRenderer.invoke('models:status'),
  downloadModel: (id, device) => ipcRenderer.invoke('models:download', id, device),
  onModelProgress: (callback) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      progress: ModelDownloadProgress
    ) => callback(progress)
    ipcRenderer.on('models:progress', listener)
    return () => ipcRenderer.removeListener('models:progress', listener)
  },
  rebuildVectors: () => ipcRenderer.invoke('vectors:rebuild-all')
}

contextBridge.exposeInMainWorld('api', api)
