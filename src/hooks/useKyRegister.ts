import { useCallback, useEffect, useState } from 'react'
import { missingFields, toInput, type KyForm, type KyRegister } from '../lib/kyRegister'
import { createLatest, errorText } from '../lib/latest'
import { monthBangkok } from '../utils/date'
import { useToast } from './useToast'

/**
 * One KY register page's behaviour: the month shown and its rows, and the
 * add form (blank, checked against the register's required fields, saved,
 * then the month reloaded). The page only lays out columns and inputs.
 */
export function useKyRegister<Row, Input>(register: KyRegister<Row, Input>, blank: () => KyForm<Input>) {
  const showToast = useToast()
  const [month, setMonth] = useState(() => monthBangkok())
  // With their month, so one month's rows never show or export as another's.
  const [shown, setShown] = useState<{ month: string; rows: Row[] }>({ month, rows: [] })
  const rows = shown.month === month ? shown.rows : []
  const [loading, setLoading] = useState(true)
  const [latest] = useState(createLatest)
  const [form, setForm] = useState<KyForm<Input> | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const outcome = await latest.run(register.list(month))
    if (outcome.status === 'stale') return
    setLoading(false)
    setShown({ month, rows: outcome.status === 'ok' ? outcome.value : [] })
    if (outcome.status === 'failed') showToast(errorText(outcome.error), 'error')
  }, [register, month, showToast, latest])

  useEffect(() => { load() }, [load])

  const save = async () => {
    if (!form) return
    if (missingFields(register, form).length > 0) { showToast('กรุณากรอกข้อมูลให้ครบ', 'error'); return }
    setSaving(true)
    try {
      await register.add(toInput(register, form))
      showToast('บันทึกสำเร็จ')
      setForm(null)
      load()
    } catch (e: unknown) { showToast((e as Error).message, 'error') }
    finally { setSaving(false) }
  }

  return {
    month, setMonth, rows, loading, reload: load,
    exportXlsx: () => {
      if (loading) { showToast('กำลังโหลดรายการ รอสักครู่', 'error'); return }
      register.exportXlsx(rows, month)
    },
    /** The add form while it is open. */
    form,
    open: () => setForm(blank()),
    close: () => setForm(null),
    set: (key: keyof KyForm<Input> & string, value: string) => setForm(f => (f ? { ...f, [key]: value } : f)),
    save, saving,
  }
}
