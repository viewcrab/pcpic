import { app, safeStorage } from 'electron'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type SettingsPayload
} from '../shared/settings'

let cached: AppSettings = { ...DEFAULT_SETTINGS }
let apiKeyEnc = ''

function settingsPath(): string {
  return join(app.getPath('userData'), 'settings.json')
}

async function encryptSecret(text: string): Promise<string> {
  if (safeStorage.isEncryptionAvailable()) {
    const encrypted = await safeStorage.encryptStringAsync(text)
    return 'v1:' + encrypted.toString('base64')
  }
  // 极端情况下（系统不支持加密）退回可逆编码，并在主进程日志里警告
  console.warn('[settings] safeStorage 不可用，API Key 仅做编码存储')
  return 'plain:' + Buffer.from(text, 'utf8').toString('base64')
}

export async function getApiKey(): Promise<string> {
  if (!apiKeyEnc) return ''
  try {
    if (apiKeyEnc.startsWith('v1:')) {
      const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(
        Buffer.from(apiKeyEnc.slice(3), 'base64')
      )
      // 系统密钥轮换后按提示重新加密
      if (shouldReEncrypt) {
        apiKeyEnc = await encryptSecret(result)
        persist()
      }
      return result
    }
    if (apiKeyEnc.startsWith('plain:')) {
      return Buffer.from(apiKeyEnc.slice(6), 'base64').toString('utf8')
    }
  } catch (error) {
    console.error('[settings] API Key 解密失败', error)
  }
  return ''
}

function persist(): void {
  const payload = { ...cached, apiKey: '', apiKeyEnc }
  mkdirSync(dirname(settingsPath()), { recursive: true })
  writeFileSync(settingsPath(), JSON.stringify(payload, null, 2), 'utf8')
}

export function loadSettings(): void {
  try {
    if (existsSync(settingsPath())) {
      const raw = JSON.parse(readFileSync(settingsPath(), 'utf8')) as Record<string, unknown>
      const { apiKeyEnc: storedKey, apiKey: _plain, ...rest } = raw
      cached = { ...DEFAULT_SETTINGS, ...(rest as Partial<AppSettings>), apiKey: '' }
      if (typeof storedKey === 'string') apiKeyEnc = storedKey
    }
  } catch (error) {
    console.error('[settings] 读取设置失败，使用默认值', error)
  }

  const base = app.getPath('userData')
  if (!cached.cachePath) cached.cachePath = join(base, 'cache')
  if (!cached.importDir) cached.importDir = join(base, 'images')
  if (!cached.vectorDbPath) cached.vectorDbPath = join(base, 'lancedb')
}

export function getPayload(): SettingsPayload {
  return { settings: { ...cached, apiKey: '' }, hasApiKey: Boolean(apiKeyEnc) }
}

export async function saveSettings(
  patch: Partial<AppSettings>,
  newApiKey?: string
): Promise<SettingsPayload> {
  const { apiKey: _ignored, ...rest } = patch
  cached = { ...cached, ...rest, apiKey: '' }
  if (typeof newApiKey === 'string' && newApiKey.trim().length > 0) {
    apiKeyEnc = await encryptSecret(newApiKey.trim())
  }
  persist()
  return getPayload()
}

export function resetSettings(): SettingsPayload {
  cached = { ...DEFAULT_SETTINGS }
  apiKeyEnc = ''
  persist()
  return getPayload()
}
