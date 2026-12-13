import { app } from 'electron'
import {
  connect,
  VectorQuery,
  type Connection,
  type Table
} from '@lancedb/lancedb'
import { Schema, Field, FixedSizeList, Float32, Utf8 } from 'apache-arrow'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync
} from 'node:fs'
import { join } from 'node:path'
import { getPayload } from '../settings'
import { getImageDim, getTextDim } from './embeddings'

/**
 * LanceDB 嵌入式向量库（无需服务/Docker）。
 * - image_captions：描述文本向量（384 维，文字搜图 = 搜描述）
 * - image_vectors：CLIP 图片向量（512 维，以图搜图）
 * 余弦相似度 = 1 - _distance。
 */

export const TEXT_TABLE = 'image_captions'
export const IMAGE_TABLE = 'image_vectors'

let conn: Connection | null = null
let connPath = ''

export function vectorDbPath(): string {
  const configured = getPayload().settings.vectorDbPath
  return configured || join(app.getPath('userData'), 'lancedb')
}

async function getConnection(): Promise<Connection> {
  const path = vectorDbPath()
  if (conn && connPath === path) return conn
  mkdirSync(path, { recursive: true })
  conn = await connect(path)
  connPath = path
  return conn
}

interface DimMeta {
  textDim: number
  imageDim: number
}

function metaFile(): string {
  return join(vectorDbPath(), 'picvault-dims.json')
}

function assertDimensions(textDim: number, imageDim: number): void {
  if (!existsSync(metaFile())) return
  try {
    const meta = JSON.parse(readFileSync(metaFile(), 'utf8')) as DimMeta
    if (meta.textDim !== textDim || meta.imageDim !== imageDim) {
      throw new Error(
        `向量库维度为文本 ${meta.textDim} / 图片 ${meta.imageDim}，与当前模型（${textDim}/${imageDim}）不一致；请在 设置 → 模型与下载 中重建向量索引`
      )
    }
  } catch (error) {
    if (error instanceof SyntaxError) return
    throw error
  }
}

function writeDimensions(textDim: number, imageDim: number): void {
  writeFileSync(
    metaFile(),
    JSON.stringify({ textDim, imageDim }, null, 2)
  )
}

function schemaFor(dim: number, withCaption: boolean): Schema {
  const fields: any[] = [new Field('image_id', new Utf8(), false)]
  if (withCaption) fields.push(new Field('caption', new Utf8(), true))
  fields.push(
    new Field('vector', new FixedSizeList(dim, new Field('item', new Float32())))
  )
  return new Schema(fields)
}

export async function ensureTables(): Promise<void> {
  const textDim = getTextDim()
  const imageDim = getImageDim()
  assertDimensions(textDim, imageDim)

  const db = await getConnection()
  const names = await db.tableNames()
  if (!names.includes(TEXT_TABLE)) {
    await db.createEmptyTable(TEXT_TABLE, schemaFor(textDim, true))
  }
  if (!names.includes(IMAGE_TABLE)) {
    await db.createEmptyTable(IMAGE_TABLE, schemaFor(imageDim, false))
  }
  writeDimensions(textDim, imageDim)
}

/** 删除两张向量表（切换模型/维度后重建用） */
export async function resetTables(): Promise<void> {
  const db = await getConnection()
  const names = await db.tableNames()
  for (const name of [TEXT_TABLE, IMAGE_TABLE]) {
    if (names.includes(name)) await db.dropTable(name)
  }
  try {
    unlinkSync(metaFile())
  } catch {
    /* ignore */
  }
}

async function openTable(name: string): Promise<Table> {
  const db = await getConnection()
  return db.openTable(name)
}

export interface VectorHit {
  imageId: string
  score: number
  caption?: string
}

async function removeRow(name: string, imageId: string): Promise<void> {
  const table = await openTable(name)
  try {
    await table.delete(`image_id = '${imageId}'`)
  } catch {
    // 表为空时 delete 可能没有匹配，忽略
  }
}

export async function upsertCaptionVector(
  imageId: string,
  caption: string,
  vector: number[]
): Promise<void> {
  await ensureTables()
  await removeRow(TEXT_TABLE, imageId)
  const table = await openTable(TEXT_TABLE)
  await table.add([{ image_id: imageId, caption, vector }])
}

export async function upsertImageVector(
  imageId: string,
  vector: number[]
): Promise<void> {
  await ensureTables()
  await removeRow(IMAGE_TABLE, imageId)
  const table = await openTable(IMAGE_TABLE)
  await table.add([{ image_id: imageId, vector }])
}

export async function deleteVectors(imageId: string): Promise<void> {
  await ensureTables()
  await removeRow(TEXT_TABLE, imageId)
  await removeRow(IMAGE_TABLE, imageId)
}

/** LanceDB 每次 add 即提交，保留该接口以便与索引流程衔接 */
export async function flushAll(): Promise<void> {
  /* no-op */
}

function toHits(rows: Record<string, unknown>[]): VectorHit[] {
  const hits: VectorHit[] = []
  for (const row of rows) {
    const imageId = String(row.image_id ?? '')
    if (!/^[a-f0-9]{64}$/.test(imageId)) continue
    const distance = Number(row._distance ?? 1)
    hits.push({
      imageId,
      score: 1 - distance,
      caption: typeof row.caption === 'string' ? row.caption : undefined
    })
  }
  return hits
}

export async function searchCaptionVectors(
  vector: number[],
  limit: number
): Promise<VectorHit[]> {
  await ensureTables()
  const table = await openTable(TEXT_TABLE)
  const query = table.search(vector) as VectorQuery
  const rows = (await query
    .distanceType('cosine')
    .limit(limit)
    .toArray()) as unknown as Record<string, unknown>[]
  return toHits(rows)
}

export async function searchImageVectors(
  vector: number[],
  limit: number
): Promise<VectorHit[]> {
  await ensureTables()
  const table = await openTable(IMAGE_TABLE)
  const query = table.search(vector) as VectorQuery
  const rows = (await query
    .distanceType('cosine')
    .limit(limit)
    .toArray()) as unknown as Record<string, unknown>[]
  return toHits(rows)
}

export async function vectorDbStats(): Promise<{
  textRows: number
  imageRows: number
  path: string
}> {
  await ensureTables()
  const [textRows, imageRows] = await Promise.all([
    (await openTable(TEXT_TABLE)).countRows(),
    (await openTable(IMAGE_TABLE)).countRows()
  ])
  return { textRows, imageRows, path: vectorDbPath() }
}
