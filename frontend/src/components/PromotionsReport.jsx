import { useState, useEffect, useRef, useCallback } from 'react'
import {
  ComposedChart, Line, XAxis, YAxis, Tooltip, Legend,
  ResponsiveContainer, CartesianGrid, ReferenceLine, ReferenceArea, Scatter
} from 'recharts'
import { useTheme } from '../ThemeContext'

const fmt = (val) => {
  if (val == null) return 'N/A'
  return `$${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const fmtInt = (val) => {
  if (val == null) return 'N/A'
  return Math.round(val).toLocaleString()
}

const fmtPct = (val) => {
  if (val == null) return 'N/A'
  return `${val.toFixed(1)}%`
}

const fmtDelta = (val, suffix = '') => {
  if (val == null) return 'N/A'
  const sign = val >= 0 ? '+' : ''
  return `${sign}${val.toFixed(1)}${suffix}`
}

const fmtDeltaDollar = (val) => {
  if (val == null) return 'N/A'
  const sign = val >= 0 ? '+$' : '-$'
  return `${sign}${Math.abs(Math.round(val)).toLocaleString()}`
}

const deltaColor = (val) => {
  if (val == null) return 'text-slate-400'
  return val >= 0 ? 'text-green-700' : 'text-red-700'
}

const PRESET_WEEKS = [4, 13, 26, 52]

const CustomChartTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null
  const d = payload[0]?.payload
  if (!d) return null
  return (
    <div className="bg-white border border-slate-200 rounded-sm shadow-lg p-3 text-xs">
      <p className="font-semibold text-slate-900 mb-1">{d.week_label}</p>
      <p>Price: <span className="font-medium">{fmt(d.weighted_avg_price)}</span></p>
      {d.on_promo && <p className="text-amber-600 font-medium">On Promotion</p>}
      {d.in_cy && <p className="text-brand-700">Current Year window</p>}
      {d.in_ya && <p className="text-slate-500">Year Ago window</p>}
    </div>
  )
}

export default function PromotionsReport() {
  const { chartColors } = useTheme()
  const [rbpGroups, setRbpGroups] = useState([])
  const [selectedGroup, setSelectedGroup] = useState('')
  const [weeks, setWeeks] = useState(13)
  const [customWeeks, setCustomWeeks] = useState('')
  const [threshold, setThreshold] = useState(7)
  const [reportData, setReportData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [groupsLoading, setGroupsLoading] = useState(true)
  const debounceRef = useRef(null)

  useEffect(() => {
    fetch('/api/reports/rbp-groups')
      .then(r => r.json())
      .then(groups => {
        setRbpGroups(groups)
        if (groups.length > 0) setSelectedGroup(groups[0])
        setGroupsLoading(false)
      })
      .catch(() => setGroupsLoading(false))
  }, [])

  const fetchReport = useCallback(() => {
    if (!selectedGroup) return
    setLoading(true)
    const params = new URLSearchParams({
      rbp_group: selectedGroup,
      weeks: String(weeks),
      threshold: String(threshold),
    })
    fetch(`/api/reports/promotions?${params}`)
      .then(r => r.json())
      .then(d => {
        setReportData(d)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [selectedGroup, weeks, threshold])

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(fetchReport, 300)
    return () => clearTimeout(debounceRef.current)
  }, [fetchReport])

  const handlePresetWeek = (w) => {
    setWeeks(w)
    setCustomWeeks('')
  }

  const handleCustomWeeks = (val) => {
    setCustomWeeks(val)
    const n = parseInt(val, 10)
    if (n > 0 && n <= 208) setWeeks(n)
  }

  if (groupsLoading) {
    return <div className="text-center py-12 text-slate-500">Loading...</div>
  }

  if (rbpGroups.length === 0) {
    return (
      <div className="text-center py-12 text-slate-500">
        No data available. Import a CSV file first.
      </div>
    )
  }

  const d = reportData
  const hasSummary = d && d.summary_cy && d.summary_ya

  const cyBounds = d?.detail_cy?.length > 0
    ? { start: d.detail_cy[0].global_week_number, end: d.detail_cy[d.detail_cy.length - 1].global_week_number }
    : null
  const yaBounds = d?.detail_ya?.length > 0
    ? { start: d.detail_ya[0].global_week_number, end: d.detail_ya[d.detail_ya.length - 1].global_week_number }
    : null

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-headline text-2xl font-extrabold tracking-tight text-slate-900">Promotional Frequency Analysis</h2>
        <p className="text-sm text-slate-500 mt-1">Compare promo weeks and depth vs. same period a year ago</p>
      </div>

      {/* Controls Bar */}
      <div className="bg-white rounded-sm border border-slate-200 shadow-sm p-4 space-y-4">
        <div className="flex items-center gap-3">
          <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 whitespace-nowrap">RBP Group:</label>
          <select
            value={selectedGroup}
            onChange={e => setSelectedGroup(e.target.value)}
            className="border border-slate-200 rounded-sm px-3 py-1.5 text-sm flex-1 max-w-xl focus:outline-none focus:ring-2 focus:ring-brand-400"
          >
            {rbpGroups.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Weeks:</span>
            <div className="inline-flex rounded-sm border border-slate-200 overflow-hidden">
              {PRESET_WEEKS.map(w => (
                <button
                  key={w}
                  onClick={() => handlePresetWeek(w)}
                  className={`px-3 py-1.5 text-xs font-bold uppercase tracking-widest border-r border-slate-200 last:border-r-0 transition-colors ${
                    weeks === w && customWeeks === ''
                      ? 'bg-brand-700 text-white'
                      : 'bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
            <input
              type="number"
              min="1"
              max="208"
              placeholder="Custom"
              value={customWeeks}
              onChange={e => handleCustomWeeks(e.target.value)}
              className="border border-slate-200 rounded-sm px-2 py-1.5 text-sm w-20 focus:outline-none focus:ring-2 focus:ring-brand-400"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Promo Threshold:</span>
            <input
              type="range"
              min="1"
              max="50"
              step="0.5"
              value={threshold}
              onChange={e => setThreshold(parseFloat(e.target.value))}
              className="w-32 accent-brand-700"
            />
            <input
              type="number"
              min="1"
              max="50"
              step="0.5"
              value={threshold}
              onChange={e => {
                const v = parseFloat(e.target.value)
                if (!isNaN(v) && v >= 1 && v <= 50) setThreshold(v)
              }}
              className="border border-slate-200 rounded-sm px-2 py-1.5 text-sm w-16 focus:outline-none focus:ring-2 focus:ring-brand-400"
            />
            <span className="text-sm text-slate-500">%</span>
          </div>
        </div>

        {hasSummary && (
          <div className="flex flex-wrap gap-4 text-xs text-slate-500 border-t border-slate-100 pt-3">
            <span>Regular Price: <strong className="text-slate-900">{fmt(d.regular_price)}</strong></span>
            <span>Promo if below: <strong className="text-amber-700">{fmt(d.promo_threshold_price)}</strong></span>
            <span>CY: <strong>{d.cy_range}</strong></span>
            <span>YA: <strong>{d.ya_range}</strong></span>
          </div>
        )}
      </div>

      {loading && (
        <div className="text-center py-8 text-slate-500">Loading analysis...</div>
      )}

      {!loading && d?.error && (
        <div className="text-center py-8 text-slate-500">{d.error}</div>
      )}

      {!loading && hasSummary && (
        <>
          {/* Summary Comparison Table */}
          <div className="bg-white rounded-sm border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-brand-700 text-white">
                  <th className="px-4 py-2 text-left">Metric</th>
                  <th className="px-4 py-2 text-right border-l border-brand-600">Current {weeks}Wk</th>
                  <th className="px-4 py-2 text-right border-l border-brand-600">Year Ago {weeks}Wk</th>
                  <th className="px-4 py-2 text-right border-l border-brand-600">Change</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { label: 'Total Weeks', cy: d.summary_cy.total_weeks, ya: d.summary_ya.total_weeks, format: 'int', delta: 'int' },
                  { label: 'Promo Weeks (On Deal)', cy: d.summary_cy.promo_weeks, ya: d.summary_ya.promo_weeks, format: 'int', delta: 'int' },
                  { label: 'Non-Promo Weeks', cy: d.summary_cy.non_promo_weeks, ya: d.summary_ya.non_promo_weeks, format: 'int', delta: 'int' },
                  { label: '% Weeks On Deal', cy: d.summary_cy.pct_on_deal, ya: d.summary_ya.pct_on_deal, format: 'pct', delta: 'pp' },
                  { label: 'Avg Promo Price', cy: d.summary_cy.avg_promo_price, ya: d.summary_ya.avg_promo_price, format: 'dollar', delta: 'dollar' },
                  { label: 'Avg Non-Promo Price', cy: d.summary_cy.avg_non_promo_price, ya: d.summary_ya.avg_non_promo_price, format: 'dollar', delta: 'dollar' },
                  { label: 'Avg Promo Depth', cy: d.summary_cy.avg_promo_depth, ya: d.summary_ya.avg_promo_depth, format: 'pct', delta: 'pp' },
                  { label: 'Deepest Promo Price', cy: d.summary_cy.deepest_promo_price, ya: d.summary_ya.deepest_promo_price, format: 'dollar', delta: 'dollar' },
                  { label: 'Deepest Promo Depth', cy: d.summary_cy.deepest_promo_depth, ya: d.summary_ya.deepest_promo_depth, format: 'pct', delta: 'pp' },
                  { label: 'Promo $ Sales', cy: d.summary_cy.promo_sales, ya: d.summary_ya.promo_sales, format: 'bigdollar', delta: 'bigdollar' },
                  { label: 'Promo Units', cy: d.summary_cy.promo_units, ya: d.summary_ya.promo_units, format: 'int', delta: 'int' },
                  { label: 'Non-Promo $ Sales', cy: d.summary_cy.non_promo_sales, ya: d.summary_ya.non_promo_sales, format: 'bigdollar', delta: 'bigdollar' },
                  { label: 'Non-Promo Units', cy: d.summary_cy.non_promo_units, ya: d.summary_ya.non_promo_units, format: 'int', delta: 'int' },
                  { label: '% Sales $ On Deal', cy: d.summary_cy.pct_sales_on_deal, ya: d.summary_ya.pct_sales_on_deal, format: 'pct', delta: 'pp' },
                ].map(({ label, cy, ya, format, delta }, idx) => {
                  const formatVal = (v) => {
                    if (v == null) return 'N/A'
                    if (format === 'dollar') return fmt(v)
                    if (format === 'bigdollar') return `$${Math.round(v).toLocaleString()}`
                    if (format === 'pct') return fmtPct(v)
                    return fmtInt(v)
                  }
                  const rawDelta = (cy != null && ya != null) ? cy - ya : null
                  const formatDelta = (v) => {
                    if (v == null) return 'N/A'
                    if (delta === 'dollar') return fmtDeltaDollar(v)
                    if (delta === 'bigdollar') return fmtDeltaDollar(v)
                    if (delta === 'pp') return fmtDelta(v, 'pp')
                    const sign = v >= 0 ? '+' : ''
                    return `${sign}${fmtInt(v)}`
                  }
                  return (
                    <tr key={label} className={`border-b border-slate-100 hover:bg-slate-50 transition-colors ${idx % 2 === 1 ? 'bg-slate-50/50' : ''}`}>
                      <td className="px-4 py-2 font-medium text-slate-900">{label}</td>
                      <td className="px-4 py-2 text-right tabular-nums border-l border-slate-100">{formatVal(cy)}</td>
                      <td className="px-4 py-2 text-right tabular-nums border-l border-slate-100">{formatVal(ya)}</td>
                      <td className={`px-4 py-2 text-right tabular-nums font-medium border-l border-slate-100 ${deltaColor(rawDelta)}`}>
                        {formatDelta(rawDelta)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Key Analysis */}
          {d.analysis && d.analysis.length > 0 && (
            <div className="bg-brand-50 border border-brand-200 rounded-sm p-5">
              <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-3">Key Analysis</h3>
              <ul className="space-y-2 text-sm text-slate-700">
                {d.analysis.map((bullet, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-brand-400 mt-1 flex-shrink-0">&#8226;</span>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Depth Tier Distribution */}
          <div className="bg-white rounded-sm border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-brand-700 text-white">
                  <th className="px-4 py-2 text-left">Depth Tier</th>
                  <th className="px-4 py-2 text-right border-l border-brand-600">CY Weeks</th>
                  <th className="px-4 py-2 text-right border-l border-brand-600">YA Weeks</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { label: `${threshold}–15% off`, key: '7_15' },
                  { label: '15–25% off', key: '15_25' },
                  { label: '25–35% off', key: '25_35' },
                  { label: '35%+ off', key: '35_plus' },
                ].map(({ label, key }, idx) => (
                  <tr key={key} className={`border-b border-slate-100 hover:bg-slate-50 transition-colors ${idx % 2 === 1 ? 'bg-slate-50/50' : ''}`}>
                    <td className="px-4 py-2 font-medium text-slate-900">{label}</td>
                    <td className="px-4 py-2 text-right tabular-nums border-l border-slate-100">{d.summary_cy.depth_tiers[key]}</td>
                    <td className="px-4 py-2 text-right tabular-nums border-l border-slate-100">{d.summary_ya.depth_tiers[key]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Price Over Time Chart */}
          {d.chart_data && d.chart_data.length > 0 && (
            <div className="bg-white rounded-sm border border-slate-200 shadow-sm p-4">
              <h3 className="font-headline text-sm font-bold text-slate-900 mb-1">Weighted Avg Price Over Time</h3>
              <p className="text-xs text-slate-400 mb-4">
                Dashed line = regular price ({fmt(d.regular_price)}). Red shading = Current Year window. Gray shading = Year Ago window. Orange dots = promo weeks.
              </p>
              <ResponsiveContainer width="100%" height={380}>
                <ComposedChart data={d.chart_data} margin={{ top: 5, right: 20, bottom: 5, left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="global_week_number"
                    tick={{ fontSize: 10 }}
                    tickFormatter={(gwn) => {
                      const point = d.chart_data.find(p => p.global_week_number === gwn)
                      if (!point) return gwn
                      const match = point.week_label.match(/\((\d+)\)/)
                      return match ? `Wk ${match[1]}` : gwn
                    }}
                    interval={Math.max(0, Math.floor(d.chart_data.length / 12) - 1)}
                  />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={v => `$${v.toFixed(2)}`}
                    domain={['auto', 'auto']}
                  />
                  <Tooltip content={<CustomChartTooltip />} />
                  {yaBounds && (
                    <ReferenceArea
                      x1={yaBounds.start}
                      x2={yaBounds.end}
                      fill="#e5e7eb"
                      fillOpacity={0.5}
                      label={{ value: 'Year Ago', position: 'insideTopLeft', fontSize: 10, fill: '#6b7280' }}
                    />
                  )}
                  {cyBounds && (
                    <ReferenceArea
                      x1={cyBounds.start}
                      x2={cyBounds.end}
                      fill={chartColors.bgTint}
                      fillOpacity={0.5}
                      label={{ value: 'Current Year', position: 'insideTopLeft', fontSize: 10, fill: chartColors.primary }}
                    />
                  )}
                  <ReferenceLine
                    y={d.regular_price}
                    stroke="#9ca3af"
                    strokeDasharray="6 4"
                    strokeWidth={1.5}
                    label={{ value: `Regular $${d.regular_price.toFixed(2)}`, position: 'right', fontSize: 10, fill: '#6b7280' }}
                  />
                  <ReferenceLine
                    y={d.promo_threshold_price}
                    stroke="#d97706"
                    strokeDasharray="4 4"
                    strokeWidth={1}
                    label={{ value: `Threshold $${d.promo_threshold_price.toFixed(2)}`, position: 'right', fontSize: 10, fill: '#d97706' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="weighted_avg_price"
                    stroke={chartColors.primary}
                    strokeWidth={2}
                    dot={(props) => {
                      const { cx, cy, payload } = props
                      if (payload.on_promo) {
                        return <circle cx={cx} cy={cy} r={4} fill="#f59e0b" stroke="#d97706" strokeWidth={1} />
                      }
                      return <circle cx={cx} cy={cy} r={2} fill={chartColors.primary} stroke="none" />
                    }}
                    activeDot={{ r: 5 }}
                    name="Avg Price"
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Week-by-Week Detail Tables */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* Current Year */}
            <div className="bg-white rounded-sm border border-slate-200 shadow-sm overflow-x-auto">
              <div className="px-4 py-3 bg-brand-700 text-white">
                <h3 className="text-sm font-semibold">Current {weeks}-Week Detail</h3>
                {d.cy_range && <p className="text-xs text-brand-200 mt-0.5">{d.cy_range}</p>}
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-slate-500">
                    <th className="px-3 py-2 text-left text-[9px] font-black uppercase tracking-[0.15em]">Week</th>
                    <th className="px-3 py-2 text-right text-[9px] font-black uppercase tracking-[0.15em]">Avg Price</th>
                    <th className="px-3 py-2 text-right text-[9px] font-black uppercase tracking-[0.15em]">$ Sales</th>
                    <th className="px-3 py-2 text-right text-[9px] font-black uppercase tracking-[0.15em]">Units</th>
                    <th className="px-3 py-2 text-center text-[9px] font-black uppercase tracking-[0.15em]">Status</th>
                    <th className="px-3 py-2 text-right text-[9px] font-black uppercase tracking-[0.15em]">Depth</th>
                  </tr>
                </thead>
                <tbody>
                  {d.detail_cy.map(w => (
                    <tr key={w.global_week_number} className={`border-b border-slate-100 ${w.on_promo ? 'bg-amber-50' : 'hover:bg-slate-50'} transition-colors`}>
                      <td className="px-3 py-1.5 text-xs font-medium text-slate-900 whitespace-nowrap">{w.week_label}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums text-xs">{fmt(w.weighted_avg_price)}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums text-xs">${Math.round(w.sales).toLocaleString()}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums text-xs">{fmtInt(w.units)}</td>
                      <td className="px-3 py-1.5 text-center">
                        {w.on_promo
                          ? <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-amber-200 text-amber-800">Promo</span>
                          : <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-500">Regular</span>
                        }
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums text-xs">
                        {w.depth_pct != null ? `${w.depth_pct.toFixed(1)}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Year Ago */}
            <div className="bg-white rounded-sm border border-slate-200 shadow-sm overflow-x-auto">
              <div className="px-4 py-3 bg-taupe-600 text-white">
                <h3 className="text-sm font-semibold">Year Ago {weeks}-Week Detail</h3>
                {d.ya_range && <p className="text-xs text-taupe-200 mt-0.5">{d.ya_range}</p>}
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-slate-500">
                    <th className="px-3 py-2 text-left text-[9px] font-black uppercase tracking-[0.15em]">Week</th>
                    <th className="px-3 py-2 text-right text-[9px] font-black uppercase tracking-[0.15em]">Avg Price</th>
                    <th className="px-3 py-2 text-right text-[9px] font-black uppercase tracking-[0.15em]">$ Sales</th>
                    <th className="px-3 py-2 text-right text-[9px] font-black uppercase tracking-[0.15em]">Units</th>
                    <th className="px-3 py-2 text-center text-[9px] font-black uppercase tracking-[0.15em]">Status</th>
                    <th className="px-3 py-2 text-right text-[9px] font-black uppercase tracking-[0.15em]">Depth</th>
                  </tr>
                </thead>
                <tbody>
                  {d.detail_ya.map(w => (
                    <tr key={w.global_week_number} className={`border-b border-slate-100 ${w.on_promo ? 'bg-amber-50' : 'hover:bg-slate-50'} transition-colors`}>
                      <td className="px-3 py-1.5 text-xs font-medium text-slate-900 whitespace-nowrap">{w.week_label}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums text-xs">{fmt(w.weighted_avg_price)}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums text-xs">${Math.round(w.sales).toLocaleString()}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums text-xs">{fmtInt(w.units)}</td>
                      <td className="px-3 py-1.5 text-center">
                        {w.on_promo
                          ? <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-amber-200 text-amber-800">Promo</span>
                          : <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-500">Regular</span>
                        }
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums text-xs">
                        {w.depth_pct != null ? `${w.depth_pct.toFixed(1)}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
