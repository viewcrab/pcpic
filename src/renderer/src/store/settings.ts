import { create } from 'zustand'
import { DEFAULT_SETTINGS, type AppSettings, type ModelSecrets } from '@shared/settings'

interface SettingsStore {
  settings: AppSettings
  hasCaptionApiKey: boolean
  hasTextEmbedApiKey: boolean
  hasImageEmbedApiKey: boolean
  loaded: boolean
  dirty: boolean
  load: () => Promise<void>
  update: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void
  save: () => Promise<void>
  reset: () => Promise<void>
}

export const useSettings = create<SettingsStore>((set, get) => ({
  settings: { ...DEFAULT_SETTINGS },
  hasCaptionApiKey: false,
  hasTextEmbedApiKey: false,
  hasImageEmbedApiKey: false,
  loaded: false,
  dirty: false,

  load: async () => {
    if (!window.api?.getSettings) return
    try {
      const payload = await window.api.getSettings()
      set({
        settings: payload.settings,
        hasCaptionApiKey: payload.hasCaptionApiKey,
        hasTextEmbedApiKey: payload.hasTextEmbedApiKey,
        hasImageEmbedApiKey: payload.hasImageEmbedApiKey,
        loaded: true,
        dirty: false
      })
    } catch (error) {
      console.error('[settings] load failed', error)
    }
  },

  update: (key, value) =>
    set((state) => ({
      settings: { ...state.settings, [key]: value },
      dirty: true
    })),

  save: async () => {
    if (!window.api?.saveSettings) return
    const { settings } = get()
    const {
      captionApiKey,
      textEmbedApiKey,
      imageEmbedApiKey,
      ...rest
    } = settings
    const secrets: ModelSecrets = {
      caption: captionApiKey || undefined,
      text: textEmbedApiKey || undefined,
      image: imageEmbedApiKey || undefined
    }
    const payload = await window.api.saveSettings(rest, secrets)
    set({
      settings: payload.settings,
      hasCaptionApiKey: payload.hasCaptionApiKey,
      hasTextEmbedApiKey: payload.hasTextEmbedApiKey,
      hasImageEmbedApiKey: payload.hasImageEmbedApiKey,
      dirty: false
    })
  },

  reset: async () => {
    if (!window.api?.resetSettings) return
    const payload = await window.api.resetSettings()
    set({
      settings: payload.settings,
      hasCaptionApiKey: payload.hasCaptionApiKey,
      hasTextEmbedApiKey: payload.hasTextEmbedApiKey,
      hasImageEmbedApiKey: payload.hasImageEmbedApiKey,
      dirty: false
    })
  }
}))
