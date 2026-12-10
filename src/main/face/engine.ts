import { app } from 'electron'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import sharp from 'sharp'

/**
 * 人脸检测 / 识别（face-api + tfjs WASM 后端，无需原生模块）。
 * - 检测：SSD MobileNet v1
 * - 特征：FaceNet 128 维描述子
 * 模型随 @vladmandic/face-api 包提供，不依赖网络。
 */

const nodeRequire = createRequire(import.meta.url)

export interface DetectedFace {
  descriptor: number[]
  score: number
  box: { x: number; y: number; width: number; height: number }
}

let apiPromise: Promise<any> | null = null

function modelDir(): string {
  return join(app.getAppPath(), 'node_modules', '@vladmandic', 'face-api', 'model')
}

function wasmDir(): string {
  return (
    join(app.getAppPath(), 'node_modules', '@tensorflow', 'tfjs-backend-wasm', 'dist') +
    '/'
  )
}

async function loadApi(): Promise<any> {
  const wasm: any = nodeRequire('@tensorflow/tfjs-backend-wasm')
  wasm.setWasmPaths(wasmDir())

  const api: any = nodeRequire('@vladmandic/face-api/dist/face-api.node-wasm.js')
  await api.tf.setBackend('wasm')
  await api.tf.ready()

  const dir = modelDir()
  await api.nets.ssdMobilenetv1.loadFromDisk(dir)
  await api.nets.faceLandmark68Net.loadFromDisk(dir)
  await api.nets.faceRecognitionNet.loadFromDisk(dir)
  return api
}

export function getFaceApi(): Promise<any> {
  if (!apiPromise) apiPromise = loadApi()
  return apiPromise
}

export async function detectFaces(raw: Buffer): Promise<DetectedFace[]> {
  const api = await getFaceApi()
  const { data, info } = await sharp(raw)
    .rotate()
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const tensor = api.tf.tensor3d(
    new Uint8Array(data),
    [info.height, info.width, 3],
    'float32'
  )

  try {
    const results: any[] = await api
      .detectAllFaces(tensor, new api.SsdMobilenetv1Options({ minConfidence: 0.5 }))
      .withFaceLandmarks()
      .withFaceDescriptors()

    return results.map((result) => ({
      descriptor: Array.from(result.descriptor as Float32Array),
      score: Number(result.detection.score),
      box: {
        x: Number(result.detection.box.x),
        y: Number(result.detection.box.y),
        width: Number(result.detection.box.width),
        height: Number(result.detection.box.height)
      }
    }))
  } finally {
    tensor.dispose()
  }
}

export function euclideanDistance(a: number[], b: number[]): number {
  let sum = 0
  const length = Math.min(a.length, b.length)
  for (let i = 0; i < length; i += 1) {
    const diff = a[i] - b[i]
    sum += diff * diff
  }
  return Math.sqrt(sum)
}
