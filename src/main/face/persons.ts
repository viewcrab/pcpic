import { app } from 'electron'
import { randomUUID } from 'node:crypto'
import { existsSync, promises as fs } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { getDb } from '../db'
import { getPayload } from '../settings'
import type { EnrollPersonInput, PersonRecord } from '../../shared/persons'
import { detectFaces, euclideanDistance, type DetectedFace } from './engine'

const MAX_DESCRIPTION = 300
const MAX_NAME = 30
const MAX_IMAGE_BYTES = 25 * 1024 * 1024

interface PersonRow {
  id: string
  name: string
  description: string | null
  avatar_path: string | null
  created_at: number
  face_count: number
}

function personsDir(): string {
  const dir = join(app.getPath('userData'), 'persons')
  if (!existsSync(dir)) fs.mkdir(dir, { recursive: true }).catch(() => undefined)
  return dir
}

function toRecord(row: PersonRow): PersonRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? '',
    avatarUrl: `picvault://person/${row.id}`,
    faceCount: Number(row.face_count ?? 0),
    createdAt: row.created_at
  }
}

export function listPersons(): PersonRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT p.*, (SELECT COUNT(*) FROM person_faces f WHERE f.person_id = p.id) AS face_count
         FROM persons p
        ORDER BY p.created_at DESC`
    )
    .all() as unknown as PersonRow[]
  return rows.map(toRecord)
}

export function getPersonAvatarPath(id: string): string | null {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const row = getDb()
    .prepare('SELECT avatar_path FROM persons WHERE id = ?')
    .get(id) as unknown as { avatar_path: string | null } | undefined
  return row?.avatar_path ?? null
}

async function makeAvatar(raw: Buffer, face: DetectedFace): Promise<Buffer | null> {
  try {
    const metadata = await sharp(raw).metadata()
    const width = metadata.width ?? 0
    const height = metadata.height ?? 0
    const pad = 0.35
    const left = Math.max(0, Math.floor(face.box.x - face.box.width * pad))
    const top = Math.max(0, Math.floor(face.box.y - face.box.height * pad))
    const cropWidth = Math.min(
      width - left,
      Math.ceil(face.box.width * (1 + pad * 2))
    )
    const cropHeight = Math.min(
      height - top,
      Math.ceil(face.box.height * (1 + pad * 2))
    )
    if (cropWidth < 16 || cropHeight < 16) return null
    return await sharp(raw)
      .extract({ left, top, width: cropWidth, height: cropHeight })
      .resize(256, 256, { fit: 'cover' })
      .jpeg({ quality: 85 })
      .toBuffer()
  } catch {
    return null
  }
}

export async function enrollPerson(input: EnrollPersonInput): Promise<PersonRecord> {
  const name = (input.name ?? '').trim()
  if (!name) throw new Error('请填写姓名')
  if (name.length > MAX_NAME) throw new Error(`姓名不能超过 ${MAX_NAME} 个字符`)

  const description = (input.description ?? '').trim().slice(0, MAX_DESCRIPTION)
  const raw = Buffer.from(input.image)
  if (raw.length === 0) throw new Error('请选择一张人脸照片')
  if (raw.length > MAX_IMAGE_BYTES) {
    throw new Error('图片过大，请选择 25MB 以内的照片')
  }

  const faces = await detectFaces(raw)
  if (faces.length === 0) {
    throw new Error('没有检测到人脸，请换一张清晰的正脸照片')
  }
  // 多张脸时取面积最大的一张
  const face = [...faces].sort(
    (a, b) => b.box.width * b.box.height - a.box.width * a.box.height
  )[0]

  const db = getDb()
  const id = randomUUID()
  const faceId = randomUUID()
  const now = Date.now()

  const avatar = await makeAvatar(raw, face)
  let avatarPath: string | null = null
  if (avatar) {
    avatarPath = join(personsDir(), `${id}.jpg`)
    await fs.writeFile(avatarPath, avatar)
  }

  db.prepare(
    `INSERT INTO persons (id, name, description, avatar_path, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(id, name, description, avatarPath, now)
  db.prepare(
    `INSERT INTO person_faces (id, person_id, embedding, created_at)
     VALUES (?, ?, ?, ?)`
  ).run(faceId, id, JSON.stringify(face.descriptor), now)

  return {
    id,
    name,
    description,
    avatarUrl: `picvault://person/${id}`,
    faceCount: 1,
    createdAt: now
  }
}

export async function deletePerson(id: string): Promise<boolean> {
  const db = getDb()
  const row = db
    .prepare('SELECT avatar_path FROM persons WHERE id = ?')
    .get(id) as unknown as { avatar_path: string | null } | undefined
  if (!row) return false

  db.prepare('DELETE FROM person_faces WHERE person_id = ?').run(id)
  db.prepare('DELETE FROM persons WHERE id = ?').run(id)
  if (row.avatar_path) {
    await fs.unlink(row.avatar_path).catch(() => undefined)
  }
  return true
}

interface KnownFace {
  personId: string
  name: string
  embedding: number[]
}

function loadKnownFaces(): KnownFace[] {
  const rows = getDb()
    .prepare(
      `SELECT f.person_id AS personId, f.embedding, p.name AS name
         FROM person_faces f
         JOIN persons p ON p.id = f.person_id`
    )
    .all() as unknown as { personId: string; embedding: string; name: string }[]

  const faces: KnownFace[] = []
  for (const row of rows) {
    try {
      const embedding = JSON.parse(row.embedding) as number[]
      if (Array.isArray(embedding) && embedding.length > 0) {
        faces.push({ personId: row.personId, name: row.name, embedding })
      }
    } catch {
      /* 跳过损坏数据 */
    }
  }
  return faces
}

/** 给描述追加「画面中有：某某」，人脸库为空或未匹配时原样返回 */
export async function appendPersonNames(
  caption: string,
  imagePath: string
): Promise<string> {
  const known = loadKnownFaces()
  if (known.length === 0) return caption

  const buffer = await fs.readFile(imagePath)
  const faces = await detectFaces(buffer)
  if (faces.length === 0) return caption

  const threshold = getPayload().settings.faceSimThresh || 0.6
  const names = new Set<string>()

  for (const face of faces) {
    let best: { name: string; distance: number } | null = null
    for (const candidate of known) {
      const distance = euclideanDistance(face.descriptor, candidate.embedding)
      if (distance <= threshold && (!best || distance < best.distance)) {
        best = { name: candidate.name, distance }
      }
    }
    if (best) names.add(best.name)
  }

  if (names.size === 0) return caption
  const suffix = `画面中有：${[...names].join('、')}。`
  return caption.includes(suffix) ? caption : `${caption} ${suffix}`
}
