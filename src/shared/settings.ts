import {
  DEFAULT_SHORTCUTS,
  type ShortcutAction
} from './shortcuts'

export interface AppSettings {
  darkMode: boolean
  shortcuts: Record<ShortcutAction, string>
  modelDevice: 'auto' | 'cpu' | 'gpu'
  textEmbedSource: 'local' | 'online'
  textEmbedModelId: string
  textEmbedOnlineModel: string
  textEmbedOnlineDim: number
  imageEmbedSource: 'local' | 'online'
  imageEmbedModelId: string
  imageEmbedOnlineModel: string
  imageEmbedOnlineDim: number
  textEmbedBaseUrl: string
  textEmbedApiKey: string
  imageEmbedBaseUrl: string
  imageEmbedApiKey: string
  captionSource: 'local' | 'online'
  captionLocalModelId: string
  captionBaseUrl: string
  captionApiKey: string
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
  shortcuts: { ...DEFAULT_SHORTCUTS },
  modelDevice: 'auto',
  textEmbedSource: 'local',
  textEmbedModelId: 'text-minilm-multilingual',
  textEmbedOnlineModel: 'text-embedding-3-small',
  textEmbedOnlineDim: 1536,
  imageEmbedSource: 'local',
  imageEmbedModelId: 'image-clip-b32',
  imageEmbedOnlineModel: 'clip-vit-base-patch32',
  imageEmbedOnlineDim: 512,
  textEmbedBaseUrl: '',
  textEmbedApiKey: '',
  imageEmbedBaseUrl: '',
  imageEmbedApiKey: '',
  captionSource: 'online',
  captionLocalModelId: 'vlm-smolvlm-256m',
  captionBaseUrl: 'https://api.deepseek.com/v1',
  captionApiKey: '',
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
  hasCaptionApiKey: boolean
  hasTextEmbedApiKey: boolean
  hasImageEmbedApiKey: boolean
}

export interface ModelSecrets {
  caption?: string
  text?: string
  image?: string
}
