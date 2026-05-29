import { useState, useEffect } from 'react';
import { FileText, X, ShoppingBag, Truck } from 'lucide-react';
import { format } from 'date-fns';
import { getSales, getPurchases, tsToDate, type Sale, type Purchase } from '../lib/db';

export default function Reports() {
  const [activeTab, setActiveTab] = useState<'sales' | 'purchases'>('sales');
  const [sales, setSales] = useState<Sale[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [receiptItem, setReceiptItem] = useState<Sale | Purchase | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [s, p] = await Promise.all([getSales(), getPurchases()]);
        setSales(s);
        setPurchases(p);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    load();
  }, []);

  const totalSalesAmt = sales.reduce((a, s) => a + s.totalAmount, 0);
  const totalProfit = sales.reduce((a, s) => a + s.totalProfit, 0);
  const totalPurchasesAmt = purchases.reduce((a, p) => a + p.totalAmount, 0);

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
        <FileText className="text-emerald-500" /> Reports
      </h1>

      {/* KPI */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: 'Total Revenue', value: `₹${totalSalesAmt.toLocaleString()}`, color: 'text-blue-600 dark:text-blue-400' },
          { label: 'Total Profit', value: `₹${totalProfit.toLocaleString()}`, color: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'Total Purchases', value: `₹${totalPurchasesAmt.toLocaleString()}`, color: 'text-orange-600 dark:text-orange-400' },
        ].map(k => (
          <div key={k.label} className="bg-white dark:bg-slate-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <p className="text-sm text-slate-500">{k.label}</p>
            <p className={`text-2xl font-black mt-1 ${k.color}`}>{k.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-1 w-fit shadow-sm">
        {(['sales', 'purchases'] as const).map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-5 py-2 rounded-lg text-sm font-semibold capitalize transition-colors ${activeTab === tab ? 'bg-emerald-500 text-white shadow' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'}`}>
            {tab === 'sales' ? <><ShoppingBag size={14} className="inline mr-1.5" />Sales</> : <><Truck size={14} className="inline mr-1.5" />Purchases</>}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-slate-500">Loading...</div>
          ) : activeTab === 'sales' ? (
            <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  {['Date', 'Invoice #', 'Customer', 'Items', 'Amount', 'Profit', 'Payment', ''].map(h => (
                    <th key={h} className="p-3 font-semibold text-slate-700 dark:text-slate-300">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sales.length === 0 ? (
                  <tr><td colSpan={8} className="p-8 text-center text-slate-400">No sales found.</td></tr>
                ) : sales.map(s => (
                  <tr key={s.id} className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="p-3 whitespace-nowrap">{s.createdAt ? format(tsToDate(s.createdAt), 'dd MMM yy, HH:mm') : '—'}</td>
                    <td className="p-3 font-mono text-xs text-slate-500">#{s.id.slice(0, 8).toUpperCase()}</td>
                    <td className="p-3">{s.customerName || <span className="text-slate-400 italic">Walk-in</span>}</td>
                    <td className="p-3 text-xs text-slate-500 max-w-[160px] truncate">{s.items?.map(i => `${i.quantity}× ${i.productName}`).join(', ')}</td>
                    <td className="p-3 font-semibold text-slate-800 dark:text-slate-200">₹{s.totalAmount.toLocaleString()}</td>
                    <td className="p-3 font-semibold text-emerald-600">₹{s.totalProfit.toLocaleString()}</td>
                    <td className="p-3"><span className={`px-2 py-0.5 rounded-full text-xs font-bold ${s.paymentMethod === 'QR' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' : s.paymentMethod === 'DEBT' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' : 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'}`}>{s.paymentMethod === 'DEBT' ? 'DEBT / KHATA' : s.paymentMethod}</span></td>
                    <td className="p-3"><button onClick={() => setReceiptItem(s)} className="text-xs px-2 py-1 bg-slate-100 dark:bg-slate-700 hover:bg-emerald-100 dark:hover:bg-emerald-900/20 text-slate-600 dark:text-slate-300 rounded-lg transition-colors">Receipt</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  {['Date', 'Ref #', 'Supplier', 'Items', 'Total Cost', ''].map(h => (
                    <th key={h} className="p-3 font-semibold text-slate-700 dark:text-slate-300">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {purchases.length === 0 ? (
                  <tr><td colSpan={6} className="p-8 text-center text-slate-400">No purchases found.</td></tr>
                ) : purchases.map(p => (
                  <tr key={p.id} className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="p-3 whitespace-nowrap">{p.createdAt ? format(tsToDate(p.createdAt), 'dd MMM yy, HH:mm') : '—'}</td>
                    <td className="p-3 font-mono text-xs text-slate-500">#{p.id.slice(0, 8).toUpperCase()}</td>
                    <td className="p-3">{p.supplier || <span className="text-slate-400 italic">N/A</span>}</td>
                    <td className="p-3 text-xs text-slate-500 max-w-[160px] truncate">{p.items?.map(i => `${i.quantity}× ${i.productName}`).join(', ')}</td>
                    <td className="p-3 font-semibold">₹{p.totalAmount.toLocaleString()}</td>
                    <td className="p-3"><button onClick={() => setReceiptItem(p)} className="text-xs px-2 py-1 bg-slate-100 dark:bg-slate-700 hover:bg-blue-100 dark:hover:bg-blue-900/20 text-slate-600 dark:text-slate-300 rounded-lg transition-colors">View</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Receipt Modal */}
      {receiptItem && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-700">
              <div>
                <h3 className="font-bold text-slate-800 dark:text-white">
                  {activeTab === 'sales' ? 'Sale Receipt' : 'Purchase Receipt'}
                </h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5">#{receiptItem.id.slice(0, 8).toUpperCase()}</p>
              </div>
              <button onClick={() => setReceiptItem(null)} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
            </div>
            <div className="p-5 space-y-3">
              <div className="flex justify-between text-sm text-slate-500">
                <span>Date</span>
                <span>{receiptItem.createdAt ? format(tsToDate(receiptItem.createdAt), 'dd MMM yyyy, HH:mm') : '—'}</span>
              </div>
              {'customerName' in receiptItem && receiptItem.customerName && (
                <div className="flex justify-between text-sm text-slate-500"><span>Customer</span><span className="font-medium text-slate-700 dark:text-slate-300">{receiptItem.customerName}</span></div>
              )}
              {'supplier' in receiptItem && receiptItem.supplier && (
                <div className="flex justify-between text-sm text-slate-500"><span>Supplier</span><span className="font-medium text-slate-700 dark:text-slate-300">{receiptItem.supplier}</span></div>
              )}
              {'paymentMethod' in receiptItem && (
                <div className="flex justify-between text-sm text-slate-500"><span>Payment</span><span className="font-medium text-slate-700 dark:text-slate-300">{receiptItem.paymentMethod}</span></div>
              )}
              <div className="border-t border-dashed border-slate-200 dark:border-slate-700 pt-3">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Items</p>
                {receiptItem.items?.map((item, i) => (
                  <div key={i} className="flex justify-between text-sm py-1.5 border-b border-slate-100 dark:border-slate-700/50">
                    <span className="text-slate-700 dark:text-slate-300">{item.quantity}× {'productName' in item ? item.productName : ''}</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      ₹{('sellingPrice' in item ? item.sellingPrice * item.quantity : item.costPrice * item.quantity).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between font-black text-slate-800 dark:text-white text-base pt-2">
                <span>Total</span>
                <span>₹{receiptItem.totalAmount.toLocaleString()}</span>
              </div>
              {'totalProfit' in receiptItem && (
                <div className="flex justify-between text-sm text-emerald-600 font-semibold">
                  <span>Profit</span><span>₹{receiptItem.totalProfit.toLocaleString()}</span>
                </div>
              )}
            </div>
            <div className="p-4 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-2">
              <button onClick={() => setReceiptItem(null)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-sm transition-colors">Close</button>
              <button onClick={() => window.print()} className="bg-slate-800 text-white px-4 py-2 rounded-lg text-sm hover:bg-slate-700">Print</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
