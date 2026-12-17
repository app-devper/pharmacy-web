import { useEffect, useMemo, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useDrugs } from '../hooks/useDrugs'
import { useToast } from '../hooks/useToast'
import { createStockCount, getStockCounts } from '../api/stockCounts'
import LotPicker from '../components/stock/LotPicker'
import Modal from '../components/ui/Modal'
import type { LotTarget } from '../types/stockAdjustment'
import type { StockCount } from '../types/stockCount'
import { parseCount } from '../lib/stockInput'
import Button from '../components/ui/Button'
import Spinner from '../components/ui/Spinner'
import { fmtDateTime } from '../utils/formatters'

type CountInputs = Record<string, string>

export default function StockCountPage() {
  const { drugs, loading, stockChanged } = useDrugs()
  const showToast = useToast()
  const [counts, setCounts] = useState<StockCount[]>([])
  const [countInputs, setCountInputs] = useState<CountInputs>({})
  const [search, setSearch] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    getStockCounts()
      .then(setCounts)
      .catch(e => showToast((e as Error).message, 'error'))
  }, [showToast])

  const filteredDrugs = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return drugs
    return drugs.filter(d =>
      d.name.toLowerCase().includes(q) ||
      d.generic_name.toLowerCase().includes(q) ||
      d.barcode.includes(q)
    )
  }, [drugs, search])

  // Virtualize table rows — only render what the user can see. Row heights
  // are uniform (~52px) so measureElement+estimateSize give accurate offsets
  // even for thousands of drugs. Padding rows keep scrollbar accurate.
  const scrollRef = useRef<HTMLDivElement>(null)
  const rowVirtualizer = useVirtualizer({
    count: filteredDrugs.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 52,
    overscan: 10,
  })
  const virtualItems = rowVirtualizer.getVirtualItems()
  const totalSize = rowVirtualizer.getTotalSize()
  const paddingTop    = virtualItems.length > 0 ? virtualItems[0].start : 0
  const paddingBottom = virtualItems.length > 0 ? totalSize - virtualItems[virtualItems.length - 1].end : 0

  const draftItems = useMemo(() => {
    return drugs.flatMap(drug => {
      const raw = countInputs[drug.id]
      const counted = raw ? parseCount(raw) : null
      if (counted === null) return []
      return [{
        drug,
        counted,
        delta: counted - drug.stock,
      }]
    })
  }, [countInputs, drugs])

  // Typed, but not a count: saving stops on these rather than leaving them out.
  const badCounts = useMemo(
    () => drugs.filter(d => countInputs[d.id] && parseCount(countInputs[d.id]) === null),
    [countInputs, drugs],
  )

  const changedItems = draftItems.filter(item => item.delta !== 0)
  const totalAbsDelta = changedItems.reduce((sum, item) => sum + Math.abs(item.delta), 0)

  const setCount = (drugId: string, value: string) => {
    setCountInputs(prev => ({ ...prev, [drugId]: value }))
  }

  const fillVisibleFromSystem = () => {
    setCountInputs(prev => {
      const next = { ...prev }
      // An oversold drug has negative stock, which nobody can count.
      for (const drug of filteredDrugs) if (drug.stock >= 0) next[drug.id] = String(drug.stock)
      return next
    })
  }

  const clearDraft = () => {
    setCountInputs({})
    setNote('')
  }

  // Counts above system stock need a lot for lot-tracked drugs (ADR-0007):
  // saving first asks for those lots, then submits.
  const increases = draftItems.filter(item => item.delta > 0)
  const [lotStep, setLotStep] = useState(false)
  const [lotChoices, setLotChoices] = useState<Record<string, { target: LotTarget | null; needed: boolean }>>({})
  const lotsReady = increases.every(item => {
    const c = lotChoices[item.drug.id]
    return c !== undefined && (!c.needed || c.target !== null)
  })

  const handleSave = async () => {
    if (badCounts.length > 0) {
      const names = badCounts.slice(0, 3).map(d => d.name).join(', ')
      const more = badCounts.length > 3 ? ` และอีก ${badCounts.length - 3} รายการ` : ''
      showToast(`จำนวนที่นับต้องเป็นจำนวนเต็ม 0 ขึ้นไป: ${names}${more}`, 'error')
      return
    }
    if (draftItems.length === 0) {
      showToast('กรุณากรอกจำนวนที่นับได้อย่างน้อย 1 รายการ', 'error')
      return
    }
    if (increases.length > 0 && !lotStep) {
      setLotChoices({})
      setLotStep(true)
      return
    }
    if (!window.confirm(`ยืนยันบันทึกรอบตรวจนับ ${draftItems.length} รายการ?`)) return

    setSaving(true)
    try {
      const saved = await createStockCount({
        note,
        items: draftItems.map(item => ({
          drug_id: item.drug.id,
          counted: item.counted,
          lot: item.delta > 0 ? lotChoices[item.drug.id]?.target ?? undefined : undefined,
        })),
      })
      setLotStep(false)
      showToast(`บันทึก ${saved.count_no} สำเร็จ`, 'success')
      setCounts(prev => [saved, ...prev].slice(0, 20))
      clearDraft()
      stockChanged()
    } catch (e) {
      showToast((e as Error).message, 'error')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Spinner />

  return (
    <div className="h-full flex flex-col bg-gray-50">
      <div className="bg-white border-b border-gray-100 px-6 py-4 flex items-center gap-3 shrink-0">
        <div>
          <h1 className="text-lg font-bold text-gray-800">ตรวจนับสต็อก</h1>
          <p className="text-xs text-gray-400 mt-0.5">บันทึกยอดนับจริงและสร้าง adjustment audit อัตโนมัติ</p>
        </div>
        <div className="flex-1" />
        <Button variant="secondary" onClick={fillVisibleFromSystem}>เติมตามระบบ</Button>
        <Button variant="secondary" onClick={clearDraft}>ล้าง</Button>
        <Button onClick={handleSave} disabled={saving || (draftItems.length === 0 && badCounts.length === 0)}>
          {saving ? 'กำลังบันทึก…' : 'บันทึกรอบตรวจนับ'}
        </Button>
      </div>

      <div className="p-6 grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-4 flex-1 min-h-0 overflow-auto xl:overflow-hidden">
        <div className="bg-white border border-gray-100 rounded-xl overflow-hidden flex flex-col min-h-0">
          <div className="p-4 border-b border-gray-100 flex flex-wrap gap-3 items-end shrink-0">
            <div className="flex-1 min-w-64">
              <label className="block text-xs font-medium text-gray-500 mb-1">ค้นหายา</label>
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="ชื่อยา / ชื่อสามัญ / บาร์โค้ด"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-400"
              />
            </div>
            <div className="min-w-72">
              <label className="block text-xs font-medium text-gray-500 mb-1">หมายเหตุ</label>
              <input
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="เช่น ตรวจนับประจำเดือน"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-400"
              />
            </div>
          </div>

          <div ref={scrollRef} className="flex-1 min-h-0 overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 sticky top-0 z-10">
                <tr className="border-b border-gray-100">
                  <th className="text-left px-4 py-2 font-semibold text-gray-500">ยา</th>
                  <th className="text-right px-4 py-2 font-semibold text-gray-500">ในระบบ</th>
                  <th className="text-right px-4 py-2 font-semibold text-gray-500">นับได้</th>
                  <th className="text-right px-4 py-2 font-semibold text-gray-500">ต่าง</th>
                </tr>
              </thead>
              <tbody>
                {paddingTop > 0 && (
                  <tr aria-hidden="true"><td colSpan={4} style={{ height: paddingTop, padding: 0, border: 0 }} /></tr>
                )}
                {virtualItems.map(v => {
                  const drug = filteredDrugs[v.index]
                  const raw = countInputs[drug.id] ?? ''
                  const counted = parseCount(raw)
                  const invalid = raw !== '' && counted === null
                  const delta = counted === null ? 0 : counted - drug.stock
                  return (
                    <tr
                      key={drug.id}
                      ref={rowVirtualizer.measureElement}
                      data-index={v.index}
                      className="border-b border-gray-50 hover:bg-gray-50"
                    >
                      <td className="px-4 py-2">
                        <div className="font-medium text-gray-800">{drug.name}</div>
                        <div className="text-xs text-gray-400">{drug.generic_name || '—'} · {drug.unit}</div>
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums">{drug.stock}</td>
                      <td className="px-4 py-2 text-right">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={raw}
                          onChange={e => setCount(drug.id, e.target.value)}
                          aria-invalid={invalid}
                          className={`w-28 border rounded-lg px-3 py-1.5 text-sm text-right focus:outline-none focus:border-blue-400 ${invalid ? 'border-red-400 bg-red-50' : 'border-gray-200'}`}
                        />
                      </td>
                      <td className={`px-4 py-2 text-right tabular-nums font-medium ${
                        delta > 0 ? 'text-green-600' : delta < 0 ? 'text-red-600' : 'text-gray-400'
                      }`}>
                        {counted === null ? '—' : delta > 0 ? `+${delta}` : delta}
                      </td>
                    </tr>
                  )
                })}
                {paddingBottom > 0 && (
                  <tr aria-hidden="true"><td colSpan={4} style={{ height: paddingBottom, padding: 0, border: 0 }} /></tr>
                )}
                {filteredDrugs.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-gray-400 text-sm">ไม่พบรายการ</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <aside className="space-y-4 min-h-0 xl:overflow-y-auto">
          <div className="bg-white border border-gray-100 rounded-xl p-4">
            <h2 className="text-sm font-semibold text-gray-700 mb-3">สรุปร่าง</h2>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-lg font-bold text-gray-800">{draftItems.length}</div>
                <div className="text-xs text-gray-400">รายการนับ</div>
              </div>
              <div>
                <div className="text-lg font-bold text-gray-800">{changedItems.length}</div>
                <div className="text-xs text-gray-400">มีส่วนต่าง</div>
              </div>
              <div>
                <div className="text-lg font-bold text-gray-800">{totalAbsDelta}</div>
                <div className="text-xs text-gray-400">รวมต่าง</div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-gray-100 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100">
              <h2 className="text-sm font-semibold text-gray-700">ประวัติล่าสุด</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {counts.length === 0 && (
                <div className="p-4 text-sm text-gray-400 text-center">ยังไม่มีประวัติ</div>
              )}
              {counts.map(count => {
                const changed = count.items.filter(item => item.delta !== 0).length
                return (
                  <div key={count.id} className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-gray-800">{count.count_no}</div>
                      <div className="text-xs text-gray-400">{fmtDateTime(count.created_at)}</div>
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      {count.items.length} รายการ · ปรับจริง {changed} รายการ
                    </div>
                    {count.note && <div className="text-xs text-gray-400 mt-1">{count.note}</div>}
                  </div>
                )
              })}
            </div>
          </div>
        </aside>
      </div>

      {lotStep && (
        <Modal title="เลือกล็อตสำหรับยาที่นับได้เพิ่ม" onClose={() => setLotStep(false)}>
          <div className="space-y-4">
            <p className="text-xs text-gray-500">ยาที่นับได้มากกว่าในระบบต้องระบุว่าจำนวนที่เพิ่มอยู่ล็อตไหน</p>
            {increases.map(item => (
              <div key={item.drug.id} className="space-y-1">
                <div className="text-sm font-medium text-gray-800">
                  {item.drug.name} <span className="text-green-700">+{item.delta} {item.drug.unit}</span>
                </div>
                <LotPicker
                  drugId={item.drug.id}
                  onChange={(target, needed) => setLotChoices(prev => ({ ...prev, [item.drug.id]: { target, needed } }))}
                />
              </div>
            ))}
            <div className="flex gap-2 pt-1">
              <Button variant="secondary" className="flex-1" onClick={() => setLotStep(false)}>ยกเลิก</Button>
              <Button className="flex-1" onClick={handleSave} disabled={!lotsReady || saving}>
                {saving ? 'กำลังบันทึก…' : 'บันทึกรอบตรวจนับ'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
