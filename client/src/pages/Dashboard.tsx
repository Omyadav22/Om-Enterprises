import { useState, useEffect } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { PackageSearch, IndianRupee, TrendingUp, ShoppingCart, Package, Lightbulb } from 'lucide-react';
import { getDashboardData } from '../lib/db';

export default function Dashboard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDashboardData()
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 flex justify-center"><div className="animate-spin h-8 w-8 border-4 border-emerald-500 border-t-transparent rounded-full" /></div>;
  if (!data) return <div className="p-8">Error loading data.</div>;

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Store Overview</h1>

      {/* Business summary — best sellers, profit leaders, restock tips */}
      {data.businessSummary && (
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Lightbulb size={20} className="text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">
              Business Insights & Suggestions
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Best selling */}
            <div className="rounded-xl border border-blue-100 dark:border-blue-900/40 bg-blue-50/50 dark:bg-blue-950/20 p-4">
              <h3 className="text-sm font-bold text-blue-800 dark:text-blue-300 flex items-center gap-2 mb-3">
                <TrendingUp size={16} /> Best Selling Products
              </h3>
              {data.businessSummary.bestSelling.length === 0 ? (
                <p className="text-sm text-slate-500">No sales recorded yet. Start selling to see top products here.</p>
              ) : (
                <ul className="space-y-2">
                  {data.businessSummary.bestSelling.map((p: any, i: number) => (
                    <li key={p.id} className="flex justify-between items-center text-sm gap-2">
                      <span className="text-slate-700 dark:text-slate-200 truncate">
                        <span className="font-bold text-blue-600 dark:text-blue-400 mr-1">#{i + 1}</span>
                        {p.name}
                      </span>
                      <span className="shrink-0 font-semibold text-blue-700 dark:text-blue-300">{p.sold} sold</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Most profitable */}
            <div className="rounded-xl border border-emerald-100 dark:border-emerald-900/40 bg-emerald-50/50 dark:bg-emerald-950/20 p-4">
              <h3 className="text-sm font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-2 mb-3">
                <IndianRupee size={16} /> Most Profitable Products
              </h3>
              {data.businessSummary.mostProfitable.length === 0 ? (
                <p className="text-sm text-slate-500">No profit data yet. Profits appear after you record sales.</p>
              ) : (
                <ul className="space-y-2">
                  {data.businessSummary.mostProfitable.map((p: any, i: number) => (
                    <li key={p.id} className="flex justify-between items-start text-sm gap-2">
                      <span className="text-slate-700 dark:text-slate-200 truncate">
                        <span className="font-bold text-emerald-600 dark:text-emerald-400 mr-1">#{i + 1}</span>
                        {p.name}
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block font-semibold text-emerald-700 dark:text-emerald-300">₹{Math.round(p.profit).toLocaleString()}</span>
                        <span className="text-xs text-slate-500">{p.margin.toFixed(0)}% margin</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Restock suggestions */}
            <div className="rounded-xl border border-amber-100 dark:border-amber-900/40 bg-amber-50/50 dark:bg-amber-950/20 p-4 lg:col-span-1">
              <h3 className="text-sm font-bold text-amber-800 dark:text-amber-300 flex items-center gap-2 mb-3">
                <Package size={16} /> Restock Suggestions
              </h3>
              {data.businessSummary.restockSuggestions.length === 0 ? (
                <p className="text-sm text-slate-500">All products have healthy stock levels. No restock needed right now.</p>
              ) : (
                <ul className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                  {data.businessSummary.restockSuggestions.map((p: any) => (
                    <li key={p.id} className="text-sm p-2 rounded-lg bg-white/80 dark:bg-slate-800/80 border border-amber-100 dark:border-amber-900/30">
                      <div className="font-medium text-slate-800 dark:text-slate-100 truncate">{p.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap gap-x-2">
                        <span>{p.stockQuantity} in stock</span>
                        {p.sold > 0 && <span>• {p.sold} sold</span>}
                      </div>
                      <div className="text-xs text-amber-800 dark:text-amber-200 mt-1 font-medium">
                        Buy ~{p.suggestedQty} units — {p.reason}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {data.businessSummary.restockSuggestions.length > 0 && (
            <p className="text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-700 pt-3">
              Tip: Prioritize out-of-stock and low-stock items first, then popular sellers, to avoid missed sales and keep cash flow healthy.
            </p>
          )}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: 'Total Sales', value: `₹${data.totalSales.toLocaleString()}`, icon: IndianRupee, color: 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' },
          { label: 'Total Profit', value: `₹${data.totalProfit.toLocaleString()}`, icon: TrendingUp, color: 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400', valueClass: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'Current Stock Value', value: `₹${data.currentStockValue.toLocaleString()}`, icon: PackageSearch, color: 'bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400' },
          { label: 'Total Purchases', value: `₹${data.totalPurchases.toLocaleString()}`, icon: ShoppingCart, color: 'bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400' },
        ].map(card => (
          <div key={card.label} className="bg-white dark:bg-slate-800 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{card.label}</p>
              <h3 className={`text-2xl font-bold mt-1 ${card.valueClass || 'text-slate-800 dark:text-slate-100'}`}>{card.value}</h3>
            </div>
            <div className={`h-12 w-12 rounded-full flex items-center justify-center ${card.color}`}>
              <card.icon size={24} />
            </div>
          </div>
        ))}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Chart */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col">
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-6">Sales & Profit Overview</h3>
          <div className="flex-1 min-h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.salesChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
                <XAxis dataKey="name" stroke="#64748b" tick={{ fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis stroke="#64748b" tick={{ fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#fff' }} itemStyle={{ color: '#fff' }} />
                <Legend />
                <Area type="monotone" dataKey="sales" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorSales)" />
                <Area type="monotone" dataKey="profit" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorProfit)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="space-y-6 flex flex-col">
          {/* Low Stock */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm max-h-[350px] overflow-hidden flex flex-col">
            <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-4">Low Stock Alerts</h3>
            <div className="overflow-auto pr-2 flex-1">
              {data.lowStockAlerts.length === 0 ? (
                <div className="flex h-full items-center justify-center text-slate-500">All stock levels are healthy!</div>
              ) : (
                <div className="space-y-3">
                  {data.lowStockAlerts.map((item: any) => (
                    <div key={item.id} className="flex justify-between items-center p-3 bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/30 rounded-lg">
                      <div>
                        <h4 className="font-medium text-slate-800 dark:text-slate-200 text-sm">{item.name}</h4>
                        <p className="text-xs text-slate-500 mt-0.5">{item.supplierName || 'Unknown supplier'}</p>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800 dark:bg-red-800 dark:text-red-100">{item.stockQuantity} left</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Pending Debts */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm max-h-[350px] overflow-hidden flex flex-col flex-1">
            <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-4 flex justify-between items-center">
              Pending Debts
              {data.pendingDebts?.length > 0 && <span className="text-sm font-normal text-slate-500">{data.pendingDebts.length} Customers</span>}
            </h3>
            <div className="overflow-auto pr-2 flex-1">
              {data.pendingDebts?.length === 0 ? (
                <div className="flex h-full items-center justify-center text-slate-500">No pending debts!</div>
              ) : (
                <div className="space-y-3">
                  {data.pendingDebts?.map((c: any) => (
                    <div key={c.id} className="flex justify-between items-center p-3 bg-orange-50 dark:bg-orange-900/10 border border-orange-100 dark:border-orange-900/30 rounded-lg">
                      <div className="overflow-hidden mr-2">
                        <h4 className="font-medium text-slate-800 dark:text-slate-200 truncate text-sm">{c.name}</h4>
                        <p className="text-xs text-slate-500 mt-0.5">{c.phone || 'No contact'}</p>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-100 text-orange-800 dark:bg-orange-800 dark:text-orange-100 shrink-0">₹{c.balance.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
