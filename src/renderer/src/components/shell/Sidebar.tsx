import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Aperture,
  Clock,
  Folder,
  Images,
  MoreHorizontal,
  Plus,
  Settings as SettingsIcon,
  Star,
  Users
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { AlbumRecord } from '@shared/meta'
import { TAG_COLORS } from '@shared/meta'
import { cn } from '@renderer/lib/cn'
import { useUi } from '@renderer/store/ui'
import { useLibrary } from '@renderer/store/library'
import { useMeta } from '@renderer/store/meta'

interface NavItemProps {
  icon: LucideIcon
  label: string
  count?: string
  active?: boolean
  badge?: string
  onClick: () => void
}

function NavItem({ icon: Icon, label, count, active, badge, onClick }: NavItemProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'group relative mx-2 flex h-9 w-[calc(100%-16px)] items-center gap-2.5 rounded-lg px-3 text-[13px] transition-colors',
        active ? 'bg-accent-soft text-white' : 'text-t2 hover:bg-hover hover:text-t1'
      )}
    >
      {active && (
        <span className="absolute -left-2 top-1.5 bottom-1.5 w-[3px] rounded-full bg-accent" />
      )}
      <Icon size={16} strokeWidth={1.8} className="shrink-0" />
      <span className="truncate">{label}</span>
      {badge && (
        <span className="rounded border border-gold/40 px-1 py-px text-[9px] leading-none text-gold">
          {badge}
        </span>
      )}
      {count && <span className="ml-auto text-[11.5px] tabular-nums text-t2">{count}</span>}
    </button>
  )
}

function SectionTitle({
  children,
  action
}: {
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="mb-2 mt-6 flex items-center justify-between px-4">
      <span className="text-[12px] font-semibold text-t1/85">{children}</span>
      {action}
    </div>
  )
}

function errorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error)
  return raw.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
}

export function Sidebar() {
  const activeNav = useUi((s) => s.activeNav)
  const settingsOpen = useUi((s) => s.settingsOpen)
  const setActiveNav = useUi((s) => s.setActiveNav)
  const openSettings = useUi((s) => s.openSettings)
  const showToast = useUi((s) => s.showToast)
  const counts = useLibrary((s) => s.counts)

  const albums = useMeta((s) => s.albums)
  const tags = useMeta((s) => s.tags)
  const createAlbum = useMeta((s) => s.createAlbum)
  const renameAlbum = useMeta((s) => s.renameAlbum)
  const deleteAlbum = useMeta((s) => s.deleteAlbum)
  const createTag = useMeta((s) => s.createTag)

  const albumCreateTick = useUi((s) => s.albumCreateTick)
  const [albumDialog, setAlbumDialog] = useState<
    | null
    | { mode: 'create' }
    | { mode: 'rename'; id: string; name: string }
  >(null)
  const [albumName, setAlbumName] = useState('')
  const [albumError, setAlbumError] = useState('')
  const [tagDialogOpen, setTagDialogOpen] = useState(false)
  const [tagName, setTagName] = useState('')
  const [tagColor, setTagColor] = useState(TAG_COLORS[0])
  const [tagError, setTagError] = useState('')
  const [menuId, setMenuId] = useState<string | null>(null)

  const select = (key: string) => {
    setActiveNav(key)
    useUi.setState({ settingsOpen: false, faceLibraryOpen: false })
    if (key === 'persons') useUi.getState().openFaceLibrary()
  }

  const openCreateAlbum = () => {
    setAlbumDialog({ mode: 'create' })
    setAlbumName('')
    setAlbumError('')
  }

  useEffect(() => {
    if (albumCreateTick > 0) openCreateAlbum()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [albumCreateTick])

  const openRenameAlbum = (album: AlbumRecord) => {
    setAlbumDialog({ mode: 'rename', id: album.id, name: album.name })
    setAlbumName(album.name)
    setAlbumError('')
    setMenuId(null)
  }

  const submitAlbum = async () => {
    if (!albumDialog) return
    try {
      if (albumDialog.mode === 'create') {
        const album = await createAlbum(albumName)
        select(`album:${album.id}`)
        showToast(`已创建相册「${album.name}」`)
      } else {
        await renameAlbum(albumDialog.id, albumName)
        showToast('相册已重命名')
      }
      setAlbumDialog(null)
    } catch (error) {
      setAlbumError(errorMessage(error))
    }
  }

  const removeAlbum = async (album: AlbumRecord) => {
    setMenuId(null)
    try {
      await deleteAlbum(album.id)
      showToast(`已删除相册「${album.name}」，图片未删除`)
    } catch (error) {
      showToast(`删除失败：${errorMessage(error)}`)
    }
  }

  const submitTag = async () => {
    try {
      const tag = await createTag(tagName, tagColor)
      select(`tag:${tag.id}`)
      showToast(`已创建标签「${tag.name}」`)
      setTagDialogOpen(false)
      setTagName('')
    } catch (error) {
      setTagError(errorMessage(error))
    }
  }

  return (
    <aside className="flex w-[208px] shrink-0 flex-col border-r border-line bg-sidebar">
      <div className="drag flex h-14 shrink-0 items-center gap-2.5 px-4">
        <div className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-gradient-to-br from-[#4a9bff] to-[#1f5fd1] text-white shadow-[0_4px_14px_rgba(46,124,255,.35)]">
          <Aperture size={18} strokeWidth={2} />
        </div>
        <div className="leading-tight">
          <div className="text-[16px] font-semibold tracking-wide text-t1">PicVault</div>
          <div className="mt-0.5 inline-flex rounded-[4px] border border-gold/45 px-1 py-px text-[9px] leading-[11px] tracking-wide text-gold">
            AI 生成
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto pb-3">
        <SectionTitle>我的库</SectionTitle>
        <div className="space-y-0.5">
          <NavItem
            icon={Images}
            label="所有图片"
            count={counts.all ? counts.all.toLocaleString('en-US') : undefined}
            active={!settingsOpen && activeNav === 'all'}
            onClick={() => select('all')}
          />
          <NavItem
            icon={Star}
            label="收藏"
            count={counts.favorites ? counts.favorites.toLocaleString('en-US') : undefined}
            active={!settingsOpen && activeNav === 'favorites'}
            onClick={() => select('favorites')}
          />
          <NavItem
            icon={Clock}
            label="最近"
            active={!settingsOpen && activeNav === 'recent'}
            onClick={() => select('recent')}
          />
          <NavItem
            icon={Users}
            label="人物"
            badge="AI"
            active={!settingsOpen && activeNav === 'persons'}
            onClick={() => select('persons')}
          />
        </div>

        <SectionTitle
          action={
            <button
              onClick={openCreateAlbum}
              title="新建相册"
              className="text-t2 transition-colors hover:text-t1"
            >
              <Plus size={14} />
            </button>
          }
        >
          相册
        </SectionTitle>
        <div className="space-y-0.5">
          {albums.map((album) => {
            const active = !settingsOpen && activeNav === `album:${album.id}`
            return (
              <div
                key={album.id}
                className="group relative mx-2"
                onMouseLeave={() => {
                  if (menuId === album.id) setMenuId(null)
                }}
              >
                <button
                  onClick={() => select(`album:${album.id}`)}
                  className={cn(
                    'flex h-9 w-full items-center gap-2.5 rounded-lg px-3 pr-8 text-[13px] transition-colors',
                    active
                      ? 'bg-accent-soft text-white'
                      : 'text-t2 hover:bg-hover hover:text-t1'
                  )}
                >
                  <Folder size={16} strokeWidth={1.8} className="shrink-0" />
                  <span className="truncate">{album.name}</span>
                  {album.count > 0 && (
                    <span className="ml-auto text-[11.5px] tabular-nums text-t2">
                      {album.count}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setMenuId(menuId === album.id ? null : album.id)}
                  title="相册操作"
                  className="absolute right-1 top-1.5 flex h-6 w-6 items-center justify-center rounded-md text-t2 opacity-0 transition-opacity hover:bg-hover hover:text-t1 group-hover:opacity-100"
                >
                  <MoreHorizontal size={14} />
                </button>
                {menuId === album.id && (
                  <div className="absolute right-1 top-[34px] z-30 w-28 rounded-lg border border-line bg-panel p-1 shadow-xl">
                    <button
                      onClick={() => void openRenameAlbum(album)}
                      className="flex h-7 w-full items-center rounded-md px-2 text-left text-[12px] text-t2 transition-colors hover:bg-hover hover:text-t1"
                    >
                      重命名
                    </button>
                    <button
                      onClick={() => void removeAlbum(album)}
                      className="flex h-7 w-full items-center rounded-md px-2 text-left text-[12px] text-[#F87171] transition-colors hover:bg-[#F87171]/10"
                    >
                      删除相册
                    </button>
                  </div>
                )}
              </div>
            )
          })}
          {albums.length === 0 && (
            <div className="px-4 py-1 text-[11.5px] text-t2">还没有相册</div>
          )}
        </div>

        <SectionTitle
          action={
            <button
              onClick={() => {
                setTagDialogOpen(true)
                setTagName('')
                setTagError('')
              }}
              title="新建标签"
              className="text-t2 transition-colors hover:text-t1"
            >
              <Plus size={14} />
            </button>
          }
        >
          标签
        </SectionTitle>
        <div className="space-y-0.5">
          {tags.map((tag) => (
            <button
              key={tag.id}
              onClick={() => select(`tag:${tag.id}`)}
              className={cn(
                'relative mx-2 flex h-9 w-[calc(100%-16px)] items-center gap-2.5 rounded-lg px-3 text-[13px] transition-colors',
                !settingsOpen && activeNav === `tag:${tag.id}`
                  ? 'bg-accent-soft text-white'
                  : 'text-t2 hover:bg-hover hover:text-t1'
              )}
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: tag.color }}
              />
              <span className="truncate">{tag.name}</span>
              {tag.count > 0 && (
                <span className="ml-auto text-[11.5px] tabular-nums text-t2">
                  {tag.count}
                </span>
              )}
            </button>
          ))}
          {tags.length === 0 && (
            <div className="px-4 py-1 text-[11.5px] text-t2">还没有标签</div>
          )}
        </div>
      </nav>

      <div className="shrink-0 border-t border-line/70 p-2">
        <NavItem
          icon={SettingsIcon}
          label="设置"
          active={settingsOpen}
          onClick={() => openSettings()}
        />
      </div>

      {albumDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={() => setAlbumDialog(null)}
        >
          <div
            className="w-[380px] rounded-2xl border border-line bg-panel p-6 shadow-[0_30px_80px_rgba(0,0,0,.6)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="text-[15px] font-semibold text-t1">
              {albumDialog.mode === 'create' ? '新建相册' : '重命名相册'}
            </div>
            <input
              autoFocus
              value={albumName}
              onChange={(event) => {
                setAlbumName(event.target.value)
                setAlbumError('')
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void submitAlbum()
              }}
              placeholder="相册名称"
              maxLength={40}
              className="mt-4 h-9 w-full rounded-lg border border-line bg-card px-3 text-[13px] text-t1 outline-none focus:border-accent/60"
            />
            {albumError && (
              <div className="mt-2 text-[11.5px] text-[#F87171]">{albumError}</div>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setAlbumDialog(null)}
                className="h-8 rounded-lg border border-line px-3 text-[12px] text-t1 hover:bg-hover"
              >
                取消
              </button>
              <button
                onClick={() => void submitAlbum()}
                disabled={!albumName.trim()}
                className="h-8 rounded-lg bg-accent px-3 text-[12px] font-medium text-white hover:bg-[#3d87ff] disabled:opacity-40"
              >
                {albumDialog.mode === 'create' ? '创建' : '保存'}
              </button>
            </div>
          </div>
        </div>
      )}

      {tagDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={() => setTagDialogOpen(false)}
        >
          <div
            className="w-[380px] rounded-2xl border border-line bg-panel p-6 shadow-[0_30px_80px_rgba(0,0,0,.6)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="text-[15px] font-semibold text-t1">新建标签</div>
            <input
              autoFocus
              value={tagName}
              onChange={(event) => {
                setTagName(event.target.value)
                setTagError('')
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void submitTag()
              }}
              placeholder="标签名称"
              maxLength={40}
              className="mt-4 h-9 w-full rounded-lg border border-line bg-card px-3 text-[13px] text-t1 outline-none focus:border-accent/60"
            />
            <div className="mt-3 flex items-center gap-2">
              {TAG_COLORS.map((color) => (
                <button
                  key={color}
                  onClick={() => setTagColor(color)}
                  className={cn(
                    'h-5 w-5 rounded-full transition-transform',
                    tagColor === color
                      ? 'ring-2 ring-white/80 ring-offset-2 ring-offset-panel'
                      : 'opacity-80 hover:opacity-100'
                  )}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
            {tagError && (
              <div className="mt-2 text-[11.5px] text-[#F87171]">{tagError}</div>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setTagDialogOpen(false)}
                className="h-8 rounded-lg border border-line px-3 text-[12px] text-t1 hover:bg-hover"
              >
                取消
              </button>
              <button
                onClick={() => void submitTag()}
                disabled={!tagName.trim()}
                className="h-8 rounded-lg bg-accent px-3 text-[12px] font-medium text-white hover:bg-[#3d87ff] disabled:opacity-40"
              >
                创建
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  )
}
