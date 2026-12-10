import { useEffect, useRef, useState } from 'react'
import { Bell, Camera, Crown, Search } from 'lucide-react'
import { cn } from '@renderer/lib/cn'
import { useLibrary } from '@renderer/store/library'

export function TopBar() {
  const searchRef = useRef<HTMLInputElement>(null)
  const searchText = useLibrary((s) => s.searchText)
  const pickAndSearchImage = useLibrary((s) => s.pickAndSearchImage)
  const searchByImageFile = useLibrary((s) => s.searchByImageFile)
  const searching = useLibrary((s) => s.searching)
  const [query, setQuery] = useState('')
  const [dragOver, setDragOver] = useState(false)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <header className="drag flex h-14 shrink-0 items-center border-b border-line px-4">
      <div
        className="no-drag relative ml-1 w-[min(480px,42vw)]"
        onDragOver={(event) => {
          event.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          event.preventDefault()
          setDragOver(false)
          const file = event.dataTransfer.files?.[0]
          if (file) void searchByImageFile(file)
        }}
      >
        <Search
          size={15}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-t2"
        />
        <input
          ref={searchRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.currentTarget.blur()
              void searchText(query)
            }
          }}
          placeholder={dragOver ? '松开以搜索相似图片…' : '搜索图片、文件夹或标签…'}
          className={cn(
            'h-9 w-full rounded-lg border border-line bg-card pl-9 pr-[88px] text-[13px] text-t1 outline-none transition-colors placeholder:text-t2/80 focus:border-accent/60',
            dragOver && 'border-accent/70 bg-accent-soft/40'
          )}
        />
        <button
          type="button"
          title="上传图片搜索相似图片"
          disabled={searching}
          onClick={() => void pickAndSearchImage()}
          className="absolute right-[54px] top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-t2 transition-colors hover:bg-hover hover:text-t1 disabled:opacity-50"
        >
          <Camera size={15} strokeWidth={1.9} />
        </button>
        <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-line bg-app/60 px-1.5 py-0.5 text-[10px] text-t2">
          Ctrl K
        </kbd>
      </div>

      <div className="no-drag ml-auto flex items-center gap-2.5 pr-[140px]">
        <button className="relative flex h-9 w-9 items-center justify-center rounded-lg text-t2 transition-colors hover:bg-hover hover:text-t1">
          <Bell size={17} strokeWidth={1.8} />
          <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#F87171] ring-2 ring-app" />
        </button>

        <button className="flex h-8 items-center gap-1.5 rounded-lg border border-gold/35 bg-gold/10 px-3 text-[12px] font-medium text-gold transition-colors hover:bg-gold/15">
          <Crown size={13} strokeWidth={2} />
          Pro
        </button>

        <button className="relative flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#5b6b8c] to-[#2c3a52] text-[12px] font-semibold text-white ring-1 ring-white/10">
          M
          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-app" />
        </button>
      </div>
    </header>
  )
}
