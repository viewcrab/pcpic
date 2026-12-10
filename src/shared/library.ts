export type AiState = 'pending' | 'done' | 'failed' | 'skipped'
export type DeleteMode = 'remove' | 'purge'

export interface ImageItem {
  id: string
  filename: string
  mime: string
  width: number
  height: number
  size: number
  favorite: boolean
  caption: string | null
  aiState: AiState
  createdAt: number
  importedAt: number
  thumbUrl: string
  fullUrl: string
}

export interface LibraryCounts {
  all: number
  favorites: number
  recent: number
}

export interface LibraryPage {
  items: ImageItem[]
  total: number
}

export interface ImportProgress {
  total: number
  processed: number
  imported: number
  skipped: number
  failed: number
  current?: string
}

export interface ImportSummary extends ImportProgress {
  canceled: boolean
  errors: string[]
}

export interface SearchResult {
  query: string
  items: ImageItem[]
  scores: Record<string, number>
}

export interface VectorProgress {
  stage: 'image' | 'caption'
  processed: number
  total: number
  ok: number
  failed: number
}

export interface IndexResult {
  started: boolean
  total: number
  error?: string
}

export interface CaptionProgress {
  id: string
  processed: number
  total: number
  ok: number
  failed: number
  caption?: string
  error?: string
}

export const SUPPORTED_EXTENSIONS = [
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'bmp',
  'tif',
  'tiff',
  'avif'
]
