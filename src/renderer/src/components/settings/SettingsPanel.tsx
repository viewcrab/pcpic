import { useEffect, useState } from 'react'
import { ChevronLeft, Database, Sparkles } from 'lucide-react'
import type { AppSettings } from '@shared/settings'
import {
  modelsForRole,
  type ModelDownloadProgress,
  type ModelStatus
} from '@shared/models'
import {
  comboFromEvent,
  DEFAULT_SHORTCUTS,
  isValidCombo,
  SHORTCUT_DEFS,
  type ShortcutAction
} from '@shared/shortcuts'
import { cn } from '@renderer/lib/cn'
import { useUi, type SettingsTab } from '@renderer/store/ui'
import { useSettings } from '@renderer/store/settings'
import {
  Kbd,
  PathRow,
  ProgressBar,
  Section,
  SecretInput,
  Segmented,
  SettingRow,
  Slider,
  StatusDot,
  Toggle,
  btnDangerSm,
  btnGhost,
  btnGhostSm,
  btnPrimary,
  inputClass
} from './controls'

const TABS: { key: SettingsTab; label: string }[] = [
  { key: 'general', label: '常规' },
  { key: 'ai', label: 'AI 与模型' },
  { key: 'models', label: '模型与下载' },
  { key: 'import', label: '导入与导出' },
  { key: 'privacy', label: '隐私与安全' },
  { key: 'shortcuts', label: '快捷键' },
  { key: 'about', label: '关于' }
]

type Update = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void

function NumberField({
  value,
  onChange,
  step = 0.01
}: {
  value: number
  onChange: (value: number) => void
  step?: number
}) {
  return (
    <input
      type="number"
      step={step}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      className="h-8 w-[66px] rounded-lg border border-line bg-card px-2 text-[12px] tabular-nums text-t1 outline-none focus:border-accent/60"
    />
  )
}

function TextField({
  value,
  onChange,
  width = 'w-[250px]',
  placeholder
}: {
  value: string
  onChange: (value: string) => void
  width?: string
  placeholder?: string
}) {
  return (
    <input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className={cn(inputClass, width)}
    />
  )
}

/* ------------------------------- 常规 ------------------------------- */

function GeneralTab({ s, update, toast }: TabProps) {
  return (
    <>
      <Section title="外观与显示">
        <SettingRow title="深色模式" desc="应用深色主题以保护眼睛">
          <Toggle checked={s.darkMode} onChange={(v) => update('darkMode', v)} />
        </SettingRow>
        <SettingRow title="缩略图质量" desc="调整图片预览的清晰度">
          <Segmented
            value={s.thumbQuality}
            options={[
              { value: 'low', label: '低' },
              { value: 'mid', label: '中' },
              { value: 'high', label: '高' }
            ]}
            onChange={(v) => update('thumbQuality', v)}
          />
        </SettingRow>
        <SettingRow title="界面缩放" desc="调整界面元素的整体大小">
          <Slider
            value={s.zoom}
            min={80}
            max={125}
            step={5}
            suffix="%"
            onChange={(v) => update('zoom', v)}
          />
        </SettingRow>
      </Section>

      <Section title="存储与缓存">
        <SettingRow title="本地缓存路径" desc="缩略图缓存的存储位置（新生成的缩略图）" align="start">
          <PathRow
            value={s.cachePath}
            onAction={async () => {
              const dir = await window.api.pickDirectory(s.cachePath)
              if (dir) {
                update('cachePath', dir)
                toast('缓存路径已更改')
              }
            }}
          />
        </SettingRow>
        <SettingRow title="自动清理缩略图缓存" desc="在启动时删除过期的缓存文件">
          <Toggle checked={s.autoCleanCache} onChange={(v) => update('autoCleanCache', v)} />
        </SettingRow>
        <SettingRow title="当前缓存占用">
          <ProgressBar value={s.cacheUsed} max={s.cacheLimit} />
        </SettingRow>
      </Section>
    </>
  )
}

/* ----------------------------- AI 与模型 ----------------------------- */

function AiTab({ s, update, toast }: TabProps) {
  return (
    <>
      <Section title="向量与检索">
        <div className="pb-1 text-[11.5px] text-t2">
          向量模型（本地下载 / 在线 API）在「模型与下载」页配置。
        </div>
        <SettingRow title="文字搜图相似度" desc="最小相似度 / 归一化下界 / 上界">
          <div className="flex items-center gap-1.5">
            <NumberField value={s.textMin} onChange={(v) => update('textMin', v)} />
            <NumberField value={s.textBaseline} onChange={(v) => update('textBaseline', v)} />
            <NumberField value={s.textTop} onChange={(v) => update('textTop', v)} />
          </div>
        </SettingRow>
        <SettingRow title="以图搜图相似度" desc="最小相似度 / 归一化基线">
          <div className="flex items-center gap-1.5">
            <NumberField value={s.imageMin} onChange={(v) => update('imageMin', v)} />
            <NumberField value={s.imageBaseline} onChange={(v) => update('imageBaseline', v)} />
          </div>
        </SettingRow>
        <div className="flex gap-2 py-2">
          <button
            className={cn(btnGhostSm, 'gap-1.5')}
            onClick={async () => {
              if (!window.api?.captionPending) return
              const result = await window.api.captionPending()
              if (!result.started) toast('请先在「模型服务」中配置 API Key')
              else if (result.total === 0) toast('没有待生成描述的图片')
              else toast(`已开始生成 ${result.total} 张图片的描述`)
            }}
          >
            <Sparkles size={13} />
            重建描述
          </button>
        </div>
      </Section>

      <Section title="LanceDB 向量库">
        <SettingRow title="存储方式" desc="嵌入式向量数据库，数据保存在本机，无需启动任何服务">
          <div className="flex items-center gap-2">
            <StatusDot tone="ok" />
            <span className="text-[12px] text-t2">本地</span>
          </div>
        </SettingRow>
        <SettingRow title="数据目录" desc="向量表与索引所在位置" align="start">
          <PathRow
            value={s.vectorDbPath}
            actionLabel="更改路径"
            onAction={async () => {
              const dir = await window.api.pickDirectory(s.vectorDbPath)
              if (dir) {
                update('vectorDbPath', dir)
                toast('向量库目录已更改，请重建向量索引')
              }
            }}
          />
        </SettingRow>
        <div className="flex gap-2 py-2">
          <button
            className={cn(btnGhostSm, 'gap-1.5')}
            onClick={async () => {
              if (!window.api?.indexVectors) return
              const result = await window.api.indexVectors()
              if (!result.started) toast(`索引失败：${result.error ?? '向量库不可用'}`)
              else if (result.total === 0) toast('所有向量已是最新')
              else toast(`已开始索引 ${result.total} 个向量`)
            }}
          >
            <Database size={13} />
            补建索引
          </button>
        </div>
      </Section>

      <Section title="人脸识别">
        <SettingRow title="检测置信度" desc="低于该值的人脸将被忽略">
          <NumberField value={s.faceDetThresh} onChange={(v) => update('faceDetThresh', v)} />
        </SettingRow>
        <SettingRow title="同一人距离阈值" desc="人脸特征欧氏距离，越小判定越严格">
          <NumberField value={s.faceSimThresh} onChange={(v) => update('faceSimThresh', v)} />
        </SettingRow>
        <SettingRow
          title="模型状态"
          desc="face-api（SSD MobileNet + FaceNet 128 维），随应用内置"
        >
          <div className="flex items-center gap-2">
            <StatusDot tone="ok" />
            <span className="text-[12px] text-t2">已内置 · CPU 运行</span>
          </div>
        </SettingRow>
      </Section>
    </>
  )
}

/* ----------------------------- 模型与下载 ----------------------------- */

const DEVICE_OPTIONS: { value: AppSettings['modelDevice']; label: string }[] = [
  { value: 'auto', label: '自动' },
  { value: 'cpu', label: 'CPU' },
  { value: 'gpu', label: 'GPU' }
]

const SOURCE_OPTIONS: { value: 'local' | 'online'; label: string }[] = [
  { value: 'local', label: '本地模型' },
  { value: 'online', label: '在线 API' }
]

function ModelsTab({ s, update, toast }: TabProps) {
  const hasCaptionApiKey = useSettings((state) => state.hasCaptionApiKey)
  const hasTextEmbedApiKey = useSettings((state) => state.hasTextEmbedApiKey)
  const hasImageEmbedApiKey = useSettings((state) => state.hasImageEmbedApiKey)
  const [testStates, setTestStates] = useState<
    Record<
      'caption' | 'text' | 'image',
      { status: 'idle' | 'testing' | 'ok' | 'error'; message: string }
    >
  >({
    caption: { status: 'idle', message: '' },
    text: { status: 'idle', message: '' },
    image: { status: 'idle', message: '' }
  })
  const [gpu, setGpu] = useState<{ names: string[]; nvidia: boolean } | null>(null)
  const [statuses, setStatuses] = useState<ModelStatus[]>([])
  const [progress, setProgress] = useState<ModelDownloadProgress | null>(null)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [rebuilding, setRebuilding] = useState(false)

  const testConnection = async (role: 'caption' | 'text' | 'image') => {
    const baseUrl =
      role === 'caption'
        ? s.captionBaseUrl
        : role === 'text'
          ? s.textEmbedBaseUrl
          : s.imageEmbedBaseUrl
    const apiKey =
      role === 'caption'
        ? s.captionApiKey
        : role === 'text'
          ? s.textEmbedApiKey
          : s.imageEmbedApiKey

    setTestStates((prev) => ({ ...prev, [role]: { status: 'testing', message: '' } }))
    try {
      if (!window.api?.testLlm) throw new Error('仅桌面环境可用')
      const result = await window.api.testLlm(baseUrl, apiKey, role)
      setTestStates((prev) => ({
        ...prev,
        [role]: { status: result.ok ? 'ok' : 'error', message: result.message }
      }))
    } catch (error) {
      setTestStates((prev) => ({
        ...prev,
        [role]: {
          status: 'error',
          message: `测试失败：${(error as Error).message}`
        }
      }))
    }
  }

  const renderTestRow = (role: 'caption' | 'text' | 'image') => {
    const state = testStates[role]
    return (
      <>
        <SettingRow title="连接状态" desc="检测地址与密钥是否可用">
          <div className="flex items-center gap-2.5">
            <StatusDot
              tone={
                state.status === 'ok'
                  ? 'ok'
                  : state.status === 'error'
                    ? 'error'
                    : state.status === 'testing'
                      ? 'warn'
                      : 'idle'
              }
            />
            <span className="max-w-[130px] truncate text-[12px] text-t2">
              {state.status === 'testing'
                ? '测试中…'
                : state.status === 'ok'
                  ? '已连接'
                  : state.status === 'error'
                    ? '连接失败'
                    : '未测试'}
            </span>
            <button
              onClick={() => void testConnection(role)}
              disabled={state.status === 'testing'}
              className={btnGhostSm}
            >
              测试连接
            </button>
          </div>
        </SettingRow>
        {state.message && state.status !== 'idle' && (
          <div
            className={cn(
              'pb-2 text-[11.5px] leading-relaxed',
              state.status === 'ok' ? 'text-emerald-400' : 'text-[#F87171]'
            )}
          >
            {state.message}
          </div>
        )}
      </>
    )
  }

  useEffect(() => {
    let cancelled = false
    window.api
      .getGpuInfo()
      .then((info) => {
        if (!cancelled) setGpu(info)
      })
      .catch(() => undefined)
    window.api
      .modelsStatus()
      .then((list) => {
        if (!cancelled) setStatuses(list)
      })
      .catch(() => undefined)
    const off = window.api.onModelProgress((item) => setProgress(item))
    return () => {
      cancelled = true
      off()
    }
  }, [])

  const device: 'cpu' | 'gpu' =
    s.modelDevice === 'auto' ? (gpu?.nvidia ? 'gpu' : 'cpu') : s.modelDevice

  const statusOf = (id: string) => statuses.find((item) => item.id === id)
  const isReady = (id: string) => {
    const status = statusOf(id)
    return status ? (device === 'gpu' ? status.downloadedGpu : status.downloadedCpu) : false
  }

  const download = async (id: string) => {
    setDownloadingId(id)
    setProgress(null)
    try {
      const result = await window.api.downloadModel(id, device)
      if (result.ok) {
        toast('模型下载完成')
        setStatuses(await window.api.modelsStatus())
      } else {
        toast(`下载失败：${result.error ?? '未知错误'}`)
      }
    } finally {
      setDownloadingId(null)
      setProgress(null)
    }
  }

  const rebuild = async () => {
    setRebuilding(true)
    try {
      const result = await window.api.rebuildVectors()
      if (!result.started) toast(`重建失败：${result.error ?? '向量库不可用'}`)
      else if (result.total === 0) toast('向量索引已重建（当前没有图片）')
      else toast(`已开始重建 ${result.total} 个向量`)
    } finally {
      setRebuilding(false)
    }
  }

  const MODEL_KEY = {
    text: 'textEmbedModelId',
    image: 'imageEmbedModelId',
    vision: 'captionLocalModelId'
  } as const

  const renderLocal = (role: 'text' | 'image' | 'vision') => {
    const models = modelsForRole(role)
    const selectedId = s[MODEL_KEY[role]]
    const model = models.find((item) => item.id === selectedId) ?? models[0]
    const ready = isReady(model.id)
    const busy = downloadingId === model.id

    return (
      <>
        <SettingRow
          title="模型"
          desc={model.dim > 0 ? `${model.summary} · ${model.dim} 维` : model.summary}
          align="start"
        >
          <select
            value={model.id}
            onChange={(event) => update(MODEL_KEY[role], event.target.value)}
            className="h-9 w-[250px] rounded-lg border border-line bg-card px-3 text-[12.5px] text-t1 outline-none focus:border-accent/60"
          >
            {models.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
                {(statusOf(item.id)?.[device === 'gpu' ? 'downloadedGpu' : 'downloadedCpu']
                  ? '（已下载）'
                  : '')}
              </option>
            ))}
          </select>
        </SettingRow>
        <div className="flex flex-wrap items-center gap-2.5 py-1.5">
          <StatusDot tone={ready ? 'ok' : 'warn'} />
          <span className="text-[11.5px] text-t2">
            {ready
              ? `${device.toUpperCase()} 版已就绪 · ${model.sizeHint}`
              : `${device.toUpperCase()} 版未下载 · ${model.sizeHint}`}
          </span>
          {!ready && (
            <button
              className={btnGhostSm}
              disabled={busy}
              onClick={() => void download(model.id)}
            >
              {busy ? '下载中…' : '从 ModelScope 下载'}
            </button>
          )}
        </div>
        {busy && progress && progress.modelId === model.id && !progress.done && (
          <div className="pb-1 text-[11px] text-t2">
            正在下载 {progress.file}（{progress.index}/{progress.total}）
          </div>
        )}
      </>
    )
  }

  const renderOnline = (role: 'text' | 'image') => {
    const baseUrlKey =
      role === 'text' ? 'textEmbedBaseUrl' : 'imageEmbedBaseUrl'
    const apiKeyKey = role === 'text' ? 'textEmbedApiKey' : 'imageEmbedApiKey'
    const modelKey =
      role === 'text' ? 'textEmbedOnlineModel' : 'imageEmbedOnlineModel'
    const dimKey = role === 'text' ? 'textEmbedOnlineDim' : 'imageEmbedOnlineDim'
    const hasKey = role === 'text' ? hasTextEmbedApiKey : hasImageEmbedApiKey

    return (
      <>
        <SettingRow title="服务地址" desc="OpenAI 兼容 Base URL" align="start">
          <input
            value={s[baseUrlKey]}
            onChange={(event) => update(baseUrlKey, event.target.value)}
            placeholder="https://api.example.com/v1"
            className={cn(inputClass, 'w-[250px]')}
          />
        </SettingRow>
        <SettingRow title="API Key" desc="加密保存在本机" align="start">
          <SecretInput
            value={s[apiKeyKey]}
            onChange={(value) => update(apiKeyKey, value)}
            placeholder={hasKey ? '已保存 · 留空则不修改' : 'sk-...'}
          />
        </SettingRow>
        <SettingRow title="模型名" desc="OpenAI 兼容 /embeddings 模型名" align="start">
          <input
            value={s[modelKey]}
            onChange={(event) => update(modelKey, event.target.value)}
            className={cn(inputClass, 'w-[250px]')}
          />
        </SettingRow>
        <SettingRow title="向量维度" desc="需与在线模型输出一致，否则需要重建索引">
          <NumberField
            step={1}
            value={s[dimKey]}
            onChange={(value) => update(dimKey, value)}
          />
        </SettingRow>
        {renderTestRow(role)}
        {role === 'image' && (
          <div className="pb-1 text-[11px] leading-relaxed text-t2">
            图片向量以 data URL 传给 /embeddings。
          </div>
        )}
      </>
    )
  }

  return (
    <>
      <Section title="运行设备">
        <SettingRow
          title="计算设备"
          desc={
            gpu
              ? `检测到：${gpu.names.join(' / ') || '无独立显卡'}`
              : '正在检测显卡…'
          }
        >
          <Segmented
            value={s.modelDevice}
            options={DEVICE_OPTIONS}
            onChange={(value) => update('modelDevice', value)}
          />
        </SettingRow>
        <div className="pb-1 text-[11px] leading-relaxed text-t2">
          自动模式：检测到 NVIDIA 显卡时默认使用 GPU（fp16）版本，否则使用
          CPU（q8）版本。当前：{device.toUpperCase()}。GPU 推理需要
          onnxruntime 的 CUDA / DirectML 支持，不可用时自动回退 CPU。
        </div>
      </Section>

      <Section title="文本向量模型">
        <SettingRow title="来源" desc="本地下载或在线 OpenAI 兼容向量接口">
          <Segmented
            value={s.textEmbedSource}
            options={SOURCE_OPTIONS}
            onChange={(value) => update('textEmbedSource', value)}
          />
        </SettingRow>
        {s.textEmbedSource === 'local'
          ? renderLocal('text')
          : renderOnline('text')}
      </Section>

      <Section title="图片向量模型">
        <SettingRow title="来源" desc="以图搜图使用的向量模型">
          <Segmented
            value={s.imageEmbedSource}
            options={SOURCE_OPTIONS}
            onChange={(value) => update('imageEmbedSource', value)}
          />
        </SettingRow>
        {s.imageEmbedSource === 'local'
          ? renderLocal('image')
          : renderOnline('image')}
      </Section>

      <Section title="图像描述模型">
        <SettingRow title="来源" desc="在线视觉 API，或本地下载的视觉语言模型">
          <Segmented
            value={s.captionSource}
            options={SOURCE_OPTIONS}
            onChange={(value) => update('captionSource', value)}
          />
        </SettingRow>
        {s.captionSource === 'local' ? (
          <>
            {renderLocal('vision')}
            <div className="pb-1 text-[11px] leading-relaxed text-t2">
              本地视觉模型推理较慢且占用内存：SmolVLM 速度快但中文能力有限，
              Qwen2-VL 中文效果更好但体积约 4.5GB。
            </div>
          </>
        ) : (
          <>
            <SettingRow title="服务地址" desc="OpenAI 兼容 Base URL" align="start">
              <input
                value={s.captionBaseUrl}
                onChange={(event) => update('captionBaseUrl', event.target.value)}
                placeholder="https://api.deepseek.com/v1"
                className={cn(inputClass, 'w-[250px]')}
              />
            </SettingRow>
            <SettingRow title="API Key" desc="加密保存在本机" align="start">
              <SecretInput
                value={s.captionApiKey}
                onChange={(value) => update('captionApiKey', value)}
                placeholder={hasCaptionApiKey ? '已保存 · 留空则不修改' : 'sk-...'}
              />
            </SettingRow>
            <SettingRow title="视觉模型" desc="在线图像描述使用的模型">
              <input
                value={s.visionModel}
                onChange={(event) => update('visionModel', event.target.value)}
                className={cn(inputClass, 'w-[250px]')}
              />
            </SettingRow>
            {renderTestRow('caption')}
          </>
        )}

        <div className="py-2.5">
          <div className="text-[13px] text-t1">描述 Prompt</div>
          <div className="mt-0.5 text-[11.5px] text-t2">
            一句话描述图片内容（本地 / 在线通用）
          </div>
          <textarea
            value={s.captionPrompt}
            onChange={(event) => update('captionPrompt', event.target.value)}
            className={cn(inputClass, 'mt-2 h-[78px] w-full resize-none py-2 leading-relaxed')}
          />
        </div>
      </Section>

      <Section title="索引">
        <SettingRow
          title="应用模型变更"
          desc="切换模型或向量维度后，必须重建 LanceDB 向量索引"
        >
          <button
            className={btnGhostSm}
            disabled={rebuilding}
            onClick={() => void rebuild()}
          >
            {rebuilding ? '重建中…' : '重建向量索引'}
          </button>
        </SettingRow>
      </Section>
    </>
  )
}

/* ----------------------------- 导入与导出 ----------------------------- */

function ImportTab({ s, update, toast }: TabProps) {
  return (
    <>
      <Section title="导入">
        <SettingRow title="默认导入文件夹" desc="新导入图片的保存位置" align="start">
          <PathRow
            value={s.importDir}
            actionLabel="浏览"
            onAction={async () => {
              const dir = await window.api.pickDirectory(s.importDir)
              if (dir) {
                update('importDir', dir)
                toast('导入目录已更改')
              }
            }}
          />
        </SettingRow>
        <SettingRow title="导入时自动生成备份" desc="在修改原图前创建副本">
          <Toggle checked={s.backupOnImport} onChange={(v) => update('backupOnImport', v)} />
        </SettingRow>
        <SettingRow title="导入并发数" desc="同时处理的图片数量">
          <Segmented
            value={s.concurrency}
            options={[
              { value: '1', label: '1' },
              { value: '2', label: '2' },
              { value: '4', label: '4' }
            ]}
            onChange={(v) => update('concurrency', v)}
          />
        </SettingRow>
        <SettingRow title="自动生成一句话描述" desc="调用视觉模型，失败可稍后补跑">
          <Toggle checked={s.autoCaption} onChange={(v) => update('autoCaption', v)} />
        </SettingRow>
        <SettingRow title="自动识别人脸" desc="检测并对齐人脸，存入本地向量库">
          <Toggle checked={s.autoFace} onChange={(v) => update('autoFace', v)} />
        </SettingRow>
      </Section>

      <Section title="导出">
        <SettingRow title="图片清单" desc="导出 CSV，包含描述、标签、相册与时间">
          <button
            className={btnGhostSm}
            onClick={async () => {
              const result = await window.api.exportImages('csv')
              if (result.error) toast(`导出失败：${result.error}`)
              else if (!result.canceled) toast(`已导出 ${result.count} 张图片的清单`)
            }}
          >
            导出 CSV
          </button>
        </SettingRow>
        <SettingRow title="元数据备份" desc="导出 JSON，用于迁移或恢复">
          <button
            className={btnGhostSm}
            onClick={async () => {
              const result = await window.api.exportImages('json')
              if (result.error) toast(`导出失败：${result.error}`)
              else if (!result.canceled) toast(`已导出 ${result.count} 张图片的元数据`)
            }}
          >
            导出 JSON
          </button>
        </SettingRow>
      </Section>
    </>
  )
}

/* ----------------------------- 隐私与安全 ----------------------------- */

function PrivacyTab({ s, toast }: TabProps) {
  return (
    <>
      <div className="rounded-xl border border-line bg-card/50 p-4 text-[12px] leading-relaxed text-t2">
        人脸向量、图片描述与所有元数据只保存在本机。除生成图片描述时会把图片发送到你配置的模型服务外，
        应用不会向任何第三方上传数据。
      </div>

      <Section title="数据管理">
        <SettingRow title="人脸向量" desc="清空后需要重新识别，不影响图片本身">
          <button className={btnDangerSm} onClick={() => toast('人脸数据为空')}>
            清空人脸数据
          </button>
        </SettingRow>
        <SettingRow title="打开数据目录" desc="图片、缩略图与数据库所在位置">
          <button
            className={btnGhostSm}
            onClick={() => void window.api.openPath(s.importDir)}
          >
            打开目录
          </button>
        </SettingRow>
        <SettingRow title="清除缩略图缓存" desc={`当前占用 ${s.cacheUsed} GB`}>
          <button
            className={btnGhostSm}
            onClick={() => toast('阶段 3 接入')}
          >
            清除缓存
          </button>
        </SettingRow>
      </Section>
    </>
  )
}

/* -------------------------------- 快捷键 ------------------------------- */

function ShortcutsTab({ s, update, toast }: TabProps) {
  const [capturing, setCapturing] = useState<ShortcutAction | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!capturing) return
    const onKeyDown = (event: KeyboardEvent) => {
      event.preventDefault()
      event.stopPropagation()
      if (event.key === 'Escape') {
        setCapturing(null)
        setError('')
        return
      }
      const combo = comboFromEvent(event)
      if (!combo) return
      if (!isValidCombo(combo)) {
        setError('请使用 Ctrl / Alt / Shift + 按键，或 Delete / Space 等单独按键')
        return
      }
      const conflict = SHORTCUT_DEFS.find(
        (def) => def.action !== capturing && s.shortcuts[def.action] === combo
      )
      if (conflict) {
        setError(`与「${conflict.label}」冲突，请换一个组合`)
        return
      }
      update('shortcuts', { ...s.shortcuts, [capturing]: combo })
      setCapturing(null)
      setError('')
      toast('快捷键已更新，点击「保存更改」后长期生效')
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [capturing, s.shortcuts, update, toast])

  const resetOne = (action: ShortcutAction) =>
    update('shortcuts', { ...s.shortcuts, [action]: DEFAULT_SHORTCUTS[action] })

  return (
    <Section title="键盘快捷键">
      {SHORTCUT_DEFS.map((def) => (
        <div
          key={def.action}
          className="flex items-center justify-between gap-4 border-b border-line/60 py-2.5 last:border-none"
        >
          <div className="min-w-0">
            <div className="text-[13px] text-t1">{def.label}</div>
            {def.hint && (
              <div className="mt-0.5 text-[11.5px] text-t2">{def.hint}</div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {capturing === def.action ? (
              <span className="rounded-md border border-accent/60 bg-accent-soft px-2 py-1 text-[11.5px] text-t1">
                按下新快捷键…
              </span>
            ) : (
              <Kbd>{s.shortcuts[def.action].split('+').join(' + ')}</Kbd>
            )}
            <button
              className={btnGhostSm}
              onClick={() => {
                if (capturing === def.action) {
                  setCapturing(null)
                  setError('')
                } else {
                  setCapturing(def.action)
                  setError('')
                }
              }}
            >
              {capturing === def.action ? '取消' : '修改'}
            </button>
            <button className={btnGhostSm} onClick={() => resetOne(def.action)}>
              默认
            </button>
          </div>
        </div>
      ))}

      {error && <div className="pt-2 text-[11.5px] text-[#F87171]">{error}</div>}

      <div className="mt-3 flex items-center justify-between gap-4">
        <div className="text-[11.5px] leading-relaxed text-t2">
          修改后立即生效；点击底部「保存更改」可持久化。
        </div>
        <button
          className={btnGhostSm}
          onClick={() => {
            update('shortcuts', { ...DEFAULT_SHORTCUTS })
            setError('')
            toast('已恢复默认快捷键')
          }}
        >
          全部恢复默认
        </button>
      </div>
    </Section>
  )
}

/* --------------------------------- 关于 -------------------------------- */

function AboutTab() {
  return (
    <div className="flex flex-col items-center pt-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#4a9bff] to-[#1f5fd1] text-white shadow-[0_8px_30px_rgba(46,124,255,.35)]">
        <Sparkles size={26} />
      </div>
      <div className="mt-3 text-[17px] font-semibold text-t1">PicVault</div>
      <div className="mt-1 text-[12px] text-t2">v0.1.0 · 本地 AI 图片管理</div>

      <div className="mt-6 w-full space-y-0">
        {[
          ['向量检索', 'LanceDB 嵌入式 · 余弦相似度'],
          ['图片描述', 'DeepSeek 视觉模型（OpenAI 兼容）'],
          ['图片向量', 'CLIP ViT-B/32（ONNX）'],
          ['人脸识别', 'InsightFace SCRFD + ArcFace（ONNX）'],
          ['运行环境', 'Electron · Node.js · 无 Python 依赖']
        ].map(([key, value]) => (
          <div
            key={key}
            className="flex items-center justify-between border-b border-line/60 py-2.5 text-left last:border-none"
          >
            <span className="text-[12.5px] text-t2">{key}</span>
            <span className="text-[12.5px] text-t1">{value}</span>
          </div>
        ))}
      </div>

      <div className="mt-6 text-[11.5px] text-t2">MIT License · 数据仅保存在本机</div>
    </div>
  )
}

/* -------------------------------- 面板 -------------------------------- */

interface TabProps {
  s: AppSettings
  update: Update
  toast: (message: string) => void
}

export function SettingsPanel() {
  const closeSettings = useUi((s) => s.closeSettings)
  const tab = useUi((s) => s.settingsTab)
  const setTab = useUi((s) => s.setSettingsTab)
  const showToast = useUi((s) => s.showToast)

  const settings = useSettings((s) => s.settings)
  const update = useSettings((s) => s.update)
  const persist = useSettings((s) => s.save)
  const restoreDefaults = useSettings((s) => s.reset)

  const reset = async () => {
    await restoreDefaults()
    showToast('已恢复默认设置')
  }

  const save = async () => {
    await persist()
    showToast('设置已保存到本机')
  }

  return (
    <div className="absolute right-0 top-0 z-30 flex h-full w-[540px] max-w-[92%] flex-col border-l border-line bg-panel shadow-[-24px_0_60px_rgba(0,0,0,.45)]">
      <div className="flex shrink-0 items-center justify-between px-6 pb-3 pt-6">
        <h2 className="text-[22px] font-bold tracking-wide text-t1">设置</h2>
        <button
          onClick={closeSettings}
          className="flex items-center gap-0.5 text-[12.5px] text-t2 transition-colors hover:text-t1"
        >
          <ChevronLeft size={15} />
          完成
        </button>
      </div>

      <div className="flex shrink-0 gap-4 border-b border-line px-6">
        {TABS.map((item) => (
          <button
            key={item.key}
            onClick={() => setTab(item.key)}
            className={cn(
              'relative pb-2.5 text-[13px] transition-colors',
              tab === item.key ? 'text-t1' : 'text-t2 hover:text-t1'
            )}
          >
            {item.label}
            {tab === item.key && (
              <span className="absolute bottom-0 left-0 h-[2px] w-full rounded-full bg-accent" />
            )}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {tab === 'general' && <GeneralTab s={settings} update={update} toast={showToast} />}
        {tab === 'ai' && <AiTab s={settings} update={update} toast={showToast} />}
        {tab === 'models' && <ModelsTab s={settings} update={update} toast={showToast} />}
        {tab === 'import' && <ImportTab s={settings} update={update} toast={showToast} />}
        {tab === 'privacy' && <PrivacyTab s={settings} update={update} toast={showToast} />}
        {tab === 'shortcuts' && (
          <ShortcutsTab s={settings} update={update} toast={showToast} />
        )}
        {tab === 'about' && <AboutTab />}
      </div>

      <div className="flex shrink-0 items-center justify-end gap-3 border-t border-line px-6 py-4">
        <button onClick={reset} className={btnGhost}>
          恢复默认设置
        </button>
        <button onClick={save} className={btnPrimary}>
          保存更改
        </button>
      </div>
    </div>
  )
}
