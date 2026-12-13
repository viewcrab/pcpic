import { BrowserWindow } from 'electron'
import { getDb } from '../db'
import { getSecret, getPayload } from '../settings'
import type { CaptionProgress } from '../../shared/library'
import { describeImage } from './captions'
import { startVectorIndexPending } from '../rag/indexQueue'
import { appendPersonNames } from '../face/persons'

let running = false

interface Row {
  id: string
  path: string
  mime: string
}

function broadcast(progress: CaptionProgress): void {
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send('caption:progress', progress)
  }
}

/**
 * 处理所有待描述的图片（pending / failed）。
 * 描述失败不阻断入库，记录 caption_error 后可随时重试。
 */
export async function startCaptionPending(): Promise<{
  started: boolean
  total: number
}> {
  const settings = getPayload().settings
  if (settings.captionSource !== 'local' && !(await getSecret('caption'))) {
    return { started: false, total: 0 }
  }
  if (running) return { started: false, total: 0 }

  const rows = getDb()
    .prepare(
      `SELECT id, path, mime FROM images
        WHERE (caption IS NULL OR caption = '')
          AND ai_state IN ('pending', 'failed')
        ORDER BY imported_at ASC
        LIMIT 500`
    )
    .all() as unknown as Row[]

  if (rows.length === 0) return { started: true, total: 0 }

  running = true
  void run(rows)
  return { started: true, total: rows.length }
}

async function run(rows: Row[]): Promise<void> {
  const db = getDb()
  const doneStmt = db.prepare(
    "UPDATE images SET caption = ?, ai_state = 'done', caption_error = NULL WHERE id = ?"
  )
  const failStmt = db.prepare(
    "UPDATE images SET ai_state = 'failed', caption_error = ? WHERE id = ?"
  )

  let ok = 0
  let failed = 0

  try {
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index]
      try {
        let caption = await describeImage(row.path, row.mime)
        // 人脸库匹配：把已录入人物写进描述（识别失败不影响描述入库）
        if (getPayload().settings.autoFace) {
          try {
            caption = await appendPersonNames(caption, row.path)
          } catch (faceError) {
            console.warn('[face] 人物识别失败', (faceError as Error).message)
          }
        }
        doneStmt.run(caption, row.id)
        ok += 1
        broadcast({
          id: row.id,
          processed: index + 1,
          total: rows.length,
          ok,
          failed,
          caption
        })
      } catch (error) {
        const message = (error as Error).message.slice(0, 500)
        failStmt.run(message, row.id)
        failed += 1
        broadcast({
          id: row.id,
          processed: index + 1,
          total: rows.length,
          ok,
          failed,
          error: message
        })
      }
    }
  } finally {
    running = false
    if (ok > 0) void startVectorIndexPending()
  }
}
