import { useState, useEffect } from 'react';
import { Save, Store, Receipt, CreditCard, Moon, Sun, Monitor } from 'lucide-react';
import { useAuthStore } from '../store';
import { getSettings, updateSettings } from '../lib/db';

export default function Settings() {
  const { theme, toggleTheme } = useAuthStore();
  const [storeName, setStoreName] = useState('Om Enterprises');
  const [storePhone, setStorePhone] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const s = await getSettings();
        setStoreName(s.storeName);
        setStorePhone(s.storePhone);
        setStoreAddress(s.storeAddress);
      } catch (e) {
        console.error('Error loading settings:', e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleSave = async () => {
    setLoading(true);
    try {
      await updateSettings({ storeName, storePhone, storeAddress });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      console.error('Error saving settings:', e);
    } finally {
      setLoading(false);
    }
  };

  if (loading && !storeName) return (
    <div className="p-8 flex justify-center py-20">
      <div className="animate-spin h-8 w-8 border-4 border-emerald-500 border-t-transparent rounded-full" />
    </div>
  );

  return (
    <div className="p-6 h-full flex flex-col items-center">
      <div className="w-full max-w-4xl space-y-6">

        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Application Settings</h1>
          <button
            onClick={handleSave}
            disabled={loading}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-lg flex items-center shadow-sm font-medium transition-colors disabled:opacity-50"
          >
            <Save size={18} className="mr-2" /> {saved ? 'Saved!' : loading ? 'Saving...' : 'Save Settings'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

          {/* Store Details */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 space-y-5">
            <h2 className="text-lg font-bold flex items-center gap-2 text-slate-800 dark:text-slate-100 mb-4 border-b pb-3 dark:border-slate-700">
              <Store className="text-blue-500" /> Business Details
            </h2>

            <div>
              <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">Company / Store Name</label>
              <input type="text" value={storeName} onChange={e => setStoreName(e.target.value)} className="w-full px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg dark:bg-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500 transition-colors" />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">Official Contact Number</label>
              <input type="text" value={storePhone} onChange={e => setStorePhone(e.target.value)} className="w-full px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg dark:bg-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500 transition-colors" />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">Store Address (For Invoices)</label>
              <textarea value={storeAddress} rows={3} onChange={e => setStoreAddress(e.target.value)} className="w-full px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg dark:bg-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500 transition-colors" />
            </div>
          </div>

          {/* Payments - Fixed QR */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 space-y-5">
            <h2 className="text-lg font-bold flex items-center gap-2 text-slate-800 dark:text-slate-100 mb-4 border-b pb-3 dark:border-slate-700">
              <CreditCard className="text-emerald-500" /> Payment Configuration
            </h2>

            <div className="space-y-4">
              <div className="p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl flex flex-col items-center gap-3">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Active QR for Payments</p>
                <div className="bg-white p-2 rounded-lg shadow-inner">
                  <img src="/payqr.jpg" alt="Payment QR" className="w-40 h-40 object-contain" />
                </div>
                <div className="flex items-center gap-2 text-slate-400">
                  <Monitor size={14} />
                </div>
              </div>
            </div>

            <div className="pt-4 mt-2 border-t dark:border-slate-700">
              <h2 className="text-lg font-bold flex items-center gap-2 text-slate-800 dark:text-slate-100 mb-4 pb-3">
                <Receipt className="text-purple-500" /> Interface & Theme
              </h2>

              <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg">
                <div>
                  <h4 className="font-semibold dark:text-white">Visual Appearance</h4>
                  <p className="text-sm text-slate-500">Toggle dark mode display</p>
                </div>
                <button
                  onClick={toggleTheme}
                  className="p-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-full shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                >
                  {theme === 'dark' ? <Sun className="text-orange-400" /> : <Moon className="text-slate-600" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
