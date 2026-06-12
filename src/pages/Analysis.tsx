import { useState, useEffect, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import * as echarts from 'echarts';
import { Calendar, TrendingUp, Filter, BarChart3, PieChart, Layers } from 'lucide-react';
import { fetchApi } from '../utils/api';

const NEON_GREEN = '#00ff88';
const NEON_PINK = '#ff3366';
const NEON_BLUE = '#3b82f6';
const NEON_PURPLE = '#a855f7';
const NEON_YELLOW = '#f59e0b';
const TEXT_COLOR = '#94a3b8';

const DIM_OPTIONS = [
  { key: 'shelf', label: '货架' },
  { key: 'channel', label: '渠道' },
  { key: 'activity', label: '活动' },
  { key: 'memberLevel', label: '会员等级' },
  { key: 'tierType', label: '款式等级' },
];

const METRIC_OPTIONS = [
  { key: 'salesAmount', label: '销售金额' },
  { key: 'orderCount', label: '订单量' },
  { key: 'avgPrice', label: '客单价' },
  { key: 'itemQty', label: '商品数量' },
  { key: 'memberCount', label: '会员数' },
];

const PERIOD_OPTIONS = [
  { key: 'day', label: '按日' },
  { key: 'week', label: '按周' },
  { key: 'month', label: '按月' },
];

const COMPARE_OPTIONS = [
  { key: 'yoy', label: '同比' },
  { key: 'mom', label: '环比' },
  { key: 'proportion', label: '占比' },
];

const METRIC_COLORS: Record<string, string> = {
  salesAmount: NEON_GREEN,
  orderCount: NEON_BLUE,
  avgPrice: NEON_PINK,
  itemQty: NEON_PURPLE,
  memberCount: NEON_YELLOW,
};

const useFetch = <T,>(url: string, deps: any[] = []): { data: T | null; loading: boolean } => {
  const [data, setData] = useState<T | null>(null);
  useEffect(() => {
    setData(null);
    fetch(url).then(r => r.json()).then(setData).catch(() => setData(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { data, loading: !data };
};

export default function Analysis() {
  const [period, setPeriod] = useState('day');
  const [compare, setCompare] = useState('yoy');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [selDims, setSelDims] = useState<string[]>(['shelf']);
  const [selMetrics, setSelMetrics] = useState<string[]>(['salesAmount', 'orderCount']);
  const [crossResult, setCrossResult] = useState<any>(null);
  const [crossLoading, setCrossLoading] = useState(false);
  const [chartType, setChartType] = useState<'bar' | 'line' | 'pie'>('bar');

  const { data: traffic } = useFetch<any[]>(`/api/analysis/traffic?period=${period}`, [period]);
  const { data: funnel } = useFetch<any[]>('/api/analysis/funnel', []);
  const { data: avgPrice } = useFetch<any[]>('/api/analysis/avgprice', []);
  const { data: repurchase } = useFetch<{ days7: number; days30: number; days90: number }>('/api/analysis/repurchase', []);
  const { data: heatmap } = useFetch<{ xAxis: string[]; yAxis: string[]; values: number[][] }>('/api/analysis/heatmap', []);

  const runCrossAnalysis = async () => {
    if (selMetrics.length === 0) return;
    setCrossLoading(true);
    try {
      const payload: any = {
        dimensions: selDims,
        metrics: selMetrics,
        period,
        compareType: compare,
      };
      if (dateFrom || dateTo) {
        payload.dateRange = { start: dateFrom, end: dateTo };
      }
      const res = await fetchApi<any>('/api/analysis/cross', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setCrossResult(res);
    } finally {
      setCrossLoading(false);
    }
  };

  useEffect(() => {
    runCrossAnalysis();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selDims.join(','), selMetrics.join(','), period, compare, dateFrom, dateTo]);

  const baseTooltip = { backgroundColor: '#1e293b', borderColor: '#334155', textStyle: { color: '#e2e8f0' } };
  const baseAxisLine = { lineStyle: { color: '#334155' } };
  const baseSplitLine = { lineStyle: { color: '#1e293b' } };

  const trafficOption = {
    backgroundColor: 'transparent',
    textStyle: { color: TEXT_COLOR, fontFamily: 'monospace' },
    tooltip: { trigger: 'axis', ...baseTooltip },
    legend: { textStyle: { color: TEXT_COLOR }, top: 0 },
    xAxis: { type: 'category', data: traffic?.map(d => d.period_label) ?? [], axisLine: baseAxisLine, axisLabel: { color: TEXT_COLOR } },
    yAxis: { type: 'value', axisLine: baseAxisLine, axisLabel: { color: TEXT_COLOR }, splitLine: baseSplitLine },
    series: [
      { name: '进店', type: 'bar', data: traffic?.map(d => d.enter_count) ?? [], itemStyle: { color: NEON_BLUE } },
      { name: '浏览', type: 'bar', data: traffic?.map(d => d.browse_count) ?? [], itemStyle: { color: NEON_GREEN } },
      { name: '试玩', type: 'bar', data: traffic?.map(d => d.try_count) ?? [], itemStyle: { color: NEON_YELLOW } },
      { name: '购买', type: 'bar', data: traffic?.map(d => d.buy_count) ?? [], itemStyle: { color: NEON_PINK } },
    ],
  };

  const funnelOption = {
    backgroundColor: 'transparent',
    textStyle: { color: TEXT_COLOR, fontFamily: 'monospace' },
    tooltip: { trigger: 'item', ...baseTooltip },
    series: [{
      type: 'funnel',
      left: '10%', top: 20, bottom: 20, width: '80%',
      min: 0, max: funnel?.[0]?.value ?? 100,
      minSize: '0%', maxSize: '100%',
      sort: 'descending', gap: 2,
      label: { show: true, position: 'inside', formatter: (p: any) => `${p.name}\n${p.value} (${funnel?.[p.dataIndex]?.rate ?? '-'})`, color: '#fff', fontSize: 12 },
      itemStyle: { borderColor: '#0f172a', borderWidth: 1 },
      data: funnel?.map((d, i) => ({ name: d.stage, value: d.value, itemStyle: { color: [NEON_BLUE, NEON_GREEN, NEON_YELLOW, NEON_PINK, NEON_PURPLE][i] } })) ?? [],
    }],
  };

  const avgPriceOption = {
    backgroundColor: 'transparent',
    textStyle: { color: TEXT_COLOR, fontFamily: 'monospace' },
    tooltip: { trigger: 'axis', ...baseTooltip },
    xAxis: { type: 'category', data: avgPrice?.map(d => d.price_range) ?? ['0-50','50-100','100-200','200-300','300-500','500+'], axisLine: baseAxisLine, axisLabel: { color: TEXT_COLOR } },
    yAxis: { type: 'value', axisLine: baseAxisLine, axisLabel: { color: TEXT_COLOR }, splitLine: baseSplitLine },
    series: [{
      type: 'bar', data: avgPrice?.map(d => d.count) ?? [],
      itemStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: NEON_GREEN }, { offset: 1, color: '#064e3b' }]) },
      barWidth: '50%',
    }],
  };

  const repurchaseRates = repurchase
    ? [
        { label: '7日复购', value: repurchase.days7, color: NEON_GREEN },
        { label: '30日复购', value: repurchase.days30, color: NEON_BLUE },
        { label: '90日复购', value: repurchase.days90, color: NEON_PINK },
      ]
    : [
        { label: '7日复购', value: 0, color: NEON_GREEN },
        { label: '30日复购', value: 0, color: NEON_BLUE },
        { label: '90日复购', value: 0, color: NEON_PINK },
      ];

  const heatmapOption = {
    backgroundColor: 'transparent',
    textStyle: { color: TEXT_COLOR, fontFamily: 'monospace' },
    tooltip: { ...baseTooltip, formatter: (p: any) => `${heatmap?.yAxis[p.value[1]]} ${heatmap?.xAxis[p.value[0]]}时<br/>流量: ${p.value[2]}` },
    grid: { top: 10, bottom: 60, left: 60, right: 60 },
    xAxis: { type: 'category', data: heatmap?.xAxis ?? [], axisLine: baseAxisLine, axisLabel: { color: TEXT_COLOR } },
    yAxis: { type: 'category', data: heatmap?.yAxis ?? [], axisLine: baseAxisLine, axisLabel: { color: TEXT_COLOR } },
    visualMap: { min: 0, max: 100, calculable: true, orient: 'vertical', right: 0, top: 'center', inRange: { color: ['#0f172a', '#064e3b', NEON_GREEN] }, textStyle: { color: TEXT_COLOR } },
    series: [{
      type: 'heatmap',
      data: heatmap?.values?.flatMap((row, yi) => row.map((v, xi) => [xi, yi, v])) ?? [],
      emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,255,136,0.5)' } },
    }],
  };

  const crossChartOption = useMemo(() => {
    if (!crossResult?.current?.length) return null;
    const current = crossResult.current as any[];

    if (chartType === 'pie' && selMetrics.length >= 1) {
      const metric = selMetrics[0];
      const metricKey = metric === 'salesAmount' ? 'sales_amount'
        : metric === 'orderCount' ? 'order_count'
        : metric === 'avgPrice' ? 'avg_price'
        : metric === 'itemQty' ? 'item_qty' : 'member_count';
      const dimKey = selDims[0] === 'shelf' ? 'shelf'
        : selDims[0] === 'channel' ? 'channel'
        : selDims[0] === 'activity' ? 'activity_name'
        : selDims[0] === 'memberLevel' ? 'member_level'
        : selDims[0] === 'tierType' ? 'tier_type' : 'period_label';

      const palette = [NEON_GREEN, NEON_BLUE, NEON_PINK, NEON_PURPLE, NEON_YELLOW, '#14b8a6', '#f97316', '#ec4899'];
      const pieData = current.map((d, i) => ({
        name: d[dimKey] || d.period_label || `维度${i + 1}`,
        value: d[metricKey] || 0,
        itemStyle: { color: palette[i % palette.length] },
      }));

      return {
        backgroundColor: 'transparent',
        textStyle: { color: TEXT_COLOR, fontFamily: 'monospace' },
        tooltip: { trigger: 'item', ...baseTooltip, formatter: '{b}: {c} ({d}%)' },
        legend: { textStyle: { color: TEXT_COLOR }, bottom: 0, type: 'scroll' },
        series: [{
          type: 'pie',
          radius: ['35%', '65%'],
          center: ['50%', '45%'],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 4, borderColor: '#0f172a', borderWidth: 2 },
          label: { color: TEXT_COLOR, fontSize: 11 },
          data: pieData,
        }],
      };
    }

    const xData = current.map(d => d.period_label || '');
    const series = selMetrics.map(m => {
      const key = m === 'salesAmount' ? 'sales_amount'
        : m === 'orderCount' ? 'order_count'
        : m === 'avgPrice' ? 'avg_price'
        : m === 'itemQty' ? 'item_qty' : 'member_count';
      const label = METRIC_OPTIONS.find(o => o.key === m)?.label || m;
      return {
        name: label,
        type: chartType,
        data: current.map((d: any) => parseFloat((d[key] || 0).toFixed(2))),
        smooth: true,
        itemStyle: { color: METRIC_COLORS[m] || NEON_GREEN },
        lineStyle: { color: METRIC_COLORS[m] || NEON_GREEN, width: 2 },
        areaStyle: chartType === 'line' ? {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: `${METRIC_COLORS[m] || NEON_GREEN}33` },
            { offset: 1, color: `${METRIC_COLORS[m] || NEON_GREEN}00` },
          ]),
        } : undefined,
        barWidth: chartType === 'bar' ? `${Math.max(20, 70 / selMetrics.length)}%` : undefined,
      };
    });

    return {
      backgroundColor: 'transparent',
      textStyle: { color: TEXT_COLOR, fontFamily: 'monospace' },
      tooltip: { trigger: 'axis', ...baseTooltip },
      legend: { textStyle: { color: TEXT_COLOR }, top: 0 },
      grid: { left: 60, right: 30, top: 40, bottom: 40 },
      xAxis: { type: 'category', data: xData, axisLine: baseAxisLine, axisLabel: { color: TEXT_COLOR, fontSize: 10, rotate: xData.length > 10 ? 30 : 0 } },
      yAxis: { type: 'value', axisLine: baseAxisLine, axisLabel: { color: TEXT_COLOR }, splitLine: baseSplitLine },
      series,
    };
  }, [crossResult, selMetrics, selDims, chartType]);

  const toggleArr = (arr: string[], setArr: (v: string[]) => void, key: string) => {
    if (arr.includes(key)) setArr(arr.filter(k => k !== key));
    else setArr([...arr, key]);
  };

  return (
    <div className="min-h-screen bg-dark-900 p-4 font-mono-data text-slate-300 space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <TrendingUp className="w-6 h-6" style={{ color: NEON_GREEN }} />
        <h1 className="text-xl font-bold" style={{ color: NEON_GREEN }}>多维经营分析</h1>
      </div>

      <div className="card-dark flex flex-wrap items-center gap-3 p-3 rounded-lg border border-dark-600 bg-dark-800">
        <Filter className="w-4 h-4 text-slate-400" />
        <select value={period} onChange={e => setPeriod(e.target.value)} className="bg-dark-700 border border-dark-600 rounded px-2 py-1 text-sm text-slate-300">
          {PERIOD_OPTIONS.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
        </select>
        <select value={compare} onChange={e => setCompare(e.target.value)} className="bg-dark-700 border border-dark-600 rounded px-2 py-1 text-sm text-slate-300">
          {COMPARE_OPTIONS.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
        </select>
        <Calendar className="w-4 h-4 text-slate-400" />
        <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="bg-dark-700 border border-dark-600 rounded px-2 py-1 text-sm text-slate-300" />
        <span className="text-slate-500">~</span>
        <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="bg-dark-700 border border-dark-600 rounded px-2 py-1 text-sm text-slate-300" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card-dark p-4 rounded-lg border border-dark-600 bg-dark-800">
          <h2 className="text-sm font-semibold mb-3" style={{ color: NEON_BLUE }}>📊 流量分析</h2>
          <ReactECharts option={trafficOption} style={{ height: 300 }} />
        </div>

        <div className="card-dark p-4 rounded-lg border border-dark-600 bg-dark-800">
          <h2 className="text-sm font-semibold mb-3" style={{ color: NEON_PINK }}>🔄 转化漏斗</h2>
          <ReactECharts option={funnelOption} style={{ height: 300 }} />
        </div>

        <div className="card-dark p-4 rounded-lg border border-dark-600 bg-dark-800">
          <h2 className="text-sm font-semibold mb-3" style={{ color: NEON_GREEN }}>💰 客单价分布</h2>
          <ReactECharts option={avgPriceOption} style={{ height: 300 }} />
        </div>

        <div className="card-dark p-4 rounded-lg border border-dark-600 bg-dark-800">
          <h2 className="text-sm font-semibold mb-3" style={{ color: NEON_PURPLE }}>🔁 复购率</h2>
          <div className="flex items-center justify-around h-[300px]">
            {repurchaseRates.map(r => (
              <div key={r.label} className="flex flex-col items-center gap-3">
                <div className="relative w-24 h-24">
                  <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                    <circle cx="50" cy="50" r="40" fill="none" stroke="#1e293b" strokeWidth="8" />
                    <circle cx="50" cy="50" r="40" fill="none" stroke={r.color} strokeWidth="8"
                      strokeDasharray={`${r.value * 2.51} 251`} strokeLinecap="round" />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-lg font-bold" style={{ color: r.color }}>
                    {r.value}%
                  </span>
                </div>
                <span className="text-xs text-slate-400">{r.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card-dark p-4 rounded-lg border border-dark-600 bg-dark-800">
        <h2 className="text-sm font-semibold mb-3" style={{ color: NEON_GREEN }}>🗺️ 货架流量热力图</h2>
        <ReactECharts option={heatmapOption} style={{ height: 320 }} />
      </div>

      <div className="card-dark p-4 rounded-lg border border-dark-600 bg-dark-800">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold flex items-center gap-2" style={{ color: NEON_PURPLE }}>
            <Layers className="w-4 h-4" />多维交叉分析
          </h2>
          <div className="flex items-center gap-2">
            {(['bar', 'line', 'pie'] as const).map(t => (
              <button
                key={t}
                onClick={() => setChartType(t)}
                className={`p-1.5 rounded ${chartType === t ? 'bg-neon-green/20 text-neon-green border border-neon-green/30' : 'bg-dark-700 text-slate-400 border border-dark-600'}`}
                title={t === 'bar' ? '柱状图' : t === 'line' ? '折线图' : '饼图'}
              >
                {t === 'bar' ? <BarChart3 className="w-4 h-4" /> : t === 'line' ? <TrendingUp className="w-4 h-4" /> : <PieChart className="w-4 h-4" />}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="text-xs text-slate-400 mb-2 block">分析维度（多选）</label>
            <div className="flex flex-wrap gap-2">
              {DIM_OPTIONS.map(d => (
                <button
                  key={d.key}
                  onClick={() => toggleArr(selDims, setSelDims, d.key)}
                  className={`px-3 py-1 rounded text-xs transition ${selDims.includes(d.key) ? 'bg-neon-green/20 text-neon-green border border-neon-green/30' : 'bg-dark-700 text-slate-400 border border-dark-600 hover:border-dark-500'}`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-400 mb-2 block">分析指标（多选）</label>
            <div className="flex flex-wrap gap-2">
              {METRIC_OPTIONS.map(m => (
                <button
                  key={m.key}
                  onClick={() => toggleArr(selMetrics, setSelMetrics, m.key)}
                  className={`px-3 py-1 rounded text-xs transition flex items-center gap-1.5 ${selMetrics.includes(m.key) ? 'bg-neon-pink/20 text-neon-pink border border-neon-pink/30' : 'bg-dark-700 text-slate-400 border border-dark-600 hover:border-dark-500'}`}
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: METRIC_COLORS[m.key] }} />
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {crossResult?.totals && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            {crossResult.totals.salesAmount !== undefined && (
              <div className="bg-dark-700/50 rounded-lg p-3 border border-dark-600">
                <span className="text-xs text-slate-400">总销售金额</span>
                <p className="font-mono-data text-lg text-neon-green mt-0.5">¥{crossResult.totals.salesAmount.toFixed(2)}</p>
              </div>
            )}
            {crossResult.totals.orderCount !== undefined && (
              <div className="bg-dark-700/50 rounded-lg p-3 border border-dark-600">
                <span className="text-xs text-slate-400">总订单量</span>
                <p className="font-mono-data text-lg text-neon-blue mt-0.5">{crossResult.totals.orderCount}</p>
              </div>
            )}
            {crossResult.totals.itemQty !== undefined && (
              <div className="bg-dark-700/50 rounded-lg p-3 border border-dark-600">
                <span className="text-xs text-slate-400">总商品数量</span>
                <p className="font-mono-data text-lg text-neon-purple mt-0.5">{crossResult.totals.itemQty}</p>
              </div>
            )}
            {crossResult.totals.memberCount !== undefined && (
              <div className="bg-dark-700/50 rounded-lg p-3 border border-dark-600">
                <span className="text-xs text-slate-400">总会员数</span>
                <p className="font-mono-data text-lg text-neon-yellow mt-0.5">{crossResult.totals.memberCount}</p>
              </div>
            )}
          </div>
        )}

        {crossLoading ? (
          <div className="h-80 flex items-center justify-center text-slate-500">
            <div className="animate-spin w-6 h-6 border-2 border-neon-green/30 border-t-neon-green rounded-full mr-2" />
            加载交叉分析数据...
          </div>
        ) : crossChartOption ? (
          <ReactECharts option={crossChartOption} style={{ height: 360 }} />
        ) : (
          <div className="h-80 flex items-center justify-center text-slate-500">请选择至少一个指标进行分析</div>
        )}

        {crossResult?.current?.length > 0 && (
          <div className="mt-4">
            <div className="text-xs text-slate-400 mb-2">
              数据明细（{crossResult.current.length} 条）{crossResult.compareType !== 'proportion' && ` · ${crossResult.compareType === 'yoy' ? '同比' : '环比'}对比`}
            </div>
            <div className="overflow-x-auto max-h-64 scrollbar-dark">
              <table className="table-dark text-xs">
                <thead>
                  <tr>
                    {selDims.includes('shelf') && <th>货架</th>}
                    {selDims.includes('channel') && <th>渠道</th>}
                    {selDims.includes('activity') && <th>活动</th>}
                    {selDims.includes('memberLevel') && <th>会员等级</th>}
                    {selDims.includes('tierType') && <th>款式</th>}
                    <th>周期</th>
                    {selMetrics.includes('salesAmount') && <th className="text-right">销售金额</th>}
                    {selMetrics.includes('orderCount') && <th className="text-right">订单量</th>}
                    {selMetrics.includes('avgPrice') && <th className="text-right">客单价</th>}
                    {selMetrics.includes('itemQty') && <th className="text-right">商品数</th>}
                    {selMetrics.includes('memberCount') && <th className="text-right">会员数</th>}
                  </tr>
                </thead>
                <tbody>
                  {crossResult.current.slice(0, 100).map((row: any, i: number) => (
                    <tr key={i}>
                      {selDims.includes('shelf') && <td>{row.shelf || '-'}</td>}
                      {selDims.includes('channel') && <td>{row.channel || '-'}</td>}
                      {selDims.includes('activity') && <td>{row.activity_name || '-'}</td>}
                      {selDims.includes('memberLevel') && <td>{row.member_level || '-'}</td>}
                      {selDims.includes('tierType') && <td>{row.tier_type || '-'}</td>}
                      <td className="font-mono-data">{row.period_label}</td>
                      {selMetrics.includes('salesAmount') && <td className="text-right font-mono-data text-neon-green">¥{(row.sales_amount || 0).toFixed(2)}</td>}
                      {selMetrics.includes('orderCount') && <td className="text-right font-mono-data text-neon-blue">{row.order_count || 0}</td>}
                      {selMetrics.includes('avgPrice') && <td className="text-right font-mono-data text-neon-pink">¥{(row.avg_price || 0).toFixed(2)}</td>}
                      {selMetrics.includes('itemQty') && <td className="text-right font-mono-data text-neon-purple">{row.item_qty || 0}</td>}
                      {selMetrics.includes('memberCount') && <td className="text-right font-mono-data text-neon-yellow">{row.member_count || 0}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
