import { env, pipeline, RawImage } from '@huggingface/transformers'
import { connect } from '@lancedb/lancedb'
import { Schema, Field, FixedSizeList, Float32, Utf8 } from 'apache-arrow'
import { readFileSync, rmSync } from 'node:fs'

env.remoteHost = 'https://hf-mirror.com'
env.cacheDir = 'd:/project/pic-manage/.cache-models'

const dir = 'd:/project/pic-manage/.cache-lance-e2e'
rmSync(dir, { recursive: true, force: true })

const captions = [
  ['scene-01', '清晨的雪山倒映在蓝色湖水中，天空晴朗，色调偏冷'],
  ['scene-02', '黄昏的城市天际线，高楼林立，暖色天空与低垂的太阳'],
  ['scene-03', '粉紫色天空下的山谷，远处山脊与淡色太阳'],
  ['scene-04', '夜晚城市剪影，深蓝天空与暖色月亮'],
  ['scene-05', '青绿色湖面与山峦，清晨薄雾，光线柔和'],
  ['scene-06', '秋日暖棕色山谷，夕阳照亮山脊'],
  ['scene-07', '紫红抽象天空下的山脉剪影，圆形光源'],
  ['scene-08', '雪白天空下的城市建筑剪影与白色太阳']
]

const textPipe = await pipeline(
  'feature-extraction',
  'Xenova/paraphrase-multilingual-MiniLM-L12-v2',
  { dtype: 'q8' }
)
const clipPipe = await pipeline(
  'image-feature-extraction',
  'Xenova/clip-vit-base-patch32',
  { dtype: 'q8' }
)

const db = await connect(dir)

const textSchema = new Schema([
  new Field('image_id', new Utf8(), false),
  new Field('caption', new Utf8(), true),
  new Field('vector', new FixedSizeList(384, new Field('item', new Float32())))
])
const textTable = await db.createEmptyTable('image_captions', textSchema)

for (const [id, caption] of captions) {
  const out = await textPipe(caption, { pooling: 'mean', normalize: true })
  await textTable.add([
    { image_id: id, caption, vector: Array.from(out.data) }
  ])
}

const query = '城市里的高楼建筑'
const qOut = await textPipe(query, { pooling: 'mean', normalize: true })
const textHits = await textTable
  .search(Array.from(qOut.data))
  .distanceType('cosine')
  .limit(4)
  .toArray()
console.log(
  'text-search',
  JSON.stringify(
    textHits.map((hit) => ({
      id: hit.image_id,
      sim: Number((1 - hit._distance).toFixed(4))
    }))
  )
)

const imageSchema = new Schema([
  new Field('image_id', new Utf8(), false),
  new Field('vector', new FixedSizeList(512, new Field('item', new Float32())))
])
const imageTable = await db.createEmptyTable('image_vectors', imageSchema)

for (const name of ['scene-01', 'scene-02']) {
  const raw = readFileSync(`d:/project/pic-manage/sample-images/${name}.jpg`)
  const image = await RawImage.read(new Blob([new Uint8Array(raw)]))
  const out = await clipPipe(image)
  const vector = Array.from(out.data)
  let norm = 0
  for (const value of vector) norm += value * value
  norm = Math.sqrt(norm) || 1
  await imageTable.add([
    { image_id: name, vector: vector.map((value) => value / norm) }
  ])
}

const firstRaw = readFileSync('d:/project/pic-manage/sample-images/scene-01.jpg')
const firstImage = await RawImage.read(new Blob([new Uint8Array(firstRaw)]))
const firstVec = Array.from((await clipPipe(firstImage)).data)
let firstNorm = 0
for (const value of firstVec) firstNorm += value * value
firstNorm = Math.sqrt(firstNorm) || 1

const imageHits = await imageTable
  .search(firstVec.map((value) => value / firstNorm))
  .distanceType('cosine')
  .limit(4)
  .toArray()
console.log(
  'image-search',
  JSON.stringify(
    imageHits.map((hit) => ({
      id: hit.image_id,
      sim: Number((1 - hit._distance).toFixed(4))
    }))
  )
)
