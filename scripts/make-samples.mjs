import sharp from 'sharp'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const dir = 'd:/project/pic-manage/sample-images'
mkdirSync(dir, { recursive: true })

const scenes = [
  { w: 1400, h: 900, top: '#7fb2e5', bottom: '#35506b', accent: '#f6e7c8', city: false },
  { w: 1000, h: 1100, top: '#f0b57c', bottom: '#6b3f3a', accent: '#ffd9a0', city: true },
  { w: 1600, h: 900, top: '#c9a3ab', bottom: '#4a3438', accent: '#f2d2b8', city: false },
  { w: 900, h: 1200, top: '#2c3e63', bottom: '#0d1420', accent: '#f0b45a', city: true },
  { w: 1500, h: 900, top: '#9be0d2', bottom: '#1f4b4a', accent: '#f3f0d9', city: false },
  { w: 1100, h: 800, top: '#c98f4f', bottom: '#2e2016', accent: '#ffdf9e', city: false },
  { w: 1200, h: 1200, top: '#8f86f0', bottom: '#1a1f33', accent: '#f2a7c3', city: false },
  { w: 1500, h: 1000, top: '#dfe9f2', bottom: '#3e5065', accent: '#ffffff', city: true }
]

function svg({ w, h, top, bottom, accent, city }) {
  const cityShapes = city
    ? Array.from({ length: 9 }, (_, i) => {
        const bw = w * 0.06 + ((i * 37) % 40)
        const bh = h * (0.18 + ((i * 53) % 30) / 100)
        const x = w * 0.05 + i * w * 0.1
        return `<rect x="${x}" y="${h * 0.72 - bh}" width="${bw}" height="${bh}" fill="#0a0e15" opacity="0.9"/>`
      }).join('')
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${top}"/>
        <stop offset="0.62" stop-color="${bottom}"/>
        <stop offset="1" stop-color="#0b1018"/>
      </linearGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#sky)"/>
    <circle cx="${w * 0.7}" cy="${h * 0.26}" r="${h * 0.075}" fill="${accent}" opacity="0.9"/>
    ${cityShapes}
    <path d="M0 ${h * 0.74} L${w * 0.22} ${h * 0.46} L${w * 0.42} ${h * 0.68} L${w * 0.6} ${h * 0.42} L${w * 0.82} ${h * 0.72} L${w} ${h * 0.58} L${w} ${h} L0 ${h} Z" fill="#111823" opacity="0.92"/>
    <path d="M0 ${h * 0.86} L${w * 0.3} ${h * 0.72} L${w * 0.56} ${h * 0.84} L${w * 0.8} ${h * 0.7} L${w} ${h * 0.82} L${w} ${h} L0 ${h} Z" fill="#080b10" opacity="0.95"/>
  </svg>`
}

for (let i = 0; i < scenes.length; i += 1) {
  const scene = scenes[i]
  await sharp(Buffer.from(svg(scene)))
    .jpeg({ quality: 88 })
    .toFile(join(dir, `scene-${String(i + 1).padStart(2, '0')}.jpg`))
}

console.log('samples written to', dir)
