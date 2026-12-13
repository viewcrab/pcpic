import { app } from 'electron'
import { join, sep } from 'node:path'
import { env, pipeline, RawImage } from '@huggingface/transformers'
import OpenAI from 'openai'
import sharp from 'sharp'
import { effectiveDevice, getSecret, getPayload } from '../settings'
import { getCatalogModel, type ModelRole } from '../../shared/models'
import { isModelDownloaded, localModelsRoot } from '../models/manager'

/**
 * 向量模型：支持「本地下载（ModelScope）」与「在线 API」两种来源。
 * - 本地：transformers.js 加载 userData/models/local/<id>，CPU 用 q8，GPU 用 fp16
 * - 在线：OpenAI 兼容 /embeddings 接口（地址与 Key 复用 AI 与模型设置）
 */

env.allowLocalModels = true
env.allowRemoteModels = false
env.localModelPath = localModelsRoot() + sep
env.cacheDir = join(app.getPath('userData'), 'models')

type AnyPipeline = (input: unknown, options?: Record<string, unknown>) => Promise<any>

const pipelineCache = new Map<string, Promise<AnyPipeline>>()

async function getLocalPipeline(
  role: ModelRole,
  id: string
): Promise<AnyPipeline> {
  const device = effectiveDevice()
  const cacheKey = `${role}:${id}:${device}`
  const cached = pipelineCache.get(cacheKey)
  if (cached) return cached

  const model = getCatalogModel(id)
  if (!isModelDownloaded(id, device)) {
    throw new Error(
      `本地模型「${model.label}」尚未下载 ${device.toUpperCase()} 版本，请到 设置 → 模型与下载 下载`
    )
  }

  const task = role === 'text' ? 'feature-extraction' : 'image-feature-extraction'
  const dtype = device === 'gpu' ? 'fp16' : 'q8'
  const attempts =
    device === 'gpu'
      ? process.platform === 'win32'
        ? ['dml', 'cuda', 'cpu']
        : ['cuda', 'dml', 'cpu']
      : ['cpu']

  const loading = (async () => {
    let lastError: unknown = null
    for (const attempt of attempts) {
      try {
        const pipe = (await pipeline(task as never, id, {
          dtype,
          device: attempt
        } as never)) as unknown as AnyPipeline
        if (device === 'gpu' && attempt === 'cpu') {
          console.warn('[rag] GPU 推理不可用，已回退 CPU')
        }
        return pipe
      } catch (error) {
        lastError = error
      }
    }
    throw lastError ?? new Error(`模型 ${model.label} 加载失败`)
  })()

  pipelineCache.set(cacheKey, loading)
  try {
    return await loading
  } catch (error) {
    pipelineCache.delete(cacheKey)
    throw error
  }
}

function normalize(vector: number[]): number[] {
  let norm = 0
  for (const value of vector) norm += value * value
  norm = Math.sqrt(norm) || 1
  return vector.map((value) => value / norm)
}

async function encodeTextOnline(text: string): Promise<number[]> {
  const settings = getPayload().settings
  const key = await getSecret('text')
  if (!key) {
    throw new Error('文本向量在线接口未配置 API Key（设置 → 模型与下载）')
  }
  const client = new OpenAI({
    apiKey: key,
    baseURL: settings.textEmbedBaseUrl,
    timeout: 30_000,
    maxRetries: 0
  })
  const response = await client.embeddings.create({
    model: settings.textEmbedOnlineModel,
    input: text
  })
  return normalize(response.data[0].embedding)
}

async function encodeImageOnline(raw: Buffer): Promise<number[]> {
  const settings = getPayload().settings
  const key = await getSecret('image')
  if (!key) {
    throw new Error('图片向量在线接口未配置 API Key（设置 → 模型与下载）')
  }

  const prepared = await sharp(raw)
    .rotate()
    .resize({ width: 512, height: 512, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toBuffer()
  const dataUrl = `data:image/jpeg;base64,${prepared.toString('base64')}`

  const client = new OpenAI({
    apiKey: key,
    baseURL: settings.imageEmbedBaseUrl,
    timeout: 30_000,
    maxRetries: 0
  })
  const response = await client.embeddings.create({
    model: settings.imageEmbedOnlineModel,
    input: [dataUrl]
  })
  return normalize(response.data[0].embedding)
}

/** 文本 → 归一化向量（查询与描述共用同一空间） */
export async function encodeText(text: string): Promise<number[]> {
  const settings = getPayload().settings
  if (settings.textEmbedSource === 'online') return encodeTextOnline(text)

  const pipe = await getLocalPipeline('text', settings.textEmbedModelId)
  const output = await pipe(text, { pooling: 'mean', normalize: true })
  return Array.from(output.data as Float32Array)
}

/** 图片 → 归一化向量（CLIP vision tower 或在线接口） */
export async function encodeImage(raw: Buffer): Promise<number[]> {
  const settings = getPayload().settings
  if (settings.imageEmbedSource === 'online') return encodeImageOnline(raw)

  const pipe = await getLocalPipeline('image', settings.imageEmbedModelId)
  const image = await RawImage.read(new Blob([new Uint8Array(raw)]))
  const output = await pipe(image)
  return normalize(Array.from(output.data as Float32Array))
}

/** 当前文本向量维度（换模型后需要重建索引） */
export function getTextDim(): number {
  const settings = getPayload().settings
  return settings.textEmbedSource === 'local'
    ? getCatalogModel(settings.textEmbedModelId).dim
    : settings.textEmbedOnlineDim
}

/** 当前图片向量维度 */
export function getImageDim(): number {
  const settings = getPayload().settings
  return settings.imageEmbedSource === 'local'
    ? getCatalogModel(settings.imageEmbedModelId).dim
    : settings.imageEmbedOnlineDim
}
