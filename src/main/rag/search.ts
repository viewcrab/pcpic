import { promises as fs } from 'node:fs'
import { getImagesByIds, getImagePath } from '../images'
import { getPayload } from '../settings'
import type { SearchResult } from '../../shared/library'
import { encodeImage, encodeText } from './embeddings'
import {
  ensureTables,
  searchCaptionVectors,
  searchImageVectors,
  type VectorHit
} from './vectordb'

function normalize(
  hits: VectorHit[],
  min: number,
  baseline: number,
  top: number
): SearchResult['scores'] {
  const span = Math.max(1e-6, top - baseline)
  const scores: Record<string, number> = {}
  for (const hit of hits) {
    if (hit.score < min) continue
    scores[hit.imageId] = Math.min(
      1,
      Math.max(0, Math.round(((hit.score - baseline) / span) * 10000) / 10000)
    )
  }
  return scores
}

function assemble(
  query: string,
  hits: VectorHit[],
  scores: SearchResult['scores']
): SearchResult {
  const ordered = hits.filter((hit) => hit.imageId in scores)
  const items = getImagesByIds(ordered.map((hit) => hit.imageId))
  return { query, items, scores }
}

/** 文字搜图 = 检索 AI 描述（与参考实现一致） */
export async function searchByText(query: string): Promise<SearchResult> {
  const trimmed = query.trim()
  if (!trimmed) return { query: '', items: [], scores: {} }

  const settings = getPayload().settings
  await ensureTables()
  const vector = await encodeText(trimmed)
  const hits = await searchCaptionVectors(vector, 50)
  const scores = normalize(
    hits,
    settings.textMin,
    settings.textBaseline,
    settings.textTop
  )
  const result = assemble(trimmed, hits, scores)
  // 命中向量里的描述文本优先（与集合内保持一致）
  const captionById = new Map(hits.map((hit) => [hit.imageId, hit.caption]))
  result.items = result.items.map((item) => ({
    ...item,
    caption: captionById.get(item.id) ?? item.caption
  }))
  return result
}

/** 以图搜图：直接上传图片文件（不落库），用 CLIP 向量检索 */
export async function searchByImageBuffer(raw: Buffer): Promise<SearchResult> {
  const settings = getPayload().settings
  await ensureTables()
  const vector = await encodeImage(raw)
  const hits = await searchImageVectors(vector, 50)
  const scores = normalize(hits, settings.imageMin, settings.imageBaseline, 1)
  return assemble('以图搜图', hits, scores)
}

/** 以图搜图（库内已有图片） */
export async function searchByImage(imageId: string): Promise<SearchResult> {
  const settings = getPayload().settings
  const path = getImagePath(imageId)
  if (!path) return { query: imageId, items: [], scores: {} }

  await ensureTables()
  const raw = await fs.readFile(path)
  const vector = await encodeImage(raw)
  const hits = (await searchImageVectors(vector, 50)).filter(
    (hit) => hit.imageId !== imageId
  )
  const scores = normalize(
    hits,
    settings.imageMin,
    settings.imageBaseline,
    1
  )
  return assemble(imageId, hits, scores)
}
