export type ExportFormat = 'csv' | 'json'

export interface ExportResult {
  canceled: boolean
  path?: string
  count?: number
  error?: string
}
