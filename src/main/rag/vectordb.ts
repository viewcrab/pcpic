import { app } from 'electron'
import {
  connect,
  VectorQuery,
  type Connection,
  type Table
} from '@lancedb/lancedb'
import { Schema, Field, FixedSizeList, Float32, Utf8 } from 'apache-arrow'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { getPayload } from '../settings'
import { IMAGE_DIM, TEXT_DIM } from './embeddings'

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

function assertDimensions(): void {
  if (!existsSync(metaFile())) return
  try {
    const meta = JSON.parse(readFileSync(metaFile(), 'utf8')) as DimMeta
    if (meta.textDim !== TEXT_DIM || meta.imageDim !== IMAGE_DIM) {
      throw new Error(
        `向量库维度为文本 ${meta.textDim} / 图片 ${meta.imageDim}，与当前模型（${TEXT_DIM}/${IMAGE_DIM}）不一致；请在设置中重建索引`
      )
    }
  } catch (error) {
    if (error instanceof SyntaxError) return
    throw error
  }
}

function writeDimensions(): void {
  writeFileSync(
    metaFile(),
    JSON.stringify({ textDim: TEXT_DIM, imageDim: IMAGE_DIM }, null, 2)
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
  assertDimensions()
  const db = await getConnection()
  const names = await db.tableNames()
  if (!names.includes(TEXT_TABLE)) {
    await db.createEmptyTable(TEXT_TABLE, schemaFor(TEXT_DIM, true))
  }
  if (!names.includes(IMAGE_TABLE)) {
    await db.createEmptyTable(IMAGE_TABLE, schemaFor(IMAGE_DIM, false))
  }
  writeDimensions()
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
