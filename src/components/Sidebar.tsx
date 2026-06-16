import { useAuth } from '../contexts/AuthContext';
import { useRoute } from '../hooks/useRoute';
import {
  LayoutDashboard, ArrowUpDown, TrendingUp, Briefcase,
  Target, PieChart, RefreshCw, Settings, LogOut, Wallet, Menu, X, Mail
} from 'lucide-react';
import { useState } from 'react';

const NAV_ITEMS = [
  { path: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: 'transactions', label: 'Transactions', icon: ArrowUpDown },
  { path: 'insights', label: 'Insights', icon: TrendingUp },
  { path: 'investments', label: 'Investments', icon: Briefcase },
  { path: 'net-worth', label: 'Net Worth', icon: Target },
  { path: 'budgets', label: 'Budgets', icon: PieChart },
  { path: 'recurring', label: 'Recurring', icon: RefreshCw },
  { path: 'gmail-sync', label: 'Gmail Sync', icon: Mail },
  { path: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar() {
  const { user, profile, signOut } = useAuth();
  const { route, navigate } = useRoute();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (path: string) => {
    navigate(path);
    setMobileOpen(false);
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="px-5 py-5 flex items-center gap-2.5">
        <div className="w-8 h-8 bg-teal-500 rounded-lg flex items-center justify-center">
          <Wallet size={16} className="text-white" />
        </div>
        <span className="text-white font-semibold text-base tracking-tight">WelFolio</span>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-2 space-y-0.5 overflow-y-auto scrollbar-thin">
        {NAV_ITEMS.map(({ path, label, icon: Icon }) => {
          const active = route === path || (route === '' && path === 'dashboard');
          return (
            <button
              key={path}
              onClick={() => handleNav(path)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                active
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Icon size={17} />
              {label}
            </button>
          );
        })}
      </nav>

      {/* User */}
      <div className="px-3 pb-4 pt-2 border-t border-slate-800">
        <div className="px-3 py-2">
          <p className="text-xs text-slate-500 truncate">{user?.email}</p>
          <p className="text-xs text-slate-400 mt-0.5">{profile?.currency ?? 'INR'}</p>
        </div>
        <button
          onClick={signOut}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition-all"
        >
          <LogOut size={17} />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 bg-slate-900 flex items-center justify-between px-4 h-14 shadow-md">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 bg-teal-500 rounded-lg flex items-center justify-center">
            <Wallet size={14} className="text-white" />
          </div>
          <span className="text-white font-semibold text-sm">WelFolio</span>
        </div>
        <button onClick={() => setMobileOpen(v => !v)} className="text-slate-300 p-1">
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-30 flex">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 bg-slate-900 h-full shadow-2xl pt-14">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Desktop sidebar */}
      <div className="hidden lg:flex flex-col w-56 bg-slate-900 h-screen sticky top-0 shrink-0">
        <SidebarContent />
      </div>
    </>
  );
}
