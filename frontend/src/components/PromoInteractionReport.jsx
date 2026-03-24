import { useState, useEffect, useRef, useCallback } from 'react'
import {
  ComposedChart, Line, Bar, XAxis, YAxis, Tooltip, Legend,
  ResponsiveContainer, CartesianGrid, ReferenceLine
} from 'recharts'
import { ChevronDown, ChevronUp } from 'lucide-react'

const GROUP_COLORS = [
  { solid: '#273c69', light: '#7889ad', name: 'Navy' },
  { solid: '#c2410c', light: '#fb923c', name: 'Orange' },
  { solid: '#15803d', light: '#4ade80', name: 'Green' },
]

const PRESET_WEEKS = [4, 13, 26, 52]

const fmt = (val) => {
  if (val == null) return 'N/A'
  return `$${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const formatDate = (dateStr) => {
  if (!dateStr) return ''
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

const CustomTooltip = ({ active, payload, groupNames, chartView }) => {
  if (!active || !payload?.length) return null
  const d = payload[0]?.payload
  if (!d) return null
  return (
    <div className="bg-white border border-gray-200 rounded shadow-lg p-3 text-xs max-w-xs">
      <p className="font-semibold text-navy-800 mb-1">
        {d.week_start_date ? formatDate(d.week_start_date) : d.week_label}
      </p>
      <p className="text-gray-400 text-[10px] mb-1">{d.week_label}</p>
      {groupNames.map((name, i) => {
        const key = chartView === 'price' ? `price_g${i}_cy` : `depth_g${i}_cy`
        const val = d[key]
        const units = d[`units_g${i}_cy`]
        if (val == null && units == null) return null
        return (
          <div key={i} className="mt-1" style={{ color: GROUP_COLORS[i].solid }}>
            <p className="font-medium">{name}</p>
            {val != null && (
              <p className="ml-2">
                {chartView === 'price' ? fmt(val) : `${val.toFixed(1)}% off`}
              </p>
            )}
            {units != null && (
              <p className="ml-2 text-gray-500">{Math.round(units).toLocaleString()} units</p>
            )}
          </div>
        )
      })}
    </div>
  )
}

export default function PromoInteractionReport() {
  const [rbpGroups, setRbpGroups] = useState([])
  const [group1, setGroup1] = useState('')
  const [group2, setGroup2] = useState('')
  const [group3, setGroup3] = useState('')
  const [weeks, setWeeks] = useState(13)
  const [customWeeks, setCustomWeeks] = useState('')
  const [chartView, setChartView] = useState('price')
  const [reportData, setReportData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [groupsLoading, setGroupsLoading] = useState(true)
  const [expandedAnalysis, setExpandedAnalysis] = useState({})
  const debounceRef = useRef(null)

  useEffect(() => {
    fetch('/api/reports/rbp-groups')
      .then(r => r.json())
      .then(groups => {
        setRbpGroups(groups)
        if (groups.length > 0) setGroup1(groups[0])
        setGroupsLoading(false)
      })
      .catch(() => setGroupsLoading(false))
  }, [])

  const fetchReport = useCallback(() => {
    if (!group1) return
    setLoading(true)
    const params = new URLSearchParams({
      group1,
      weeks: String(weeks),
      threshold: '7',
    })
    if (group2) params.set('group2', group2)
    if (group3) params.set('group3', group3)

    fetch(`/api/reports/promo-interaction?${params}`)
      .then(r => r.json())
      .then(d => {
        setReportData(d)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [group1, group2, group3, weeks])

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

  const toggleAnalysis = (key) => {
    setExpandedAnalysis(prev => ({ ...prev, [key]: !prev[key] }))
  }

  if (groupsLoading) return <div className="text-center py-12 text-gray-500">Loading...</div>
  if (rbpGroups.length === 0) return <div className="text-center py-12 text-gray-500">No data available. Import a CSV file first.</div>

  const d = reportData
  const activeGroups = [group1, group2, group3].filter(Boolean)
  const groupNames = activeGroups

  // Filter chart to CY only
  const chart = (d?.unified_chart || []).filter(p => p.in_cy)

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-navy-800">Promo Interaction Analysis</h2>
        <p className="text-sm text-gray-500 mt-1">Compare promotional patterns across up to 3 RBP groups</p>
      </div>

      {/* Controls */}
      <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-4">
        {/* Row 1: Group selectors */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { label: 'Group 1', value: group1, setter: setGroup1, required: true, colorIdx: 0 },
            { label: 'Group 2', value: group2, setter: setGroup2, required: false, colorIdx: 1 },
            { label: 'Group 3', value: group3, setter: setGroup3, required: false, colorIdx: 2 },
          ].map(({ label, value, setter, required, colorIdx }) => (
            <div key={label} className="flex items-center gap-2">
              <span
                className="w-3 h-3 rounded-full flex-shrink-0"
                style={{ backgroundColor: GROUP_COLORS[colorIdx].solid }}
              />
              <label className="text-sm font-medium text-navy-800 whitespace-nowrap">{label}:</label>
              <select
                value={value}
                onChange={e => setter(e.target.value)}
                className="border border-gray-300 rounded px-2 py-1.5 text-sm flex-1 min-w-0 focus:outline-none focus:ring-2 focus:ring-navy-400"
              >
                {!required && <option value="">None</option>}
                {rbpGroups.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
          ))}
        </div>

        {/* Row 2: Week interval only (threshold removed) */}
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-navy-800">Weeks:</span>
            <div className="inline-flex rounded-md border border-gray-300 overflow-hidden">
              {PRESET_WEEKS.map(w => (
                <button
                  key={w}
                  onClick={() => handlePresetWeek(w)}
                  className={`px-3 py-1.5 text-sm font-medium border-r border-gray-300 last:border-r-0 transition-colors ${
                    weeks === w && customWeeks === ''
                      ? 'bg-navy-700 text-white'
                      : 'bg-white text-gray-700 hover:bg-gray-50'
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
              className="border border-gray-300 rounded px-2 py-1.5 text-sm w-20 focus:outline-none focus:ring-2 focus:ring-navy-400"
            />
          </div>
        </div>

        {/* Per-group metadata */}
        {d?.groups && (
          <div className="flex flex-wrap gap-6 text-xs text-gray-500 border-t border-gray-100 pt-3">
            {d.groups.map((g, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: GROUP_COLORS[i].solid }} />
                <span style={{ color: GROUP_COLORS[i].solid }} className="font-medium">{g.name}:</span>
                <span>Reg ${g.data.regular_price?.toFixed(2)} | Threshold ${g.data.promo_threshold_price?.toFixed(2)}</span>
              </div>
            ))}
            {d.groups[0]?.data && (
              <span>Period: <strong>{d.groups[0].data.cy_range}</strong></span>
            )}
          </div>
        )}
      </div>

      {loading && <div className="text-center py-8 text-gray-500">Loading analysis...</div>}

      {!loading && d && (
        <>
          {/* Chart — CY only */}
          {chart.length > 0 && (
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-sm font-semibold text-navy-800">
                  {chartView === 'price' ? 'Weighted Avg Price Over Time' : 'Promo Depth (% Off Regular) Over Time'}
                </h3>
                <div className="inline-flex rounded-md border border-gray-300 overflow-hidden">
                  {[
                    { key: 'price', label: 'Price' },
                    { key: 'depth', label: 'Depth %' },
                  ].map(({ key, label }) => (
                    <button
                      key={key}
                      onClick={() => setChartView(key)}
                      className={`px-3 py-1 text-xs font-medium border-r border-gray-300 last:border-r-0 transition-colors ${
                        chartView === key ? 'bg-navy-700 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-xs text-gray-400 mb-4">
                Lines = {chartView === 'price' ? 'weighted avg price' : 'promo depth %'} (left axis). Stacked bars = unit volume (right axis).
              </p>
              <ResponsiveContainer width="100%" height={460}>
                <ComposedChart data={chart} margin={{ top: 5, right: 60, bottom: 25, left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="global_week_number"
                    tick={{ fontSize: 10 }}
                    angle={-45}
                    textAnchor="end"
                    height={60}
                    tickFormatter={(gwn) => {
                      const point = chart.find(p => p.global_week_number === gwn)
                      if (!point?.week_start_date) return gwn
                      return formatDate(point.week_start_date)
                    }}
                    interval={Math.max(0, Math.floor(chart.length / 14) - 1)}
                  />
                  {/* Left Y-axis: Price or Depth */}
                  <YAxis
                    yAxisId="left"
                    tick={{ fontSize: 11 }}
                    tickFormatter={chartView === 'price'
                      ? v => `$${v.toFixed(2)}`
                      : v => `${v.toFixed(0)}%`
                    }
                    domain={chartView === 'price' ? ['auto', 'auto'] : [0, 'auto']}
                  />
                  {/* Right Y-axis: Units */}
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 10, fill: '#9ca3af' }}
                    tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(0)}K` : v}
                    domain={[0, 'auto']}
                    label={{ value: 'Units', angle: 90, position: 'insideRight', offset: -5, fontSize: 10, fill: '#9ca3af' }}
                  />
                  <Tooltip content={<CustomTooltip groupNames={groupNames} chartView={chartView} />} />

                  {/* Stacked bars for units (rendered first so lines draw on top) */}
                  {activeGroups.map((name, i) => (
                    <Bar
                      key={`bar-${i}`}
                      yAxisId="right"
                      dataKey={`units_g${i}_cy`}
                      stackId="units"
                      fill={GROUP_COLORS[i].solid}
                      fillOpacity={0.25}
                      stroke={GROUP_COLORS[i].solid}
                      strokeOpacity={0.4}
                      strokeWidth={0.5}
                      name={`${name} (Units)`}
                    />
                  ))}

                  {/* Per-group reference lines (price view only) */}
                  {chartView === 'price' && d.groups.map((g, i) => (
                    <ReferenceLine
                      key={`reg-${i}`}
                      yAxisId="left"
                      y={g.data.regular_price}
                      stroke={GROUP_COLORS[i].solid}
                      strokeDasharray="6 4"
                      strokeWidth={1}
                      strokeOpacity={0.5}
                    />
                  ))}

                  {/* Lines for each group — CY only */}
                  {activeGroups.map((name, i) => {
                    const cyKey = chartView === 'price' ? `price_g${i}_cy` : `depth_g${i}_cy`
                    return (
                      <Line
                        key={`cy-${i}`}
                        yAxisId="left"
                        type="monotone"
                        dataKey={cyKey}
                        stroke={GROUP_COLORS[i].solid}
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: GROUP_COLORS[i].solid }}
                        activeDot={{ r: 5 }}
                        name={`${name} (${chartView === 'price' ? 'Price' : 'Depth'})`}
                        connectNulls={false}
                      />
                    )
                  })}

                  <Legend
                    wrapperStyle={{ fontSize: 10, paddingTop: 8 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Cross-Group Analysis */}
          {d.cross_analysis && d.cross_analysis.length > 0 && (
            <div className="bg-navy-50 border border-navy-200 rounded-lg p-5">
              <h3 className="text-sm font-semibold text-navy-800 mb-3">Cross-Group Comparison</h3>
              <ul className="space-y-2 text-sm text-navy-700">
                {d.cross_analysis.map((bullet, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-navy-400 mt-1 flex-shrink-0">&#8226;</span>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Individual Group Analysis */}
          {d.groups && d.groups.map((g, i) => {
            const analysis = g.data.analysis || []
            if (analysis.length === 0) return null
            const isExpanded = expandedAnalysis[g.name] !== false
            return (
              <div key={i} className="border rounded-lg overflow-hidden" style={{ borderColor: GROUP_COLORS[i].solid + '40' }}>
                <button
                  onClick={() => toggleAnalysis(g.name)}
                  className="w-full flex items-center justify-between px-5 py-3 text-left"
                  style={{ backgroundColor: GROUP_COLORS[i].solid + '10' }}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: GROUP_COLORS[i].solid }} />
                    <h3 className="text-sm font-semibold" style={{ color: GROUP_COLORS[i].solid }}>
                      {g.name} — CY vs YA Analysis
                    </h3>
                  </div>
                  {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                {isExpanded && (
                  <div className="px-5 py-4">
                    <ul className="space-y-2 text-sm text-gray-700">
                      {analysis.map((bullet, j) => (
                        <li key={j} className="flex items-start gap-2">
                          <span style={{ color: GROUP_COLORS[i].solid }} className="mt-1 flex-shrink-0">&#8226;</span>
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )
          })}
        </>
      )}
    </div>
  )
}
