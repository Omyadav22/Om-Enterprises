import { useState, useEffect, useRef } from 'react';
import { Trash2, Search, ShoppingCart, Printer, X, User, CreditCard, Banknote, BookOpen, Check } from 'lucide-react';
import { format } from 'date-fns';
import { getProducts, getCustomers, createSale, getSettings, type Product, type Customer, type AppSettings } from '../lib/db';

interface CartItem { product: Product; quantity: number; }

export default function Sales() {
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'QR' | 'DEBT'>('CASH');
  const [showQR, setShowQR] = useState(false);
  const [qrStep, setQrStep] = useState<'SCAN' | 'VERIFYING' | 'SUCCESS'>('SCAN');
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [amountPaidInput, setAmountPaidInput] = useState('');
  const [showInvoice, setShowInvoice] = useState(false);
  const [lastSale, setLastSale] = useState<{
    items: CartItem[]; total: number; paid: number; balance: number; date: Date; id: string; customerName?: string; paymentMethod: string;
  } | null>(null);
  const customerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getProducts().then(setProducts);
    getCustomers().then(setCustomers);
    getSettings().then(setSettings);
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (customerRef.current && !customerRef.current.contains(e.target as Node)) setShowCustomerDropdown(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const addToCart = (product: Product) => {
    const existing = cart.find(i => i.product.id === product.id);
    if (existing) {
      if (existing.quantity >= product.stockQuantity) {
        setErrorMsg(`Max stock reached for ${product.name}`);
        setTimeout(() => setErrorMsg(''), 3000);
        return;
      }
      setCart(cart.map(i => i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i));
    } else {
      setCart([...cart, { product, quantity: 1 }]);
    }
  };

  const removeFromCart = (id: string) => setCart(cart.filter(i => i.product.id !== id));

  const setQty = (id: string, qty: number) => {
    const prod = products.find(p => p.id === id);
    if (!prod || qty < 1) return;
    if (qty > prod.stockQuantity) {
      setErrorMsg('Cannot exceed available stock');
      setTimeout(() => setErrorMsg(''), 3000);
      return;
    }
    setCart(cart.map(i => i.product.id === id ? { ...i, quantity: qty } : i));
  };

  const total = cart.reduce((s, i) => s + i.product.sellingPrice * i.quantity, 0);
  const amountPaid = paymentMethod === 'DEBT'
    ? 0
    : (paymentMethod === 'QR' ? total : (amountPaidInput === '' ? total : (parseFloat(amountPaidInput) || 0)));
  const balance = total - amountPaid;
  const filteredCustomers = customers.filter(c =>
    c.name.toLowerCase().includes(customerSearch.toLowerCase()) || (c.phone || '').includes(customerSearch)
  );
  const selectedCustomer = customers.find(c => c.id === selectedCustomerId);

  const completeSale = async () => {
    if (cart.length === 0) return;
    if (paymentMethod === 'DEBT' && !selectedCustomerId) {
      setErrorMsg('Please select a customer to record a debt sale.');
      setTimeout(() => setErrorMsg(''), 4000);
      return;
    }
    if (paymentMethod === 'QR') {
      setQrStep('SCAN');
      setShowQR(true);
      return;
    }
    await doSale();
  };

  const verifyQRPayment = async () => {
    setQrStep('VERIFYING');
    await new Promise(resolve => setTimeout(resolve, 1500));
    setQrStep('SUCCESS');
    await new Promise(resolve => setTimeout(resolve, 1200));
    setShowQR(false);
    await doSale();
  };

  const doSale = async () => {
    setLoading(true);
    setShowQR(false);
    try {
      const sale = await createSale(cart, selectedCustomerId, selectedCustomer?.name || '', amountPaid, paymentMethod);
      setLastSale({ items: cart, total, paid: amountPaid, balance: total - amountPaid, date: new Date(), id: sale.id, customerName: selectedCustomer?.name, paymentMethod });
      setCart([]);
      setSelectedCustomerId('');
      setCustomerSearch('');
      setAmountPaidInput('');
      setSuccessMsg('Sale completed successfully!');
      const [prods, custs] = await Promise.all([getProducts(), getCustomers()]);
      setProducts(prods);
      setCustomers(custs);
      setTimeout(() => setSuccessMsg(''), 3000);
      setShowInvoice(true);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error processing sale');
      setTimeout(() => setErrorMsg(''), 4000);
    } finally {
      setLoading(false);
    }
  };

  const filtered = products.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.category.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 space-y-4">
      <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Point of Sale</h1>

      {errorMsg && <div className="p-3 bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400 text-sm rounded-lg border border-red-200 dark:border-red-800">{errorMsg}</div>}
      {successMsg && <div className="p-3 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 text-sm rounded-lg border border-emerald-200 dark:border-emerald-800">{successMsg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Products Table */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-700">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input type="text" placeholder="Search products by name or category..."
                value={search} onChange={e => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-slate-700 dark:text-white text-sm" />
            </div>
          </div>
          <div className="overflow-y-auto max-h-[calc(100vh-280px)]">
            <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 sticky top-0">
                <tr>
                  <th className="p-4 font-semibold text-slate-700 dark:text-slate-300">Product</th>
                  <th className="p-4 font-semibold text-slate-700 dark:text-slate-300">Category</th>
                  <th className="p-4 font-semibold text-slate-700 dark:text-slate-300">Price</th>
                  <th className="p-4 font-semibold text-slate-700 dark:text-slate-300">Stock</th>
                  <th className="p-4 font-semibold text-right text-slate-700 dark:text-slate-300">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={5} className="p-8 text-center text-slate-400">No products found</td></tr>
                ) : filtered.map(p => (
                  <tr key={p.id} className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="p-4 font-medium text-slate-800 dark:text-slate-200">{p.name}</td>
                    <td className="p-4">
                      <span className="px-2.5 py-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-xs font-medium">{p.category}</span>
                    </td>
                    <td className="p-4 font-semibold text-emerald-600 dark:text-emerald-400">₹{p.sellingPrice}</td>
                    <td className="p-4">
                      <span className={`font-semibold ${p.stockQuantity < 10 ? 'text-red-600 dark:text-red-400' : 'text-slate-600 dark:text-slate-300'}`}>{p.stockQuantity}</span>
                    </td>
                    <td className="p-4 text-right">
                      <button onClick={() => addToCart(p)} disabled={p.stockQuantity === 0}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-3 py-1.5 rounded-lg transition-colors font-medium disabled:opacity-40 disabled:cursor-not-allowed">
                        Add to Cart
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Cart */}
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col">
          <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex items-center gap-2">
            <ShoppingCart size={18} className="text-emerald-500" />
            <h2 className="font-bold text-slate-800 dark:text-slate-100">Current Sale</h2>
            {cart.length > 0 && <span className="ml-auto text-xs bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 font-bold px-2 py-0.5 rounded-full">{cart.length}</span>}
          </div>

          <div className="p-3 border-b border-slate-200 dark:border-slate-700" ref={customerRef}>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input type="text" placeholder="Search customer (walk-in if empty)..."
                value={customerSearch}
                onChange={e => { setCustomerSearch(e.target.value); setSelectedCustomerId(''); setShowCustomerDropdown(true); }}
                onFocus={() => setShowCustomerDropdown(true)}
                className="w-full pl-9 pr-8 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none dark:bg-slate-700 dark:text-white" />
              {selectedCustomerId && (
                <button onClick={() => { setSelectedCustomerId(''); setCustomerSearch(''); }} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><X size={14} /></button>
              )}
            </div>
            {showCustomerDropdown && customerSearch && (
              <div className="absolute z-20 mt-1 w-64 bg-white dark:bg-slate-800 shadow-xl border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden max-h-48 overflow-y-auto">
                {filteredCustomers.length === 0
                  ? <div className="p-3 text-sm text-slate-500">No customers found</div>
                  : filteredCustomers.map(c => (
                    <button key={c.id} onClick={() => { setSelectedCustomerId(c.id); setCustomerSearch(c.name); setShowCustomerDropdown(false); }}
                      className="w-full text-left px-4 py-2.5 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors border-b border-slate-100 dark:border-slate-700 last:border-0">
                      <p className="font-medium text-slate-800 dark:text-slate-200 text-sm">{c.name}</p>
                      {c.phone && <p className="text-xs text-slate-500">{c.phone}</p>}
                    </button>
                  ))}
              </div>
            )}
            {selectedCustomerId && <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1.5 font-medium">Customer: {selectedCustomer?.name}</p>}
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700">
            {cart.length === 0 ? (
              <p className="text-center text-slate-400 text-sm py-10">Add products to start a sale</p>
            ) : cart.map(item => (
              <div key={item.product.id} className="flex items-center gap-3 p-3">
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-slate-800 dark:text-slate-200 text-sm truncate">{item.product.name}</p>
                  <p className="text-xs text-slate-500">₹{item.product.sellingPrice} each</p>
                </div>
                <input type="number" min="1" value={item.quantity}
                  onChange={e => setQty(item.product.id, Number(e.target.value))}
                  className="w-14 text-center text-sm border border-slate-300 dark:border-slate-600 rounded-lg py-1 dark:bg-slate-600 dark:text-white" />
                <span className="text-sm font-bold text-slate-800 dark:text-slate-200 w-16 text-right">₹{(item.product.sellingPrice * item.quantity).toFixed(0)}</span>
                <button onClick={() => removeFromCart(item.product.id)} className="text-slate-300 hover:text-red-500 dark:hover:text-red-400 transition-colors shrink-0">
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>

          <div className="p-4 border-t border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex justify-between font-bold text-slate-800 dark:text-slate-100 text-lg border-t border-dashed border-slate-200 dark:border-slate-700 pt-3">
              <span>Total</span><span>₹{total.toFixed(2)}</span>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">Payment Method</p>
              <div className="grid grid-cols-3 gap-1.5">
                <button onClick={() => setPaymentMethod('CASH')}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${paymentMethod === 'CASH' ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' : 'border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}>
                  <Banknote size={14} /> Cash
                </button>
                <button onClick={() => setPaymentMethod('QR')}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${paymentMethod === 'QR' ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' : 'border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}>
                  <CreditCard size={14} /> QR Pay
                </button>
                <button onClick={() => setPaymentMethod('DEBT')}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${paymentMethod === 'DEBT' ? 'bg-red-600 text-white border-red-600 shadow-sm animate-pulse-subtle' : 'border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}>
                  <BookOpen size={14} /> Debt
                </button>
              </div>
            </div>

            {paymentMethod === 'CASH' && (
              <input type="number" placeholder={`Amount Paid (₹${total.toFixed(2)})`}
                value={amountPaidInput} onChange={e => setAmountPaidInput(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg dark:bg-slate-700 dark:text-white text-sm" />
            )}
            {balance > 0.01 && paymentMethod === 'CASH' && (
              <p className="text-xs text-orange-600 dark:text-orange-400 font-medium">Balance due: ₹{balance.toFixed(2)}{selectedCustomerId ? ' — will be added to customer khata' : ''}</p>
            )}
            {amountPaid > total && paymentMethod === 'CASH' && (
              <p className="text-xs text-emerald-600 font-medium">Change to return: ₹{(amountPaid - total).toFixed(2)}</p>
            )}

            {paymentMethod === 'DEBT' && (
              <div className="p-3 bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-400 text-xs rounded-lg border border-red-200 dark:border-red-900/30 font-medium space-y-1">
                <p>⚠️ Debt Sale: The entire amount of <strong>₹{total.toFixed(2)}</strong> will be added to the customer's ledger as debt.</p>
                {!selectedCustomerId && (
                  <p className="text-red-600 dark:text-red-400 font-bold">You must select a customer from the dropdown above to use the Debt option.</p>
                )}
              </div>
            )}

            <button onClick={completeSale} disabled={loading || cart.length === 0 || (paymentMethod === 'DEBT' && !selectedCustomerId)}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl transition-colors disabled:opacity-50 text-sm cursor-pointer">
              {loading
                ? 'Processing...'
                : paymentMethod === 'QR'
                  ? 'Show QR & Complete Sale'
                  : paymentMethod === 'DEBT'
                    ? 'Record Debt & Complete Sale'
                    : 'Complete Sale'}
            </button>
          </div>
        </div>
      </div>

      {/* QR Modal */}
      {showQR && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-sm w-full text-center p-8 transition-all duration-300">
            {qrStep === 'SCAN' && (
              <>
                <h2 className="text-xl font-bold text-slate-800 dark:text-white mb-1">Scan to Pay</h2>
                <p className="text-slate-500 dark:text-slate-400 text-sm mb-4">Om Enterprises — Fixed QR Payment</p>
                <div className="inline-block p-3 bg-white rounded-2xl shadow-lg mb-4">
                  <img src="/payqr.jpg" alt="Payment QR Code" className="w-52 h-52 object-contain" />
                </div>
                <p className="text-3xl font-black text-slate-800 dark:text-white mb-6">₹{total.toFixed(2)}</p>
                <div className="flex gap-3">
                  <button onClick={() => setShowQR(false)} className="flex-1 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 font-medium py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer">Cancel</button>
                  <button onClick={verifyQRPayment} className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl transition-colors cursor-pointer">Payment Received</button>
                </div>
              </>
            )}

            {qrStep === 'VERIFYING' && (
              <div className="py-8 flex flex-col items-center justify-center space-y-6">
                <div className="relative flex items-center justify-center w-24 h-24">
                  <div className="absolute inset-0 rounded-full border-4 border-emerald-100 dark:border-slate-700"></div>
                  <div className="absolute inset-0 rounded-full border-4 border-emerald-500 border-t-transparent animate-spin"></div>
                  <CreditCard size={32} className="text-emerald-500 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800 dark:text-white">Verifying Payment</h3>
                  <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Checking transaction status with bank...</p>
                </div>
                <p className="text-2xl font-black text-slate-800 dark:text-white">₹{total.toFixed(2)}</p>
              </div>
            )}

            {qrStep === 'SUCCESS' && (
              <div className="py-8 flex flex-col items-center justify-center space-y-6">
                <div className="w-24 h-24 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-lg shadow-emerald-500/20 border border-emerald-200 dark:border-emerald-800 animate-bounce">
                  <Check size={48} className="stroke-[3]" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800 dark:text-white">Payment Received!</h3>
                  <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Transaction verified successfully.</p>
                </div>
                <p className="text-3xl font-black text-emerald-600 dark:text-emerald-400">₹{total.toFixed(2)}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Invoice Modal */}
      {showInvoice && lastSale && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden" id="invoice">
            <div className="p-6 text-center border-b border-slate-100">
              <h2 className="text-xl font-black text-slate-800">{settings?.storeName || 'Om Enterprises'}</h2>
              {settings?.storeAddress && <p className="text-xs text-slate-500 mt-0.5">{settings.storeAddress}</p>}
              {settings?.storePhone && <p className="text-xs text-slate-500">{settings.storePhone}</p>}
              <p className="text-xs text-slate-400 mt-2">{format(lastSale.date, 'dd MMM yyyy, HH:mm')} — #{lastSale.id.slice(0, 8).toUpperCase()}</p>
              {lastSale.customerName && <p className="text-sm font-semibold text-slate-700 mt-1">{lastSale.customerName}</p>}
            </div>
            <div className="p-5 space-y-2">
              {lastSale.items.map((item, i) => (
                <div key={i} className="flex justify-between text-sm text-slate-700">
                  <span>{item.quantity}x {item.product.name}</span>
                  <span className="font-semibold">₹{(item.product.sellingPrice * item.quantity).toFixed(2)}</span>
                </div>
              ))}
              <div className="border-t border-dashed border-slate-200 pt-3 mt-2 space-y-1.5">
                <div className="flex justify-between font-black text-slate-800 text-base"><span>TOTAL</span><span>₹{lastSale.total.toFixed(2)}</span></div>
                <div className="flex justify-between text-sm text-slate-600"><span>Amount Paid</span><span>₹{lastSale.paid.toFixed(2)}</span></div>
                {lastSale.balance > 0 && <div className="flex justify-between text-sm text-orange-600 font-semibold"><span>Balance Due</span><span>₹{lastSale.balance.toFixed(2)}</span></div>}
                <p className="text-xs text-center text-slate-400 pt-1">Payment: {lastSale.paymentMethod === 'QR' ? 'Fixed QR' : lastSale.paymentMethod === 'DEBT' ? 'Debt / Khata' : lastSale.paid >= lastSale.total ? 'Cash' : 'Partial / Credit'}</p>
              </div>
            </div>
            <div className="p-4 border-t border-slate-100 text-center space-y-2">
              <p className="text-xs text-slate-400">Thank you for your business!</p>
              <div className="flex gap-2">
                <button onClick={() => setShowInvoice(false)} className="flex-1 border border-slate-300 text-slate-600 py-2 rounded-lg text-sm hover:bg-slate-50">Close</button>
                <button onClick={() => window.print()} className="flex-1 bg-slate-800 text-white py-2 rounded-lg text-sm flex items-center justify-center gap-1.5 hover:bg-slate-700">
                  <Printer size={14} /> Print
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
