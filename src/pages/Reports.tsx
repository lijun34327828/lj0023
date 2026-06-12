import { useState, useEffect, useCallback } from 'react'
import ReactECharts from 'echarts-for-react'
import { Search, X, ChevronLeft, ChevronRight, FileBarChart, Plus, Edit3, Trash2, Save, User, Package, Clock } from 'lucide-react'
import { fetchApi } from '../utils/api'

interface HeatmapData {
  xAxis: string[]
  yAxis: string[]
  values: number[][]
}

interface OrderRow {
  order_no: string
  order_time: string
  category_name: string
  tier_type: string
  quantity: number
  price: number
  channel: string
  shelf: string
  member_name: string
}

interface PageData {
  data: OrderRow[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

interface ReportTemplate {
  id: number
  name: string
  description: string
  config: Record<string, any>
  created_at: string
  updated_at: string
}

interface DrilldownData {
  order: Record<string, any>
  items: Record<string, any>[]
  memberHistory: Record<string, any>[]
  relatedUnboxing: Record<string, any>[]
}

export default function Reports() {
  const [tierType, setTierType] = useState('all')
  const [category, setCategory] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [heatmap, setHeatmap] = useState<HeatmapData>({ xAxis: [], yAxis: [], values: [] })
  const [tableData, setTableData] = useState<PageData>({ data: [], total: 0, page: 1, pageSize: 20, totalPages: 0 })
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState<DrilldownData | null>(null)

  const [templates, setTemplates] = useState<ReportTemplate[]>([])
  const [showTplModal, setShowTplModal] = useState(false)
  const [editingTpl, setEditingTpl] = useState<ReportTemplate | null>(null)
  const [tplName, setTplName] = useState('')
  const [tplDesc, setTplDesc] = useState('')
  const [tplMsg, setTplMsg] = useState('')

  const loadHeatmap = useCallback(() => {
    fetchApi<HeatmapData>('/api/reports/heatmap/sales').then(setHeatmap)
  }, [])

  const loadTable = useCallback(() => {
    const params = new URLSearchParams({ page: String(page), pageSize: '20' })
    if (tierType && tierType !== 'all') params.set('tierType', tierType)
    if (category) params.set('category', category)
    if (startDate) params.set('startDate', startDate)
    if (endDate) params.set('endDate', endDate)
    fetchApi<PageData>(`/api/reports/data?${params}`).then(setTableData)
  }, [page, tierType, category, startDate, endDate])

  const loadTemplates = useCallback(() => {
    fetchApi<ReportTemplate[]>('/api/reports/templates').then(setTemplates)
  }, [])

  useEffect(() => { loadHeatmap() }, [loadHeatmap])
  useEffect(() => { loadTable() }, [loadTable])
  useEffect(() => { loadTemplates() }, [loadTemplates])

  const handleSearch = () => { setPage(1); loadTable() }

  const handleApplyTemplate = (tpl: ReportTemplate) => {
    if (tpl.config.tierType) setTierType(tpl.config.tierType)
    if (tpl.config.category !== undefined) setCategory(tpl.config.category || '')
    if (tpl.config.startDate) setStartDate(tpl.config.startDate)
    if (tpl.config.endDate) setEndDate(tpl.config.endDate)
    setPage(1)
  }

  const openSaveTemplate = () => {
    setEditingTpl(null)
    setTplName('')
    setTplDesc('')
    setTplMsg('')
    setShowTplModal(true)
  }

  const openEditTemplate = (tpl: ReportTemplate) => {
    setEditingTpl(tpl)
    setTplName(tpl.name)
    setTplDesc(tpl.description || '')
    setTplMsg('')
    setShowTplModal(true)
  }

  const handleSaveTemplate = async () => {
    if (!tplName.trim()) { setTplMsg('请输入模板名称'); return }
    const config = { tierType, category, startDate, endDate }
    try {
      if (editingTpl) {
        await fetchApi(`/api/reports/templates/${editingTpl.id}`, {
          method: 'PUT',
          body: JSON.stringify({ name: tplName, description: tplDesc, config }),
        })
      } else {
        await fetchApi('/api/reports/templates', {
          method: 'POST',
          body: JSON.stringify({ name: tplName, description: tplDesc, config }),
        })
      }
      setShowTplModal(false)
      loadTemplates()
    } catch {
      setTplMsg('保存失败')
    }
  }

  const handleDeleteTemplate = async (id: number) => {
    if (!confirm('确定删除该报表模板？')) return
    await fetchApi(`/api/reports/templates/${id}`, { method: 'DELETE' })
    loadTemplates()
  }

  const openDrilldown = async (row: OrderRow) => {
    try {
      const res = await fetchApi<DrilldownData>(`/api/reports/drilldown/${row.order_no}`)
      setModal(res)
    } catch {
      setModal(null)
    }
  }

  const heatmapData = (() => {
    const result: [number, number, number][] = []
    heatmap.values.forEach((row, y) => {
      row.forEach((val, x) => { result.push([x, y, val]) })
    })
    return result
  })()

  const heatmapOption = {
    backgroundColor: 'transparent',
    tooltip: { position: 'top', backgroundColor: '#1e293b', borderColor: '#334155', textStyle: { color: '#e2e8f0' }, formatter: (p: any) => `${heatmap.yAxis[p.data[1]]} / ${heatmap.xAxis[p.data[0]]}<br/>金额: ¥${p.data[2]}` },
    grid: { left: 120, right: 60, top: 20, bottom: 60 },
    xAxis: { type: 'category', data: heatmap.xAxis, splitArea: { show: true }, axisLabel: { color: '#94a3b8' }, axisLine: { lineStyle: { color: '#1e293b' } } },
    yAxis: { type: 'category', data: heatmap.yAxis, splitArea: { show: true }, axisLabel: { color: '#94a3b8' }, axisLine: { lineStyle: { color: '#1e293b' } } },
    visualMap: { min: 0, max: Math.max(...heatmapData.map(d => d[2]), 1), calculable: true, orient: 'horizontal', left: 'center', bottom: 0, inRange: { color: ['#0a0e1a', '#003d20', '#00ff88'] }, textStyle: { color: '#94a3b8' } },
    series: [{ type: 'heatmap', data: heatmapData, label: { show: true, color: '#94a3b8', fontSize: 10, formatter: (p: any) => p.data[2] || '' }, emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,255,136,0.5)' } } }]
  }

  const tierLabel = (t: string) => t === 'hidden' ? '隐藏款' : t === 'rare' ? '稀有款' : t === 'normal' ? '普通款' : t
  const channelLabel = (c: string) => c === 'store' ? '门店' : c === 'online' ? '线上' : c === 'miniapp' ? '小程序' : c
  const statusLabel = (s: string) => s === 'active' ? '进行中' : s === 'ended' ? '已结束' : '未开始'

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="card-dark">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-200 flex items-center gap-2">
            <FileBarChart className="w-5 h-5 text-neon-green" />自定义报表筛选
          </h2>
          <button onClick={openSaveTemplate} className="btn-primary flex items-center gap-2 text-sm">
            <Plus size={16} /> 保存为模板
          </button>
        </div>

        {templates.length > 0 && (
          <div className="mb-4">
            <label className="text-xs text-gray-400 mb-2 block">快捷模板</label>
            <div className="flex flex-wrap gap-2">
              {templates.map(tpl => (
                <div key={tpl.id} className="group flex items-center gap-1 bg-dark-700 border border-dark-600 rounded-lg overflow-hidden hover:border-neon-green/40 transition">
                  <button onClick={() => handleApplyTemplate(tpl)} className="px-3 py-1.5 text-xs text-gray-200 hover:text-neon-green transition flex items-center gap-1.5">
                    <FileBarChart className="w-3 h-3" />
                    {tpl.name}
                  </button>
                  <button onClick={() => openEditTemplate(tpl)} className="p-1.5 text-gray-500 hover:text-neon-blue transition" title="编辑">
                    <Edit3 className="w-3 h-3" />
                  </button>
                  <button onClick={() => handleDeleteTemplate(tpl.id)} className="p-1.5 text-gray-500 hover:text-neon-pink transition" title="删除">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-4 items-end">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-gray-400 font-mono-data">款式类型</label>
            <select value={tierType} onChange={e => setTierType(e.target.value)} className="bg-dark-700 border border-dark-600 text-gray-200 rounded-lg px-3 py-2 text-sm font-mono-data focus:border-neon-green focus:outline-none">
              <option value="all">全部</option>
              <option value="hidden">隐藏款</option>
              <option value="rare">稀有款</option>
              <option value="normal">普通款</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-gray-400 font-mono-data">品类名称</label>
            <input type="text" value={category} onChange={e => setCategory(e.target.value)} placeholder="搜索品类..." className="bg-dark-700 border border-dark-600 text-gray-200 rounded-lg px-3 py-2 text-sm font-mono-data focus:border-neon-green focus:outline-none w-44" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-gray-400 font-mono-data">开始日期</label>
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="bg-dark-700 border border-dark-600 text-gray-200 rounded-lg px-3 py-2 text-sm font-mono-data focus:border-neon-green focus:outline-none" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-gray-400 font-mono-data">结束日期</label>
            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="bg-dark-700 border border-dark-600 text-gray-200 rounded-lg px-3 py-2 text-sm font-mono-data focus:border-neon-green focus:outline-none" />
          </div>
          <button onClick={handleSearch} className="btn-primary flex items-center gap-2 text-sm">
            <Search size={16} /> 查询
          </button>
        </div>
      </div>

      <div className="card-dark">
        <h2 className="text-lg font-semibold text-gray-200 mb-4 font-mono-data">品类×货架 销售热力图</h2>
        {heatmap.yAxis.length > 0 ? (
          <ReactECharts option={heatmapOption} style={{ height: 360 }} />
        ) : (
          <div className="h-64 flex items-center justify-center text-gray-500 font-mono-data">暂无热力图数据</div>
        )}
      </div>

      <div className="card-dark">
        <h2 className="text-lg font-semibold text-gray-200 mb-4 font-mono-data">订单明细（点击行下钻溯源）</h2>
        <div className="overflow-x-auto">
          <table className="table-dark">
            <thead>
              <tr>
                <th>订单号</th><th>时间</th><th>品类</th><th>类型</th><th>数量</th><th>金额</th><th>渠道</th><th>货架</th><th>会员</th>
              </tr>
            </thead>
            <tbody>
              {tableData.data.map((row, i) => (
                <tr key={i} onClick={() => openDrilldown(row)} className={`cursor-pointer ${row.tier_type === 'hidden' ? 'bg-red-900/20' : ''}`}>
                  <td className="font-mono-data text-neon-green">{row.order_no}</td>
                  <td className="font-mono-data text-gray-400">{row.order_time}</td>
                  <td>{row.category_name}</td>
                  <td><span className={row.tier_type === 'hidden' ? 'tag-warning' : row.tier_type === 'rare' ? 'tag-active' : 'tag-ended'}>{tierLabel(row.tier_type)}</span></td>
                  <td className="font-mono-data">{row.quantity}</td>
                  <td className="font-mono-data text-neon-green">¥{row.price}</td>
                  <td>{channelLabel(row.channel)}</td>
                  <td className="font-mono-data">{row.shelf}</td>
                  <td>{row.member_name || '-'}</td>
                </tr>
              ))}
              {tableData.data.length === 0 && (
                <tr><td colSpan={9} className="text-center text-gray-500 py-8 font-mono-data">暂无数据</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between mt-4 text-sm font-mono-data">
          <span className="text-gray-400">共 {tableData.total} 条 / 第 {tableData.page} 页 / 共 {tableData.totalPages} 页</span>
          <div className="flex gap-2">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className="btn-secondary flex items-center gap-1 disabled:opacity-30 disabled:cursor-not-allowed">
              <ChevronLeft size={14} /> 上一页
            </button>
            <button onClick={() => setPage(p => Math.min(tableData.totalPages, p + 1))} disabled={page >= tableData.totalPages} className="btn-secondary flex items-center gap-1 disabled:opacity-30 disabled:cursor-not-allowed">
              下一页 <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {showTplModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setShowTplModal(false)}>
          <div className="card-dark w-full max-w-md" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-neon-green">{editingTpl ? '编辑模板' : '保存为模板'}</h3>
              <button onClick={() => setShowTplModal(false)} className="text-gray-400 hover:text-neon-pink"><X size={20} /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-gray-400 mb-1 block">模板名称 *</label>
                <input type="text" value={tplName} onChange={e => setTplName(e.target.value)} placeholder="例如：隐藏款周报" className="w-full bg-dark-700 border border-dark-600 text-gray-200 rounded-lg px-3 py-2 text-sm focus:border-neon-green focus:outline-none" />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block">模板描述</label>
                <input type="text" value={tplDesc} onChange={e => setTplDesc(e.target.value)} placeholder="选填" className="w-full bg-dark-700 border border-dark-600 text-gray-200 rounded-lg px-3 py-2 text-sm focus:border-neon-green focus:outline-none" />
              </div>
              <div className="text-xs text-gray-500 bg-dark-700/50 rounded-lg p-3">
                <p className="mb-1">将保存当前筛选条件：</p>
                <p className="font-mono-data">款式: {tierLabel(tierType)} · 品类: {category || '全部'} · 日期: {startDate || '起始'} ~ {endDate || '至今'}</p>
              </div>
              {tplMsg && <p className="text-xs text-neon-pink">{tplMsg}</p>}
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setShowTplModal(false)} className="btn-secondary text-sm">取消</button>
              <button onClick={handleSaveTemplate} className="btn-primary text-sm flex items-center gap-1.5">
                <Save className="w-4 h-4" /> {editingTpl ? '保存修改' : '创建模板'}
              </button>
            </div>
          </div>
        </div>
      )}

      {modal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => setModal(null)}>
          <div className="card-dark w-full max-w-4xl max-h-[85vh] overflow-y-auto scrollbar-dark" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-neon-green font-mono-data flex items-center gap-2">
                <Search className="w-5 h-5" /> 数据下钻溯源
              </h3>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-neon-pink"><X size={20} /></button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
              <div className="bg-dark-700/50 rounded-lg p-4 border border-dark-600">
                <h4 className="text-sm font-semibold text-gray-300 mb-3 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-neon-blue" /> 订单基础信息
                </h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {modal.order && Object.entries(modal.order).map(([k, v]) => (
                    <div key={k} className="flex gap-2">
                      <span className="text-gray-500 font-mono-data min-w-[80px]">{k}:</span>
                      <span className="text-gray-200 truncate">{String(v ?? '-')}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-dark-700/50 rounded-lg p-4 border border-dark-600">
                <h4 className="text-sm font-semibold text-gray-300 mb-3 flex items-center gap-1.5">
                  <User className="w-4 h-4 text-neon-purple" /> 会员购买历史
                </h4>
                {modal.memberHistory?.length > 0 ? (
                  <div className="space-y-2 max-h-40 overflow-y-auto scrollbar-dark">
                    {modal.memberHistory.map((h: any, i: number) => (
                      <div key={i} className="flex items-center justify-between text-xs bg-dark-800 rounded px-2 py-1.5">
                        <span className="font-mono-data text-neon-green">{h.order_no}</span>
                        <span className="font-mono-data text-gray-400">{h.order_time}</span>
                        <span className="font-mono-data text-neon-blue">¥{h.total_amount}</span>
                        <span className="text-gray-500">{channelLabel(h.channel)}/{h.shelf}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-500">该会员暂无历史购买记录</p>
                )}
              </div>
            </div>

            {modal.items && modal.items.length > 0 && (
              <div className="mb-5">
                <h4 className="text-sm font-semibold text-gray-300 mb-2 flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-neon-green" /> 商品明细
                </h4>
                <table className="table-dark text-sm">
                  <thead><tr><th>品类</th><th>系列</th><th>款式</th><th>数量</th><th>单价</th></tr></thead>
                  <tbody>
                    {modal.items.map((item: any, i: number) => (
                      <tr key={i}>
                        <td>{item.category_name}</td>
                        <td className="text-gray-400 text-xs">{item.category_series || '-'}</td>
                        <td><span className={item.tier_type === 'hidden' ? 'tag-warning' : item.tier_type === 'rare' ? 'tag-active' : 'tag-ended'}>{tierLabel(item.tier_type)}</span></td>
                        <td className="font-mono-data">{item.quantity}</td>
                        <td className="font-mono-data text-neon-green">¥{item.price}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {modal.relatedUnboxing?.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold text-gray-300 mb-2 flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-neon-yellow" /> 相关拆盒记录
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                  {modal.relatedUnboxing.map((u: any, i: number) => (
                    <div key={i} className="bg-dark-700/50 rounded px-3 py-2 border border-dark-600 text-xs flex items-center justify-between">
                      <span>{u.category_name}</span>
                      <span className={u.tier_type === 'hidden' ? 'tag-warning' : u.tier_type === 'rare' ? 'tag-active' : 'tag-ended'}>{tierLabel(u.tier_type)}</span>
                      <span className="font-mono-data text-gray-400">{u.unbox_time}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
