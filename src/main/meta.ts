import { randomUUID } from 'node:crypto'
import { getDb } from './db'
import type { AlbumRecord, TagRecord } from '../shared/meta'

const MAX_NAME = 40

function cleanName(value: string, label: string): string {
  const name = (value ?? '').trim()
  if (!name) throw new Error(`请输入${label}`)
  if (name.length > MAX_NAME) throw new Error(`${label}不能超过 ${MAX_NAME} 个字符`)
  return name
}

export function listAlbums(): AlbumRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT a.id, a.name, a.created_at AS createdAt,
              (SELECT COUNT(*) FROM images i WHERE i.album_id = a.id) AS count
         FROM albums a
        ORDER BY a.created_at ASC`
    )
    .all() as unknown as AlbumRecord[]
  return rows.map((row) => ({ ...row, count: Number(row.count) }))
}

export function createAlbum(name: string): AlbumRecord {
  const cleaned = cleanName(name, '相册名称')
  const db = getDb()
  if (db.prepare('SELECT 1 FROM albums WHERE name = ?').get(cleaned)) {
    throw new Error('同名相册已存在')
  }
  const id = randomUUID()
  const createdAt = Date.now()
  db.prepare('INSERT INTO albums (id, name, created_at) VALUES (?, ?, ?)').run(
    id,
    cleaned,
    createdAt
  )
  return { id, name: cleaned, count: 0, createdAt }
}

export function renameAlbum(id: string, name: string): AlbumRecord {
  const cleaned = cleanName(name, '相册名称')
  const db = getDb()
  const current = db
    .prepare('SELECT id, name, created_at AS createdAt FROM albums WHERE id = ?')
    .get(id) as unknown as { id: string; name: string; createdAt: number } | undefined
  if (!current) throw new Error('相册不存在')
  const duplicate = db
    .prepare('SELECT 1 FROM albums WHERE name = ? AND id != ?')
    .get(cleaned, id)
  if (duplicate) throw new Error('同名相册已存在')
  db.prepare('UPDATE albums SET name = ? WHERE id = ?').run(cleaned, id)
  const count = db
    .prepare('SELECT COUNT(*) AS count FROM images WHERE album_id = ?')
    .get(id) as unknown as { count: number }
  return {
    id,
    name: cleaned,
    count: Number(count.count ?? 0),
    createdAt: Number(current.createdAt)
  }
}

export function deleteAlbum(id: string): boolean {
  const db = getDb()
  const exists = db.prepare('SELECT 1 FROM albums WHERE id = ?').get(id)
  if (!exists) return false
  db.prepare('UPDATE images SET album_id = NULL WHERE album_id = ?').run(id)
  db.prepare('DELETE FROM albums WHERE id = ?').run(id)
  return true
}

/** 把图片移入相册；albumId 为 null 时移出相册 */
export function assignAlbum(ids: string[], albumId: string | null): number {
  const db = getDb()
  if (albumId) {
    const exists = db.prepare('SELECT 1 FROM albums WHERE id = ?').get(albumId)
    if (!exists) throw new Error('相册不存在')
  }
  const stmt = db.prepare('UPDATE images SET album_id = ? WHERE id = ?')
  let changed = 0
  for (const id of ids) {
    const result = stmt.run(albumId, id)
    changed += Number(result.changes ?? 0)
  }
  return changed
}

export function listTags(): TagRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT t.id, t.name, COALESCE(t.color, '#8A94A6') AS color,
              (SELECT COUNT(*) FROM image_tags it WHERE it.tag_id = t.id) AS count
         FROM tags t
        ORDER BY t.id ASC`
    )
    .all() as unknown as TagRecord[]
  return rows.map((row) => ({ ...row, count: Number(row.count) }))
}

export function createTag(name: string, color: string): TagRecord {
  const cleaned = cleanName(name, '标签名称')
  const db = getDb()
  if (db.prepare('SELECT 1 FROM tags WHERE name = ?').get(cleaned)) {
    throw new Error('同名标签已存在')
  }
  const result = db
    .prepare('INSERT INTO tags (name, color) VALUES (?, ?)')
    .run(cleaned, color || '#8A94A6')
  const id = Number(result.lastInsertRowid)
  return { id, name: cleaned, color: color || '#8A94A6', count: 0 }
}

export function deleteTag(id: number): boolean {
  const db = getDb()
  const exists = db.prepare('SELECT 1 FROM tags WHERE id = ?').get(id)
  if (!exists) return false
  db.prepare('DELETE FROM image_tags WHERE tag_id = ?').run(id)
  db.prepare('DELETE FROM tags WHERE id = ?').run(id)
  return true
}

export function addTag(ids: string[], tagId: number): number {
  const db = getDb()
  const exists = db.prepare('SELECT 1 FROM tags WHERE id = ?').get(tagId)
  if (!exists) throw new Error('标签不存在')
  const stmt = db.prepare(
    'INSERT OR IGNORE INTO image_tags (image_id, tag_id) VALUES (?, ?)'
  )
  let changed = 0
  for (const id of ids) {
    const result = stmt.run(id, tagId)
    changed += Number(result.changes ?? 0)
  }
  return changed
}
