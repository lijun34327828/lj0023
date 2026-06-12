import { useState, useEffect } from 'react';
import ReactECharts from 'echarts-for-react';
import { TrendingUp, TrendingDown, ShoppingCart, DollarSign, BarChart3, Package, AlertTriangle, ArrowRight } from 'lucide-react';

interface KpiData {
  salesAmount: number;
  salesAmountYoy: number;
  salesAmountMom: number;
  orderCount: number;
  orderCountYoy: number;
  orderCountMom: number;
  avgPrice: number;
  avgPriceYoy: number;
  avgPriceMom: number;
  rareStock: number;
  rareStockRatio: number;
}

interface ChainNode {
  quantity: number;
  amount: number;
}

interface ChainData {
  procurement: ChainNode;
  unboxing: ChainNode;
  retail: ChainNode;
  redemption: ChainNode;
  loss: ChainNode;
}

interface RareItem {
  itemName: string;
  category: string;
  currentStock: number;
  theoreticalStock: number;
  deviationRate: number;
  shipmentRatio: number;
  isWarning: boolean;
}

interface TrendData {
  dates: string[];
  salesAmounts: number[];
  orderCounts: number[];
  trafficCounts: number[];
  avgPrices: number[];
}

const CHAIN_LABELS = [
  { key: 'procurement', label: '采购入库', icon: Package },
  { key: 'unboxing', label: '拆盒', icon: BarChart3 },
  { key: 'retail', label: '零售', icon: ShoppingCart },
  { key: 'redemption', label: '兑换', icon: DollarSign },
  { key: 'loss', label: '损耗', icon: AlertTriangle },
] as const;

function formatNum(n: number) {
  return n.toLocaleString('zh-CN');
}

function DiffTag({ value, label }: { value: number; label: string }) {
  const up = value >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs ${up ? 'text-neon-green' : 'text-neon-pink'}`}>
      {up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
      {label} {up ? '+' : ''}{value.toFixed(1)}%
    </span>
  );
}

function KpiCard({ title, value, unit, yoy, mom, icon: Icon, delay }: {
  title: string; value: string; unit: string; yoy: number; mom: number;
  icon: React.ElementType; delay: string;
}) {
  return (
    <div className="card-dark p-5 animate-fade-in-up" style={{ animationDelay: delay }}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-gray-400 text-sm">{title}</span>
        <Icon size={18} className="text-gray-500" />
      </div>
      <div className="font-mono-data text-2xl text-neon-green mb-2">{value}<span className="text-sm text-gray-500 ml-1">{unit}</span></div>
      <div className="flex gap-3">
        <DiffTag value={yoy} label="同比" />
        <DiffTag value={mom} label="环比" />
      </div>
    </div>
  );
}

function ChainFlow({ data }: { data: ChainData }) {
  return (
    <div className="card-dark p-5 animate-fade-in-up" style={{ animationDelay: '0.4s' }}>
      <h3 className="text-gray-200 font-semibold mb-4">全链路数据流转</h3>
      <div className="flex items-center justify-between gap-2">
        {CHAIN_LABELS.map((item, i) => {
          const node = data[item.key as keyof ChainData];
          const Icon = item.icon;
          return (
            <div key={item.key} className="flex items-center gap-2">
              <div className="bg-dark-700 border border-dark-600 rounded-lg px-4 py-3 min-w-[120px] text-center">
                <div className="flex items-center justify-center gap-1 mb-2 text-gray-400 text-xs">
                  <Icon size={14} />
                  {item.label}
                </div>
                <div className="font-mono-data text-neon-green text-lg">{formatNum(node.quantity)}</div>
                <div className="font-mono-data text-gray-500 text-xs mt-1">¥{formatNum(node.amount)}</div>
              </div>
              {i < CHAIN_LABELS.length - 1 && <ArrowRight size={16} className="text-dark-600 shrink-0" />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function LoadingPlaceholder() {
  return <div className="bg-dark-700 rounded animate-pulse h-48" />;
}

export default function Dashboard() {
  const [kpi, setKpi] = useState<KpiData | null>(null);
  const [chain, setChain] = useState<ChainData | null>(null);
  const [rares, setRares] = useState<RareItem[]>([]);
  const [trend, setTrend] = useState<TrendData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/dashboard/kpi').then(r => r.json()),
      fetch('/api/dashboard/chain').then(r => r.json()),
      fetch('/api/dashboard/rare').then(r => r.json()),
      fetch('/api/dashboard/trend').then(r => r.json()),
    ]).then(([k, c, r, t]) => {
      setKpi(k);
      setChain(c);
      setRares(r);
      setTrend(t);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="space-y-5 p-6">
        <div className="grid grid-cols-4 gap-4">{[0, 1, 2, 3].map(i => <LoadingPlaceholder key={i} />)}</div>
        <LoadingPlaceholder />
        <div className="grid grid-cols-2 gap-4"><LoadingPlaceholder /><LoadingPlaceholder /></div>
      </div>
    );
  }

  const kpiCards = kpi ? [
    { title: '销售金额', value: formatNum(kpi.salesAmount), unit: '元', yoy: kpi.salesAmountYoy, mom: kpi.salesAmountMom, icon: DollarSign },
    { title: '订单量', value: formatNum(kpi.orderCount), unit: '单', yoy: kpi.orderCountYoy, mom: kpi.orderCountMom, icon: ShoppingCart },
    { title: '均价', value: formatNum(kpi.avgPrice), unit: '元', yoy: kpi.avgPriceYoy, mom: kpi.avgPriceMom, icon: BarChart3 },
    { title: '稀有库存', value: formatNum(kpi.rareStock), unit: `占比${kpi.rareStockRatio}%`, yoy: 0, mom: 0, icon: Package },
  ] : [];

  const chartOption = trend ? {
    backgroundColor: 'transparent',
    textStyle: { color: '#94a3b8' },
    tooltip: { trigger: 'axis', backgroundColor: '#1e293b', borderColor: '#334155', textStyle: { color: '#e2e8f0' } },
    legend: { data: ['销售金额', '订单量', '均价'], textStyle: { color: '#94a3b8' }, top: 0 },
    grid: { top: 40, right: 60, bottom: 30, left: 60 },
    xAxis: { type: 'category', data: trend.dates, axisLine: { lineStyle: { color: '#334155' } }, axisLabel: { color: '#64748b', fontSize: 10 } },
    yAxis: [
      { type: 'value', name: '金额/量', axisLine: { lineStyle: { color: '#334155' } }, splitLine: { lineStyle: { color: '#1e293b' } }, axisLabel: { color: '#64748b' } },
      { type: 'value', name: '均价', axisLine: { lineStyle: { color: '#334155' } }, splitLine: { show: false }, axisLabel: { color: '#64748b' } },
    ],
    series: [
      { name: '销售金额', type: 'line', data: trend.salesAmounts, smooth: true, lineStyle: { color: '#00ff88', width: 2 }, itemStyle: { color: '#00ff88' }, areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(0,255,136,0.15)' }, { offset: 1, color: 'rgba(0,255,136,0)' }] } } },
      { name: '订单量', type: 'line', data: trend.orderCounts, smooth: true, lineStyle: { color: '#38bdf8', width: 2 }, itemStyle: { color: '#38bdf8' } },
      { name: '均价', type: 'line', yAxisIndex: 1, data: trend.avgPrices, smooth: true, lineStyle: { color: '#f472b6', width: 2 }, itemStyle: { color: '#f472b6' } },
    ],
  } : {};

  return (
    <div className="space-y-5 p-6">
      <div className="grid grid-cols-4 gap-4">
        {kpiCards.map((c, i) => <KpiCard key={c.title} {...c} delay={`${i * 0.1}s`} />)}
      </div>

      {chain && <ChainFlow data={chain} />}

      <div className="grid grid-cols-5 gap-4">
        <div className="col-span-3 card-dark p-5 animate-fade-in-up" style={{ animationDelay: '0.5s' }}>
          <h3 className="text-gray-200 font-semibold mb-4">30日销售趋势</h3>
          <ReactECharts option={chartOption} style={{ height: 320 }} />
        </div>

        <div className="col-span-2 card-dark p-5 animate-fade-in-up" style={{ animationDelay: '0.6s' }}>
          <h3 className="text-gray-200 font-semibold mb-4">稀有品监控</h3>
          <div className="overflow-auto max-h-[320px]">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-gray-500 border-b border-dark-600">
                  <th className="text-left py-2 font-medium">品名</th>
                  <th className="text-right py-2 font-medium">当前库存</th>
                  <th className="text-right py-2 font-medium">理论库存</th>
                  <th className="text-right py-2 font-medium">偏差率</th>
                  <th className="text-right py-2 font-medium">出货比</th>
                </tr>
              </thead>
              <tbody>
                {rares.map(item => (
                  <tr key={item.itemName} className="border-b border-dark-700 hover:bg-dark-700/50">
                    <td className="py-2 text-gray-200">
                      {item.itemName}
                      {item.isWarning && <span className="tag-warning ml-1">预警</span>}
                    </td>
                    <td className={`text-right py-2 font-mono-data ${item.isWarning ? 'text-neon-pink' : 'text-neon-green'}`}>{item.currentStock}</td>
                    <td className="text-right py-2 font-mono-data text-gray-400">{item.theoreticalStock}</td>
                    <td className={`text-right py-2 font-mono-data ${Math.abs(item.deviationRate) > 20 ? 'text-neon-pink' : 'text-gray-300'}`}>{item.deviationRate}%</td>
                    <td className="text-right py-2 font-mono-data text-gray-300">{item.shipmentRatio}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
