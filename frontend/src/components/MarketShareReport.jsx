import { useState, useEffect } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from 'recharts'
import { Info } from 'lucide-react'
import { useTheme } from '../ThemeContext'

const fmtShare = (val) => `${val.toFixed(1)}%`

const fmtDelta = (val) => {
  const sign = val >= 0 ? '+' : ''
  return `${sign}${val.toFixed(1)} pp`
}

const deltaColor = (val) => {
  return val >= 0 ? 'text-green-700' : 'text-red-700'
}

export default function MarketShareReport() {
  const { chartColors } = useTheme()
  const [data, setData] = useState([])
  const [notes, setNotes] = useState([])
  const [weekLabel, setWeekLabel] = useState('')
  const [dateRange, setDateRange] = useState('')
  const [windowRanges, setWindowRanges] = useState({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/reports/market-share')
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
  }, [])

  if (loading) {
    return <div className="text-center py-12 text-gray-500">Loading report...</div>
  }

  if (data.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        No data available. Import a CSV file first.
      </div>
    )
  }

  const chartData4wk = data.map(d => ({
    brand: d.brand,
    'CY Share': d.cy_4wk_share,
    'YA Share': d.ya_4wk_share,
  }))

  const chartData52wk = data.map(d => ({
    brand: d.brand,
    'CY Share': d.cy_52wk_share,
    'YA Share': d.ya_52wk_share,
  }))

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-taupe-900">Market Share — Top 4 Brands</h2>
        {weekLabel && (
          <div className="mt-1">
            <p className="text-sm text-taupe-500">Data through: {weekLabel}</p>
            {dateRange && <p className="text-xs text-taupe-400">{dateRange}</p>}
          </div>
        )}
      </div>

      {notes.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 flex items-start gap-2 text-sm text-blue-800">
          <Info size={16} className="mt-0.5 flex-shrink-0" />
          <div>{notes.map((n, i) => <p key={i}>{n}</p>)}</div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-brand-700 text-white">
              <th className="px-4 py-2 text-left" rowSpan={2}>Brand</th>
              <th colSpan={3} className="px-4 py-2 text-center border-l border-brand-600">
                <div>4-Week</div>
                {windowRanges['4wk']?.cy && (
                  <div className="text-[10px] font-normal text-brand-200 mt-0.5">{windowRanges['4wk'].cy}</div>
                )}
              </th>
              <th colSpan={3} className="px-4 py-2 text-center border-l border-brand-600">
                <div>52-Week</div>
                {windowRanges['52wk']?.cy && (
                  <div className="text-[10px] font-normal text-brand-200 mt-0.5">{windowRanges['52wk'].cy}</div>
                )}
              </th>
            </tr>
            <tr className="bg-brand-800 text-brand-200 text-xs">
              <th className="px-4 py-1.5 text-right border-l border-brand-600">CY Share</th>
              <th className="px-4 py-1.5 text-right">YA Share</th>
              <th className="px-4 py-1.5 text-right">&Delta; (pp)</th>
              <th className="px-4 py-1.5 text-right border-l border-brand-600">CY Share</th>
              <th className="px-4 py-1.5 text-right">YA Share</th>
              <th className="px-4 py-1.5 text-right">&Delta; (pp)</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row, idx) => (
              <tr
                key={row.brand}
                className={`border-b border-gray-100 hover:bg-brand-50 ${
                  row.brand === 'All Other' ? 'bg-gray-50 font-medium' : idx % 2 === 1 ? 'bg-gray-50' : ''
                }`}
              >
                <td className="px-4 py-2.5 font-medium text-taupe-900">{row.brand}</td>
                <td className="px-4 py-2.5 text-right tabular-nums border-l border-gray-100">{fmtShare(row.cy_4wk_share)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-gray-500">{fmtShare(row.ya_4wk_share)}</td>
                <td className={`px-4 py-2.5 text-right tabular-nums font-medium ${deltaColor(row.delta_4wk)}`}>
                  {fmtDelta(row.delta_4wk)}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums border-l border-gray-100">{fmtShare(row.cy_52wk_share)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-gray-500">{fmtShare(row.ya_52wk_share)}</td>
                <td className={`px-4 py-2.5 text-right tabular-nums font-medium ${deltaColor(row.delta_52wk)}`}>
                  {fmtDelta(row.delta_52wk)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h3 className="text-sm font-semibold text-taupe-900 mb-4">4-Week Market Share</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData4wk} barCategoryGap="20%">
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="brand" tick={{ fontSize: 11 }} interval={0} angle={-15} textAnchor="end" height={60} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `${v}%`} />
              <Tooltip formatter={(v) => `${v.toFixed(1)}%`} />
              <Legend />
              <Bar dataKey="CY Share" fill={chartColors.primary} radius={[3, 3, 0, 0]} />
              <Bar dataKey="YA Share" fill={chartColors.quaternary} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h3 className="text-sm font-semibold text-taupe-900 mb-4">52-Week Market Share</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData52wk} barCategoryGap="20%">
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="brand" tick={{ fontSize: 11 }} interval={0} angle={-15} textAnchor="end" height={60} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `${v}%`} />
              <Tooltip formatter={(v) => `${v.toFixed(1)}%`} />
              <Legend />
              <Bar dataKey="CY Share" fill={chartColors.primary} radius={[3, 3, 0, 0]} />
              <Bar dataKey="YA Share" fill={chartColors.quaternary} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}
