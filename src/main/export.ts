import { app, BrowserWindow, dialog } from 'electron'
import { promises as fs } from 'node:fs'
import { dirname, join } from 'node:path'
import { getDb } from './db'
import type { ExportFormat, ExportResult } from '../shared/export'

interface ExportRow {
  id: string
  filename: string
  caption: string | null
  tags: string | null
  favorite: number
  width: number
  height: number
  size: number
  mime: string
  albumName: string | null
  createdAt: number
  importedAt: number
}

function loadRows(): ExportRow[] {
  return getDb()
    .prepare(
      `SELECT i.id, i.filename, i.caption, i.favorite, i.width, i.height,
              i.size, i.mime, i.created_at AS createdAt, i.imported_at AS importedAt,
              a.name AS albumName,
              (SELECT GROUP_CONCAT(t.name, ';')
                 FROM image_tags it JOIN tags t ON t.id = it.tag_id
                WHERE it.image_id = i.id) AS tags
         FROM images i
         LEFT JOIN albums a ON a.id = i.album_id
        ORDER BY i.imported_at ASC`
    )
    .all() as unknown as ExportRow[]
}

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value)
  return `"${text.replace(/"/g, '""')}"`
}

export function buildExportContent(format: ExportFormat): {
  content: string
  count: number
} {
  const rows = loadRows()
  const records = rows.map((row) => ({
    id: row.id,
    filename: row.filename,
    caption: row.caption ?? '',
    tags: row.tags ?? '',
    favorite: Boolean(row.favorite),
    album: row.albumName ?? '',
    width: Number(row.width),
    height: Number(row.height),
    size: Number(row.size),
    mime: row.mime,
    createdAt: new Date(Number(row.createdAt)).toISOString(),
    importedAt: new Date(Number(row.importedAt)).toISOString()
  }))

  if (format === 'json') {
    return {
      content: JSON.stringify(
        {
          version: 1,
          exportedAt: new Date().toISOString(),
          count: records.length,
          images: records
        },
        null,
        2
      ),
      count: records.length
    }
  }

  const header = [
    'ID',
    '文件名',
    '描述',
    '标签',
    '收藏',
    '相册',
    '宽度',
    '高度',
    '大小(字节)',
    '类型',
    '创建时间',
    '导入时间'
  ]
  const lines = [header.map(csvCell).join(',')]
  for (const record of records) {
    lines.push(
      [
        record.id,
        record.filename,
        record.caption,
        record.tags,
        record.favorite ? '是' : '否',
        record.album,
        record.width,
        record.height,
        record.size,
        record.mime,
        record.createdAt,
        record.importedAt
      ]
        .map(csvCell)
        .join(',')
    )
  }
  // BOM 让 Excel 正确识别中文
  return { content: '﻿' + lines.join('\r\n'), count: records.length }
}

export async function exportImages(
  format: ExportFormat,
  targetPath?: string
): Promise<ExportResult> {
  try {
    const { content, count } = buildExportContent(format)
    let filePath = targetPath

    if (!filePath) {
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
      const win = BrowserWindow.getFocusedWindow()
      const options: Electron.SaveDialogOptions = {
        title: format === 'csv' ? '导出图片清单' : '导出元数据备份',
        defaultPath: join(
          app.getPath('documents'),
          `picvault-${stamp}.${format}`
        ),
        filters:
          format === 'csv'
            ? [{ name: 'CSV 表格', extensions: ['csv'] }]
            : [{ name: 'JSON 文件', extensions: ['json'] }]
      }
      const result = win
        ? await dialog.showSaveDialog(win, options)
        : await dialog.showSaveDialog(options)
      if (result.canceled || !result.filePath) return { canceled: true }
      filePath = result.filePath
    }

    await fs.mkdir(dirname(filePath), { recursive: true }).catch(() => undefined)
    await fs.writeFile(filePath, content, 'utf8')
    return { canceled: false, path: filePath, count }
  } catch (error) {
    return { canceled: true, error: (error as Error).message }
  }
}
