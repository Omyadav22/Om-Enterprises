import { useState, useEffect } from 'react';
import { Trash2, Search, Truck, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { getProducts, getPurchases, createPurchase, type Product, type Purchase } from '../lib/db';

interface CartItem { product: Product; quantity: number; costPrice: number; }

export default function Purchases() {
  const [products, setProducts] = useState<Product[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState('');
  const [supplier, setSupplier] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    getProducts().then(setProducts);
    getPurchases().then(setPurchases);
  }, []);

  const addToCart = (product: Product) => {
    const existing = cart.find(item => item.product.id === product.id);
    if (existing) {
      setCart(cart.map(item => item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item));
    } else {
      setCart([...cart, { product, quantity: 1, costPrice: product.costPrice }]);
    }
  };

  const removeFromCart = (productId: string) => setCart(cart.filter(item => item.product.id !== productId));

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity < 1) return;
    setCart(cart.map(item => item.product.id === productId ? { ...item, quantity } : item));
  };

  const updateCostPrice = (productId: string, costPrice: number) => {
    if (costPrice < 0) return;
    setCart(cart.map(item => item.product.id === productId ? { ...item, costPrice } : item));
  };

  const totalAmount = cart.reduce((acc, item) => acc + (item.costPrice * item.quantity), 0);

  const completePurchase = async () => {
    if (cart.length === 0) return;
    setLoading(true);
    try {
      await createPurchase(cart, supplier);
      setSuccessMsg('Purchase recorded! Stock has been updated.');
      setCart([]);
      setSupplier('');
      const [p, prods] = await Promise.all([getPurchases(), getProducts()]);
      setPurchases(p);
      setProducts(prods);
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error recording purchase');
      setTimeout(() => setErrorMsg(''), 4000);
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.category.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
        <Truck size={22} className="text-emerald-500" /> Purchases / Restocking
      </h1>

      {errorMsg && <div className="p-3 bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400 text-sm rounded-lg border border-red-200 dark:border-red-800">{errorMsg}</div>}
      {successMsg && <div className="p-3 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 text-sm rounded-lg border border-emerald-200 dark:border-emerald-800">{successMsg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Product List */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-700">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input type="text" placeholder="Search products to restock..."
                value={search} onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-slate-700 dark:text-white text-sm" />
            </div>
          </div>
          <div className="overflow-y-auto max-h-96">
            <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 sticky top-0">
                <tr>
                  <th className="p-4 font-semibold text-slate-700 dark:text-slate-300">Product</th>
                  <th className="p-4 font-semibold text-slate-700 dark:text-slate-300">Category</th>
                  <th className="p-4 font-semibold text-slate-700 dark:text-slate-300">Cost Price</th>
                  <th className="p-4 font-semibold text-slate-700 dark:text-slate-300">In Stock</th>
                  <th className="p-4 font-semibold text-right text-slate-700 dark:text-slate-300">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.length === 0 ? (
                  <tr><td colSpan={5} className="p-8 text-center text-slate-400">No products found.</td></tr>
                ) : filteredProducts.map(p => (
                  <tr key={p.id} className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="p-4 font-medium text-slate-800 dark:text-slate-200">{p.name}</td>
                    <td className="p-4"><span className="px-2.5 py-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-xs font-medium">{p.category}</span></td>
                    <td className="p-4">₹{p.costPrice}</td>
                    <td className="p-4"><span className={`font-semibold ${p.stockQuantity < 10 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>{p.stockQuantity}</span></td>
                    <td className="p-4 text-right">
                      <button onClick={() => addToCart(p)}
                        className="flex items-center gap-1.5 ml-auto bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-3 py-1.5 rounded-lg transition-colors font-medium">
                        <Plus size={14} /> Add
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Purchase Cart */}
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col">
          <div className="p-4 border-b border-slate-200 dark:border-slate-700">
            <h2 className="font-bold text-slate-800 dark:text-slate-100">Purchase Order</h2>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {cart.length === 0 ? (
              <p className="text-center text-slate-400 text-sm py-8">Add items to create a purchase order</p>
            ) : cart.map(item => (
              <div key={item.product.id} className="p-3 bg-slate-50 dark:bg-slate-700/50 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex justify-between items-start">
                  <p className="font-medium text-slate-800 dark:text-slate-200 text-sm">{item.product.name}</p>
                  <button onClick={() => removeFromCart(item.product.id)} className="text-slate-300 hover:text-red-500 dark:hover:text-red-400 transition-colors">
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-medium text-slate-500">Quantity</label>
                    <input type="number" min="1" value={item.quantity}
                      onChange={e => updateQuantity(item.product.id, Number(e.target.value))}
                      className="w-full mt-1 px-2 py-1.5 text-sm border border-slate-300 dark:border-slate-600 rounded-lg dark:bg-slate-600 dark:text-white" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-500">Cost / Unit (₹)</label>
                    <input type="number" min="0" step="0.01" value={item.costPrice}
                      onChange={e => updateCostPrice(item.product.id, Number(e.target.value))}
                      className="w-full mt-1 px-2 py-1.5 text-sm border border-slate-300 dark:border-slate-600 rounded-lg dark:bg-slate-600 dark:text-white" />
                  </div>
                </div>
                <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 text-right">
                  Subtotal: ₹{(item.costPrice * item.quantity).toFixed(2)}
                </p>
              </div>
            ))}
          </div>
          <div className="p-4 border-t border-slate-200 dark:border-slate-700 space-y-3">
            <input type="text" placeholder="Supplier name (optional)"
              value={supplier} onChange={e => setSupplier(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg dark:bg-slate-700 dark:text-white text-sm" />
            <div className="flex justify-between items-center font-bold text-slate-800 dark:text-slate-100">
              <span>Total Cost</span>
              <span className="text-lg">₹{totalAmount.toFixed(2)}</span>
            </div>
            <button onClick={completePurchase} disabled={loading || cart.length === 0}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl transition-colors disabled:opacity-50 text-sm">
              {loading ? 'Recording...' : 'Record Purchase'}
            </button>
          </div>
        </div>
      </div>

      {/* Purchase History */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-700">
          <h2 className="font-bold text-slate-800 dark:text-slate-100">Purchase History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="p-4 font-semibold text-slate-700 dark:text-slate-300">Date</th>
                <th className="p-4 font-semibold text-slate-700 dark:text-slate-300">Ref #</th>
                <th className="p-4 font-semibold text-slate-700 dark:text-slate-300">Supplier</th>
                <th className="p-4 font-semibold text-slate-700 dark:text-slate-300">Items</th>
                <th className="p-4 font-semibold text-slate-700 dark:text-slate-300">Total Cost</th>
              </tr>
            </thead>
            <tbody>
              {purchases.length === 0 ? (
                <tr><td colSpan={5} className="p-8 text-center text-slate-400">No purchases recorded yet.</td></tr>
              ) : purchases.map(p => (
                <tr key={p.id} className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="p-4">{p.createdAt?.toDate ? format(p.createdAt.toDate(), 'dd MMM yyyy, HH:mm') : '—'}</td>
                  <td className="p-4 font-mono text-xs text-slate-500">#{p.id.slice(0, 8).toUpperCase()}</td>
                  <td className="p-4">{p.supplier || <span className="text-slate-400 italic">N/A</span>}</td>
                  <td className="p-4 max-w-xs truncate text-xs text-slate-500">{p.items?.map(i => `${i.quantity}x ${i.productName}`).join(', ')}</td>
                  <td className="p-4 font-semibold text-slate-800 dark:text-slate-200">₹{p.totalAmount.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
