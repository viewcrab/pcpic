import { useEffect, useRef, useState } from 'react'
import { Camera, Loader2, Trash2, UserRound } from 'lucide-react'
import type { PersonRecord } from '@shared/persons'
import { cn } from '@renderer/lib/cn'
import { useUi } from '@renderer/store/ui'
import { inputClass } from '../settings/controls'

function errorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error)
  return raw.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
}

export function FaceLibraryPanel() {
  const closeFaceLibrary = useUi((s) => s.closeFaceLibrary)
  const showToast = useUi((s) => s.showToast)

  const [persons, setPersons] = useState<PersonRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let cancelled = false
    window.api
      .listPersons()
      .then((list) => {
        if (!cancelled) setPersons(list)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorMessage(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  const pickFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0] ?? null
    if (preview) URL.revokeObjectURL(preview)
    setFile(picked)
    setPreview(picked ? URL.createObjectURL(picked) : null)
    setError('')
    event.target.value = ''
  }

  const save = async () => {
    if (!file || !name.trim()) return
    setSaving(true)
    setError('')
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      const person = await window.api.enrollPerson({
        name: name.trim(),
        description: description.trim(),
        image: bytes
      })
      setPersons((prev) => [person, ...prev])
      if (preview) URL.revokeObjectURL(preview)
      setFile(null)
      setPreview(null)
      setName('')
      setDescription('')
      showToast(`已录入人物「${person.name}」`)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const remove = async (id: string) => {
    try {
      await window.api.deletePerson(id)
      setPersons((prev) => prev.filter((person) => person.id !== id))
      setConfirmId(null)
      showToast('已删除该人物')
    } catch (err) {
      showToast(`删除失败：${errorMessage(err)}`)
    }
  }

  return (
    <div className="absolute right-0 top-0 z-30 flex h-full w-[460px] max-w-[92%] flex-col border-l border-line bg-panel shadow-[-24px_0_60px_rgba(0,0,0,.45)]">
      <div className="flex shrink-0 items-center justify-between px-6 pb-3 pt-6">
        <h2 className="text-[22px] font-bold tracking-wide text-t1">人脸库</h2>
        <button
          onClick={closeFaceLibrary}
          className="text-[12.5px] text-t2 transition-colors hover:text-t1"
        >
          完成
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-6 pb-6">
        <div className="rounded-xl border border-line bg-card/40 p-4">
          <div className="flex items-start gap-4">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="relative flex h-[84px] w-[84px] shrink-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border border-dashed border-line bg-card text-t2 transition-colors hover:border-accent/50 hover:text-t1"
            >
              {preview ? (
                <img src={preview} alt="预览" className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <>
                  <Camera size={18} />
                  <span className="text-[10.5px]">选择照片</span>
                </>
              )}
            </button>

            <div className="min-w-0 flex-1 space-y-2">
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="姓名（必填）"
                maxLength={30}
                className={cn(inputClass, 'h-9')}
              />
              <input
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="描述，如：家人 / 同事 / 备注"
                maxLength={300}
                className={cn(inputClass, 'h-9')}
              />
            </div>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={pickFile}
          />

          {error && (
            <div className="mt-2 text-[11.5px] leading-relaxed text-[#F87171]">{error}</div>
          )}

          <button
            onClick={() => void save()}
            disabled={saving || !file || !name.trim()}
            className="mt-3 flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-accent text-[13px] font-medium text-white transition-colors hover:bg-[#3d87ff] disabled:opacity-40"
          >
            {saving && <Loader2 size={14} className="animate-spin" />}
            {saving ? '识别中…' : '保存人物'}
          </button>

          <div className="mt-2 text-[11px] leading-relaxed text-t2">
            录入后，新生成的图片描述会自动带上人物姓名。
          </div>
        </div>

        <div className="mb-2 mt-6 flex items-center justify-between">
          <div className="text-[13px] font-semibold text-t1">已录入</div>
          <div className="text-[11.5px] tabular-nums text-t2">{persons.length} 人</div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-[12px] text-t2">加载中…</div>
        ) : persons.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line py-10 text-center">
            <UserRound size={22} className="text-t2" />
            <div className="text-[12.5px] text-t1">还没有录入人物</div>
            <div className="text-[11.5px] text-t2">上传一张清晰的正脸照片并填写姓名</div>
          </div>
        ) : (
          <div className="space-y-2">
            {persons.map((person) => (
              <div
                key={person.id}
                className="flex items-center gap-3 rounded-xl border border-line bg-card/40 p-3"
              >
                <img
                  src={person.avatarUrl}
                  alt={person.name}
                  className="h-12 w-12 shrink-0 rounded-full bg-card object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] text-t1">{person.name}</div>
                  <div className="truncate text-[11.5px] text-t2">
                    {person.description || '未填写描述'}
                  </div>
                </div>

                {confirmId === person.id ? (
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      onClick={() => void remove(person.id)}
                      className="text-[11.5px] text-[#F87171]"
                    >
                      确认删除
                    </button>
                    <button
                      onClick={() => setConfirmId(null)}
                      className="text-[11.5px] text-t2 hover:text-t1"
                    >
                      取消
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmId(person.id)}
                    title="删除人物"
                    className="shrink-0 p-1.5 text-t2 transition-colors hover:text-[#F87171]"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
