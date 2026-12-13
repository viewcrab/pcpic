import { useState, type ReactNode } from 'react'
import { Check, Folder, Tag } from 'lucide-react'
import { TAG_COLORS } from '@shared/meta'
import { cn } from '@renderer/lib/cn'
import { useUi } from '@renderer/store/ui'
import { useMeta } from '@renderer/store/meta'

function errorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error)
  return raw.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
}

function Overlay({
  title,
  children,
  footer,
  onClose
}: {
  title: string
  children: ReactNode
  footer: ReactNode
  onClose: () => void
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[80vh] w-[420px] flex-col rounded-2xl border border-line bg-panel p-6 shadow-[0_30px_80px_rgba(0,0,0,.6)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="text-[15px] font-semibold text-t1">{title}</div>
        <div className="mt-4 min-h-0 flex-1 overflow-y-auto">{children}</div>
        <div className="mt-5 flex justify-end gap-2">{footer}</div>
      </div>
    </div>
  )
}

export function AddToAlbumDialog({
  ids,
  onClose
}: {
  ids: string[]
  onClose: () => void
}) {
  const albums = useMeta((s) => s.albums)
  const createAlbum = useMeta((s) => s.createAlbum)
  const assignToAlbum = useMeta((s) => s.assignToAlbum)
  const showToast = useUi((s) => s.showToast)
  const clearSelection = useUi((s) => s.clearSelection)

  const [albumId, setAlbumId] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const createNew = async () => {
    try {
      const album = await createAlbum(newName)
      setAlbumId(album.id)
      setNewName('')
      setError('')
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const apply = async () => {
    setBusy(true)
    setError('')
    try {
      const changed = await assignToAlbum(ids, albumId)
      clearSelection()
      showToast(
        albumId
          ? `已移动 ${changed} 张图片到相册`
          : `已将 ${changed} 张图片移出相册`
      )
      onClose()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Overlay
      title={`移动 ${ids.length} 张图片到相册`}
      onClose={onClose}
      footer={
        <>
          <button
            onClick={onClose}
            className="h-8 rounded-lg border border-line px-3 text-[12px] text-t1 hover:bg-hover"
          >
            取消
          </button>
          <button
            onClick={() => void apply()}
            disabled={busy}
            className="h-8 rounded-lg bg-accent px-3 text-[12px] font-medium text-white hover:bg-[#3d87ff] disabled:opacity-50"
          >
            确定
          </button>
        </>
      }
    >
      <div className="space-y-1">
        <button
          onClick={() => setAlbumId(null)}
          className={cn(
            'flex h-9 w-full items-center gap-2 rounded-lg px-3 text-[12.5px] transition-colors',
            albumId === null
              ? 'bg-accent-soft text-white'
              : 'text-t2 hover:bg-hover hover:text-t1'
          )}
        >
          <span className="h-4 w-4" />
          移出相册（不归入任何相册）
        </button>
        {albums.map((album) => (
          <button
            key={album.id}
            onClick={() => setAlbumId(album.id)}
            className={cn(
              'flex h-9 w-full items-center gap-2 rounded-lg px-3 text-[12.5px] transition-colors',
              albumId === album.id
                ? 'bg-accent-soft text-white'
                : 'text-t2 hover:bg-hover hover:text-t1'
            )}
          >
            <Folder size={14} />
            <span className="truncate">{album.name}</span>
            {album.count > 0 && (
              <span className="ml-auto text-[11px] tabular-nums text-t2">
                {album.count}
              </span>
            )}
            {albumId === album.id && <Check size={14} className="ml-auto" />}
          </button>
        ))}
      </div>

      <div className="mt-3 flex gap-2">
        <input
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && newName.trim()) void createNew()
          }}
          placeholder="新建相册名称"
          maxLength={40}
          className="h-8 flex-1 rounded-lg border border-line bg-card px-3 text-[12px] text-t1 outline-none focus:border-accent/60"
        />
        <button
          onClick={() => void createNew()}
          disabled={!newName.trim()}
          className="h-8 rounded-lg border border-line px-3 text-[12px] text-t1 hover:bg-hover disabled:opacity-40"
        >
          新建
        </button>
      </div>
      {error && <div className="mt-2 text-[11.5px] text-[#F87171]">{error}</div>}
    </Overlay>
  )
}

export function TagImagesDialog({
  ids,
  onClose
}: {
  ids: string[]
  onClose: () => void
}) {
  const tags = useMeta((s) => s.tags)
  const createTag = useMeta((s) => s.createTag)
  const addTagToImages = useMeta((s) => s.addTagToImages)
  const showToast = useUi((s) => s.showToast)
  const clearSelection = useUi((s) => s.clearSelection)

  const [selected, setSelected] = useState<number[]>([])
  const [newName, setNewName] = useState('')
  const [color, setColor] = useState(TAG_COLORS[0])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const toggle = (id: number) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )

  const createNew = async () => {
    try {
      const tag = await createTag(newName, color)
      setSelected((prev) => [...prev, tag.id])
      setNewName('')
      setError('')
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const apply = async () => {
    if (selected.length === 0) {
      setError('请选择或新建至少一个标签')
      return
    }
    setBusy(true)
    setError('')
    try {
      for (const tagId of selected) {
        await addTagToImages(ids, tagId)
      }
      clearSelection()
      showToast(`已为 ${ids.length} 张图片添加 ${selected.length} 个标签`)
      onClose()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Overlay
      title={`为 ${ids.length} 张图片添加标签`}
      onClose={onClose}
      footer={
        <>
          <button
            onClick={onClose}
            className="h-8 rounded-lg border border-line px-3 text-[12px] text-t1 hover:bg-hover"
          >
            取消
          </button>
          <button
            onClick={() => void apply()}
            disabled={busy}
            className="h-8 rounded-lg bg-accent px-3 text-[12px] font-medium text-white hover:bg-[#3d87ff] disabled:opacity-50"
          >
            确定
          </button>
        </>
      }
    >
      <div className="space-y-1">
        {tags.map((tag) => {
          const on = selected.includes(tag.id)
          return (
            <button
              key={tag.id}
              onClick={() => toggle(tag.id)}
              className={cn(
                'flex h-9 w-full items-center gap-2.5 rounded-lg px-3 text-[12.5px] transition-colors',
                on ? 'bg-accent-soft text-white' : 'text-t2 hover:bg-hover hover:text-t1'
              )}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: tag.color }}
              />
              <span className="truncate">{tag.name}</span>
              <span className="ml-auto flex h-4 w-4 items-center justify-center rounded border border-line">
                {on && <Check size={11} strokeWidth={3} />}
              </span>
            </button>
          )
        })}
        {tags.length === 0 && (
          <div className="px-1 py-2 text-[12px] text-t2">还没有标签，先在下方新建</div>
        )}
      </div>

      <div className="mt-3 flex items-center gap-2">
        <Tag size={14} className="text-t2" />
        <input
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && newName.trim()) void createNew()
          }}
          placeholder="新标签名称"
          maxLength={40}
          className="h-8 flex-1 rounded-lg border border-line bg-card px-3 text-[12px] text-t1 outline-none focus:border-accent/60"
        />
        <button
          onClick={() => void createNew()}
          disabled={!newName.trim()}
          className="h-8 rounded-lg border border-line px-3 text-[12px] text-t1 hover:bg-hover disabled:opacity-40"
        >
          新建
        </button>
      </div>
      <div className="mt-2 flex items-center gap-2 pl-6">
        {TAG_COLORS.map((item) => (
          <button
            key={item}
            onClick={() => setColor(item)}
            className={cn(
              'h-4 w-4 rounded-full',
              color === item && 'ring-2 ring-white/80 ring-offset-2 ring-offset-panel'
            )}
            style={{ backgroundColor: item }}
          />
        ))}
      </div>
      {error && <div className="mt-2 text-[11.5px] text-[#F87171]">{error}</div>}
    </Overlay>
  )
}
