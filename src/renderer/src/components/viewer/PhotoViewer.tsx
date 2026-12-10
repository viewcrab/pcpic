import { useEffect, useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Search,
  Sparkles,
  Star,
  X
} from 'lucide-react'
import { cn } from '@renderer/lib/cn'
import { useUi } from '@renderer/store/ui'
import { useLibrary } from '@renderer/store/library'

const MIN_SCALE = 1
const MAX_SCALE = 2
const WHEEL_STEP = 1.12

interface ViewTransform {
  scale: number
  x: number
  y: number
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export function PhotoViewer() {
  const viewerId = useUi((s) => s.viewerId)
  const closeViewer = useUi((s) => s.closeViewer)
  const openViewer = useUi((s) => s.openViewer)
  const items = useLibrary((s) => s.items)
  const item = items.find((entry) => entry.id === viewerId)
  const toggleFavorite = useLibrary((s) => s.toggleFavorite)
  const searchSimilar = useLibrary((s) => s.searchSimilar)

  const currentIndex = item ? items.findIndex((entry) => entry.id === item.id) : -1
  const hasPrev = currentIndex > 0
  const hasNext = currentIndex >= 0 && currentIndex < items.length - 1

  const goPrev = () => {
    if (hasPrev) openViewer(items[currentIndex - 1].id)
  }
  const goNext = () => {
    if (hasNext) openViewer(items[currentIndex + 1].id)
  }

  const containerRef = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<ViewTransform>({ scale: 1, x: 0, y: 0 })
  const viewRef = useRef(view)
  viewRef.current = view

  const [dragging, setDragging] = useState(false)
  const dragRef = useRef<{
    startX: number
    startY: number
    originX: number
    originY: number
  } | null>(null)

  // 切换图片时复位缩放与位移
  useEffect(() => {
    setView({ scale: 1, x: 0, y: 0 })
    setDragging(false)
    dragRef.current = null
  }, [viewerId])

  // 滚轮缩放：以指针位置为中心，范围 1x ~ 2x
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const rect = el.getBoundingClientRect()
      const pointerX = event.clientX - rect.left - rect.width / 2
      const pointerY = event.clientY - rect.top - rect.height / 2
      const prev = viewRef.current

      const factor = event.deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP
      const nextScale = clamp(prev.scale * factor, MIN_SCALE, MAX_SCALE)
      if (Math.abs(nextScale - prev.scale) < 0.001) return

      if (nextScale <= MIN_SCALE + 0.001) {
        setView({ scale: MIN_SCALE, x: 0, y: 0 })
        return
      }

      const ratio = nextScale / prev.scale
      const maxX = (rect.width * (nextScale - 1)) / 2
      const maxY = (rect.height * (nextScale - 1)) / 2
      setView({
        scale: nextScale,
        x: clamp(pointerX - (pointerX - prev.x) * ratio, -maxX, maxX),
        y: clamp(pointerY - (pointerY - prev.y) * ratio, -maxY, maxY)
      })
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [viewerId])

  const startDrag = (event: React.MouseEvent) => {
    if (viewRef.current.scale <= MIN_SCALE) return
    event.preventDefault()
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: viewRef.current.x,
      originY: viewRef.current.y
    }
    setDragging(true)
  }

  // 放大后拖拽平移（限制在缩放后的可视范围内）
  useEffect(() => {
    if (!dragging) return

    const onMove = (event: MouseEvent) => {
      const drag = dragRef.current
      const el = containerRef.current
      const scale = viewRef.current.scale
      if (!drag || !el || scale <= MIN_SCALE) return
      const rect = el.getBoundingClientRect()
      const maxX = (rect.width * (scale - 1)) / 2
      const maxY = (rect.height * (scale - 1)) / 2
      setView({
        scale,
        x: clamp(drag.originX + event.clientX - drag.startX, -maxX, maxX),
        y: clamp(drag.originY + event.clientY - drag.startY, -maxY, maxY)
      })
    }

    const onUp = () => {
      dragRef.current = null
      setDragging(false)
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [dragging])

  // ← / → 切换上一张、下一张
  useEffect(() => {
    if (!viewerId) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      const list = useLibrary.getState().items
      const index = list.findIndex((entry) => entry.id === viewerId)
      if (index < 0) return
      const next = event.key === 'ArrowLeft' ? index - 1 : index + 1
      if (next >= 0 && next < list.length) {
        event.preventDefault()
        useUi.getState().openViewer(list[next].id)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [viewerId])

  if (!viewerId || !item) return null

  const captionText =
    item.caption ??
    (item.aiState === 'failed'
      ? 'AI 描述生成失败，可在设置中重试'
      : 'AI 正在生成描述…')

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#05070b]/90 backdrop-blur-sm"
      onClick={closeViewer}
    >
      <div className="flex h-12 shrink-0 items-center justify-between px-5">
        <div className="truncate text-[12.5px] text-t1">{item.filename}</div>
        <button
          onClick={closeViewer}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-t2 transition-colors hover:bg-hover hover:text-t1"
        >
          <X size={16} />
        </button>
      </div>

      <div
        ref={containerRef}
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-8 pb-4"
        onClick={(event) => {
          event.stopPropagation()
          // 点击图片以外的空白背景关闭预览
          if (event.target === event.currentTarget) closeViewer()
        }}
      >
        <img
          src={item.fullUrl}
          alt={item.caption ?? item.filename}
          draggable={false}
          onMouseDown={startDrag}
          style={{
            transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
            transition: dragging ? 'none' : 'transform 90ms ease-out'
          }}
          className={cn(
            'max-h-full max-w-full select-none rounded-xl object-contain shadow-[0_30px_80px_rgba(0,0,0,.6)]',
            view.scale > MIN_SCALE && (dragging ? 'cursor-grabbing' : 'cursor-grab')
          )}
        />

        {view.scale > MIN_SCALE + 0.01 && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-[11px] tabular-nums text-white/80 backdrop-blur-sm">
            {Math.round(view.scale * 100)}% · 拖拽平移
          </div>
        )}
      </div>

      <div
        className="shrink-0 border-t border-line/70 bg-panel/80 px-6 py-4 backdrop-blur"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-3.5">
          <Sparkles
            size={15}
            className={item.caption ? 'shrink-0 text-gold' : 'shrink-0 text-t2'}
          />
          <div
            className={
              item.aiState === 'failed' && !item.caption
                ? 'min-w-0 flex-1 text-[12.5px] text-[#F87171]'
                : 'min-w-0 flex-1 text-[12.5px] text-t1'
            }
          >
            {captionText}
          </div>
          <div className="shrink-0 text-[11.5px] tabular-nums text-t2">
            {item.width} × {item.height} · {formatSize(item.size)}
          </div>
          <button
            onClick={() => {
              closeViewer()
              void searchSimilar(item.id)
            }}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-t2 transition-colors hover:bg-hover hover:text-t1"
            title="以图搜图"
          >
            <Search size={15} />
          </button>
          <button
            onClick={() => toggleFavorite(item.id)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-hover"
            title={item.favorite ? '取消收藏' : '收藏'}
          >
            <Star
              size={15}
              className={item.favorite ? 'fill-gold text-gold' : 'text-t2'}
            />
          </button>

          <span className="mx-1 h-4 w-px bg-line" />

          <div className="flex items-center gap-1">
            <button
              onClick={goPrev}
              disabled={!hasPrev}
              title="上一张（←）"
              className="flex h-8 items-center gap-0.5 rounded-lg px-2 text-[12px] text-t2 transition-colors hover:bg-hover hover:text-t1 disabled:pointer-events-none disabled:opacity-35"
            >
              <ChevronLeft size={15} />
              上一张
            </button>
            <span className="min-w-[42px] text-center text-[11px] tabular-nums text-t2">
              {currentIndex + 1} / {items.length}
            </span>
            <button
              onClick={goNext}
              disabled={!hasNext}
              title="下一张（→）"
              className="flex h-8 items-center gap-0.5 rounded-lg px-2 text-[12px] text-t2 transition-colors hover:bg-hover hover:text-t1 disabled:pointer-events-none disabled:opacity-35"
            >
              下一张
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
