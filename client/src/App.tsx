import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { LayoutDashboard, Store, ShoppingCart, Truck, FileText, Settings as SettingsIcon, LogOut, Menu, Moon, Sun, Users, BarChart2, UserCog } from 'lucide-react';
import { useAuthStore } from './store';

import Dashboard from './pages/Dashboard';
import Inventory from './pages/Inventory';
import Sales from './pages/Sales';
import Login from './pages/Login';
import Customers from './pages/Customers';
import Purchases from './pages/Purchases';
import Reports from './pages/Reports';
import Analytics from './pages/Analytics';
import Settings from './pages/Settings';
import Staff from './pages/Staff';

const AdminLayout = ({ children }: { children: React.ReactNode }) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const { user, logout, theme, toggleTheme } = useAuthStore();

  useEffect(() => {
    if (theme === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, [theme]);

  useEffect(() => {
    const handleBeforePrint = () => setSidebarOpen(false);
    window.addEventListener('beforeprint', handleBeforePrint);
    return () => window.removeEventListener('beforeprint', handleBeforePrint);
  }, []);

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden dark:bg-slate-900 print:bg-white print:h-auto print:overflow-visible text-sm sm:text-base">
      <aside className={`bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 transition-all duration-300 ${sidebarOpen ? 'w-64' : 'w-20'} flex flex-col shrink-0 print:hidden`}>
        <div className="h-16 flex items-center justify-center border-b border-slate-200 dark:border-slate-700">
          <img src="/logo.jpg" alt="Logo" className="w-10 h-10 object-contain drop-shadow-sm" onError={(e) => { e.currentTarget.style.display = 'none' }} />
          {sidebarOpen && <span className="ml-3 font-bold text-lg dark:text-white">Om Enterprises</span>}
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {[
            { name: 'Dashboard', icon: LayoutDashboard, path: '/' },
            { name: 'Inventory', icon: Store, path: '/inventory' },
            { name: 'Sales', icon: ShoppingCart, path: '/sales' },
            { name: 'Customers', icon: Users, path: '/customers' },
            { name: 'Staff', icon: UserCog, path: '/staff' },
            { name: 'Purchases', icon: Truck, path: '/purchases' },
            { name: 'Reports', icon: FileText, path: '/reports' },
            { name: 'Analytics', icon: BarChart2, path: '/analytics' },
            { name: 'Settings', icon: SettingsIcon, path: '/settings' },
          ].map((item) => (
            <a
              key={item.name}
              href={item.path}
              className={`flex items-center p-3 rounded-lg transition-colors ${window.location.pathname === item.path ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 font-medium' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
            >
              <item.icon size={20} />
              {sidebarOpen && <span className="ml-3">{item.name}</span>}
            </a>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-700">
          <button onClick={() => setShowLogoutConfirm(true)} className="flex items-center w-full p-3 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors cursor-pointer">
            <LogOut size={20} />
            {sidebarOpen && <span className="ml-3">Logout</span>}
          </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="h-16 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between px-6 shrink-0 print:hidden">
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200">
            <Menu size={24} />
          </button>
          <div className="flex items-center space-x-6">
            <button onClick={toggleTheme} className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition-colors">
              {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-emerald-500 rounded-full flex items-center justify-center text-white font-bold uppercase shadow-sm">
                {user?.name?.charAt(0) || 'A'}
              </div>
              <span className="font-medium dark:text-white hidden sm:block">{user?.name || 'Admin'}</span>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-auto bg-slate-50 dark:bg-slate-900 print:bg-white print:overflow-visible">
          {children}
        </div>
      </main>

      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-100 dark:border-slate-700 transform transition-all duration-300">
            <div className="flex items-center justify-center w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 mx-auto mb-4">
              <LogOut size={24} />
            </div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white text-center mb-2">
              Confirm Logout
            </h3>
            <p className="text-slate-500 dark:text-slate-400 text-center mb-6">
              Are you sure you want to logout?
            </p>
            <div className="flex space-x-3">
              <button
                onClick={() => setShowLogoutConfirm(false)}
                className="flex-1 px-4 py-2.5 border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold rounded-xl transition-colors cursor-pointer"
              >
                No
              </button>
              <button
                onClick={async () => {
                  setShowLogoutConfirm(false);
                  await logout();
                }}
                className="flex-1 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl transition-colors shadow-lg shadow-red-600/20 cursor-pointer"
              >
                Yes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default function App() {
  const { user, authReady } = useAuthStore();

  // Show nothing until Firebase auth state is resolved
  if (!authReady) return (
    <div className="h-screen flex items-center justify-center bg-[#fcfdfa]">
      <div className="animate-spin h-10 w-10 border-4 border-emerald-500 border-t-transparent rounded-full" />
    </div>
  );

  if (!user) return <Login />;

  return (
    <BrowserRouter>
      <AdminLayout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/sales" element={<Sales />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/staff" element={<Staff />} />
          <Route path="/purchases" element={<Purchases />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AdminLayout>
    </BrowserRouter>
  );
}
