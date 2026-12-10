import { app } from 'electron'
import { join } from 'node:path'
import { env, pipeline, RawImage } from '@huggingface/transformers'

/**
 * 向量模型（对应 ai-agent/app/services/rag/embeddings.py）
 * - 文本：paraphrase-multilingual-MiniLM-L12-v2（384 维，与参考实现一致）
 * - 图片：CLIP ViT-B/32（512 维，以图搜图）
 * 模型通过 hf-mirror 下载到 userData/models，之后可完全离线。
 */

export const TEXT_MODEL = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2'
export const IMAGE_MODEL = 'Xenova/clip-vit-base-patch32'
export const TEXT_DIM = 384
export const IMAGE_DIM = 512

env.remoteHost = process.env['RAG_HF_ENDPOINT'] || 'https://hf-mirror.com'
env.cacheDir = join(app.getPath('userData'), 'models')
env.allowLocalModels = true
env.allowRemoteModels = true

type AnyPipeline = (input: unknown, options?: Record<string, unknown>) => Promise<any>

let textPipeline: Promise<AnyPipeline> | null = null
let imagePipeline: Promise<AnyPipeline> | null = null

function loadTextPipeline(): Promise<AnyPipeline> {
  if (!textPipeline) {
    console.info('[rag] 正在加载文本向量模型', TEXT_MODEL)
    textPipeline = pipeline('feature-extraction', TEXT_MODEL, {
      dtype: 'q8'
    } as never) as unknown as Promise<AnyPipeline>
  }
  return textPipeline
}

function loadImagePipeline(): Promise<AnyPipeline> {
  if (!imagePipeline) {
    console.info('[rag] 正在加载图片向量模型', IMAGE_MODEL)
    imagePipeline = pipeline('image-feature-extraction', IMAGE_MODEL, {
      dtype: 'q8'
    } as never) as unknown as Promise<AnyPipeline>
  }
  return imagePipeline
}

function toVector(output: { data: Float32Array | number[] }): number[] {
  return Array.from(output.data)
}

/** 文本 → 归一化向量（查询与描述共用同一空间） */
export async function encodeText(text: string): Promise<number[]> {
  const pipe = await loadTextPipeline()
  const output = await pipe(text, { pooling: 'mean', normalize: true })
  return toVector(output)
}

/** 图片 → 归一化向量（CLIP vision tower） */
export async function encodeImage(raw: Buffer): Promise<number[]> {
  const pipe = await loadImagePipeline()
  const image = await RawImage.read(new Blob([new Uint8Array(raw)]))
  const output = await pipe(image)
  const vector = toVector(output)
  let norm = 0
  for (const value of vector) norm += value * value
  norm = Math.sqrt(norm) || 1
  return vector.map((value) => value / norm)
}
