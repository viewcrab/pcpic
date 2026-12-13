export type ShortcutAction =
  | 'newAlbum'
  | 'moveToAlbum'
  | 'toggleView'
  | 'search'
  | 'preview'
  | 'deleteSelected'
  | 'importImages'
  | 'openSettings'

export interface ShortcutDef {
  action: ShortcutAction
  label: string
  hint: string
  defaultKey: string
}

export const SHORTCUT_DEFS: ShortcutDef[] = [
  { action: 'newAlbum', label: '新建相册', hint: '创建相册', defaultKey: 'Ctrl+N' },
  {
    action: 'moveToAlbum',
    label: '批量移动',
    hint: '把选中的图片移动到相册',
    defaultKey: 'Ctrl+M'
  },
  {
    action: 'toggleView',
    label: '切换视图',
    hint: '网格 / 瀑布流 / 列表',
    defaultKey: 'Ctrl+Tab'
  },
  { action: 'search', label: '搜索', hint: '聚焦搜索框', defaultKey: 'Ctrl+K' },
  { action: 'preview', label: '预览大图', hint: '预览选中的图片', defaultKey: 'Space' },
  {
    action: 'deleteSelected',
    label: '删除所选',
    hint: '打开删除确认',
    defaultKey: 'Delete'
  },
  {
    action: 'importImages',
    label: '导入图片',
    hint: '打开导入对话框',
    defaultKey: 'Ctrl+I'
  },
  {
    action: 'openSettings',
    label: '打开设置',
    hint: '打开设置面板',
    defaultKey: 'Ctrl+,'
  }
]

export const DEFAULT_SHORTCUTS = Object.fromEntries(
  SHORTCUT_DEFS.map((item) => [item.action, item.defaultKey])
) as Record<ShortcutAction, string>

function normalizeKey(key: string): string {
  if (key === ' ') return 'Space'
  if (key === 'Esc') return 'Escape'
  if (key.length === 1) return key.toUpperCase()
  return key
}

/** 键盘事件 → "Ctrl+Shift+K" 形式的组合键 */
export function comboFromEvent(event: KeyboardEvent): string {
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(event.key)) return ''
  const parts: string[] = []
  if (event.ctrlKey) parts.push('Ctrl')
  if (event.altKey) parts.push('Alt')
  if (event.shiftKey) parts.push('Shift')
  if (event.metaKey) parts.push('Meta')
  parts.push(normalizeKey(event.key))
  return parts.join('+')
}

/** 允许：带修饰键的组合，或 Delete / Backspace / Space / Tab / Enter */
export function isValidCombo(combo: string): boolean {
  if (!combo) return false
  const parts = combo.split('+')
  const key = parts[parts.length - 1]
  if (parts.length > 1) return true
  return ['Delete', 'Backspace', 'Space', 'Tab', 'Enter'].includes(key)
}
