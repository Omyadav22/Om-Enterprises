import { useState, useEffect } from 'react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { TrendingUp, TrendingDown, IndianRupee, ShoppingBag, Package, BarChart2, AlertTriangle, CreditCard, RefreshCw, Sparkles, Brain, Layers, Scale, Info } from 'lucide-react';
import { getAnalyticsData } from '../lib/db';

const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#f97316', '#ec4899'];
const fmt = (v: number) => `₹${v.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
const fmtS = (v: number) => v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : v >= 1000 ? `₹${(v / 1000).toFixed(1)}K` : `₹${v}`;

const Tip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-slate-900 border border-slate-700 rounded-xl p-3 shadow-xl text-sm">
      <p className="font-semibold text-white mb-2">{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ color: p.color }} className="flex justify-between gap-4">
          <span>{p.name}:</span>
          <span className="font-bold">{typeof p.value === 'number' ? fmtS(p.value) : p.value}</span>
        </p>
      ))}
    </div>
  );
};

const KPI = ({ title, value, sub, icon: Icon, color, trend }: any) => (
  <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-5 flex flex-col gap-3">
    <div className="flex items-center justify-between">
      <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{title}</p>
      <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${color}`}><Icon size={20} /></div>
    </div>
    <div>
      <h3 className="text-2xl font-bold text-slate-800 dark:text-slate-100">{value}</h3>
      {sub && <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{sub}</p>}
    </div>
    {trend !== undefined && (
      <div className={`flex items-center gap-1 text-xs font-semibold ${trend >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
        {trend >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
        {Math.abs(trend).toFixed(1)}% vs last week
      </div>
    )}
  </div>
);

export default function Analytics() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [timeMode, setTimeMode] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [activeTab, setActiveTab] = useState<'visualizations' | 'aiInsights'>('visualizations');

  const load = async () => {
    setLoading(true);
    try { setData(await getAnalyticsData()); }
    catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  if (loading) return (
    <div className="h-full flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="animate-spin h-10 w-10 border-4 border-emerald-500 border-t-transparent rounded-full" />
        <p className="text-slate-500 dark:text-slate-400 text-sm">Loading analytics…</p>
      </div>
    </div>
  );
  if (!data) return <div className="p-8 text-slate-500">Failed to load analytics.</div>;

  const { kpis, dailyData, weeklyData, dowData, categoryData, topProducts, paymentData, monthlyData } = data;
  const chartData = timeMode === 'daily' ? dailyData : timeMode === 'weekly' ? weeklyData : monthlyData;
  const xKey = timeMode === 'daily' ? 'date' : timeMode === 'weekly' ? 'week' : 'month';

  return (
    <div className="p-6 space-y-6 overflow-auto h-full">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <BarChart2 className="text-emerald-500" /> Business Analytics
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">In-depth revenue, profit & performance insights</p>
        </div>
        <div className="flex items-center gap-3">
          {activeTab === 'visualizations' && (
            <div className="flex bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-1 gap-1">
              {(['daily', 'weekly', 'monthly'] as const).map(m => (
                <button key={m} onClick={() => setTimeMode(m)}
                  className={`px-4 py-1.5 rounded-lg text-sm font-medium capitalize transition-colors ${timeMode === m ? 'bg-emerald-500 text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}>
                  {m}
                </button>
              ))}
            </div>
          )}
          <button onClick={load} className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-emerald-500 transition-colors"><RefreshCw size={18} /></button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-6 select-none">
        <button
          onClick={() => setActiveTab('visualizations')}
          className={`pb-3 font-semibold text-sm transition-all border-b-2 px-1 cursor-pointer ${activeTab === 'visualizations' ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400' : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
        >
          Visualizations & Charts
        </button>
        <button
          onClick={() => setActiveTab('aiInsights')}
          className={`pb-3 font-semibold text-sm transition-all border-b-2 px-1 flex items-center gap-1.5 cursor-pointer ${activeTab === 'aiInsights' ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400' : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
        >
          <Sparkles size={16} className="text-emerald-500 animate-pulse" />
          AI Deep Statistical Insights
          <span className="text-[9px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 rounded-full">Rigorous</span>
        </button>
      </div>

      {activeTab === 'visualizations' ? (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPI title="Total Revenue" value={fmtS(kpis.totalRevenue)} sub={`${kpis.totalOrders} orders`} icon={IndianRupee} color="bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400" trend={kpis.revenueChange} />
        <KPI title="Net Profit" value={fmtS(kpis.totalProfit)} sub={`${kpis.profitMargin.toFixed(1)}% margin`} icon={TrendingUp} color="bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400" />
        <KPI title="Avg. Order Value" value={fmt(kpis.avgOrderValue)} sub="Per sale" icon={ShoppingBag} color="bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400" />
        <KPI title="Purchase Cost" value={fmtS(kpis.totalPurchaseCost)} sub={`${data.lowStockCount} low stock`} icon={Package} color="bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400" />
      </div>

      {/* Week comparison + Payment split */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
          <p className="text-sm font-semibold text-slate-500 mb-3">This week vs Last week</p>
          <div className="flex items-end gap-4">
            <div><p className="text-xs text-slate-400">This week</p><p className="text-xl font-bold text-slate-800 dark:text-white">{fmt(kpis.last7Revenue)}</p></div>
            <div className="h-8 w-px bg-slate-200 dark:bg-slate-700" />
            <div><p className="text-xs text-slate-400">Last week</p><p className="text-xl font-bold text-slate-400">{fmt(kpis.prev7Revenue)}</p></div>
            <div className={`ml-auto flex items-center gap-1 text-sm font-bold ${kpis.revenueChange >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
              {kpis.revenueChange >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
              {kpis.revenueChange >= 0 ? '+' : ''}{kpis.revenueChange.toFixed(1)}%
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm flex items-center gap-6">
          <div className="flex-1">
            <p className="text-sm font-semibold text-slate-500 mb-3">Payment Methods</p>
            {paymentData.length === 0 ? <p className="text-slate-400 text-sm">No data</p> : paymentData.map((p: any, i: number) => (
              <div key={i} className="flex items-center gap-2 mb-2">
                <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                <span className="text-sm text-slate-600 dark:text-slate-300">{p.name}</span>
                <span className="ml-auto font-semibold text-slate-800 dark:text-white text-sm">{fmtS(p.value)}</span>
              </div>
            ))}
          </div>
          {paymentData.length > 0 ? (
            <div className="h-20 w-20">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart><Pie data={paymentData} cx="50%" cy="50%" innerRadius={22} outerRadius={38} dataKey="value" paddingAngle={3}>
                  {paymentData.map((_: any, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie></PieChart>
              </ResponsiveContainer>
            </div>
          ) : <CreditCard size={40} className="text-slate-300 dark:text-slate-600" />}
        </div>
      </div>

      {/* Revenue & Profit Area Chart */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
        <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-6">
          Revenue & Profit — {timeMode === 'daily' ? 'Last 30 Days' : timeMode === 'weekly' ? 'Last 8 Weeks' : 'Last 12 Months'}
        </h3>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="gS" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} /><stop offset="95%" stopColor="#3b82f6" stopOpacity={0} /></linearGradient>
                <linearGradient id="gP" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.3} /><stop offset="95%" stopColor="#10b981" stopOpacity={0} /></linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.15} />
              <XAxis dataKey={xKey} stroke="#64748b" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
              <YAxis stroke="#64748b" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={fmtS} />
              <Tooltip content={<Tip />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Area type="monotone" dataKey="sales" name="Sales" stroke="#3b82f6" strokeWidth={2} fill="url(#gS)" dot={false} />
              <Area type="monotone" dataKey="profit" name="Profit" stroke="#10b981" strokeWidth={2} fill="url(#gP)" dot={false} />
              {timeMode === 'monthly' && <Area type="monotone" dataKey="purchases" name="Purchases" stroke="#f59e0b" strokeWidth={2} fill="none" dot={false} strokeDasharray="5 3" />}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Day of Week + Category */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-6">Sales by Day of Week</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dowData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }} barSize={28}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.15} />
                <XAxis dataKey="day" stroke="#64748b" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis stroke="#64748b" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={fmtS} />
                <Tooltip content={<Tip />} />
                <Bar dataKey="sales" name="Sales" radius={[6, 6, 0, 0]}>
                  {dowData.map((_: any, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-4">Revenue by Category</h3>
          {categoryData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-slate-400">No category data yet.</div>
          ) : (
            <div className="flex items-center gap-4 h-64">
              <ResponsiveContainer width="55%" height="100%">
                <PieChart>
                  <Pie data={categoryData} cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={3} dataKey="value">
                    {categoryData.map((_: any, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: any) => [fmt(Number(v)), 'Revenue']} contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#fff' }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex-1 space-y-2 overflow-auto max-h-56 pr-1">
                {categoryData.map((c: any, i: number) => (
                  <div key={i} className="flex items-center gap-2">
                    <div className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                    <span className="text-xs text-slate-600 dark:text-slate-300 truncate flex-1">{c.name}</span>
                    <span className="text-xs font-bold text-slate-800 dark:text-white shrink-0">{fmtS(c.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Top Products + Order Count */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-6">Top Products by Revenue</h3>
          {topProducts.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-slate-400">No sales data yet.</div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topProducts} layout="vertical" margin={{ top: 0, right: 10, left: 10, bottom: 0 }} barSize={14}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#334155" opacity={0.15} />
                  <XAxis type="number" stroke="#64748b" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={fmtS} />
                  <YAxis type="category" dataKey="name" width={90} stroke="#64748b" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<Tip />} />
                  <Bar dataKey="revenue" name="Revenue" radius={[0, 6, 6, 0]}>
                    {topProducts.map((_: any, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-6">Order Volume</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.15} />
                <XAxis dataKey={xKey} stroke="#64748b" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                <YAxis stroke="#64748b" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={<Tip />} />
                <Line type="monotone" dataKey="orders" name="Orders" stroke="#8b5cf6" strokeWidth={2.5} dot={{ r: 3, fill: '#8b5cf6' }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
        </>
      ) : (
        <div className="space-y-6">
          {/* AI Executive Summary Card */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm relative overflow-hidden">
            <div className="absolute right-0 top-0 w-32 h-32 bg-gradient-to-br from-emerald-500/10 to-teal-500/5 rounded-full blur-2xl pointer-events-none" />
            <div className="flex items-start gap-4">
              <div className="p-3 bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-xl shrink-0 animate-pulse">
                <Sparkles size={24} />
              </div>
              <div className="space-y-2">
                <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                  AI Business Executive Summary
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                  {data.aiInsights.summaryBrief}
                </p>
                <div className="text-xs text-slate-400 flex items-center gap-1.5 pt-1">
                  <Info size={12} /> Proactive business optimizations driven by high-fidelity demand and margin analytics.
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 🏆 Master Products & Profit Champions */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm flex flex-col gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <TrendingUp size={18} className="text-emerald-500" /> Master Products & Profit Champions
                </h3>
                <p className="text-xs text-slate-400 mt-1">High-performing items driving the largest share of sales and net profit margins.</p>
              </div>

              {(() => {
                const allClassProducts = [
                  ...data.aiInsights.abcAnalysis.classA,
                  ...data.aiInsights.abcAnalysis.classB,
                  ...data.aiInsights.abcAnalysis.classC
                ];
                const masterProducts = allClassProducts
                  .map((p: any) => ({
                    ...p,
                    profit: (p.sellingPrice - p.costPrice) * p.unitsSold,
                    margin: p.sellingPrice > 0 ? ((p.sellingPrice - p.costPrice) / p.sellingPrice) * 100 : 0
                  }))
                  .sort((a: any, b: any) => b.profit - a.profit)
                  .filter((p: any) => p.unitsSold > 0);

                if (masterProducts.length === 0) {
                  return <div className="text-xs text-slate-500 py-6 text-center">No sales transactions found yet.</div>;
                }

                return (
                  <div className="space-y-4">
                    <div className="overflow-hidden border border-slate-100 dark:border-slate-800 rounded-xl">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 border-b border-slate-100 dark:border-slate-800 font-bold">
                            <th className="p-3">Product Name</th>
                            <th className="p-3 text-center">Qty Sold</th>
                            <th className="p-3 text-right">Revenue</th>
                            <th className="p-3 text-right text-emerald-600 dark:text-emerald-400 font-bold">Net Profit</th>
                          </tr>
                        </thead>
                        <tbody>
                          {masterProducts.slice(0, 4).map((p: any) => (
                            <tr key={p.productId} className="border-b border-slate-100 dark:border-slate-800/80 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                              <td className="p-3 font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[150px]">{p.name}</td>
                              <td className="p-3 text-center font-medium text-slate-600 dark:text-slate-400">{p.unitsSold} units</td>
                              <td className="p-3 text-right font-medium text-slate-600 dark:text-slate-400">{fmt(p.revenue)}</td>
                              <td className="p-3 text-right font-bold text-emerald-600 dark:text-emerald-400">{fmt(p.profit)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    
                    <div className="p-3 bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/10 dark:border-emerald-500/20 rounded-xl text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed font-semibold">
                      💡 <strong className="font-bold">Sales Tip:</strong> These {Math.min(masterProducts.length, 4)} items generate the bulk of your profits. Ensure they are placed in prominent display layouts and maintain safety stock thresholds at all times.
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* 🛒 High-Demand Buy & Restock Advisor */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm flex flex-col gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <Scale size={18} className="text-purple-500" /> High-Demand Restock Advisor
                </h3>
                <p className="text-xs text-slate-400 mt-1">Products with elevated buyer demand that are running low. Take action to buy.</p>
              </div>

              {(() => {
                const restockItems = data.aiInsights.recommendations.filter(
                  (r: any) => r.status === 'CRITICAL_STOCKOUT' || r.status === 'LOW_STOCK'
                );

                if (restockItems.length === 0) {
                  return (
                    <div className="flex-1 flex flex-col items-center justify-center p-8 bg-slate-50 dark:bg-slate-900/40 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-center">
                      <p className="text-slate-500 font-bold text-sm">🎉 Stock Levels Perfectly Optimized</p>
                      <p className="text-xs text-slate-400 mt-1">No products are currently identified with restock orders or stockouts.</p>
                    </div>
                  );
                }

                return (
                  <div className="space-y-4">
                    <div className="overflow-y-auto max-h-[220px] pr-1 space-y-2.5">
                      {restockItems.slice(0, 4).map((rec: any) => (
                        <div key={rec.productId} className="p-3 border border-slate-100 dark:border-slate-800/80 hover:border-slate-200 dark:hover:border-slate-700 rounded-xl flex items-center justify-between gap-4 transition-colors">
                          <div className="overflow-hidden">
                            <h4 className="font-semibold text-slate-800 dark:text-slate-200 text-xs truncate">{rec.productName}</h4>
                            <p className="text-[10px] text-slate-500 mt-0.5">
                              Daily demand: <strong className="text-slate-700 dark:text-slate-300 font-medium">{rec.dailyVelocity.toFixed(1)} units</strong> • Stock left: <strong className={rec.currentStock === 0 ? 'text-red-500 font-bold' : 'text-slate-700 dark:text-slate-300 font-semibold'}>{rec.currentStock} units</strong>
                            </p>
                          </div>
                          
                          <div className="text-right shrink-0">
                            <span className="inline-block text-[10px] font-bold text-purple-600 dark:text-purple-400 px-2.5 py-1 bg-purple-500/10 dark:bg-purple-500/20 rounded-lg">
                              Suggest to Buy: <strong className="text-xs font-extrabold">{rec.eoq} Units</strong>
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Info size={12} className="shrink-0" /> Restock values are computed locally to match average daily inventory velocity.
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* 📊 Monthly Performance & Demand Summary Report */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm flex flex-col gap-5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                  <Layers size={20} className="text-emerald-500 animate-pulse" /> Monthly Performance & Demand Summary Report
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">End-of-month diagnostic overview summarizing category demand and profitability priorities.</p>
              </div>
              <div className="px-3 py-1 bg-emerald-500/10 dark:bg-emerald-500/20 rounded-full text-xs font-semibold text-emerald-600 dark:text-emerald-400 select-none">
                {new Date().toLocaleString('default', { month: 'long', year: 'numeric' })}
              </div>
            </div>

            {(() => {
              const allClassProducts = [
                ...data.aiInsights.abcAnalysis.classA,
                ...data.aiInsights.abcAnalysis.classB,
                ...data.aiInsights.abcAnalysis.classC
              ];
              
              const productsWithPerformance = allClassProducts
                .map((p: any) => ({
                  ...p,
                  profit: (p.sellingPrice - p.costPrice) * p.unitsSold
                }))
                .filter((p: any) => p.unitsSold > 0);

              if (productsWithPerformance.length === 0) {
                return <div className="text-xs text-slate-500 py-6 text-center">No transaction records found this month.</div>;
              }

              // Demand leader
              const demandLeader = [...productsWithPerformance].sort((a, b) => b.unitsSold - a.unitsSold)[0];
              // Profit leader
              const profitLeader = [...productsWithPerformance].sort((a, b) => b.profit - a.profit)[0];
              // Total monthly volume
              const totalUnits = productsWithPerformance.reduce((acc, p) => acc + p.unitsSold, 0);
              // Profit margin percentage
              const totalMargin = kpis.totalRevenue > 0 ? (kpis.totalProfit / kpis.totalRevenue) * 100 : 0;

              return (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="p-4 bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800 rounded-xl">
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Demand Leader</p>
                      <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm truncate mt-1">{demandLeader.name}</h4>
                      <p className="text-[10px] text-slate-500 mt-1">Total demand: <strong>{demandLeader.unitsSold} units sold</strong></p>
                    </div>

                    <div className="p-4 bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800 rounded-xl">
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Profit Leader</p>
                      <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm truncate mt-1">{profitLeader.name}</h4>
                      <p className="text-[10px] text-slate-500 mt-1">Net Margin generated: <strong>{fmt(profitLeader.profit)}</strong></p>
                    </div>

                    <div className="p-4 bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800 rounded-xl">
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Total Sales Volume</p>
                      <h4 className="font-extrabold text-slate-800 dark:text-slate-100 text-lg mt-1">{totalUnits.toLocaleString()} units</h4>
                      <p className="text-[10px] text-slate-500 mt-1">Across all product lines</p>
                    </div>

                    <div className="p-4 bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800 rounded-xl">
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Average Store Margin</p>
                      <h4 className="font-extrabold text-slate-800 dark:text-slate-100 text-lg mt-1">{totalMargin.toFixed(1)}%</h4>
                      <p className="text-[10px] text-slate-500 mt-1">Average profitability index</p>
                    </div>
                  </div>

                  <div className="bg-gradient-to-r from-emerald-500/5 via-teal-500/5 to-transparent border border-emerald-500/10 dark:border-emerald-500/5 rounded-xl p-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 space-y-2 font-medium leading-relaxed">
                    <h4 className="font-bold text-slate-800 dark:text-slate-100 text-xs uppercase tracking-wider">📋 AI End-Of-Month Replenishment Priorities</h4>
                    <p>
                      To optimize your store's cash flow next month, we suggest allocating capital primarily to restock <strong className="text-emerald-600 dark:text-emerald-400">{demandLeader.name}</strong> and <strong className="text-emerald-600 dark:text-emerald-400">{profitLeader.name}</strong>, as they represent your highest demand and margin champions.
                    </p>
                    <p>
                      Avoid lockup of storage capital on slow-moving products. Ensure you restrict purchases on low-demand Class C items, freeing up budget to double down on highest profit drivers.
                    </p>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {data.lowStockCount > 0 && (
        <div className="flex items-center gap-3 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl text-amber-800 dark:text-amber-300">
          <AlertTriangle size={18} className="shrink-0" />
          <p className="text-sm font-medium"><strong>{data.lowStockCount} product{data.lowStockCount > 1 ? 's' : ''}</strong> running low on stock. Visit Inventory to restock.</p>
        </div>
      )}
    </div>
  );
}
