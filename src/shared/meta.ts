export interface AlbumRecord {
  id: string
  name: string
  count: number
  createdAt: number
}

export interface TagRecord {
  id: number
  name: string
  color: string
  count: number
}

export const TAG_COLORS = [
  '#4ADE80',
  '#2DD4BF',
  '#F87171',
  '#A78BFA',
  '#FBBF24',
  '#60A5FA'
]
