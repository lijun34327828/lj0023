import { useState, useEffect } from 'react'
import ReactECharts from 'echarts-for-react'
import { Activity as ActivityIcon, TrendingUp, DollarSign, ShoppingCart, BarChart3 } from 'lucide-react'
import { fetchApi } from '../utils/api'

interface ActivityItem {
  id: number
  name: string
  type: string
  start_date: string
  end_date: string
  investment: number
  revenue: number
  roi: number
  status: 'active' | 'ended' | 'upcoming'
}

interface RoiDetail {
  activity: string
  revenue: number
  orderCount: number
  avgPrice: number
  roi: number
  costPerOrder: number
  dailyRevenue: { date: string; revenue: number }[]
}

interface CompareItem {
  name: string
  investment: number
  revenue: number
  roi: number
}

const statusTag: Record<string, string> = {
  active: 'tag-active',
  ended: 'tag-ended',
  upcoming: 'tag-upcoming',
}

const statusLabel: Record<string, string> = {
  active: '进行中',
  ended: '已结束',
  upcoming: '未开始',
}

export default function Activity() {
  const [list, setList] = useState<ActivityItem[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [roiDetail, setRoiDetail] = useState<RoiDetail | null>(null)
  const [compareData, setCompareData] = useState<CompareItem[]>([])

  useEffect(() => {
    fetchApi<ActivityItem[]>('/api/activity/list').then(setList)
    fetchApi<CompareItem[]>('/api/activity/compare/overview').then(setCompareData)
  }, [])

  useEffect(() => {
    if (selectedId !== null) {
      fetchApi<RoiDetail>(`/api/activity/${selectedId}/roi`).then(setRoiDetail)
    } else {
      setRoiDetail(null)
    }
  }, [selectedId])

  const dailyChartOption = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: '#1a2035', borderColor: '#1e293b', textStyle: { color: '#e2e8f0' } },
    grid: { left: 50, right: 20, top: 20, bottom: 30 },
    xAxis: { type: 'category', data: roiDetail?.dailyRevenue.map(d => d.date) || [], axisLine: { lineStyle: { color: '#1e293b' } }, axisLabel: { color: '#94a3b8', fontSize: 11 } },
    yAxis: { type: 'value', axisLine: { show: false }, splitLine: { lineStyle: { color: '#1e293b' } }, axisLabel: { color: '#94a3b8', fontSize: 11 } },
    series: [{ type: 'bar', data: roiDetail?.dailyRevenue.map(d => d.revenue) || [], itemStyle: { color: '#00ff88', borderRadius: [4, 4, 0, 0] }, barWidth: '60%' }],
  }

  const compareChartOption = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: '#1a2035', borderColor: '#1e293b', textStyle: { color: '#e2e8f0' } },
    legend: { data: ['投入', '营收', 'ROI'], textStyle: { color: '#94a3b8' }, top: 0 },
    grid: { left: 60, right: 60, top: 40, bottom: 30 },
    xAxis: { type: 'category', data: compareData.map(d => d.name), axisLine: { lineStyle: { color: '#1e293b' } }, axisLabel: { color: '#94a3b8', fontSize: 11, rotate: 20 } },
    yAxis: [
      { type: 'value', name: '金额', nameTextStyle: { color: '#94a3b8' }, axisLine: { show: false }, splitLine: { lineStyle: { color: '#1e293b' } }, axisLabel: { color: '#94a3b8', fontSize: 11 } },
      { type: 'value', name: 'ROI', nameTextStyle: { color: '#94a3b8' }, axisLine: { show: false }, splitLine: { show: false }, axisLabel: { color: '#94a3b8', fontSize: 11 } },
    ],
    series: [
      { name: '投入', type: 'bar', data: compareData.map(d => d.investment), itemStyle: { color: '#ff3366', borderRadius: [4, 4, 0, 0] }, barGap: '10%' },
      { name: '营收', type: 'bar', data: compareData.map(d => d.revenue), itemStyle: { color: '#00ff88', borderRadius: [4, 4, 0, 0] } },
      { name: 'ROI', type: 'line', yAxisIndex: 1, data: compareData.map(d => d.roi), itemStyle: { color: '#3b82f6' }, lineStyle: { color: '#3b82f6', width: 2 }, symbol: 'circle', symbolSize: 6 },
    ],
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex items-center gap-3 mb-2">
        <ActivityIcon className="w-6 h-6" style={{ color: '#00ff88' }} />
        <h1 className="text-xl font-bold text-white">活动效果分析</h1>
      </div>

      <div className="card-dark overflow-hidden">
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 className="w-4 h-4" style={{ color: '#94a3b8' }} />
          <h2 className="text-sm font-medium" style={{ color: '#94a3b8' }}>活动列表</h2>
        </div>
        <div className="overflow-x-auto scrollbar-dark">
          <table className="table-dark">
            <thead>
              <tr>
                <th>活动名称</th>
                <th>类型</th>
                <th>开始日期</th>
                <th>结束日期</th>
                <th>投入</th>
                <th>营收</th>
                <th>ROI</th>
                <th>状态</th>
              </tr>
            </thead>
            <tbody>
              {list.map(item => (
                <tr
                  key={item.id}
                  onClick={() => setSelectedId(selectedId === item.id ? null : item.id)}
                  className="cursor-pointer"
                  style={selectedId === item.id ? { background: 'rgba(0,255,136,0.08)' } : undefined}
                >
                  <td className="font-medium text-white">{item.name}</td>
                  <td style={{ color: '#94a3b8' }}>{item.type}</td>
                  <td className="font-mono-data" style={{ color: '#94a3b8' }}>{item.start_date}</td>
                  <td className="font-mono-data" style={{ color: '#94a3b8' }}>{item.end_date}</td>
                  <td className="font-mono-data" style={{ color: '#ff3366' }}>¥{item.investment.toLocaleString()}</td>
                  <td className="font-mono-data" style={{ color: '#00ff88' }}>¥{item.revenue.toLocaleString()}</td>
                  <td className="font-mono-data font-semibold" style={{ color: item.roi >= 1 ? '#00ff88' : '#ff3366' }}>{(item.roi * 100).toFixed(1)}%</td>
                  <td><span className={statusTag[item.status]}>{statusLabel[item.status]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {roiDetail && (
        <div className="card-dark animate-fade-in-up">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-4 h-4" style={{ color: '#00ff88' }} />
            <h2 className="text-sm font-medium" style={{ color: '#94a3b8' }}>ROI 详情 — {roiDetail.activity}</h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
            <div className="col-span-2 md:col-span-1 flex flex-col items-center justify-center p-4 rounded-lg" style={{ background: 'rgba(0,255,136,0.05)', border: '1px solid rgba(0,255,136,0.15)' }}>
              <span className="text-xs mb-1" style={{ color: '#94a3b8' }}>ROI</span>
              <span className="font-mono-data text-3xl font-bold neon-text-green">{(roiDetail.roi * 100).toFixed(1)}%</span>
            </div>
            <div className="flex flex-col items-center justify-center p-3 rounded-lg" style={{ background: '#1a2035' }}>
              <DollarSign className="w-4 h-4 mb-1" style={{ color: '#00ff88' }} />
              <span className="text-xs" style={{ color: '#94a3b8' }}>营收</span>
              <span className="font-mono-data text-lg font-semibold text-white">¥{roiDetail.revenue.toLocaleString()}</span>
            </div>
            <div className="flex flex-col items-center justify-center p-3 rounded-lg" style={{ background: '#1a2035' }}>
              <ShoppingCart className="w-4 h-4 mb-1" style={{ color: '#3b82f6' }} />
              <span className="text-xs" style={{ color: '#94a3b8' }}>订单数</span>
              <span className="font-mono-data text-lg font-semibold text-white">{roiDetail.orderCount.toLocaleString()}</span>
            </div>
            <div className="flex flex-col items-center justify-center p-3 rounded-lg" style={{ background: '#1a2035' }}>
              <span className="text-xs mt-4 mb-1" style={{ color: '#94a3b8' }}>客单价</span>
              <span className="font-mono-data text-lg font-semibold text-white">¥{roiDetail.avgPrice.toFixed(2)}</span>
            </div>
            <div className="flex flex-col items-center justify-center p-3 rounded-lg" style={{ background: '#1a2035' }}>
              <span className="text-xs mt-4 mb-1" style={{ color: '#94a3b8' }}>单均成本</span>
              <span className="font-mono-data text-lg font-semibold" style={{ color: '#ff3366' }}>¥{roiDetail.costPerOrder.toFixed(2)}</span>
            </div>
          </div>
          <ReactECharts option={dailyChartOption} style={{ height: 280 }} />
        </div>
      )}

      {compareData.length > 0 && (
        <div className="card-dark">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-4 h-4" style={{ color: '#3b82f6' }} />
            <h2 className="text-sm font-medium" style={{ color: '#94a3b8' }}>活动对比</h2>
          </div>
          <ReactECharts option={compareChartOption} style={{ height: 320 }} />
        </div>
      )}
    </div>
  )
}
