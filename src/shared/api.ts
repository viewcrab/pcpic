import type { AppSettings, ModelSecrets, SettingsPayload } from './settings'
import type { EnrollPersonInput, PersonRecord } from './persons'
import type {
  ModelDownloadProgress,
  ModelStatus
} from './models'
import type { AlbumRecord, TagRecord } from './meta'
import type { ExportFormat, ExportResult } from './export'
import type {
  CaptionProgress,
  DeleteMode,
  ImportProgress,
  ImportSummary,
  IndexResult,
  ImageItem,
  LibraryCounts,
  LibraryPage,
  SearchResult,
  VectorProgress
} from './library'

export interface LlmTestResult {
  ok: boolean
  message: string
}

export interface PicVaultApi {
  platform: string
  versions: {
    electron: string
    chrome: string
    node: string
  }
  getSettings: () => Promise<SettingsPayload>
  saveSettings: (
    patch: Partial<AppSettings>,
    secrets?: ModelSecrets
  ) => Promise<SettingsPayload>
  resetSettings: () => Promise<SettingsPayload>
  testLlm: (
    baseUrl: string,
    apiKey: string,
    role: 'caption' | 'text' | 'image'
  ) => Promise<LlmTestResult>

  listImages: (nav: string) => Promise<LibraryPage>
  getCounts: () => Promise<LibraryCounts>
  importImages: (mode: 'files' | 'folder') => Promise<ImportSummary>
  importPaths: (paths: string[]) => Promise<ImportSummary>
  setFavorite: (id: string, favorite: boolean) => Promise<boolean>
  deleteImages: (ids: string[], mode: DeleteMode) => Promise<number>
  onImportProgress: (callback: (progress: ImportProgress) => void) => () => void

  captionPending: () => Promise<{ started: boolean; total: number }>
  onCaptionProgress: (callback: (progress: CaptionProgress) => void) => () => void

  indexVectors: () => Promise<IndexResult>
  rebuildImageVectors: () => Promise<IndexResult>
  vectorStats: () => Promise<{ textRows: number; imageRows: number; path: string }>
  searchText: (query: string) => Promise<SearchResult>
  searchSimilarImage: (id: string) => Promise<SearchResult>
  pickImageSearch: () => Promise<SearchResult | null>
  searchByImageData: (data: Uint8Array) => Promise<SearchResult>
  onVectorProgress: (callback: (progress: VectorProgress) => void) => () => void

  listPersons: () => Promise<PersonRecord[]>
  enrollPerson: (input: EnrollPersonInput) => Promise<PersonRecord>
  deletePerson: (id: string) => Promise<boolean>

  listAlbums: () => Promise<AlbumRecord[]>
  createAlbum: (name: string) => Promise<AlbumRecord>
  renameAlbum: (id: string, name: string) => Promise<AlbumRecord>
  deleteAlbum: (id: string) => Promise<boolean>
  assignAlbum: (ids: string[], albumId: string | null) => Promise<number>
  listTags: () => Promise<TagRecord[]>
  createTag: (name: string, color: string) => Promise<TagRecord>
  deleteTag: (id: number) => Promise<boolean>
  addTag: (ids: string[], tagId: number) => Promise<number>

  pickDirectory: (defaultPath?: string) => Promise<string | null>
  openPath: (target: string) => Promise<boolean>
  exportImages: (
    format: ExportFormat,
    targetPath?: string
  ) => Promise<ExportResult>

  getGpuInfo: () => Promise<{ names: string[]; nvidia: boolean; device: 'cpu' | 'gpu' }>
  modelsStatus: () => Promise<ModelStatus[]>
  downloadModel: (
    id: string,
    device: 'cpu' | 'gpu'
  ) => Promise<{ ok: boolean; error?: string }>
  onModelProgress: (
    callback: (progress: ModelDownloadProgress) => void
  ) => () => void
  rebuildVectors: () => Promise<IndexResult>
}

export type { ImageItem }
