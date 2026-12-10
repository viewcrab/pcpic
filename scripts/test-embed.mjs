import { env, pipeline, RawImage } from '@huggingface/transformers'
import { readFileSync } from 'node:fs'

env.remoteHost = 'https://hf-mirror.com'
env.cacheDir = 'd:/project/pic-manage/.cache-models'
env.allowLocalModels = true

console.log('transformers ready, remoteHost =', env.remoteHost)

const textPipe = await pipeline(
  'feature-extraction',
  'Xenova/paraphrase-multilingual-MiniLM-L12-v2',
  { dtype: 'q8' }
)
const textOut = await textPipe(['a photo of a snow mountain at sunrise'], {
  pooling: 'mean',
  normalize: true
})
console.log('text-dim', textOut.data.length)

const imagePipe = await pipeline(
  'image-feature-extraction',
  'Xenova/clip-vit-base-patch32',
  { dtype: 'q8' }
)
const image = await RawImage.read(
  new Blob([new Uint8Array(readFileSync('d:/project/pic-manage/sample-images/scene-01.jpg'))])
)
const imageOut = await imagePipe(image)
console.log('image-dim', imageOut.data.length)
