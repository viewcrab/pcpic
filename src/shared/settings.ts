export interface AppSettings {
  darkMode: boolean
  thumbQuality: 'low' | 'mid' | 'high'
  zoom: number
  cachePath: string
  autoCleanCache: boolean
  cacheUsed: number
  cacheLimit: number
  importDir: string
  backupOnImport: boolean
  concurrency: '1' | '2' | '4'
  autoCaption: boolean
  autoFace: boolean
  baseUrl: string
  /** 仅渲染进程临时使用；主进程不会把它回传 */
  apiKey: string
  visionModel: string
  captionPrompt: string
  textMin: number
  textBaseline: number
  textTop: number
  imageMin: number
  imageBaseline: number
  vectorDbPath: string
  faceDetThresh: number
  faceSimThresh: number
}

export const DEFAULT_SETTINGS: AppSettings = {
  darkMode: true,
  thumbQuality: 'high',
  zoom: 100,
  cachePath: '',
  autoCleanCache: true,
  cacheUsed: 4.2,
  cacheLimit: 10,
  importDir: '',
  backupOnImport: false,
  concurrency: '2',
  autoCaption: true,
  autoFace: true,
  baseUrl: 'https://api.deepseek.com/v1',
  apiKey: '',
  visionModel: 'deepseek-flash',
  captionPrompt:
    '请用一句中文描述这张图片的主要内容，突出画面里的物体、文字和场景，色调，颜色，时间，物体数量，物体布局。如果有人，说明是侧边照还是正面照、人数、半身照还是全身照。',
  textMin: 0.3,
  textBaseline: 0.2,
  textTop: 0.8,
  imageMin: 0.55,
  imageBaseline: 0.5,
  vectorDbPath: '',
  faceDetThresh: 0.5,
  faceSimThresh: 0.6
}

export interface SettingsPayload {
  settings: AppSettings
  hasApiKey: boolean
}
