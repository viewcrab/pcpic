import { create } from 'zustand'
import { DEFAULT_SETTINGS, type AppSettings } from '@shared/settings'

interface SettingsStore {
  settings: AppSettings
  hasApiKey: boolean
  loaded: boolean
  dirty: boolean
  load: () => Promise<void>
  update: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void
  save: () => Promise<void>
  reset: () => Promise<void>
}

export const useSettings = create<SettingsStore>((set, get) => ({
  settings: { ...DEFAULT_SETTINGS },
  hasApiKey: false,
  loaded: false,
  dirty: false,

  load: async () => {
    if (!window.api?.getSettings) return
    try {
      const payload = await window.api.getSettings()
      set({
        settings: payload.settings,
        hasApiKey: payload.hasApiKey,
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
    const { apiKey, ...rest } = settings
    const payload = await window.api.saveSettings(rest, apiKey || undefined)
    set({
      settings: payload.settings,
      hasApiKey: payload.hasApiKey,
      dirty: false
    })
  },

  reset: async () => {
    if (!window.api?.resetSettings) return
    const payload = await window.api.resetSettings()
    set({
      settings: payload.settings,
      hasApiKey: payload.hasApiKey,
      dirty: false
    })
  }
}))
