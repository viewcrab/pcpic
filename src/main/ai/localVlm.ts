import { promises as fs } from 'node:fs'
import sharp from 'sharp'
import {
  AutoModelForVision2Seq,
  AutoProcessor,
  RawImage
} from '@huggingface/transformers'
import { effectiveDevice, getPayload } from '../settings'
import { getCatalogModel } from '../../shared/models'
import { isModelDownloaded, localModelDir } from '../models/manager'

/**
 * 本地视觉语言模型（SmolVLM / Qwen2-VL 等）。
 * 使用 transformers.js + ONNX，按设备选择 fp16（GPU）或 q8/q4（CPU）。
 */

interface LoadedVlm {
  key: string
  processor: any
  model: any
}

let cache: LoadedVlm | null = null

async function loadVlm(): Promise<LoadedVlm> {
  const settings = getPayload().settings
  const modelInfo = getCatalogModel(settings.captionLocalModelId)
  const device = effectiveDevice()
  const key = `${modelInfo.id}:${device}`
  if (cache?.key === key) return cache

  if (!isModelDownloaded(modelInfo.id, device)) {
    throw new Error(
      `本地视觉模型「${modelInfo.label}」尚未下载 ${device.toUpperCase()} 版本，请到 设置 → 模型与下载 下载`
    )
  }

  if (cache) {
    try {
      await cache.model.dispose?.()
    } catch {
      /* ignore */
    }
    cache = null
  }

  const dir = localModelDir(modelInfo.id)
  const processor: any = await AutoProcessor.from_pretrained(dir, {
    local_files_only: true
  } as never)

  const dtype = device === 'gpu' ? 'fp16' : modelInfo.cpuDtype
  const attempts =
    device === 'gpu'
      ? process.platform === 'win32'
        ? ['dml', 'cuda', 'cpu']
        : ['cuda', 'dml', 'cpu']
      : ['cpu']

  let model: any = null
  let lastError: unknown = null
  for (const attempt of attempts) {
    try {
      model = await AutoModelForVision2Seq.from_pretrained(dir, {
        dtype,
        device: attempt,
        local_files_only: true
      } as never)
      if (device === 'gpu' && attempt === 'cpu') {
        console.warn('[vlm] GPU 推理不可用，已回退 CPU')
      }
      break
    } catch (error) {
      lastError = error
    }
  }
  if (!model) throw lastError ?? new Error('视觉模型加载失败')

  cache = { key, processor, model }
  return cache
}

export async function describeImageLocal(
  imagePath: string,
  prompt: string
): Promise<string> {
  const { processor, model } = await loadVlm()

  const raw = await fs.readFile(imagePath)
  const prepared = await sharp(raw)
    .rotate()
    .resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toBuffer()

  const image = await RawImage.read(new Blob([new Uint8Array(prepared)]))
  const messages = [
    {
      role: 'user',
      content: [{ type: 'image' }, { type: 'text', text: prompt }]
    }
  ]

  const text: string = processor.apply_chat_template(messages, {
    add_generation_prompt: true
  })
  const inputs: any = await processor(text, image)
  const outputs: any = await model.generate({
    ...inputs,
    max_new_tokens: 128,
    do_sample: false
  })

  const decoded: string[] = processor.batch_decode(
    outputs.slice(null, [inputs.input_ids.dims[1], null]),
    { skip_special_tokens: true }
  )
  const caption = String(decoded[0] ?? '').trim()
  if (!caption) throw new Error('本地视觉模型没有返回描述')
  return caption
}
