import { app, safeStorage } from 'electron'
import { execSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type ModelSecrets,
  type SettingsPayload
} from '../shared/settings'
import { DEFAULT_SHORTCUTS } from '../shared/shortcuts'

export type SecretRole = 'caption' | 'text' | 'image'

let cached: AppSettings = { ...DEFAULT_SETTINGS }
const encryptedKeys: Record<SecretRole, string> = {
  caption: '',
  text: '',
  image: ''
}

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

async function decryptSecret(encrypted: string): Promise<string> {
  if (!encrypted) return ''
  try {
    if (encrypted.startsWith('v1:')) {
      const { result } = await safeStorage.decryptStringAsync(
        Buffer.from(encrypted.slice(3), 'base64')
      )
      return result
    }
    if (encrypted.startsWith('plain:')) {
      return Buffer.from(encrypted.slice(6), 'base64').toString('utf8')
    }
  } catch (error) {
    console.error('[settings] API Key 解密失败', error)
  }
  return ''
}

/** 按模型角色读取在线 API Key */
export async function getSecret(role: SecretRole): Promise<string> {
  return decryptSecret(encryptedKeys[role])
}

function persist(): void {
  const payload = {
    ...cached,
    captionApiKey: '',
    textEmbedApiKey: '',
    imageEmbedApiKey: '',
    captionApiKeyEnc: encryptedKeys.caption,
    textEmbedApiKeyEnc: encryptedKeys.text,
    imageEmbedApiKeyEnc: encryptedKeys.image
  }
  mkdirSync(dirname(settingsPath()), { recursive: true })
  writeFileSync(settingsPath(), JSON.stringify(payload, null, 2), 'utf8')
}

export function loadSettings(): void {
  try {
    if (existsSync(settingsPath())) {
      const raw = JSON.parse(readFileSync(settingsPath(), 'utf8')) as Record<
        string,
        unknown
      >
      const {
        captionApiKeyEnc,
        textEmbedApiKeyEnc,
        imageEmbedApiKeyEnc,
        apiKeyEnc: legacyKey,
        apiKey: _plain,
        baseUrl: legacyBaseUrl,
        captionApiKey: _c,
        textEmbedApiKey: _t,
        imageEmbedApiKey: _i,
        ...rest
      } = raw

      cached = {
        ...DEFAULT_SETTINGS,
        ...(rest as Partial<AppSettings>),
        captionApiKey: '',
        textEmbedApiKey: '',
        imageEmbedApiKey: ''
      }

      // 旧版本：单一 baseUrl / apiKeyEnc 迁移到描述模型
      if (!('captionBaseUrl' in rest) && typeof legacyBaseUrl === 'string') {
        cached.captionBaseUrl = legacyBaseUrl
      }
      encryptedKeys.caption =
        typeof captionApiKeyEnc === 'string'
          ? captionApiKeyEnc
          : typeof legacyKey === 'string'
            ? legacyKey
            : ''
      encryptedKeys.text =
        typeof textEmbedApiKeyEnc === 'string' ? textEmbedApiKeyEnc : ''
      encryptedKeys.image =
        typeof imageEmbedApiKeyEnc === 'string' ? imageEmbedApiKeyEnc : ''
    }
  } catch (error) {
    console.error('[settings] 读取设置失败，使用默认值', error)
  }

  cached.shortcuts = {
    ...DEFAULT_SHORTCUTS,
    ...(cached.shortcuts ?? {})
  }

  const base = app.getPath('userData')
  if (!cached.cachePath) cached.cachePath = join(base, 'cache')
  if (!cached.importDir) cached.importDir = join(base, 'images')
  if (!cached.vectorDbPath) cached.vectorDbPath = join(base, 'lancedb')
}

export function getPayload(): SettingsPayload {
  return {
    settings: {
      ...cached,
      captionApiKey: '',
      textEmbedApiKey: '',
      imageEmbedApiKey: ''
    },
    hasCaptionApiKey: Boolean(encryptedKeys.caption),
    hasTextEmbedApiKey: Boolean(encryptedKeys.text),
    hasImageEmbedApiKey: Boolean(encryptedKeys.image)
  }
}

export async function saveSettings(
  patch: Partial<AppSettings>,
  secrets?: ModelSecrets
): Promise<SettingsPayload> {
  const {
    captionApiKey: _c,
    textEmbedApiKey: _t,
    imageEmbedApiKey: _i,
    ...rest
  } = patch
  cached = { ...cached, ...rest }

  if (secrets?.caption?.trim()) {
    encryptedKeys.caption = await encryptSecret(secrets.caption.trim())
  }
  if (secrets?.text?.trim()) {
    encryptedKeys.text = await encryptSecret(secrets.text.trim())
  }
  if (secrets?.image?.trim()) {
    encryptedKeys.image = await encryptSecret(secrets.image.trim())
  }

  persist()
  return getPayload()
}

export function resetSettings(): SettingsPayload {
  cached = { ...DEFAULT_SETTINGS }
  encryptedKeys.caption = ''
  encryptedKeys.text = ''
  encryptedKeys.image = ''
  persist()
  return getPayload()
}

let gpuCache: { names: string[]; nvidia: boolean } | null = null

/** 检测本机显卡（用于默认选择 GPU 版本） */
export function detectGpuInfo(): { names: string[]; nvidia: boolean } {
  if (gpuCache) return gpuCache
  const names: string[] = []
  const collect = (output: string) => {
    for (const line of output.split(/\r?\n/)) {
      const name = line.trim()
      if (name && name.toLowerCase() !== 'name') names.push(name)
    }
  }

  try {
    collect(
      execSync('wmic path win32_VideoController get name', {
        encoding: 'utf8',
        timeout: 4000,
        windowsHide: true
      })
    )
  } catch {
    /* wmic 可能被移除 */
  }

  if (names.length === 0) {
    try {
      collect(
        execSync(
          'powershell -NoProfile -Command "Get-CimInstance Win32_VideoController | Select-Object -ExpandProperty Name"',
          { encoding: 'utf8', timeout: 5000, windowsHide: true }
        )
      )
    } catch {
      /* ignore */
    }
  }

  gpuCache = {
    names,
    nvidia: names.some((name) =>
      /nvidia|geforce|rtx|gtx|quadro|tesla/i.test(name)
    )
  }
  return gpuCache
}

/** auto 模式下：有 NVIDIA 显卡默认走 GPU 版模型 */
export function effectiveDevice(): 'cpu' | 'gpu' {
  const device = cached.modelDevice
  if (device === 'cpu' || device === 'gpu') return device
  return detectGpuInfo().nvidia ? 'gpu' : 'cpu'
}
