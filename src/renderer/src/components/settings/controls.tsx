import { useState, type ReactNode } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { cn } from '@renderer/lib/cn'

export const inputClass =
  'h-9 w-full rounded-lg border border-line bg-card px-3 text-[12.5px] text-t1 outline-none transition-colors placeholder:text-t2/70 focus:border-accent/60'

export const btnPrimary =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-accent px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#3d87ff] active:bg-[#2570e6]'

export const btnGhost =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line px-4 text-[13px] text-t1 transition-colors hover:bg-hover'

export const btnGhostSm =
  'inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-line px-3 text-[12px] text-t1 transition-colors hover:bg-hover disabled:opacity-50'

export const btnDangerSm =
  'inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[#F87171]/40 px-3 text-[12px] text-[#F87171] transition-colors hover:bg-[#F87171]/10'

export function Section({
  title,
  children,
  className
}: {
  title: string
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn('py-2', className)}>
      <h3 className="mb-1 text-[13.5px] font-semibold text-t1">{title}</h3>
      <div>{children}</div>
    </section>
  )
}

export function SettingRow({
  title,
  desc,
  children,
  align = 'center'
}: {
  title: string
  desc?: string
  children?: ReactNode
  align?: 'center' | 'start'
}) {
  return (
    <div
      className={cn(
        'flex justify-between gap-6 py-3',
        align === 'center' ? 'items-center' : 'items-start'
      )}
    >
      <div className="min-w-0">
        <div className="text-[13px] text-t1">{title}</div>
        {desc && <div className="mt-0.5 text-[11.5px] leading-relaxed text-t2">{desc}</div>}
      </div>
      {children && <div className="flex shrink-0 items-center">{children}</div>}
    </div>
  )
}

export function Toggle({
  checked,
  onChange
}: {
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-6 w-10 shrink-0 rounded-full transition-colors',
        checked ? 'bg-accent' : 'bg-[#2a3342]'
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all',
          checked ? 'left-[18px]' : 'left-0.5'
        )}
      />
    </button>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div className="flex rounded-lg border border-line bg-card p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'h-8 min-w-[52px] rounded-md px-3.5 text-[12.5px] transition-colors',
            value === option.value
              ? 'bg-accent text-white'
              : 'text-t2 hover:text-t1'
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  suffix
}: {
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  suffix?: string
}) {
  return (
    <div className="flex items-center gap-3">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-1 w-[110px] cursor-pointer"
      />
      <span className="w-10 text-right text-[12px] tabular-nums text-t2">
        {value}
        {suffix}
      </span>
    </div>
  )
}

export function SecretInput({
  value,
  onChange,
  placeholder
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative w-[250px]">
      <input
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={cn(inputClass, 'pr-9')}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute right-2 top-1/2 -translate-y-1/2 text-t2 transition-colors hover:text-t1"
      >
        {visible ? <EyeOff size={14} /> : <Eye size={14} />}
      </button>
    </div>
  )
}

export function PathRow({
  value,
  actionLabel = '更改路径',
  onAction
}: {
  value: string
  actionLabel?: string
  onAction?: () => void
}) {
  return (
    <div className="flex items-center gap-4">
      <span className="max-w-[210px] truncate text-[12px] text-t2" title={value}>
        {value}
      </span>
      <button
        onClick={onAction}
        className="flex h-8 items-center gap-1.5 rounded-lg border border-line px-3 text-[12px] text-t1 transition-colors hover:bg-hover"
      >
        <span className="text-t2">·</span>
        {actionLabel}
      </button>
    </div>
  )
}

export function StatusDot({ tone }: { tone: 'ok' | 'warn' | 'error' | 'idle' }) {
  return (
    <span
      className={cn(
        'inline-block h-2 w-2 rounded-full',
        tone === 'ok' && 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,.6)]',
        tone === 'warn' && 'bg-amber-400',
        tone === 'error' && 'bg-[#F87171]',
        tone === 'idle' && 'bg-t2/50'
      )}
    />
  )
}

export function ProgressBar({ value, max }: { value: number; max: number }) {
  const percent = Math.min(100, Math.round((value / max) * 100))
  return (
    <div className="flex items-center gap-3">
      <div className="h-2 w-[150px] overflow-hidden rounded-full bg-card">
        <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
      </div>
      <span className="text-[11.5px] tabular-nums text-t2">
        {value} GB / {max} GB
      </span>
    </div>
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-md border border-line bg-card px-2 py-1 text-[11.5px] text-t1 shadow-[0_1px_0_rgba(0,0,0,.4)]">
      {children}
    </span>
  )
}
