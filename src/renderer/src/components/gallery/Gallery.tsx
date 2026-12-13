import { useEffect, useRef, useState } from 'react'
import {
  Check,
  ChevronDown,
  Columns3,
  FolderInput,
  FolderOpen,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Star,
  Tags,
  Trash2,
  Upload
} from 'lucide-react'
import type { DeleteMode, ImageItem } from '@shared/library'
import { cn } from '@renderer/lib/cn'
import { useLibrary } from '@renderer/store/library'
import { useUi, type SortKey, type ViewMode } from '@renderer/store/ui'
import {
  AddToAlbumDialog,
  TagImagesDialog
} from '../library/OrganizeDialogs'

const SORT_LABELS: Record<SortKey, string> = {
  date: '按日期排序',
  name: '按名称排序',
  size: '按大小排序',
  similar: '按相似度排序'
}

const VIEW_BUTTONS: { key: ViewMode; icon: typeof LayoutGrid; title: string }[] = [
  { key: 'grid', icon: LayoutGrid, title: '网格视图' },
  { key: 'list', icon: List, title: '列表视图' },
  { key: 'masonry', icon: Columns3, title: '瀑布流视图' }
]

function formatTime(timestamp: number): string {
  const date = new Date(timestamp)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function PhotoCard({ item, square }: { item: ImageItem; square?: boolean }) {
  const selected = useUi((s) => s.selected.includes(item.id))
  const toggleSelect = useUi((s) => s.toggleSelect)
  const openViewer = useUi((s) => s.openViewer)
  const toggleFavorite = useLibrary((s) => s.toggleFavorite)
  const score = useLibrary((s) => s.searchScores[item.id])

  return (
    <div className="mb-3 break-inside-avoid">
      <div
        onClick={() => openViewer(item.id)}
        className={cn(
          'group relative w-full cursor-pointer overflow-hidden rounded-xl bg-card',
          square && 'aspect-square',
          selected && 'shadow-[0_0_0_2px_var(--accent)]'
        )}
        style={
          square
            ? undefined
            : { aspectRatio: `${Math.max(item.width, 1)} / ${Math.max(item.height, 1)}` }
        }
        title={item.caption ?? item.filename}
      >
        <img
          src={item.thumbUrl}
          alt={item.caption ?? item.filename}
          loading="lazy"
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent opacity-0 transition-opacity group-hover:opacity-100" />

        <button
          type="button"
          title={selected ? '取消选择' : '选择'}
          aria-pressed={selected}
          onClick={(event) => {
            event.stopPropagation()
            toggleSelect(item.id)
          }}
          className={cn(
            'absolute left-2 top-2 flex h-5 w-5 items-center justify-center rounded-md transition-opacity',
            selected
              ? 'bg-accent opacity-100'
              : 'border border-white/50 bg-black/30 opacity-0 group-hover:opacity-100 hover:border-white hover:bg-black/50'
          )}
        >
          {selected && <Check size={13} strokeWidth={3} className="text-white" />}
        </button>

        <button
          onClick={(event) => {
            event.stopPropagation()
            toggleFavorite(item.id)
          }}
          title={item.favorite ? '取消收藏' : '收藏'}
          className={cn(
            'absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-md bg-black/40 backdrop-blur-sm transition-opacity',
            item.favorite ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          )}
        >
          <Star
            size={13}
            className={item.favorite ? 'fill-gold text-gold' : 'text-white/85'}
          />
        </button>

        <div
          className={cn(
            'absolute bottom-2 right-2 rounded-md px-1.5 py-1 text-[10.5px] leading-none tabular-nums',
            score !== undefined
              ? 'bg-accent/85 text-white'
              : 'bg-black/40 text-white/85 backdrop-blur-sm'
          )}
          title={score !== undefined ? `相似度 ${Math.round(score * 100)}%` : undefined}
        >
          {score !== undefined ? `${Math.round(score * 100)}%` : formatTime(item.importedAt)}
        </div>
      </div>
    </div>
  )
}

function GalleryToolbar() {
  const sortKey = useUi((s) => s.sortKey)
  const setSortKey = useUi((s) => s.setSortKey)
  const viewMode = useUi((s) => s.viewMode)
  const setViewMode = useUi((s) => s.setViewMode)
  const importImages = useLibrary((s) => s.importImages)
  const searchQuery = useLibrary((s) => s.searchQuery)

  // 「按相似度排序」只在有搜索结果时才有意义
  const sortKeys = (Object.keys(SORT_LABELS) as SortKey[]).filter(
    (key) => key !== 'similar' || searchQuery !== null
  )
  const [sortOpen, setSortOpen] = useState(false)
  const sortRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!sortOpen) return
    const onPointerDown = (event: MouseEvent) => {
      if (!sortRef.current?.contains(event.target as Node)) setSortOpen(false)
    }
    window.addEventListener('mousedown', onPointerDown)
    return () => window.removeEventListener('mousedown', onPointerDown)
  }, [sortOpen])

  return (
    <div className="flex h-12 shrink-0 items-center gap-2 px-4">
      <button
        onClick={() => importImages('files')}
        className="flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-[12.5px] font-medium text-white transition-colors hover:bg-[#3d87ff]"
      >
        <Upload size={13} />
        导入
      </button>
      <button
        title="导入文件夹"
        onClick={() => importImages('folder')}
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-card text-t2 transition-colors hover:text-t1"
      >
        <FolderOpen size={14} />
      </button>

      <div ref={sortRef} className="relative ml-1">
        <button
          onClick={() => setSortOpen((open) => !open)}
          className="flex h-8 items-center gap-2 rounded-lg border border-line bg-card px-3 text-[12.5px] text-t1 transition-colors hover:border-[#2a3648]"
        >
          {SORT_LABELS[sortKey]}
          <ChevronDown
            size={13}
            className={cn('text-t2 transition-transform', sortOpen && 'rotate-180')}
          />
        </button>
        {sortOpen && (
          <div className="absolute left-0 top-9 z-30 w-36 rounded-lg border border-line bg-panel p-1 shadow-xl">
            {sortKeys.map((key) => (
              <button
                key={key}
                onClick={() => {
                  setSortKey(key)
                  useLibrary.getState().resort(key)
                  setSortOpen(false)
                }}
                className={cn(
                  'flex h-8 w-full items-center rounded-md px-2.5 text-left text-[12.5px] transition-colors',
                  key === sortKey
                    ? 'bg-accent-soft text-white'
                    : 'text-t2 hover:bg-hover hover:text-t1'
                )}
              >
                {SORT_LABELS[key]}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="ml-auto flex items-center gap-1 rounded-lg border border-line bg-card p-1">
        {VIEW_BUTTONS.map(({ key, icon: Icon, title }) => (
          <button
            key={key}
            title={title}
            onClick={() => setViewMode(key)}
            className={cn(
              'flex h-6 w-7 items-center justify-center rounded-md transition-colors',
              viewMode === key ? 'bg-accent text-white' : 'text-t2 hover:text-t1'
            )}
          >
            <Icon size={14} strokeWidth={1.9} />
          </button>
        ))}
      </div>
    </div>
  )
}

function ListView({ items }: { items: ImageItem[] }) {
  const selected = useUi((s) => s.selected)
  const toggleSelect = useUi((s) => s.toggleSelect)
  const openViewer = useUi((s) => s.openViewer)
  const toggleFavorite = useLibrary((s) => s.toggleFavorite)
  const searchScores = useLibrary((s) => s.searchScores)

  return (
    <div className="space-y-1">
      {items.map((item) => {
        const isSelected = selected.includes(item.id)
        return (
          <div
            key={item.id}
            onClick={() => openViewer(item.id)}
            className={cn(
              'group flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 transition-colors',
              isSelected ? 'bg-accent-soft' : 'hover:bg-hover'
            )}
          >
            <button
              type="button"
              title={isSelected ? '取消选择' : '选择'}
              aria-pressed={isSelected}
              onClick={(event) => {
                event.stopPropagation()
                toggleSelect(item.id)
              }}
              className={cn(
                'flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border transition-colors',
                isSelected
                  ? 'border-accent bg-accent'
                  : 'border-line hover:border-t2'
              )}
            >
              {isSelected && (
                <Check size={12} strokeWidth={3} className="text-white" />
              )}
            </button>
            <img
              src={item.thumbUrl}
              alt={item.filename}
              loading="lazy"
              draggable={false}
              className="h-11 w-11 shrink-0 rounded-md object-cover"
            />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] text-t1">{item.filename}</div>
              <div className="truncate text-[11.5px] text-t2">
                {item.caption ?? '等待生成描述'}
              </div>
            </div>
            <button
              onClick={(event) => {
                event.stopPropagation()
                toggleFavorite(item.id)
              }}
              className="shrink-0 p-1"
            >
              <Star
                size={14}
                className={item.favorite ? 'fill-gold text-gold' : 'text-t2 opacity-0 group-hover:opacity-100'}
              />
            </button>
            <div className="flex shrink-0 items-center gap-2 tabular-nums text-[11.5px] text-t2">
              {searchScores[item.id] !== undefined && (
                <span className="text-accent">
                  {Math.round(searchScores[item.id] * 100)}%
                </span>
              )}
              <span>{formatTime(item.importedAt)}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function EmptyState() {
  const importImages = useLibrary((s) => s.importImages)
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 pb-24">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-line bg-card text-t2">
        <ImageIcon size={26} strokeWidth={1.6} />
      </div>
      <div className="text-center">
        <div className="text-[15px] text-t1">这里还没有图片</div>
        <div className="mt-1 text-[12px] text-t2">
          导入图片后会自动生成缩略图、AI 描述与人脸索引
        </div>
      </div>
      <button
        onClick={() => importImages('files')}
        className="flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#3d87ff]"
      >
        <Upload size={14} />
        导入图片
      </button>
    </div>
  )
}

function ImportProgressCard() {
  const importing = useLibrary((s) => s.importing)
  if (!importing) return null
  const percent =
    importing.total > 0
      ? Math.min(100, Math.round((importing.processed / importing.total) * 100))
      : 0

  return (
    <div className="absolute bottom-5 right-5 z-20 w-[290px] rounded-xl border border-line bg-panel p-3.5 shadow-[0_12px_40px_rgba(0,0,0,.5)]">
      <div className="flex items-center justify-between text-[12px]">
        <span className="text-t1">正在导入图片…</span>
        <span className="tabular-nums text-t2">
          {importing.processed} / {importing.total}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-card">
        <div
          className="h-full rounded-full bg-accent transition-all duration-200"
          style={{ width: `${percent}%` }}
        />
      </div>
      <div className="mt-2 flex gap-3 text-[11px] text-t2">
        <span className="text-emerald-400">成功 {importing.imported}</span>
        <span>跳过 {importing.skipped}</span>
        {importing.failed > 0 && <span className="text-[#F87171]">失败 {importing.failed}</span>}
      </div>
      {importing.current && (
        <div className="mt-1.5 truncate text-[11px] text-t2">{importing.current}</div>
      )}
    </div>
  )
}

export function Gallery() {
  const viewMode = useUi((s) => s.viewMode)
  const selected = useUi((s) => s.selected)
  const clearSelection = useUi((s) => s.clearSelection)
  const items = useLibrary((s) => s.items)
  const loading = useLibrary((s) => s.loading)
  const deleteSelected = useLibrary((s) => s.deleteSelected)
  const searchQuery = useLibrary((s) => s.searchQuery)
  const searching = useLibrary((s) => s.searching)
  const clearSearch = useLibrary((s) => s.clearSearch)
  const faceLibraryOpen = useUi((s) => s.faceLibraryOpen)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [albumDialogOpen, setAlbumDialogOpen] = useState(false)
  const [tagDialogOpen, setTagDialogOpen] = useState(false)
  const moveTick = useUi((s) => s.moveTick)
  const deleteTick = useUi((s) => s.deleteTick)

  useEffect(() => {
    if (moveTick > 0 && useUi.getState().selected.length > 0) {
      setAlbumDialogOpen(true)
    }
  }, [moveTick])

  useEffect(() => {
    if (deleteTick > 0 && useUi.getState().selected.length > 0) {
      setDeleteDialogOpen(true)
    }
  }, [deleteTick])

  const runDelete = async (mode: DeleteMode) => {
    setDeleting(true)
    try {
      await deleteSelected(mode)
      setDeleteDialogOpen(false)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="relative flex h-full flex-col">
      <GalleryToolbar />

      {searchQuery && (
        <div className="flex shrink-0 items-center justify-between px-4 pb-1.5 text-[12px]">
          <span className="text-t2">
            搜索「<span className="text-t1">{searchQuery}</span>」
            {searching ? ' · 检索中…' : ` · ${items.length} 张结果`}
          </span>
          <button
            onClick={() => void clearSearch()}
            className="text-accent transition-opacity hover:opacity-80"
          >
            清除搜索
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 pb-6">
        {loading && items.length === 0 && (
          <div className="flex h-full items-center justify-center text-[12.5px] text-t2">
            加载中…
          </div>
        )}

        {!loading && items.length === 0 && !searchQuery && !faceLibraryOpen && (
          <EmptyState />
        )}

        {!loading && items.length === 0 && searchQuery && (
          <div className="flex h-full flex-col items-center justify-center gap-2 pb-24 text-center">
            <div className="text-[14px] text-t1">
              {searching ? '正在检索…' : '没有找到相关图片'}
            </div>
            <div className="text-[12px] text-t2">换个说法试试，或用更具体的描述</div>
          </div>
        )}

        {viewMode === 'masonry' && items.length > 0 && (
          <div className="columns-2 gap-3 md:columns-4 xl:columns-6">
            {items.map((item) => (
              <PhotoCard key={item.id} item={item} />
            ))}
          </div>
        )}

        {viewMode === 'grid' && items.length > 0 && (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
            {items.map((item) => (
              <div key={item.id} className="[&>div]:mb-0">
                <PhotoCard item={item} square />
              </div>
            ))}
          </div>
        )}

        {viewMode === 'list' && items.length > 0 && <ListView items={items} />}
      </div>

      <ImportProgressCard />

      {albumDialogOpen && selected.length > 0 && (
        <AddToAlbumDialog
          ids={[...selected]}
          onClose={() => setAlbumDialogOpen(false)}
        />
      )}

      {tagDialogOpen && selected.length > 0 && (
        <TagImagesDialog
          ids={[...selected]}
          onClose={() => setTagDialogOpen(false)}
        />
      )}

      {deleteDialogOpen && selected.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={() => {
            if (!deleting) setDeleteDialogOpen(false)
          }}
        >
          <div
            className="w-[430px] rounded-2xl border border-line bg-panel p-6 shadow-[0_30px_80px_rgba(0,0,0,.6)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F87171]/10 text-[#F87171]">
                <Trash2 size={17} />
              </div>
              <div>
                <div className="text-[15px] font-semibold text-t1">
                  删除 {selected.length} 张图片？
                </div>
                <div className="mt-1.5 text-[12px] leading-relaxed text-t2">
                  仅从库中移除：删除索引、描述和缩略图，保留本地原图文件。
                  <br />
                  彻底删除：同时删除库内原图以及导入时的源文件，
                  <span className="text-[#F87171]">不可恢复</span>。
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2">
              <button
                disabled={deleting}
                onClick={() => void runDelete('remove')}
                className="h-10 rounded-lg border border-line text-[13px] text-t1 transition-colors hover:bg-hover disabled:opacity-50"
              >
                仅从库中移除（保留文件）
              </button>
              <button
                disabled={deleting}
                onClick={() => void runDelete('purge')}
                className="h-10 rounded-lg bg-[#F87171] text-[13px] font-medium text-white transition-colors hover:bg-[#e35d5d] disabled:opacity-50"
              >
                彻底删除（含源文件）
              </button>
            </div>

            <div className="mt-3 flex justify-center">
              <button
                disabled={deleting}
                onClick={() => setDeleteDialogOpen(false)}
                className="text-[12px] text-t2 transition-colors hover:text-t1"
              >
                取消
              </button>
            </div>
          </div>
        </div>
      )}

      {selected.length > 0 && (
        <div className="pointer-events-none absolute bottom-5 left-1/2 z-10 -translate-x-1/2">
          <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-line bg-panel/95 px-4 py-2 shadow-xl backdrop-blur">
            <span className="text-[12px] text-t1">已选 {selected.length} 张</span>
            <span className="h-3 w-px bg-line" />
            <button
              onClick={clearSelection}
              className="text-[12px] text-t2 transition-colors hover:text-t1"
            >
              取消选择
            </button>
            <span className="h-3 w-px bg-line" />
            <button
              onClick={() => setAlbumDialogOpen(true)}
              className="flex items-center gap-1 text-[12px] text-t1 transition-colors hover:text-accent"
            >
              <FolderInput size={12} />
              移动到相册
            </button>
            <span className="h-3 w-px bg-line" />
            <button
              onClick={() => setTagDialogOpen(true)}
              className="flex items-center gap-1 text-[12px] text-t1 transition-colors hover:text-accent"
            >
              <Tags size={12} />
              添加标签
            </button>
            <span className="h-3 w-px bg-line" />
            <button
              onClick={() => setDeleteDialogOpen(true)}
              className="flex items-center gap-1 text-[12px] text-[#F87171] transition-opacity hover:opacity-80"
            >
              <Trash2 size={12} />
              删除
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
