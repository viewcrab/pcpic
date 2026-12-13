import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  protocol,
  shell,
  net as electronNet
} from 'electron'
import { appendFileSync, promises as fs, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  detectGpuInfo,
  effectiveDevice,
  getSecret,
  getPayload,
  loadSettings,
  resetSettings,
  saveSettings,
  type SecretRole
} from './settings'
import { downloadModel, listModelStatus } from './models/manager'
import { exportImages } from './export'
import type { ExportFormat } from '../shared/export'
import {
  addTag,
  assignAlbum,
  createAlbum,
  createTag,
  deleteAlbum,
  deleteTag,
  listAlbums,
  listTags,
  renameAlbum
} from './meta'
import {
  deleteImage,
  getCounts,
  getImageFile,
  importPaths,
  importViaDialog,
  initImages,
  listImages,
  setFavorite
} from './images'
import { startCaptionPending } from './ai/captionQueue'
import {
  deletePerson,
  enrollPerson,
  getPersonAvatarPath,
  listPersons
} from './face/persons'
import { getFaceApi } from './face/engine'
import type { EnrollPersonInput } from '../shared/persons'
import {
  rebuildAllVectors,
  rebuildImageVectors,
  startVectorIndexPending,
  waitForVectorIndex
} from './rag/indexQueue'
import {
  searchByImage,
  searchByImageBuffer,
  searchByText
} from './rag/search'
import { SUPPORTED_EXTENSIONS, type DeleteMode } from '../shared/library'
import { deleteVectors, vectorDbStats } from './rag/vectordb'
import { encodeText } from './rag/embeddings'
import type { AppSettings, ModelSecrets } from '../shared/settings'

const baseDir = dirname(fileURLToPath(import.meta.url))

process.on('unhandledRejection', (reason) => {
  const message = reason instanceof Error ? reason.message : String(reason)
  console.warn('[main] unhandled rejection:', message)
})

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'picvault',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true
    }
  }
])

ipcMain.handle('settings:get', () => getPayload())
ipcMain.handle(
  'settings:save',
  (_event, patch: Partial<AppSettings>, secrets?: ModelSecrets) =>
    saveSettings(patch, secrets)
)
ipcMain.handle('settings:reset', () => resetSettings())

ipcMain.handle('images:list', (_event, nav: string) => listImages(nav))
ipcMain.handle('images:counts', () => getCounts())
ipcMain.handle('images:import', async (event, mode: 'files' | 'folder') => {
  const summary = await importViaDialog(mode, event.sender)
  if (summary.imported > 0) {
    void startCaptionPending()
    void startVectorIndexPending()
  }
  return summary
})
ipcMain.handle('images:import-paths', async (_event, paths: string[]) => {
  const summary = await importPaths(paths, (progress) => {
    for (const window of BrowserWindow.getAllWindows()) {
      window.webContents.send('images:import-progress', progress)
    }
  })
  if (summary.imported > 0) {
    void startCaptionPending()
    void startVectorIndexPending()
  }
  return summary
})

ipcMain.handle('ai:caption-pending', () => startCaptionPending())

ipcMain.handle('vectors:index-pending', () => startVectorIndexPending())
ipcMain.handle('vectors:rebuild-images', () => rebuildImageVectors())
ipcMain.handle('vectors:rebuild-all', () => rebuildAllVectors())
ipcMain.handle('vectors:stats', () => vectorDbStats())

ipcMain.handle('system:gpu', () => {
  const info = detectGpuInfo()
  return { ...info, device: effectiveDevice() }
})

ipcMain.handle('models:status', () => listModelStatus())
ipcMain.handle(
  'dialog:pick-directory',
  async (event, defaultPath?: string) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const options: Electron.OpenDialogOptions = {
      title: '选择文件夹',
      properties: ['openDirectory', 'createDirectory'],
      defaultPath
    }
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options)
    return result.canceled || result.filePaths.length === 0
      ? null
      : result.filePaths[0]
  }
)
ipcMain.handle(
  'export:images',
  (_event, format: ExportFormat, targetPath?: string) =>
    exportImages(format, targetPath)
)
ipcMain.handle('system:open-path', async (_event, target: string) => {
  if (!target) return false
  return (await shell.openPath(target)) === ''
})
ipcMain.handle(
  'models:download',
  async (_event, id: string, device: 'cpu' | 'gpu') => {
    try {
      await downloadModel(id, device, (progress) => {
        for (const window of BrowserWindow.getAllWindows()) {
          window.webContents.send('models:progress', progress)
        }
      })
      return { ok: true }
    } catch (error) {
      return { ok: false, error: (error as Error).message }
    }
  }
)

ipcMain.handle('meta:albums:list', () => listAlbums())
ipcMain.handle('meta:albums:create', (_event, name: string) => createAlbum(name))
ipcMain.handle('meta:albums:rename', (_event, id: string, name: string) =>
  renameAlbum(id, name)
)
ipcMain.handle('meta:albums:delete', (_event, id: string) => deleteAlbum(id))
ipcMain.handle(
  'meta:albums:assign',
  (_event, ids: string[], albumId: string | null) => assignAlbum(ids, albumId)
)
ipcMain.handle('meta:tags:list', () => listTags())
ipcMain.handle('meta:tags:create', (_event, name: string, color: string) =>
  createTag(name, color)
)
ipcMain.handle('meta:tags:delete', (_event, id: number) => deleteTag(id))
ipcMain.handle('meta:tags:add', (_event, ids: string[], tagId: number) =>
  addTag(ids, tagId)
)

ipcMain.handle('persons:list', () => listPersons())
ipcMain.handle('persons:enroll', (_event, input: EnrollPersonInput) =>
  enrollPerson(input)
)
ipcMain.handle('persons:delete', (_event, id: string) => deletePerson(id))
ipcMain.handle('search:text', (_event, query: string) => searchByText(query))
ipcMain.handle('search:image', (_event, id: string) => searchByImage(id))
ipcMain.handle('search:image-data', (_event, data: Uint8Array) =>
  searchByImageBuffer(Buffer.from(data))
)
ipcMain.handle('search:pick-image', async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender)
  const options: Electron.OpenDialogOptions = {
    title: '选择一张图片搜索相似图片',
    properties: ['openFile'],
    filters: [{ name: '图片', extensions: SUPPORTED_EXTENSIONS }]
  }
  const result = win
    ? await dialog.showOpenDialog(win, options)
    : await dialog.showOpenDialog(options)
  if (result.canceled || result.filePaths.length === 0) return null
  const raw = await fs.readFile(result.filePaths[0])
  return searchByImageBuffer(raw)
})
ipcMain.handle('images:favorite', (_event, id: string, favorite: boolean) =>
  setFavorite(id, favorite)
)
ipcMain.handle(
  'images:delete',
  async (_event, ids: string[], mode: DeleteMode) => {
    let deleted = 0
    for (const id of ids) {
      const ok = await deleteImage(id, mode)
      if (ok) {
        deleted += 1
        await deleteVectors(id).catch(() => undefined)
      }
    }
    return deleted
  }
)

ipcMain.handle(
  'llm:test',
  async (
    _event,
    payload: {
      baseUrl: string
      apiKey: string
      role?: SecretRole
    }
  ) => {
    try {
      const base = payload.baseUrl.trim().replace(/\/+$/, '')
      if (!base) return { ok: false, message: '请先填写服务地址' }
      const key =
        payload.apiKey?.trim() ||
        (await getSecret((payload.role ?? 'caption') as SecretRole))
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 8000)
      const response = await fetch(`${base}/models`, {
        headers: key ? { Authorization: `Bearer ${key}` } : {},
        signal: controller.signal
      }).finally(() => clearTimeout(timer))

      if (response.ok) return { ok: true, message: `已连接（HTTP ${response.status}）` }
      if (response.status === 401 || response.status === 403) {
        return { ok: false, message: `鉴权失败（HTTP ${response.status}），请检查 API Key` }
      }
      if (response.status === 404) {
        return { ok: true, message: '接口可达（该服务未提供 /models 端点）' }
      }
      return { ok: false, message: `服务返回 HTTP ${response.status}` }
    } catch (error) {
      return { ok: false, message: `连接失败：${(error as Error).message}` }
    }
  }
)

function createWindow(): void {
  const isWindows = process.platform === 'win32'
  const capturePath = process.env['PICVAULT_CAPTURE']

  const win = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 1120,
    minHeight: 720,
    show: false,
    backgroundColor: '#0B1018',
    autoHideMenuBar: true,
    title: 'PicVault',
    // 截图自检时把窗口放到屏幕外，避免打扰正常使用
    ...(capturePath ? { x: -6000, y: -6000, skipTaskbar: true } : {}),
    ...(isWindows
      ? {
          titleBarStyle: 'hidden' as const,
          titleBarOverlay: {
            color: '#0B1018',
            symbolColor: '#8A94A6',
            height: 40
          }
        }
      : {}),
    webPreferences: {
      preload: join(baseDir, '../preload/index.mjs'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  win.on('ready-to-show', () => win.show())

  // 开发期截图自检：PICVAULT_CAPTURE=<png 路径> 时渲染完成后截图并退出
  try {
    writeFileSync(
      join(process.cwd(), 'main-debug.log'),
      `start capture=${String(capturePath)} dirname=${baseDir}\n`
    )
  } catch {
    /* ignore */
  }
  if (capturePath) {
    win.webContents.once('did-finish-load', () => {
      setTimeout(async () => {
        try {
          const tab = process.env['PICVAULT_CAPTURE_TAB']
          if (tab) {
            await win.webContents.executeJavaScript(`
              (() => {
                const click = (label) => {
                  const button = [...document.querySelectorAll('button')]
                    .find((item) => item.textContent.trim() === label)
                  button?.click()
                }
                click('设置')
                setTimeout(() => click(${JSON.stringify(tab)}), 120)
              })()
            `)
            await new Promise((resolve) => setTimeout(resolve, 600))
          }
          const script = process.env['PICVAULT_CAPTURE_SCRIPT']
          if (script) {
            const scriptResult = await win.webContents.executeJavaScript(script)
            appendFileSync(
              join(process.cwd(), 'main-debug.log'),
              `script=${JSON.stringify(scriptResult)}\n`
            )
            await new Promise((resolve) => setTimeout(resolve, 800))
          }
          const image = await win.webContents.capturePage()
          writeFileSync(capturePath, image.toPNG())
        } catch (error) {
          try {
            writeFileSync(join(process.cwd(), 'capture-error.log'), String(error))
          } catch {
            /* ignore */
          }
        } finally {
          app.quit()
        }
      }, 1400)
    })
    win.webContents.once('did-fail-load', (_e, code, desc) => {
      try {
        writeFileSync(join(process.cwd(), 'capture-error.log'), `load failed ${code} ${desc}`)
      } catch {
        /* ignore */
      }
    })
  }

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(baseDir, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  loadSettings()
  initImages()

  // 打包自检：验证 asar 内的 face-api 模型 / WASM 后端可加载
  if (process.env['PICVAULT_SELFCHECK']) {
    const result: Record<string, unknown> = {
      appPath: app.getAppPath(),
      userData: app.getPath('userData')
    }
    try {
      const api = await getFaceApi()
      result.faceOk = true
      result.faceBackend = String(api.tf?.getBackend?.() ?? '')
    } catch (error) {
      result.faceOk = false
      result.faceError = (error as Error).message
    }
    try {
      result.vectorDb = await vectorDbStats()
    } catch (error) {
      result.vectorDbError = (error as Error).message
    }
    try {
      const vector = await encodeText('打包自检')
      result.textVector = { ok: true, dim: vector.length }
    } catch (error) {
      result.textVectorError = (error as Error).message
    }
    const output = JSON.stringify(result)
    try {
      writeFileSync(join(app.getPath('userData'), 'selfcheck.json'), output)
    } catch {
      /* ignore */
    }
    console.log('[selfcheck]', output)
    app.quit()
    return
  }

  // 诊断模式：验证加密 Key 能否异步解密（PICVAULT_TEST_KEY=1）
  if (process.env['PICVAULT_TEST_KEY']) {
    const key = await getSecret('caption')
    console.log('[test-key]', JSON.stringify({ ok: Boolean(key), length: key.length }))
    app.quit()
    return
  }

  // 无窗口索引模式：用于验证向量流水线（PICVAULT_HEADLESS_INDEX=1）
  if (process.env['PICVAULT_HEADLESS_INDEX']) {
    const result = await startVectorIndexPending()
    await waitForVectorIndex()
    console.log(
      '[headless-index]',
      JSON.stringify({ result, stats: await vectorDbStats().catch(() => null) })
    )
    app.quit()
    return
  }

  const serveFile = async (
    filePath: string,
    fallbackType: string
  ): Promise<Response> => {
    const upstream = await electronNet.fetch(pathToFileURL(filePath).toString())
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        'Content-Type': upstream.headers.get('content-type') ?? fallbackType,
        'Cache-Control': 'no-cache',
        // 允许渲染进程 fetch 图片（拖拽测试/画布处理）
        'Access-Control-Allow-Origin': '*'
      }
    })
  }

  protocol.handle('picvault', async (request) => {
    const url = new URL(request.url)
    const id = decodeURIComponent(url.pathname.replace(/^\//, ''))

    if (url.hostname === 'person') {
      const avatarPath = getPersonAvatarPath(id)
      if (!avatarPath) return new Response('Not Found', { status: 404 })
      return serveFile(avatarPath, 'image/jpeg')
    }

    const kind = url.hostname === 'full' ? 'full' : 'thumb'
    const file = getImageFile(id, kind)
    if (!file) {
      return new Response('Not Found', { status: 404 })
    }
    return serveFile(file.path, file.mime)
  })

  createWindow()

  // 启动后继续处理上次未完成的描述与向量（失败会安静记录，可稍后补建）
  setTimeout(() => void startCaptionPending(), 2000)
  setTimeout(() => void startVectorIndexPending(), 4000)

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
