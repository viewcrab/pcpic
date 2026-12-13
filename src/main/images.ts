import { app, BrowserWindow, dialog, type WebContents } from 'electron'
import { createHash } from 'node:crypto'
import { existsSync, promises as fs } from 'node:fs'
import { basename, extname, join } from 'node:path'
import sharp from 'sharp'
import { getDb } from './db'
import { getPayload } from './settings'
import type {
  AiState,
  DeleteMode,
  ImageItem,
  ImportProgress,
  ImportSummary,
  LibraryCounts,
  LibraryPage
} from '../shared/library'
import { SUPPORTED_EXTENSIONS } from '../shared/library'

const RECENT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000
const MAX_FILE_BYTES = 120 * 1024 * 1024
const PAGE_LIMIT = 500

const MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
  '.tif': 'image/tiff',
  '.tiff': 'image/tiff',
  '.avif': 'image/avif'
}

interface ImageRow {
  id: string
  filename: string
  path: string
  thumb_path: string | null
  mime: string
  width: number
  height: number
  size: number
  favorite: number
  caption: string | null
  ai_state: AiState
  created_at: number
  imported_at: number
}

export function imagesDir(): string {
  return join(app.getPath('userData'), 'images')
}

export function thumbsDir(): string {
  // 缩略图缓存目录可在设置中更改；旧缩略图仍通过数据库中的绝对路径访问
  const configured = getPayload().settings.cachePath
  return configured ? join(configured, 'thumbs') : join(app.getPath('userData'), 'thumbs')
}

export function initImages(): void {
  getDb()
  for (const dir of [imagesDir(), thumbsDir()]) {
    if (!existsSync(dir)) {
      fs.mkdir(dir, { recursive: true }).catch((error) =>
        console.error('[images] 创建目录失败', dir, error)
      )
    }
  }
}

function toItem(row: ImageRow): ImageItem {
  return {
    id: row.id,
    filename: row.filename,
    mime: row.mime,
    width: row.width,
    height: row.height,
    size: row.size,
    favorite: Boolean(row.favorite),
    caption: row.caption,
    aiState: row.ai_state,
    createdAt: row.created_at,
    importedAt: row.imported_at,
    thumbUrl: `picvault://thumb/${row.id}`,
    fullUrl: `picvault://full/${row.id}`
  }
}

export function listImages(nav: string): LibraryPage {
  const db = getDb()
  const now = Date.now()

  let where = ''
  const params: (string | number)[] = []

  if (nav === 'favorites') {
    where = 'WHERE favorite = 1'
  } else if (nav === 'recent') {
    where = 'WHERE imported_at >= ?'
    params.push(now - RECENT_WINDOW_MS)
  } else if (nav.startsWith('album:')) {
    where = 'WHERE album_id = ?'
    params.push(nav.slice('album:'.length))
  } else if (nav.startsWith('tag:')) {
    const tagId = Number(nav.slice('tag:'.length))
    where = 'WHERE id IN (SELECT image_id FROM image_tags WHERE tag_id = ?)'
    params.push(tagId)
  } else if (nav === 'persons') {
    where = 'WHERE 0 = 1'
  }

  const rows = db
    .prepare(
      `SELECT * FROM images ${where} ORDER BY imported_at DESC LIMIT ${PAGE_LIMIT}`
    )
    .all(...params) as unknown as ImageRow[]

  const totalRow = db
    .prepare(`SELECT COUNT(*) AS count FROM images ${where}`)
    .get(...params) as unknown as { count: number }

  return { items: rows.map(toItem), total: Number(totalRow?.count ?? 0) }
}

/** 按给定顺序返回图片（用于搜索结果排序） */
export function getImagesByIds(ids: string[]): ImageItem[] {
  if (ids.length === 0) return []
  const placeholders = ids.map(() => '?').join(',')
  const rows = getDb()
    .prepare(`SELECT * FROM images WHERE id IN (${placeholders})`)
    .all(...ids) as unknown as ImageRow[]
  const byId = new Map(rows.map((row) => [row.id, toItem(row)]))
  return ids
    .map((id) => byId.get(id))
    .filter((item): item is ImageItem => Boolean(item))
}

export function getImagePath(id: string): string | null {
  const row = getDb()
    .prepare('SELECT path FROM images WHERE id = ?')
    .get(id) as unknown as { path: string } | undefined
  return row?.path ?? null
}

export function getCounts(): LibraryCounts {
  const db = getDb()
  const base = db
    .prepare(
      `SELECT COUNT(*) AS all_count, SUM(favorite = 1) AS fav_count FROM images`
    )
    .get() as unknown as { all_count: number; fav_count: number | null }
  const recent = db
    .prepare('SELECT COUNT(*) AS count FROM images WHERE imported_at >= ?')
    .get(Date.now() - RECENT_WINDOW_MS) as unknown as { count: number }

  return {
    all: Number(base?.all_count ?? 0),
    favorites: Number(base?.fav_count ?? 0),
    recent: Number(recent?.count ?? 0)
  }
}

export function getImageFile(
  id: string,
  kind: 'thumb' | 'full'
): { path: string; mime: string } | null {
  if (!/^[a-f0-9]{64}$/.test(id)) return null
  const row = getDb()
    .prepare('SELECT path, thumb_path, mime FROM images WHERE id = ?')
    .get(id) as unknown as
    | { path: string; thumb_path: string | null; mime: string }
    | undefined
  if (!row) return null
  const filePath = kind === 'thumb' ? row.thumb_path ?? row.path : row.path
  if (!filePath || !existsSync(filePath)) return null
  return { path: filePath, mime: row.mime }
}

export function setFavorite(id: string, favorite: boolean): boolean {
  const result = getDb()
    .prepare('UPDATE images SET favorite = ? WHERE id = ?')
    .run(favorite ? 1 : 0, id)
  return Number(result.changes) > 0
}

export async function deleteImage(
  id: string,
  mode: DeleteMode
): Promise<boolean> {
  const db = getDb()
  const row = db
    .prepare('SELECT path, source_path, thumb_path FROM images WHERE id = ?')
    .get(id) as unknown as
    | { path: string; source_path: string | null; thumb_path: string | null }
    | undefined
  if (!row) return false

  // remove：只移出库（保留原图文件）；purge：连库内原图和导入源文件一起删除
  const files: (string | null)[] = [row.thumb_path]
  if (mode === 'purge') {
    files.push(row.path)
    if (row.source_path && row.source_path !== row.path) {
      files.push(row.source_path)
    }
  }

  for (const file of files) {
    if (file) await fs.unlink(file).catch(() => undefined)
  }
  db.prepare('DELETE FROM images WHERE id = ?').run(id)
  return true
}

async function collectFiles(target: string, out: string[]): Promise<void> {
  const info = await fs.stat(target).catch(() => null)
  if (!info) return
  if (info.isDirectory()) {
    const entries = await fs.readdir(target).catch(() => [] as string[])
    for (const entry of entries) await collectFiles(join(target, entry), out)
    return
  }
  const ext = extname(target).toLowerCase()
  if (MIME[ext]) out.push(target)
}

export async function importPaths(
  paths: string[],
  onProgress: (progress: ImportProgress) => void
): Promise<ImportSummary> {
  const db = getDb()
  const settings = getPayload().settings
  const thumbWidth =
    settings.thumbQuality === 'low' ? 320 : settings.thumbQuality === 'mid' ? 512 : 768

  const libraryRoot = settings.importDir?.trim() || imagesDir()
  await fs.mkdir(libraryRoot, { recursive: true }).catch(() => undefined)

  const candidates: string[] = []
  for (const target of paths) await collectFiles(target, candidates)

  const summary: ImportSummary = {
    canceled: false,
    total: candidates.length,
    processed: 0,
    imported: 0,
    skipped: 0,
    failed: 0,
    errors: []
  }
  onProgress({ ...summary })

  const insert = db.prepare(
    `INSERT OR IGNORE INTO images
      (id, filename, path, source_path, thumb_path, mime, width, height, size,
       favorite, album_id, caption, ai_state, created_at, imported_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, NULL, 'pending', ?, ?)`
  )
  const existsStmt = db.prepare('SELECT 1 FROM images WHERE id = ?')
  const seen = new Set<string>()

  for (const file of candidates) {
    const name = basename(file)
    try {
      const info = await fs.stat(file)
      if (info.size > MAX_FILE_BYTES) {
        throw new Error(`文件超过 ${MAX_FILE_BYTES / 1024 / 1024} MB`)
      }
      const buffer = await fs.readFile(file)
      const id = createHash('sha256').update(buffer).digest('hex')

      if (seen.has(id) || existsStmt.get(id)) {
        summary.skipped += 1
      } else {
        seen.add(id)
        const ext = extname(file).toLowerCase()
        const metadata = await sharp(buffer).metadata()
        const width = metadata.width ?? 0
        const height = metadata.height ?? 0
        const originalPath = join(libraryRoot, `${id}${ext}`)
        const thumbPath = join(thumbsDir(), `${id}.webp`)

        if (!existsSync(originalPath)) await fs.writeFile(originalPath, buffer)
        await sharp(buffer)
          .rotate()
          .resize({ width: thumbWidth, withoutEnlargement: true })
          .webp({ quality: 80 })
          .toFile(thumbPath)

        insert.run(
          id,
          name,
          originalPath,
          file,
          thumbPath,
          MIME[ext] ?? 'application/octet-stream',
          width,
          height,
          info.size,
          Math.round(info.mtimeMs),
          Date.now()
        )
        summary.imported += 1
      }
    } catch (error) {
      summary.failed += 1
      if (summary.errors.length < 20) {
        summary.errors.push(`${name}: ${(error as Error).message}`)
      }
    }

    summary.processed += 1
    onProgress({ ...summary, current: name })
  }

  return summary
}

export async function importViaDialog(
  mode: 'files' | 'folder',
  sender: WebContents
): Promise<ImportSummary> {
  const win = BrowserWindow.fromWebContents(sender)
  const settings = getPayload().settings
  const options: Electron.OpenDialogOptions = {
    title: mode === 'folder' ? '选择要导入的文件夹' : '选择要导入的图片',
    defaultPath: settings.importDir || app.getPath('pictures'),
    properties:
      mode === 'folder' ? ['openDirectory'] : ['openFile', 'multiSelections'],
    filters: [{ name: '图片', extensions: SUPPORTED_EXTENSIONS }]
  }
  const result = win
    ? await dialog.showOpenDialog(win, options)
    : await dialog.showOpenDialog(options)

  if (result.canceled || result.filePaths.length === 0) {
    return {
      canceled: true,
      total: 0,
      processed: 0,
      imported: 0,
      skipped: 0,
      failed: 0,
      errors: []
    }
  }

  const broadcast = (progress: ImportProgress) => {
    for (const window of BrowserWindow.getAllWindows()) {
      window.webContents.send('images:import-progress', progress)
    }
  }

  return importPaths(result.filePaths, broadcast)
}
