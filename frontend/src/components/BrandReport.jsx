import { useState, useEffect, useMemo } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
} from '@tanstack/react-table'

const fmt = (val) => {
  if (val == null) return '$0'
  return '$' + Math.round(val).toLocaleString()
}

const fmtYoy = (val) => {
  if (val == null) return 'N/A'
  const sign = val >= 0 ? '+' : ''
  return `${sign}${val.toFixed(1)}%`
}

const yoyColor = (val) => {
  if (val == null) return 'text-slate-400'
  return val >= 0 ? 'text-green-700' : 'text-red-700'
}

const periods = [
  { key: '4wk', label: '4-Week' },
  { key: '13wk', label: '13-Week' },
  { key: '26wk', label: '26-Week' },
  { key: '52wk', label: '52-Week' },
]

export default function BrandReport() {
  const [data, setData] = useState([])
  const [notes, setNotes] = useState([])
  const [weekLabel, setWeekLabel] = useState('')
  const [dateRange, setDateRange] = useState('')
  const [windowRanges, setWindowRanges] = useState({})
  const [groupBy, setGroupBy] = useState('brand')
  const [sorting, setSorting] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    fetch(`/api/reports/brand-yoy?group_by=${groupBy}`)
      .then(r => r.json())
      .then(d => {
        setData(d.data || [])
        setNotes(d.notes || [])
        setWeekLabel(d.current_week_label || '')
        setDateRange(d.current_week_date_range || '')
        setWindowRanges(d.window_ranges || {})
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [groupBy])

  const columns = useMemo(() => {
    const cols = [
      {
        accessorKey: 'name',
        header: groupBy === 'brand' ? 'Brand' : 'Segment',
        cell: ({ getValue }) => <span className="font-medium text-slate-900">{getValue()}</span>,
        size: 180,
      },
    ]

    for (const p of periods) {
      cols.push({
        id: `cy_${p.key}`,
        accessorFn: (row) => row[`cy_${p.key}`],
        header: `${p.label} CY`,
        cell: ({ getValue }) => <span className="tabular-nums">{fmt(getValue())}</span>,
        meta: { group: p.label },
      })
      cols.push({
        id: `ya_${p.key}`,
        accessorFn: (row) => row[`ya_${p.key}`],
        header: `${p.label} YA`,
        cell: ({ getValue }) => <span className="tabular-nums text-slate-500">{fmt(getValue())}</span>,
        meta: { group: p.label },
      })
      cols.push({
        id: `yoy_${p.key}`,
        accessorFn: (row) => row[`yoy_${p.key}`],
        header: `${p.label} YoY%`,
        cell: ({ getValue }) => {
          const v = getValue()
          return <span className={`tabular-nums font-medium ${yoyColor(v)}`}>{fmtYoy(v)}</span>
        },
        meta: { group: p.label },
      })
    }

    return cols
  }, [groupBy])

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  if (loading) {
    return <div className="text-center py-12 text-slate-500">Loading report...</div>
  }

  if (data.length === 0) {
    return (
      <div className="text-center py-12 text-slate-500">
        No data available. Import a CSV file first.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-headline text-2xl font-extrabold tracking-tight text-slate-900">Rolling Period YoY Report</h2>
          {weekLabel && (
            <div className="mt-1">
              <p className="text-sm text-slate-500">Data through: {weekLabel}</p>
              {dateRange && <p className="text-xs text-slate-400">{dateRange}</p>}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Group by:</span>
          <div className="inline-flex rounded-sm border border-slate-200 overflow-hidden">
            <button
              onClick={() => setGroupBy('brand')}
              className={`px-3 py-1.5 text-xs font-bold uppercase tracking-widest transition-colors ${
                groupBy === 'brand' ? 'bg-brand-700 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              Brand
            </button>
            <button
              onClick={() => setGroupBy('segment')}
              className={`px-3 py-1.5 text-xs font-bold uppercase tracking-widest border-l border-slate-200 transition-colors ${
                groupBy === 'segment' ? 'bg-brand-700 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              Segment
            </button>
          </div>
        </div>
      </div>

      {notes.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-sm p-3 flex items-start gap-2 text-sm text-blue-800">
          <span className="material-symbols-outlined text-base mt-0.5 flex-shrink-0">info</span>
          <div>{notes.map((n, i) => <p key={i}>{n}</p>)}</div>
        </div>
      )}

      <div className="bg-white rounded-sm border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            {/* Group headers */}
            <tr className="bg-brand-700 text-white">
              <th className="px-3 py-2 text-left" rowSpan={2}>
                {groupBy === 'brand' ? 'Brand' : 'Segment'}
              </th>
              {periods.map(p => (
                <th key={p.key} colSpan={3} className="px-3 py-2 text-center border-l border-brand-600">
                  <div>{p.label}</div>
                  {windowRanges[p.key]?.cy && (
                    <div className="text-[10px] font-normal text-brand-200 mt-0.5">
                      {windowRanges[p.key].cy}
                    </div>
                  )}
                </th>
              ))}
            </tr>
            {/* Sub-headers */}
            <tr className="bg-brand-800 text-brand-200 text-xs">
              {periods.map(p => (
                <>
                  <th key={`${p.key}_cy`} className="px-3 py-1.5 text-right border-l border-brand-600">CY Revenue</th>
                  <th key={`${p.key}_ya`} className="px-3 py-1.5 text-right">YA Revenue</th>
                  <th key={`${p.key}_yoy`} className="px-3 py-1.5 text-right">YoY %</th>
                </>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row, rowIdx) => (
              <tr key={row.id} className={`border-b border-slate-100 hover:bg-slate-50 transition-colors ${rowIdx % 2 === 1 ? 'bg-slate-50/50' : ''}`}>
                {row.getVisibleCells().map((cell, i) => (
                  <td
                    key={cell.id}
                    className={`px-3 py-2 whitespace-nowrap ${i > 0 ? 'text-right' : 'text-left'} ${
                      i > 0 && (i - 1) % 3 === 0 ? 'border-l border-slate-100' : ''
                    }`}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
