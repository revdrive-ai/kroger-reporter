import { useState, useEffect } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, Legend, LabelList,
  ResponsiveContainer, CartesianGrid, ReferenceLine, Cell
} from 'recharts'
import { Info, ChevronDown, ChevronUp } from 'lucide-react'

const PERIOD_COLORS = {
  '4wk':  '#0d1423',
  '13wk': '#273c69',
  '26wk': '#6783bf',
  '52wk': '#b3c1df',
}

const fmtYoy = (val) => {
  if (val == null) return 'N/A'
  const sign = val >= 0 ? '+' : ''
  return `${sign}${val.toFixed(1)}%`
}

const fmtDollar = (val) => {
  if (val == null) return '$0'
  const sign = val >= 0 ? '+$' : '-$'
  return `${sign}${Math.abs(Math.round(val)).toLocaleString()}`
}

const yoyColor = (val) => {
  if (val == null) return 'text-gray-400'
  return val >= 0 ? 'text-green-700' : 'text-red-700'
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white border border-gray-200 rounded shadow-lg p-3 text-xs">
      <p className="font-semibold text-navy-800 mb-1">{label}</p>
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: p.fill || p.color }} />
          <span className="text-gray-600">{p.name}:</span>
          <span className={`font-medium ${p.value >= 0 ? 'text-green-700' : 'text-red-700'}`}>
            {p.value != null ? `${p.value >= 0 ? '+' : ''}${p.value.toFixed(1)}%` : 'N/A'}
          </span>
        </div>
      ))}
    </div>
  )
}

export default function BrandTrendsReport() {
  const [data, setData] = useState([])
  const [category, setCategory] = useState({})
  const [analysis, setAnalysis] = useState({ bullets: [], detail: '' })
  const [notes, setNotes] = useState([])
  const [weekLabel, setWeekLabel] = useState('')
  const [dateRange, setDateRange] = useState('')
  const [windowRanges, setWindowRanges] = useState({})
  const [loading, setLoading] = useState(true)
  const [showDetail, setShowDetail] = useState(false)

  useEffect(() => {
    fetch('/api/reports/brand-trends')
      .then(r => r.json())
      .then(d => {
        setData(d.data || [])
        setCategory(d.category || {})
        setAnalysis(d.analysis || { bullets: [], detail: '' })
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

  // Chart data: one entry per brand, with keys for each period
  const chartData = data.map(d => ({
    brand: d.brand,
    '4-Week': d.yoy_4wk,
    '13-Week': d.yoy_13wk,
    '26-Week': d.yoy_26wk,
    '52-Week': d.yoy_52wk,
  }))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-semibold text-navy-800">Brand Trends — Top 4</h2>
        {weekLabel && (
          <div className="mt-1">
            <p className="text-sm text-gray-500">Data through: {weekLabel}</p>
            {dateRange && <p className="text-xs text-gray-400">{dateRange}</p>}
          </div>
        )}
      </div>

      {notes.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 flex items-start gap-2 text-sm text-blue-800">
          <Info size={16} className="mt-0.5 flex-shrink-0" />
          <div>{notes.map((n, i) => <p key={i}>{n}</p>)}</div>
        </div>
      )}

      {/* Bar Chart */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <h3 className="text-sm font-semibold text-navy-800 mb-1">YoY % Change by Rolling Period</h3>
        <p className="text-xs text-gray-400 mb-4">Bars above zero = growth, below = decline. Compare the shape across periods to see momentum.</p>
        <ResponsiveContainer width="100%" height={380}>
          <BarChart data={chartData} barCategoryGap="15%">
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="brand"
              tick={{ fontSize: 12, fontWeight: 500 }}
              interval={0}
              height={50}
            />
            <YAxis
              tick={{ fontSize: 11 }}
              tickFormatter={v => `${v > 0 ? '+' : ''}${v}%`}
              domain={['auto', 'auto']}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend
              wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
              formatter={(value) => <span className="text-gray-700">{value}</span>}
            />
            <ReferenceLine y={0} stroke="#9ca3af" strokeWidth={1.5} />
            <Bar dataKey="4-Week" fill={PERIOD_COLORS['4wk']} radius={[3, 3, 0, 0]}>
              <LabelList dataKey="4-Week" position="top" formatter={v => v != null ? `${v > 0 ? '+' : ''}${v.toFixed(1)}%` : ''} style={{ fontSize: 9, fill: '#374151', fontWeight: 600 }} />
            </Bar>
            <Bar dataKey="13-Week" fill={PERIOD_COLORS['13wk']} radius={[3, 3, 0, 0]}>
              <LabelList dataKey="13-Week" position="top" formatter={v => v != null ? `${v > 0 ? '+' : ''}${v.toFixed(1)}%` : ''} style={{ fontSize: 9, fill: '#374151', fontWeight: 600 }} />
            </Bar>
            <Bar dataKey="26-Week" fill={PERIOD_COLORS['26wk']} radius={[3, 3, 0, 0]}>
              <LabelList dataKey="26-Week" position="top" formatter={v => v != null ? `${v > 0 ? '+' : ''}${v.toFixed(1)}%` : ''} style={{ fontSize: 9, fill: '#374151', fontWeight: 600 }} />
            </Bar>
            <Bar dataKey="52-Week" fill={PERIOD_COLORS['52wk']} radius={[3, 3, 0, 0]}>
              <LabelList dataKey="52-Week" position="top" formatter={v => v != null ? `${v > 0 ? '+' : ''}${v.toFixed(1)}%` : ''} style={{ fontSize: 9, fill: '#374151', fontWeight: 600 }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Summary Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-navy-800 text-white">
              <th className="px-4 py-2 text-left">Brand</th>
              <th className="px-4 py-2 text-right border-l border-navy-600">
                <div>4-Wk YoY</div>
                {windowRanges['4wk']?.cy && (
                  <div className="text-[10px] font-normal text-navy-300 mt-0.5">{windowRanges['4wk'].cy}</div>
                )}
              </th>
              <th className="px-4 py-2 text-right border-l border-navy-600">13-Wk YoY</th>
              <th className="px-4 py-2 text-right border-l border-navy-600">26-Wk YoY</th>
              <th className="px-4 py-2 text-right border-l border-navy-600">52-Wk YoY</th>
              <th className="px-4 py-2 text-right border-l border-navy-600">4-Wk $ Change</th>
            </tr>
          </thead>
          <tbody>
            {data.map(row => (
              <tr key={row.brand} className="border-b border-gray-100 hover:bg-gray-50">
                <td className="px-4 py-2.5 font-medium text-navy-800">{row.brand}</td>
                <td className={`px-4 py-2.5 text-right tabular-nums font-medium border-l border-gray-100 ${yoyColor(row.yoy_4wk)}`}>
                  {fmtYoy(row.yoy_4wk)}
                </td>
                <td className={`px-4 py-2.5 text-right tabular-nums font-medium border-l border-gray-100 ${yoyColor(row.yoy_13wk)}`}>
                  {fmtYoy(row.yoy_13wk)}
                </td>
                <td className={`px-4 py-2.5 text-right tabular-nums font-medium border-l border-gray-100 ${yoyColor(row.yoy_26wk)}`}>
                  {fmtYoy(row.yoy_26wk)}
                </td>
                <td className={`px-4 py-2.5 text-right tabular-nums font-medium border-l border-gray-100 ${yoyColor(row.yoy_52wk)}`}>
                  {fmtYoy(row.yoy_52wk)}
                </td>
                <td className={`px-4 py-2.5 text-right tabular-nums font-medium border-l border-gray-100 ${yoyColor(row.chg_4wk)}`}>
                  {fmtDollar(row.chg_4wk)}
                </td>
              </tr>
            ))}
            {/* Category total row */}
            <tr className="bg-gray-50 border-t-2 border-gray-300 font-medium">
              <td className="px-4 py-2.5 text-navy-800">Category Total</td>
              <td className={`px-4 py-2.5 text-right tabular-nums border-l border-gray-100 ${yoyColor(category.yoy_4wk)}`}>
                {fmtYoy(category.yoy_4wk)}
              </td>
              <td className={`px-4 py-2.5 text-right tabular-nums border-l border-gray-100 ${yoyColor(category.yoy_13wk)}`}>
                {fmtYoy(category.yoy_13wk)}
              </td>
              <td className={`px-4 py-2.5 text-right tabular-nums border-l border-gray-100 ${yoyColor(category.yoy_26wk)}`}>
                {fmtYoy(category.yoy_26wk)}
              </td>
              <td className={`px-4 py-2.5 text-right tabular-nums border-l border-gray-100 ${yoyColor(category.yoy_52wk)}`}>
                {fmtYoy(category.yoy_52wk)}
              </td>
              <td className={`px-4 py-2.5 text-right tabular-nums border-l border-gray-100 ${yoyColor(category.chg_4wk)}`}>
                {fmtDollar(category.chg_4wk)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Analysis */}
      <div className="bg-navy-50 border border-navy-200 rounded-lg p-5">
        <h3 className="text-sm font-semibold text-navy-800 mb-3">Analysis</h3>

        {/* Bullets (always shown) */}
        <ul className="space-y-2 text-sm text-navy-700">
          {analysis.bullets.map((bullet, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="text-navy-400 mt-1 flex-shrink-0">&#8226;</span>
              <span>{bullet}</span>
            </li>
          ))}
        </ul>

        {/* Toggle for detailed view */}
        {analysis.detail && (
          <div className="mt-4">
            <button
              onClick={() => setShowDetail(!showDetail)}
              className="flex items-center gap-1 text-xs font-medium text-navy-500 hover:text-navy-700 transition-colors"
            >
              {showDetail ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              {showDetail ? 'Hide detailed analysis' : 'Show detailed analysis'}
            </button>
            {showDetail && (
              <p className="mt-3 text-sm text-navy-600 leading-relaxed border-t border-navy-200 pt-3">
                {analysis.detail}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
