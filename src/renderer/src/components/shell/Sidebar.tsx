import type { ReactNode } from 'react'
import {
  Aperture,
  Clock,
  Folder,
  Images,
  Settings as SettingsIcon,
  Star,
  Users
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@renderer/lib/cn'
import { useUi } from '@renderer/store/ui'
import { useLibrary } from '@renderer/store/library'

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
        active
          ? 'bg-accent-soft text-white'
          : 'text-t2 hover:bg-hover hover:text-t1'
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

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <div className="mt-6 mb-2 px-4 text-[12px] font-semibold text-t1/85">{children}</div>
  )
}

const ALBUMS = [
  { key: 'album:travel', label: '2023 旅行' },
  { key: 'album:work', label: '工作项目' },
  { key: 'album:ui', label: 'UI 设计素材' },
  { key: 'album:family', label: '家庭' }
]

const TAGS = [
  { key: 'tag:landscape', label: '风景', color: '#4ADE80' },
  { key: 'tag:people', label: '人物', color: '#2DD4BF' },
  { key: 'tag:architecture', label: '建筑', color: '#F87171' },
  { key: 'tag:still', label: '静物', color: '#A78BFA' }
]

export function Sidebar() {
  const activeNav = useUi((s) => s.activeNav)
  const settingsOpen = useUi((s) => s.settingsOpen)
  const setActiveNav = useUi((s) => s.setActiveNav)
  const openSettings = useUi((s) => s.openSettings)
  const counts = useLibrary((s) => s.counts)

  const select = (key: string) => {
    setActiveNav(key)
    useUi.setState({ settingsOpen: false, faceLibraryOpen: false })
    if (key === 'persons') useUi.getState().openFaceLibrary()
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

        <SectionTitle>相册</SectionTitle>
        <div className="space-y-0.5">
          {ALBUMS.map((album) => (
            <NavItem
              key={album.key}
              icon={Folder}
              label={album.label}
              active={!settingsOpen && activeNav === album.key}
              onClick={() => select(album.key)}
            />
          ))}
        </div>

        <SectionTitle>标签</SectionTitle>
        <div className="space-y-0.5">
          {TAGS.map((tag) => (
            <button
              key={tag.key}
              onClick={() => select(tag.key)}
              className={cn(
                'relative mx-2 flex h-9 w-[calc(100%-16px)] items-center gap-2.5 rounded-lg px-3 text-[13px] transition-colors',
                !settingsOpen && activeNav === tag.key
                  ? 'bg-accent-soft text-white'
                  : 'text-t2 hover:bg-hover hover:text-t1'
              )}
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: tag.color }}
              />
              <span className="truncate">{tag.label}</span>
            </button>
          ))}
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
    </aside>
  )
}
