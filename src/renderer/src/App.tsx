import { useEffect } from 'react'
import { Sidebar } from './components/shell/Sidebar'
import { TopBar } from './components/shell/TopBar'
import { Gallery } from './components/gallery/Gallery'
import { SettingsPanel } from './components/settings/SettingsPanel'
import { FaceLibraryPanel } from './components/faces/FaceLibraryPanel'
import { PhotoViewer } from './components/viewer/PhotoViewer'
import { Toast } from './components/Toast'
import { useUi } from './store/ui'
import { useSettings } from './store/settings'
import { useLibrary } from './store/library'
import { useMeta } from './store/meta'
import { comboFromEvent, type ShortcutAction } from '@shared/shortcuts'

function runShortcut(action: ShortcutAction): void {
  const ui = useUi.getState()
  switch (action) {
    case 'newAlbum':
      ui.requestNewAlbum()
      break
    case 'moveToAlbum':
      if (ui.selected.length > 0) ui.requestMoveToAlbum()
      break
    case 'deleteSelected':
      if (ui.selected.length > 0) ui.requestDeleteSelected()
      break
    case 'preview': {
      const id = ui.selected[0]
      if (id) ui.openViewer(id)
      else ui.showToast('请先选择一张图片')
      break
    }
    case 'toggleView': {
      const order = ['masonry', 'grid', 'list'] as const
      const index = order.indexOf(ui.viewMode as (typeof order)[number])
      ui.setViewMode(order[(index + 1) % order.length])
      break
    }
    case 'search': {
      const input = document.querySelector<HTMLInputElement>('header input')
      input?.focus()
      input?.select()
      break
    }
    case 'importImages':
      void useLibrary.getState().importImages('files')
      break
    case 'openSettings':
      ui.openSettings()
      break
  }
}

export default function App() {
  const settingsOpen = useUi((s) => s.settingsOpen)
  const closeSettings = useUi((s) => s.closeSettings)
  const activeNav = useUi((s) => s.activeNav)
  const viewerId = useUi((s) => s.viewerId)
  const closeViewer = useUi((s) => s.closeViewer)
  const faceLibraryOpen = useUi((s) => s.faceLibraryOpen)
  const closeFaceLibrary = useUi((s) => s.closeFaceLibrary)

  useEffect(() => {
    // 防止把文件拖到窗口其它区域时 Electron 直接导航到 file://
    const preventNavigation = (event: DragEvent) => {
      event.preventDefault()
    }
    window.addEventListener('dragover', preventNavigation)
    window.addEventListener('drop', preventNavigation)
    return () => {
      window.removeEventListener('dragover', preventNavigation)
      window.removeEventListener('drop', preventNavigation)
    }
  }, [])

  useEffect(() => {
    useSettings.getState().load()
    useMeta.getState().load()
    const unsubscribeImport = window.api?.onImportProgress?.((progress) => {
      useLibrary.getState().setProgress(progress)
    })
    const unsubscribeCaption = window.api?.onCaptionProgress?.((progress) => {
      useLibrary.getState().applyCaption(progress)
    })
    return () => {
      unsubscribeImport?.()
      unsubscribeCaption?.()
    }
  }, [])

  useEffect(() => {
    useLibrary.getState().load(activeNav)
  }, [activeNav])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (viewerId) closeViewer()
        else if (faceLibraryOpen) closeFaceLibrary()
        else closeSettings()
        return
      }

      const combo = comboFromEvent(event)
      if (!combo) return

      const shortcuts = useSettings.getState().settings.shortcuts
      const matched = (
        Object.entries(shortcuts) as [ShortcutAction, string][]
      ).find(([, value]) => value === combo)
      if (!matched) return

      const target = event.target as HTMLElement | null
      const typing = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
      )
      const hasModifier = event.ctrlKey || event.altKey || event.metaKey
      if (typing && !hasModifier) return

      event.preventDefault()
      runShortcut(matched[0])
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [closeSettings, closeViewer, viewerId, faceLibraryOpen, closeFaceLibrary])

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-app">
      <Sidebar />
      <div className="relative flex min-w-0 flex-1 flex-col">
        <TopBar />
        <div className="relative min-h-0 flex-1">
          <Gallery />
          {settingsOpen && (
            <>
              <div
                className="absolute inset-0 z-20 bg-black/30"
                onClick={closeSettings}
              />
              <SettingsPanel />
            </>
          )}
          {faceLibraryOpen && (
            <>
              <div
                className="absolute inset-0 z-20 bg-black/30"
                onClick={closeFaceLibrary}
              />
              <FaceLibraryPanel />
            </>
          )}
        </div>
      </div>
      <PhotoViewer />
      <Toast />
    </div>
  )
}
