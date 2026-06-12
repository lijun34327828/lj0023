import { useState, useEffect, useCallback } from 'react'
import { AlertTriangle, Save, RefreshCw, TrendingUp, Package } from 'lucide-react'
import ReactECharts from 'echarts-for-react'
import { fetchApi } from '../utils/api'

interface ProbabilityRow {
  id: number
  category_name: string
  tier_name: string
  tier_type: string
  probability: number
  effective_date: string
}

interface CalcRow {
  categoryName: string
  tierName: string
  tierType: string
  theoreticalStock: number
  actualStock: number
  deviationRate: number
  shipmentCount: number
  shipmentRatio: number
  isWarning: boolean
}

interface ShipmentRow {
  date: string
  hidden_count: number
  rare_count: number
  total_count: number
  hidden_ratio: number
  rare_ratio: number
}

const tierColor: Record<string, string> = {
  hidden: 'text-neon-pink',
  rare: 'text-neon-blue',
  normal: 'text-neon-green',
}

const tierBg: Record<string, string> = {
  hidden: 'bg-neon-pink/10 border-neon-pink/30',
  rare: 'bg-neon-blue/10 border-neon-blue/30',
  normal: 'bg-neon-green/10 border-neon-green/30',
}

const tierBadge: Record<string, string> = {
  hidden: 'bg-neon-pink/15 text-neon-pink',
  rare: 'bg-neon-blue/15 text-neon-blue',
  normal: 'bg-neon-green/15 text-neon-green',
}

function deviationColor(rate: number) {
  const abs = Math.abs(rate)
  if (abs < 10) return 'text-neon-green'
  if (abs <= 20) return 'text-yellow-400'
  return 'text-neon-pink'
}

function deviationBarColor(rate: number) {
  const abs = Math.abs(rate)
  if (abs < 10) return '#00ff88'
  if (abs <= 20) return '#facc15'
  return '#ff3366'
}

export default function Inventory() {
  const [probs, setProbs] = useState<ProbabilityRow[]>([])
  const [calcs, setCalcs] = useState<CalcRow[]>([])
  const [shipments, setShipments] = useState<ShipmentRow[]>([])
  const [warnings, setWarnings] = useState<any[]>([])
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editVal, setEditVal] = useState<string>('')
  const [loading, setLoading] = useState(false)

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [p, c, s, w] = await Promise.all([
        fetchApi<ProbabilityRow[]>('/api/inventory/probability'),
        fetchApi<CalcRow[]>('/api/inventory/calculation'),
        fetchApi<ShipmentRow[]>('/api/inventory/shipment-ratio'),
        fetchApi<any[]>('/api/inventory/warnings'),
      ])
      setProbs(p)
      setCalcs(c)
      setShipments(s)
      setWarnings(w)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadAll() }, [loadAll])

  const handleSave = async (row: ProbabilityRow) => {
    const newVal = parseFloat(editVal)
    if (isNaN(newVal) || newVal < 0 || newVal > 1) return
    await fetchApi(`/api/inventory/probability/${row.id}`, {
      method: 'PUT',
      body: JSON.stringify({ tier_name: row.tier_name, tier_type: row.tier_type, probability: newVal, effective_date: row.effective_date }),
    })
    setEditingId(null)
    loadAll()
  }

  const chartOption = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis' as const, backgroundColor: '#1a2035', borderColor: '#1e293b', textStyle: { color: '#e2e8f0' } },
    legend: { data: ['隐藏款比例', '稀有款比例'], textStyle: { color: '#94a3b8' }, top: 0 },
    grid: { left: 50, right: 20, top: 40, bottom: 30 },
    xAxis: { type: 'category' as const, data: shipments.map(s => s.date), axisLine: { lineStyle: { color: '#1e293b' } }, axisLabel: { color: '#64748b', fontSize: 11 } },
    yAxis: { type: 'value' as const, axisLabel: { color: '#64748b', formatter: '{value}%' }, splitLine: { lineStyle: { color: '#1e293b' } } },
    series: [
      { name: '隐藏款比例', type: 'line', data: shipments.map(s => s.hidden_ratio), smooth: true, symbol: 'circle', symbolSize: 6, lineStyle: { color: '#ff3366', width: 2 }, itemStyle: { color: '#ff3366' }, areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(255,51,102,0.15)' }, { offset: 1, color: 'rgba(255,51,102,0)' }] } } },
      { name: '稀有款比例', type: 'line', data: shipments.map(s => s.rare_ratio), smooth: true, symbol: 'circle', symbolSize: 6, lineStyle: { color: '#00ff88', width: 2 }, itemStyle: { color: '#00ff88' }, areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(0,255,136,0.15)' }, { offset: 1, color: 'rgba(0,255,136,0)' }] } } },
    ],
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Package className="w-6 h-6 text-neon-green" />
          <h1 className="text-2xl font-bold text-gray-200">概率库存核算</h1>
        </div>
        <button onClick={loadAll} disabled={loading} className="btn-secondary flex items-center gap-2 text-sm">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />刷新数据
        </button>
      </div>

      <div className="card-dark">
        <h2 className="text-lg font-semibold text-gray-200 mb-4">概率配置表</h2>
        <div className="overflow-x-auto scrollbar-dark">
          <table className="table-dark">
            <thead>
              <tr>
                <th>盲盒系列</th>
                <th>款式层级</th>
                <th>tier_type</th>
                <th>概率值</th>
                <th>生效日期</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {probs.map(row => (
                <tr key={row.id}>
                  <td className="text-gray-200">{row.category_name}</td>
                  <td>
                    <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium border ${tierBg[row.tier_type]} ${tierColor[row.tier_type]}`}>
                      {row.tier_name}
                    </span>
                  </td>
                  <td className="font-mono-data text-gray-400 text-sm">{row.tier_type}</td>
                  <td className="font-mono-data">
                    {editingId === row.id ? (
                      <input
                        type="number" step="0.01" min="0" max="1"
                        className="w-24 bg-dark-700 border border-dark-600 rounded px-2 py-1 text-neon-green font-mono-data text-sm focus:outline-none focus:border-neon-green"
                        value={editVal}
                        onChange={e => setEditVal(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleSave(row)}
                        autoFocus
                      />
                    ) : (
                      <span className={tierColor[row.tier_type]}>{(row.probability * 100).toFixed(2)}%</span>
                    )}
                  </td>
                  <td className="font-mono-data text-gray-400 text-sm">{row.effective_date}</td>
                  <td>
                    {editingId === row.id ? (
                      <button onClick={() => handleSave(row)} className="btn-primary text-xs px-3 py-1 flex items-center gap-1">
                        <Save className="w-3 h-3" />保存
                      </button>
                    ) : (
                      <button onClick={() => { setEditingId(row.id); setEditVal(String(row.probability)) }} className="text-neon-green hover:text-neon-green/80 text-sm">
                        编辑
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card-dark">
        <h2 className="text-lg font-semibold text-gray-200 mb-4">库存核算结果</h2>
        <div className="overflow-x-auto scrollbar-dark">
          <table className="table-dark">
            <thead>
              <tr>
                <th>系列</th>
                <th>款式</th>
                <th>理论库存</th>
                <th>实际库存</th>
                <th>偏差率</th>
                <th>发货数</th>
                <th>发货占比</th>
                <th>状态</th>
              </tr>
            </thead>
            <tbody>
              {calcs.map((row, i) => (
                <tr key={i}>
                  <td className="text-gray-200">{row.categoryName}</td>
                  <td>
                    <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${tierBadge[row.tierType]}`}>
                      {row.tierName}
                    </span>
                  </td>
                  <td className="font-mono-data text-gray-300">{row.theoreticalStock}</td>
                  <td className="font-mono-data text-gray-300">{row.actualStock}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 bg-dark-700 rounded-full overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${Math.min(Math.abs(row.deviationRate), 100)}%`, backgroundColor: deviationBarColor(row.deviationRate) }} />
                      </div>
                      <span className={`font-mono-data text-sm ${deviationColor(row.deviationRate)}`}>
                        {row.deviationRate > 0 ? '+' : ''}{row.deviationRate}%
                      </span>
                    </div>
                  </td>
                  <td className="font-mono-data text-gray-300">{row.shipmentCount}</td>
                  <td className="font-mono-data text-gray-300">{row.shipmentRatio}%</td>
                  <td>
                    {row.isWarning ? (
                      <span className="tag-warning flex items-center gap-1 w-fit"><AlertTriangle className="w-3 h-3" />预警</span>
                    ) : (
                      <span className="tag-active">正常</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card-dark">
        <h2 className="text-lg font-semibold text-gray-200 mb-4 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-neon-green" />发货比例趋势
        </h2>
        <ReactECharts option={chartOption} style={{ height: 320 }} />
      </div>

      {warnings.length > 0 && (
        <div className="card-dark border-neon-pink/30">
          <h2 className="text-lg font-semibold text-neon-pink mb-4 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 animate-pulse-neon" />库存预警
          </h2>
          <div className="space-y-3">
            {warnings.map((w, i) => (
              <div key={i} className="flex items-center gap-3 bg-neon-pink/5 border border-neon-pink/20 rounded-lg px-4 py-3">
                <span className="w-2 h-2 rounded-full bg-neon-pink animate-pulse-neon shrink-0" />
                <span className="text-gray-200">{w.category_name}</span>
                <span className={`text-sm ${tierColor[w.tier_type]}`}>
                  {w.tier_type === 'hidden' ? '隐藏款' : w.tier_type === 'rare' ? '稀有款' : '普通款'}
                </span>
                <span className="font-mono-data text-neon-pink text-sm ml-auto">
                  理论库存: {w.theoretical} (概率: {(w.probability * 100).toFixed(1)}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
