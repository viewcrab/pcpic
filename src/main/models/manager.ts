import { app } from 'electron'
import { existsSync, promises as fs, createWriteStream } from 'node:fs'
import { dirname, join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline as streamPipeline } from 'node:stream/promises'
import {
  MODEL_CATALOG,
  getCatalogModel,
  type EffectiveDevice,
  type ModelDownloadProgress,
  type ModelStatus
} from '../../shared/models'

export function localModelsRoot(): string {
  return join(app.getPath('userData'), 'models', 'local')
}

export function localModelDir(id: string): string {
  return join(localModelsRoot(), id)
}

export function requiredFiles(id: string, device: EffectiveDevice): string[] {
  const model = getCatalogModel(id)
  return [
    ...model.baseFiles,
    ...(device === 'gpu' ? model.gpuFiles : model.cpuFiles)
  ]
}

export function isModelDownloaded(id: string, device: EffectiveDevice): boolean {
  return requiredFiles(id, device).every((file) =>
    existsSync(join(localModelDir(id), file))
  )
}

export function listModelStatus(): ModelStatus[] {
  return MODEL_CATALOG.map((model) => ({
    ...model,
    downloadedCpu: isModelDownloaded(model.id, 'cpu'),
    downloadedGpu: isModelDownloaded(model.id, 'gpu')
  }))
}

function resolveUrl(repo: string, file: string): string {
  return `https://modelscope.cn/models/${repo}/resolve/master/${file}`
}

export async function downloadModel(
  id: string,
  device: EffectiveDevice,
  onProgress: (progress: ModelDownloadProgress) => void
): Promise<void> {
  const model = getCatalogModel(id)
  const files = requiredFiles(id, device)
  const dir = localModelDir(id)

  for (let index = 0; index < files.length; index += 1) {
    const file = files[index]
    const destination = join(dir, file)
    const total = files.length

    onProgress({ modelId: id, file, index: index + 1, total, done: false })

    if (existsSync(destination)) continue

    await fs.mkdir(dirname(destination), { recursive: true })
    const response = await fetch(resolveUrl(model.repo, file))
    if (!response.ok || !response.body) {
      throw new Error(`下载 ${file} 失败：HTTP ${response.status}`)
    }

    const temp = destination + '.part'
    await streamPipeline(
      Readable.fromWeb(response.body as never),
      createWriteStream(temp)
    )
    await fs.rename(temp, destination)
  }

  onProgress({
    modelId: id,
    file: '',
    index: files.length,
    total: files.length,
    done: true
  })
}
