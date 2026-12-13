import OpenAI from 'openai'
import sharp from 'sharp'
import { promises as fs } from 'node:fs'
import { getSecret, getPayload } from '../settings'
import { describeImageLocal } from './localVlm'

/** 生成一句话中文描述：在线 OpenAI 兼容视觉模型，或本地下载的视觉语言模型。 */
export async function describeImage(filePath: string, _mime: string): Promise<string> {
  const settings = getPayload().settings

  if (settings.captionSource === 'local') {
    return describeImageLocal(filePath, settings.captionPrompt)
  }

  const key = await getSecret('caption')
  if (!key) throw new Error('未配置描述模型的 API Key')

  // 压缩到 1280px 再上传：降低带宽与 token 消耗，中文描述质量足够
  const raw = await fs.readFile(filePath)
  const prepared = await sharp(raw)
    .rotate()
    .resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 82 })
    .toBuffer()

  const client = new OpenAI({
    apiKey: key,
    baseURL: settings.captionBaseUrl,
    timeout: 30_000,
    maxRetries: 0
  })

  const response = await client.chat.completions.create({
    model: settings.visionModel,
    temperature: 0.2,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: settings.captionPrompt },
          {
            type: 'image_url',
            image_url: {
              url: `data:image/jpeg;base64,${prepared.toString('base64')}`
            }
          }
        ]
      }
    ]
  })

  const caption = (response.choices[0]?.message?.content ?? '').trim()
  if (!caption) throw new Error('模型没有返回描述内容')
  return caption
}
