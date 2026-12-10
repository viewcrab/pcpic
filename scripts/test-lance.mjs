import { connect } from '@lancedb/lancedb'
import { Schema, Field, FixedSizeList, Float32, Utf8 } from 'apache-arrow'
import { rmSync } from 'node:fs'

const dir = 'd:/project/pic-manage/.cache-lance-test'
rmSync(dir, { recursive: true, force: true })

const db = await connect(dir)
const schema = new Schema([
  new Field('image_id', new Utf8(), false),
  new Field('caption', new Utf8(), true),
  new Field('vector', new FixedSizeList(4, new Field('item', new Float32())))
])
const table = await db.createEmptyTable('t', schema)
await table.add([
  { image_id: 'a', caption: 'alpha', vector: [1, 0, 0, 0] },
  { image_id: 'b', caption: 'beta', vector: [0, 1, 0, 0] }
])
const res = await table.search([0.9, 0.1, 0, 0]).distanceType('cosine').limit(5).toArray()
console.log(JSON.stringify(res, null, 2))
await table.delete("image_id = 'a'")
console.log('rows-after-delete', await table.countRows())
