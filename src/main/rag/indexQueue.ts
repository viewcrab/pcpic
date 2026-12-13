import { BrowserWindow } from 'electron'
import { promises as fs } from 'node:fs'
import { getDb } from '../db'
import type { IndexResult, VectorProgress } from '../../shared/library'
import { encodeImage, encodeText } from './embeddings'
import {
  ensureTables,
  flushAll,
  resetTables,
  upsertCaptionVector,
  upsertImageVector
} from './vectordb'

let running = false
let currentRun: Promise<void> | null = null

interface ImageRow {
  id: string
  path: string
}

interface CaptionRow {
  id: string
  caption: string
}

function broadcast(progress: VectorProgress): void {
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send('vectors:progress', progress)
  }
}

/**
 * 把还没有写入 LanceDB 的图片向量 / 描述向量补进去。
 * 单张失败只记录失败数，标记位不置 1，下次可重试。
 */
export async function startVectorIndexPending(): Promise<IndexResult> {
  if (running) return { started: false, total: 0, error: '索引任务进行中' }

  const db = getDb()
  let imageRows: ImageRow[] = []
  let captionRows: CaptionRow[] = []
  try {
    imageRows = db
      .prepare('SELECT id, path FROM images WHERE image_indexed = 0 LIMIT 200')
      .all() as unknown as ImageRow[]
    captionRows = db
      .prepare(
        `SELECT id, caption FROM images
          WHERE text_indexed = 0 AND caption IS NOT NULL AND caption != ''
          LIMIT 200`
      )
      .all() as unknown as CaptionRow[]
  } catch (error) {
    return { started: false, total: 0, error: (error as Error).message }
  }

  const total = imageRows.length + captionRows.length
  if (total === 0) return { started: true, total: 0 }

  try {
    await ensureTables()
  } catch (error) {
    return { started: false, total, error: (error as Error).message }
  }

  running = true
  currentRun = run(db, imageRows, captionRows)
  void currentRun
  return { started: true, total }
}

/** 等待当前索引任务结束（无窗口/测试模式用） */
export async function waitForVectorIndex(): Promise<void> {
  while (currentRun) {
    const pending = currentRun
    await pending.catch(() => undefined)
    if (pending === currentRun && !running) {
      currentRun = null
    }
  }
}

/**
 * 切换向量模型/维度后重建：删除两张向量表，重置索引标记，然后全量重算。
 */
export async function rebuildAllVectors(): Promise<IndexResult> {
  if (running) return { started: false, total: 0, error: '索引任务进行中' }
  getDb().exec('UPDATE images SET image_indexed = 0, text_indexed = 0')
  await resetTables()
  return startVectorIndexPending()
}

/** 重建全部图片向量（换模型或集合损坏时用） */
export async function rebuildImageVectors(): Promise<IndexResult> {
  if (running) return { started: false, total: 0, error: '索引任务进行中' }
  getDb().exec('UPDATE images SET image_indexed = 0')
  return startVectorIndexPending()
}

async function run(
  db: ReturnType<typeof getDb>,
  imageRows: ImageRow[],
  captionRows: CaptionRow[]
): Promise<void> {
  const markImage = db.prepare('UPDATE images SET image_indexed = 1 WHERE id = ?')
  const markText = db.prepare('UPDATE images SET text_indexed = 1 WHERE id = ?')

  let ok = 0
  let failed = 0

  try {
    for (let index = 0; index < imageRows.length; index += 1) {
      const row = imageRows[index]
      try {
        const raw = await fs.readFile(row.path)
        const vector = await encodeImage(raw)
        await upsertImageVector(row.id, vector)
        markImage.run(row.id)
        ok += 1
      } catch (error) {
        failed += 1
        console.error('[rag] 图片向量失败', row.id, (error as Error).message)
      }
      broadcast({
        stage: 'image',
        processed: index + 1,
        total: imageRows.length,
        ok,
        failed
      })
    }

    for (let index = 0; index < captionRows.length; index += 1) {
      const row = captionRows[index]
      try {
        const vector = await encodeText(row.caption)
        await upsertCaptionVector(row.id, row.caption, vector)
        markText.run(row.id)
        ok += 1
      } catch (error) {
        failed += 1
        console.error('[rag] 描述向量失败', row.id, (error as Error).message)
      }
      broadcast({
        stage: 'caption',
        processed: index + 1,
        total: captionRows.length,
        ok,
        failed
      })
    }

    await flushAll().catch(() => undefined)
  } finally {
    running = false
  }
}
