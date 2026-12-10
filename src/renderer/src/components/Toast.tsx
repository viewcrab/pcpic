import { useUi } from '@renderer/store/ui'

export function Toast() {
  const toast = useUi((s) => s.toast)
  if (!toast) return null
  return (
    <div className="pointer-events-none fixed bottom-7 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-line bg-panel px-4 py-2.5 text-[12.5px] text-t1 shadow-[0_10px_40px_rgba(0,0,0,.5)]">
      {toast}
    </div>
  )
}
