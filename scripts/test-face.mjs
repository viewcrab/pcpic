import { createRequire } from 'node:module'
import sharp from 'sharp'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'

const require = createRequire(import.meta.url)
const wasm = require('@tensorflow/tfjs-backend-wasm')
wasm.setWasmPaths('d:/project/pic-manage/node_modules/@tensorflow/tfjs-backend-wasm/dist/')
const faceapi = require('@vladmandic/face-api/dist/face-api.node-wasm.js')

const modelPath = 'd:/project/pic-manage/node_modules/@vladmandic/face-api/model'
const imageDir = 'C:/Users/admin/AppData/Roaming/picvault/images'

await faceapi.tf.setBackend('wasm')
await faceapi.tf.ready()
console.log('tf backend', faceapi.tf.getBackend(), 'version', faceapi.tf.version_core)

await faceapi.nets.ssdMobilenetv1.loadFromDisk(modelPath)
await faceapi.nets.faceLandmark68Net.loadFromDisk(modelPath)
await faceapi.nets.faceRecognitionNet.loadFromDisk(modelPath)
console.log('models loaded')

const files = readdirSync(imageDir).filter((name) => /\.(webp|jpg|jpeg|png)$/i.test(name))
for (const name of files.slice(0, 8)) {
  const started = Date.now()
  const { data, info } = await sharp(join(imageDir, name))
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const tensor = faceapi.tf.tensor3d(new Uint8Array(data), [info.height, info.width, 3], 'float32')
  const results = await faceapi
    .detectAllFaces(tensor, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5 }))
    .withFaceLandmarks()
    .withFaceDescriptors()
  tensor.dispose()
  console.log(
    name,
    `${info.width}x${info.height}`,
    'faces=',
    results.length,
    results.map((r) => ({
      score: Number(r.detection.score.toFixed(3)),
      box: r.detection.box,
      descLen: r.descriptor.length
    })),
    `${Date.now() - started}ms`
  )
}
