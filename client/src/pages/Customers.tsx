import { useState, useEffect } from 'react';
import { Plus, Search, X, Activity, UserCircle, ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { getCustomers, addCustomer, deleteCustomer, getCustomerTransactions, addManualTransaction, tsToDate, type Customer, type Transaction } from '../lib/db';

export default function Customers() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [expandedTxId, setExpandedTxId] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({ name: '', phone: '', address: '' });

  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [payAmount, setPayAmount] = useState('');
  const [txType, setTxType] = useState<'CREDIT' | 'DEBIT'>('CREDIT');
  const [txDesc, setTxDesc] = useState('Payment Received');
  const [txLoading, setTxLoading] = useState(false);

  const fetchCustomers = async () => {
    try {
      const data = await getCustomers();
      setCustomers(data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchCustomers(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addCustomer(formData);
      setIsModalOpen(false);
      setFormData({ name: '', phone: '', address: '' });
      fetchCustomers();
    } catch (err) { console.error(err); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this customer and all their transactions?')) return;
    await deleteCustomer(id);
    fetchCustomers();
  };

  const openLedger = async (customer: Customer) => {
    setSelectedCustomer(customer);
    setExpandedTxId(null);
    try {
      const txs = await getCustomerTransactions(customer.id);
      setTransactions(txs);
    } catch (err) { console.error(err); }
  };

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer || !payAmount) return;
    setTxLoading(true);
    try {
      await addManualTransaction(selectedCustomer.id, selectedCustomer.name, Number(payAmount), txType, txDesc);
      setPayAmount('');
      const [txs, custs] = await Promise.all([getCustomerTransactions(selectedCustomer.id), getCustomers()]);
      setTransactions(txs);
      setCustomers(custs);
      const updated = custs.find(c => c.id === selectedCustomer.id);
      if (updated) setSelectedCustomer(updated);
    } catch (err) { console.error(err); }
    finally { setTxLoading(false); }
  };

  const filtered = customers.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    (c.phone || '').includes(search)
  );

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center flex-wrap gap-4">
        <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
          <UserCircle className="text-emerald-500" /> Customers & Khata
        </h1>
        <button onClick={() => setIsModalOpen(true)} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg flex items-center shadow-sm transition-colors">
          <Plus size={20} className="mr-2" /> Add Customer
        </button>
      </div>

      {/* Customer Table */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-700">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input type="text" placeholder="Search by name or phone..." value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-slate-700 dark:text-white text-sm" />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-800 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="p-4 font-semibold">Customer</th>
                <th className="p-4 font-semibold">Phone</th>
                <th className="p-4 font-semibold">Address</th>
                <th className="p-4 font-semibold">Balance</th>
                <th className="p-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="p-8 text-center text-slate-500">Loading customers...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={5} className="p-8 text-center text-slate-500">No customers found.</td></tr>
              ) : filtered.map(c => (
                <tr key={c.id} className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="p-4 font-medium text-slate-800 dark:text-slate-200">{c.name}</td>
                  <td className="p-4">{c.phone || '—'}</td>
                  <td className="p-4 max-w-xs truncate">{c.address || '—'}</td>
                  <td className="p-4">
                    <span className={`font-bold ${(c.balance || 0) > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                      {(c.balance || 0) > 0 ? `Debt: ₹${c.balance?.toLocaleString()}` : 'Settled'}
                    </span>
                  </td>
                  <td className="p-4 text-right flex items-center justify-end gap-2">
                    <button onClick={() => openLedger(c)} className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg transition-colors">
                      <Activity size={14} /> Ledger
                    </button>
                    <button onClick={() => handleDelete(c.id)} className="p-1.5 text-slate-400 hover:text-red-600 transition-colors border border-slate-200 dark:border-slate-600 rounded-lg">
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-700">
              <h2 className="text-lg font-bold text-slate-800 dark:text-white">Add Customer</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
            </div>
            <form onSubmit={handleCreate} className="p-4 space-y-4">
              {['name', 'phone', 'address'].map(field => (
                <div key={field}>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 capitalize">{field}</label>
                  <input required={field === 'name'} type="text"
                    value={formData[field as keyof typeof formData]}
                    onChange={e => setFormData({ ...formData, [field]: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg dark:bg-slate-700 dark:text-white text-sm" />
                </div>
              ))}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-sm">Cancel</button>
                <button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-lg text-sm font-medium">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Ledger Modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-700">
              <div>
                <h2 className="text-lg font-bold text-slate-800 dark:text-white">{selectedCustomer.name} — Khata</h2>
                <p className="text-sm text-slate-500">{selectedCustomer.phone || 'No phone'}</p>
              </div>
              <div className="text-right">
                <p className={`text-xl font-black ${(selectedCustomer.balance || 0) > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                  ₹{Math.abs(selectedCustomer.balance || 0).toLocaleString()}
                </p>
                <p className="text-xs text-slate-500">{(selectedCustomer.balance || 0) > 0 ? 'Total Debt' : 'You owe'}</p>
              </div>
              <button onClick={() => setSelectedCustomer(null)} className="ml-4 text-slate-400 hover:text-slate-600"><X size={22} /></button>
            </div>

            {/* Add Transaction */}
            <form onSubmit={handleAddTransaction} className="p-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/30">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-3">Record Transaction</p>
              <div className="flex gap-2 flex-wrap">
                <div className="flex gap-1 flex-1 min-w-32">
                  {(['CREDIT', 'DEBIT'] as const).map(t => (
                    <button key={t} type="button" onClick={() => { setTxType(t); setTxDesc(t === 'CREDIT' ? 'Payment Received' : 'Manual Charge'); }}
                      className={`flex-1 py-2 rounded-lg text-xs font-bold border transition-colors ${txType === t ? (t === 'CREDIT' ? 'bg-emerald-500 text-white border-emerald-500' : 'bg-red-500 text-white border-red-500') : 'border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300'}`}>
                      {t === 'CREDIT' ? '↓ Payment' : '↑ Charge'}
                    </button>
                  ))}
                </div>
                <input type="number" placeholder="Amount (₹)" required value={payAmount}
                  onChange={e => setPayAmount(e.target.value)} min="0.01" step="0.01"
                  className="w-36 px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg dark:bg-slate-700 dark:text-white text-sm" />
                <input type="text" placeholder="Description" value={txDesc}
                  onChange={e => setTxDesc(e.target.value)}
                  className="flex-1 min-w-32 px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg dark:bg-slate-700 dark:text-white text-sm" />
                <button type="submit" disabled={txLoading} className="bg-slate-800 dark:bg-slate-700 hover:bg-slate-700 dark:hover:bg-slate-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50">
                  {txLoading ? '...' : 'Add'}
                </button>
              </div>
            </form>

            {/* Transaction List */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700">
              {transactions.length === 0 ? (
                <div className="p-8 text-center text-slate-400">No transactions yet.</div>
              ) : transactions.map(tx => (
                <div key={tx.id}>
                  <div className="flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                    onClick={() => setExpandedTxId(expandedTxId === tx.id ? null : tx.id)}>
                    <div className="flex items-center gap-3">
                      <div className={`w-2.5 h-2.5 rounded-full ${tx.type === 'DEBIT' ? 'bg-red-500' : 'bg-emerald-500'}`} />
                      <div>
                        <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{tx.description}</p>
                        <p className="text-xs text-slate-500">{tx.createdAt ? format(tsToDate(tx.createdAt), 'dd MMM yyyy, HH:mm') : '—'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`font-bold text-sm ${tx.type === 'DEBIT' ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                        {tx.type === 'DEBIT' ? '+' : '-'}₹{tx.amount.toLocaleString()}
                      </span>
                      {tx.saleItems && tx.saleItems.length > 0 && (
                        expandedTxId === tx.id ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />
                      )}
                    </div>
                  </div>
                  {expandedTxId === tx.id && tx.saleItems && tx.saleItems.length > 0 && (
                    <div className="mx-4 mb-3 p-3 bg-slate-50 dark:bg-slate-900/30 rounded-xl border border-slate-100 dark:border-slate-700">
                      <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Items</p>
                      {tx.saleItems.map((item, i) => (
                        <div key={i} className="flex justify-between text-xs text-slate-600 dark:text-slate-300 py-1">
                          <span>{item.quantity}× {item.productName}</span>
                          <span className="font-semibold">₹{(item.sellingPrice * item.quantity).toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
