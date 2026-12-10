import { app } from 'electron'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

let db: DatabaseSync | null = null

const SCHEMA = `
CREATE TABLE IF NOT EXISTS images (
  id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  path TEXT NOT NULL,
  source_path TEXT,
  thumb_path TEXT,
  mime TEXT NOT NULL,
  width INTEGER NOT NULL DEFAULT 0,
  height INTEGER NOT NULL DEFAULT 0,
  size INTEGER NOT NULL DEFAULT 0,
  favorite INTEGER NOT NULL DEFAULT 0,
  album_id TEXT,
  caption TEXT,
  ai_state TEXT NOT NULL DEFAULT 'pending',
  caption_error TEXT,
  image_indexed INTEGER NOT NULL DEFAULT 0,
  text_indexed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  imported_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_images_imported ON images(imported_at DESC);
CREATE INDEX IF NOT EXISTS idx_images_favorite ON images(favorite);

CREATE TABLE IF NOT EXISTS albums (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  color TEXT
);

CREATE TABLE IF NOT EXISTS image_tags (
  image_id TEXT NOT NULL,
  tag_id INTEGER NOT NULL,
  PRIMARY KEY (image_id, tag_id)
);

CREATE TABLE IF NOT EXISTS persons (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  avatar_path TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS person_faces (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL,
  embedding TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_person_faces_person ON person_faces(person_id);
`

function migrate(connection: DatabaseSync): void {
  const columns = new Set(
    (
      connection.prepare('PRAGMA table_info(images)').all() as unknown as {
        name: string
      }[]
    ).map((column) => column.name)
  )
  if (!columns.has('image_indexed')) {
    connection.exec(
      'ALTER TABLE images ADD COLUMN image_indexed INTEGER NOT NULL DEFAULT 0'
    )
  }
  if (!columns.has('text_indexed')) {
    connection.exec(
      'ALTER TABLE images ADD COLUMN text_indexed INTEGER NOT NULL DEFAULT 0'
    )
  }
  if (!columns.has('source_path')) {
    connection.exec('ALTER TABLE images ADD COLUMN source_path TEXT')
  }
}

export function initDb(): DatabaseSync {
  if (db) return db
  const dir = app.getPath('userData')
  mkdirSync(dir, { recursive: true })
  db = new DatabaseSync(join(dir, 'picvault.db'))
  db.exec('PRAGMA journal_mode = WAL;')
  db.exec(SCHEMA)
  migrate(db)
  return db
}

export function getDb(): DatabaseSync {
  return db ?? initDb()
}
