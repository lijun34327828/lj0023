import { useState, useEffect, useCallback, Fragment } from 'react'
import { ChevronDown, ChevronRight, CheckCircle, XCircle, RefreshCcw, AlertTriangle, TrendingDown, TrendingUp, DollarSign, ShoppingCart, Package, Percent } from 'lucide-react'
import { fetchApi } from '../utils/api'

interface CheckRecord {
  id: number
  check_date: string
  checker: string
  diff_count: number
  red_flush_count: number
  total_diff_qty: number
  status: string
}

interface CheckDiff {
  id: number
  category_name: string
  category_series: string
  tier_type: string
  system_qty: number
  actual_qty: number
  difference: number
  reason: string
  red_flush: number
}

interface CheckDetail {
  check: CheckRecord
  diffs: CheckDiff[]
  summary: {
    total_loss: number
    total_gain: number
    red_flush_count: number
    total_diffs: number
  }
}

interface Correction {
  id: number
  target_table: string
  target_table_label?: string
  target_id: number
  old_value: string
  new_value: string
  reason?: string
  status: 'pending' | 'approved' | 'rejected'
  recalc_status: 'pending' | 'running' | 'completed'
  created_at: string
}

interface MergeStats {
  retail: {
    totalAmount: number
    orderCount: number
    memberCount: number
    itemsRevenue: number
    hiddenQty: number
    rareQty: number
    normalQty: number
  }
  redemption: {
    totalPoints: number
    orderCount: number
    memberCount: number
    pointsValue: number
  }
  loss: {
    totalQuantity: number
    recordCount: number
  }
  unboxing: {
    totalQuantity: number
    hiddenQty: number
    rareQty: number
  }
  purchase: {
    totalQuantity: number
    totalCost: number
  }
  combined: {
    combinedRevenue: number
    grossProfit: number
    grossMargin: number
    pointsValueRate: number
  }
}

const statusTag = (status: string) => {
  const map: Record<string, string> = {
    pending: 'tag-upcoming',
    approved: 'tag-active',
    rejected: 'tag-warning',
    running: 'tag-upcoming',
    completed: 'tag-active',
  }
  return map[status] || 'tag-upcoming'
}

const statusLabel = (status: string) => {
  const map: Record<string, string> = {
    pending: '待处理',
    approved: '已通过',
    rejected: '已驳回',
    running: '计算中',
    completed: '已完成',
  }
  return map[status] || status
}

const tierLabel = (t: string) => t === 'hidden' ? '隐藏款' : t === 'rare' ? '稀有款' : t === 'normal' ? '普通款' : t

export default function Adjustment() {
  const [checks, setChecks] = useState<CheckRecord[]>([])
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [checkDetail, setCheckDetail] = useState<CheckDetail | null>(null)
  const [corrections, setCorrections] = useState<Correction[]>([])
  const [merge, setMerge] = useState<MergeStats | null>(null)
  const [msg, setMsg] = useState('')
  const [processing, setProcessing] = useState<number | null>(null)

  const loadChecks = useCallback(() => fetchApi<CheckRecord[]>('/api/adjustment/checks').then(setChecks), [])
  const loadCorrections = useCallback(() => fetchApi<Correction[]>('/api/adjustment/corrections').then(setCorrections), [])
  const loadMerge = useCallback(() => fetchApi<MergeStats>('/api/adjustment/merge').then(setMerge), [])

  useEffect(() => { loadChecks(); loadCorrections(); loadMerge() }, [loadChecks, loadCorrections, loadMerge])

  const toggleExpand = async (id: number) => {
    if (expandedId === id) { setExpandedId(null); setCheckDetail(null); return }
    setExpandedId(id)
    const data = await fetchApi<CheckDetail>(`/api/adjustment/checks/${id}`)
    setCheckDetail(data)
  }

  const handleRedFlush = async (checkId: number, diffId: number, apply: boolean) => {
    setProcessing(diffId)
    try {
      await fetchApi(`/api/adjustment/checks/${checkId}/red-flush`, {
        method: 'POST',
        body: JSON.stringify({ diffId, apply }),
      })
      const data = await fetchApi<CheckDetail>(`/api/adjustment/checks/${checkId}`)
      setCheckDetail(data)
      loadChecks()
    } finally {
      setProcessing(null)
    }
  }

  const handleAction = async (id: number, action: 'approve' | 'reject') => {
    setProcessing(id)
    try {
      await fetchApi(`/api/adjustment/corrections/${id}/${action}`, { method: 'PUT' })
      loadCorrections()
    } finally {
      setProcessing(null)
    }
  }

  const handleRecalculate = async () => {
    setMsg('全量指标重算中...')
    const data = await fetchApi<{ recalculated: number; message: string }>('/api/adjustment/recalculate', { method: 'POST' })
    setMsg(data.message)
    loadCorrections()
    loadMerge()
    setTimeout(() => setMsg(''), 5000)
  }

  const formatCurrency = (n: number) => '¥' + n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const formatNum = (n: number) => n.toLocaleString('zh-CN')

  return (
    <div className="space-y-6 animate-fade-in-up">
      {merge && (
        <div className="card-dark">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-bold text-neon-green flex items-center gap-2">
              <DollarSign className="w-5 h-5" />跨业态合并经营统计
            </h2>
            <button onClick={loadMerge} className="btn-secondary text-xs flex items-center gap-1.5">
              <RefreshCcw className="w-3.5 h-3.5" />刷新
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
            <div className="bg-dark-700/50 rounded-lg p-4 border border-dark-600">
              <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1.5">
                <ShoppingCart className="w-3.5 h-3.5" />零售总营收
              </div>
              <p className="text-2xl font-bold font-mono-data neon-text-green">{formatCurrency(merge.retail.totalAmount)}</p>
              <p className="text-xs text-gray-500 mt-1">订单 {formatNum(merge.retail.orderCount)} · 会员 {formatNum(merge.retail.memberCount)}</p>
            </div>
            <div className="bg-dark-700/50 rounded-lg p-4 border border-dark-600">
              <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1.5">
                <Package className="w-3.5 h-3.5" />采购总成本
              </div>
              <p className="text-2xl font-bold font-mono-data text-neon-pink">{formatCurrency(merge.purchase.totalCost)}</p>
              <p className="text-xs text-gray-500 mt-1">采购数量 {formatNum(merge.purchase.totalQuantity)}</p>
            </div>
            <div className="bg-dark-700/50 rounded-lg p-4 border border-dark-600">
              <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1.5">
                <TrendingUp className="w-3.5 h-3.5" />合并营收
              </div>
              <p className="text-2xl font-bold font-mono-data neon-text-green">{formatCurrency(merge.combined.combinedRevenue)}</p>
              <p className="text-xs text-gray-500 mt-1">含积分折算 ¥{formatCurrency(merge.redemption.pointsValue)}</p>
            </div>
            <div className="bg-dark-700/50 rounded-lg p-4 border border-dark-600">
              <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1.5">
                <Percent className="w-3.5 h-3.5" />综合毛利率
              </div>
              <p className={`text-2xl font-bold font-mono-data ${merge.combined.grossMargin >= 0 ? 'neon-text-green' : 'text-neon-pink'}`}>
                {merge.combined.grossMargin.toFixed(2)}%
              </p>
              <p className="text-xs text-gray-500 mt-1">毛利 {formatCurrency(merge.combined.grossProfit)}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="bg-dark-800/50 rounded-lg p-3 border border-dark-700">
              <p className="text-xs text-gray-500 mb-1">零售-隐藏款</p>
              <p className="font-mono-data text-lg font-semibold text-neon-pink">{formatNum(merge.retail.hiddenQty)}</p>
            </div>
            <div className="bg-dark-800/50 rounded-lg p-3 border border-dark-700">
              <p className="text-xs text-gray-500 mb-1">零售-稀有款</p>
              <p className="font-mono-data text-lg font-semibold text-neon-blue">{formatNum(merge.retail.rareQty)}</p>
            </div>
            <div className="bg-dark-800/50 rounded-lg p-3 border border-dark-700">
              <p className="text-xs text-gray-500 mb-1">零售-普通款</p>
              <p className="font-mono-data text-lg font-semibold text-neon-green">{formatNum(merge.retail.normalQty)}</p>
            </div>
            <div className="bg-dark-800/50 rounded-lg p-3 border border-dark-700">
              <p className="text-xs text-gray-500 mb-1">兑换积分</p>
              <p className="font-mono-data text-lg font-semibold text-neon-purple">{formatNum(merge.redemption.totalPoints)}</p>
            </div>
            <div className="bg-dark-800/50 rounded-lg p-3 border border-dark-700">
              <p className="text-xs text-gray-500 mb-1">损耗总数</p>
              <p className="font-mono-data text-lg font-semibold text-neon-pink">{formatNum(merge.loss.totalQuantity)}</p>
            </div>
          </div>
        </div>
      )}

      <div className="card-dark">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-neon-green flex items-center gap-2">
            <Package className="w-5 h-5" />库存盘点记录
          </h2>
          <span className="text-xs text-gray-500 font-mono-data">{checks.length} 条记录</span>
        </div>
        <table className="table-dark">
          <thead>
            <tr>
              <th></th><th>ID</th><th>盘点日期</th><th>盘点人</th><th>差异数</th><th>差异总量</th><th>红冲数</th><th>状态</th>
            </tr>
          </thead>
          <tbody>
            {checks.map(c => (
              <Fragment key={c.id}>
                <tr className="cursor-pointer" onClick={() => toggleExpand(c.id)}>
                  <td className="w-8">
                    {expandedId === c.id
                      ? <ChevronDown className="w-4 h-4 text-neon-green" />
                      : <ChevronRight className="w-4 h-4 text-gray-500" />}
                  </td>
                  <td className="font-mono-data">{c.id}</td>
                  <td>{c.check_date}</td>
                  <td>{c.checker}</td>
                  <td className="font-mono-data">{c.diff_count}</td>
                  <td className={`font-mono-data font-semibold ${c.total_diff_qty > 0 ? 'text-neon-green' : c.total_diff_qty < 0 ? 'text-neon-pink' : ''}`}>
                    {c.total_diff_qty > 0 ? '+' : ''}{c.total_diff_qty}
                  </td>
                  <td className="font-mono-data text-neon-pink">{c.red_flush_count}</td>
                  <td><span className={statusTag(c.status)}>{statusLabel(c.status)}</span></td>
                </tr>
                {expandedId === c.id && checkDetail && checkDetail.check.id === c.id && (
                  <tr>
                    <td colSpan={8} className="bg-dark-900/50 px-6 py-4">
                      <div className="grid grid-cols-4 gap-3 mb-4">
                        <div className="bg-dark-800 rounded p-3 border border-dark-700">
                          <p className="text-xs text-gray-500">差异项</p>
                          <p className="font-mono-data text-xl font-semibold text-gray-200">{checkDetail.summary.total_diffs}</p>
                        </div>
                        <div className="bg-dark-800 rounded p-3 border border-dark-700">
                          <p className="text-xs text-gray-500 flex items-center gap-1"><TrendingDown className="w-3 h-3 text-neon-pink" />盘亏总数</p>
                          <p className="font-mono-data text-xl font-semibold text-neon-pink">{checkDetail.summary.total_loss}</p>
                        </div>
                        <div className="bg-dark-800 rounded p-3 border border-dark-700">
                          <p className="text-xs text-gray-500 flex items-center gap-1"><TrendingUp className="w-3 h-3 text-neon-green" />盘盈总数</p>
                          <p className="font-mono-data text-xl font-semibold text-neon-green">+{checkDetail.summary.total_gain}</p>
                        </div>
                        <div className="bg-dark-800 rounded p-3 border border-dark-700">
                          <p className="text-xs text-gray-500 flex items-center gap-1"><AlertTriangle className="w-3 h-3 text-neon-pink" />红冲数量</p>
                          <p className="font-mono-data text-xl font-semibold text-neon-pink">{checkDetail.summary.red_flush_count}</p>
                        </div>
                      </div>

                      <table className="table-dark text-sm">
                        <thead>
                          <tr>
                            <th>品类</th><th>系列</th><th>等级</th><th className="text-right">系统数量</th><th className="text-right">实际数量</th><th className="text-right">差异</th><th>原因</th><th>红冲</th><th>操作</th>
                          </tr>
                        </thead>
                        <tbody>
                          {checkDetail.diffs.map((d, i) => (
                            <tr key={i} className={d.red_flush ? 'bg-neon-pink/5' : ''}>
                              <td>{d.category_name}</td>
                              <td className="text-gray-400 text-xs">{d.category_series}</td>
                              <td><span className={d.tier_type === 'hidden' ? 'tag-warning' : d.tier_type === 'rare' ? 'tag-active' : 'tag-ended'}>{tierLabel(d.tier_type)}</span></td>
                              <td className="text-right font-mono-data">{d.system_qty}</td>
                              <td className="text-right font-mono-data">{d.actual_qty}</td>
                              <td className={`text-right font-mono-data font-semibold ${d.difference < 0 ? 'text-neon-pink' : d.difference > 0 ? 'text-neon-green' : ''}`}>
                                {d.difference > 0 ? '+' : ''}{d.difference}
                              </td>
                              <td className="text-gray-400 text-xs">{d.reason || '-'}</td>
                              <td>{d.red_flush ? <span className="tag-warning">已红冲</span> : <span className="tag-ended">未红冲</span>}</td>
                              <td>
                                {d.difference < 0 && !d.red_flush && (
                                  <button
                                    onClick={(e) => { e.stopPropagation(); handleRedFlush(c.id, d.id, true) }}
                                    disabled={processing === d.id}
                                    className="btn-secondary text-xs px-2 py-1 disabled:opacity-50"
                                  >
                                    {processing === d.id ? '处理中...' : '红冲'}
                                  </button>
                                )}
                                {d.red_flush && (
                                  <button
                                    onClick={(e) => { e.stopPropagation(); handleRedFlush(c.id, d.id, false) }}
                                    disabled={processing === d.id}
                                    className="text-xs text-gray-500 hover:text-neon-green disabled:opacity-50"
                                  >
                                    撤销
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card-dark">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-neon-green flex items-center gap-2">
            <RefreshCcw className="w-5 h-5" />历史数据修正与全量重算
          </h2>
          <div className="flex items-center gap-3">
            {msg && <span className="text-xs text-neon-green">{msg}</span>}
            <button className="btn-secondary flex items-center gap-1.5 text-sm" onClick={handleRecalculate}>
              <RefreshCcw className="w-3.5 h-3.5" />全量指标重算
            </button>
          </div>
        </div>
        <table className="table-dark">
          <thead>
            <tr>
              <th>ID</th><th>目标表</th><th>目标ID</th><th>旧值</th><th>新值</th><th>状态</th><th>重算状态</th><th>创建时间</th><th>操作</th>
            </tr>
          </thead>
          <tbody>
            {corrections.map(c => (
              <tr key={c.id}>
                <td className="font-mono-data">{c.id}</td>
                <td>{c.target_table_label || c.target_table}</td>
                <td className="font-mono-data">{c.target_id}</td>
                <td className="font-mono-data text-gray-400">{c.old_value || '-'}</td>
                <td className="font-mono-data text-neon-green">{c.new_value || '-'}</td>
                <td><span className={statusTag(c.status)}>{statusLabel(c.status)}</span></td>
                <td><span className={statusTag(c.recalc_status)}>{statusLabel(c.recalc_status)}</span></td>
                <td className="font-mono-data text-gray-400 text-xs">{c.created_at}</td>
                <td>
                  {c.status === 'pending' && (
                    <div className="flex gap-2">
                      <button
                        className="btn-primary text-xs px-3 py-1 flex items-center gap-1 disabled:opacity-50"
                        onClick={() => handleAction(c.id, 'approve')}
                        disabled={processing === c.id}
                      >
                        <CheckCircle className="w-3 h-3" />{processing === c.id ? '处理中' : '通过'}
                      </button>
                      <button
                        className="btn-secondary text-xs px-3 py-1 flex items-center gap-1 disabled:opacity-50"
                        onClick={() => handleAction(c.id, 'reject')}
                        disabled={processing === c.id}
                      >
                        <XCircle className="w-3 h-3" />驳回
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {corrections.length === 0 && (
              <tr><td colSpan={9} className="text-center text-gray-500 py-8">暂无修正记录</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
