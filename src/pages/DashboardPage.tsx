import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Layout } from '../components/Layout';
import { TransactionModal } from '../components/modals/TransactionModal';
import { Transaction, Category, Budget, formatCurrency, currentMonthKey, monthLabel } from '../lib/types';
import { Plus, ArrowUpRight, ArrowDownRight, TrendingUp, Wallet } from 'lucide-react';

export function DashboardPage() {
  const { profile } = useAuth();
  const sym = profile?.currency_symbol ?? '₹';
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const monthKey = currentMonthKey();
  const [year, month] = monthKey.split('-');
  const startDate = `${year}-${month}-01`;
  const endDate = new Date(Number(year), Number(month), 0).toISOString().split('T')[0];

  const load = useCallback(async () => {
    const [txRes, catRes, budRes] = await Promise.all([
      supabase
        .from('transactions')
        .select('*, category:categories(*)')
        .gte('date', startDate)
        .lte('date', endDate)
        .order('date', { ascending: false }),
      supabase.from('categories').select('*'),
      supabase.from('budgets').select('*, category:categories(*)'),
    ]);
    setTransactions(txRes.data ?? []);
    setCategories(catRes.data ?? []);
    setBudgets(budRes.data ?? []);
    setLoading(false);
  }, [startDate, endDate]);

  useEffect(() => { load(); }, [load]);

  const totalIncome = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpense = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const savings = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? Math.round((savings / totalIncome) * 100) : 0;

  // Category spending
  const catSpending: Record<string, number> = {};
  transactions.filter(t => t.type === 'expense' && t.category_id).forEach(t => {
    catSpending[t.category_id!] = (catSpending[t.category_id!] ?? 0) + t.amount;
  });
  const topCategories = Object.entries(catSpending)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, amt]) => ({ category: categories.find(c => c.id === id), amt }))
    .filter(x => x.category);

  // Budget utilization
  const overallBudget = budgets.find(b => !b.category_id && b.month === 'all');
  const overallPct = overallBudget ? Math.min(100, (totalExpense / overallBudget.monthly_limit) * 100) : null;

  const recentTx = transactions.slice(0, 8);

  const STAT_CARDS = [
    { label: 'Income', value: formatCurrency(totalIncome, sym), icon: ArrowUpRight, color: 'text-emerald-500', bg: 'bg-emerald-50' },
    { label: 'Expenses', value: formatCurrency(totalExpense, sym), icon: ArrowDownRight, color: 'text-rose-500', bg: 'bg-rose-50' },
    { label: 'Savings', value: formatCurrency(savings, sym), icon: Wallet, color: savings >= 0 ? 'text-teal-500' : 'text-rose-500', bg: savings >= 0 ? 'bg-teal-50' : 'bg-rose-50' },
    { label: 'Savings Rate', value: `${savingsRate}%`, icon: TrendingUp, color: 'text-blue-500', bg: 'bg-blue-50' },
  ];

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-800">Dashboard</h1>
            <p className="text-sm text-slate-500 mt-0.5">{monthLabel(monthKey)}</p>
          </div>
          <button
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors shadow-sm"
          >
            <Plus size={16} /> Add Transaction
          </button>
        </div>

        {/* Stats */}
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 animate-pulse h-24" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {STAT_CARDS.map(card => (
              <div key={card.label} className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs text-slate-500 font-medium">{card.label}</p>
                  <div className={`w-8 h-8 ${card.bg} rounded-lg flex items-center justify-center`}>
                    <card.icon size={16} className={card.color} />
                  </div>
                </div>
                <p className={`text-lg font-bold ${card.label === 'Savings' && savings < 0 ? 'text-rose-600' : 'text-slate-800'}`}>
                  {card.value}
                </p>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent Transactions */}
          <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-100">
            <div className="px-6 py-4 border-b border-slate-50 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-800">Recent Transactions</h2>
              <a href="#/transactions" className="text-xs text-teal-600 hover:text-teal-700 font-medium">View all</a>
            </div>
            {loading ? (
              <div className="divide-y divide-slate-50">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="px-6 py-4 flex items-center gap-3 animate-pulse">
                    <div className="w-9 h-9 bg-slate-100 rounded-xl" />
                    <div className="flex-1"><div className="h-3.5 bg-slate-100 rounded w-32 mb-2" /><div className="h-2.5 bg-slate-50 rounded w-20" /></div>
                    <div className="h-3.5 bg-slate-100 rounded w-16" />
                  </div>
                ))}
              </div>
            ) : recentTx.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-slate-400 text-sm">No transactions this month.</p>
                <button onClick={() => setModalOpen(true)} className="mt-3 text-teal-600 text-sm font-medium hover:underline">
                  Add your first one
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-50">
                {recentTx.map(tx => (
                  <div key={tx.id} className="px-6 py-3.5 flex items-center gap-3">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white text-xs font-bold"
                      style={{ backgroundColor: tx.category?.color ?? '#e2e8f0' }}
                    >
                      {(tx.merchant ?? tx.category?.name ?? '?').charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-700 truncate">{tx.merchant ?? tx.category?.name ?? 'Uncategorized'}</p>
                      <p className="text-xs text-slate-400 mt-0.5">{tx.category?.name ?? ''} · {new Date(tx.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>
                    </div>
                    <span className={`text-sm font-semibold shrink-0 ${tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount, sym)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right column */}
          <div className="space-y-5">
            {/* Budget */}
            {overallBudget && overallPct !== null && (
              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
                <h2 className="text-sm font-semibold text-slate-800 mb-4">Monthly Budget</h2>
                <div className="flex justify-between text-xs text-slate-500 mb-2">
                  <span>Spent</span>
                  <span className="font-medium text-slate-700">{overallPct.toFixed(0)}%</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden mb-2">
                  <div
                    className={`h-full rounded-full transition-all ${overallPct >= 100 ? 'bg-rose-500' : overallPct >= 80 ? 'bg-amber-500' : 'bg-teal-500'}`}
                    style={{ width: `${Math.min(100, overallPct)}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">{formatCurrency(totalExpense, sym)}</span>
                  <span className="text-slate-400">of {formatCurrency(overallBudget.monthly_limit, sym)}</span>
                </div>
                {overallPct >= 100 && (
                  <p className="text-xs text-rose-500 font-medium mt-2">Budget exceeded!</p>
                )}
              </div>
            )}

            {/* Top Categories */}
            {topCategories.length > 0 && (
              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
                <h2 className="text-sm font-semibold text-slate-800 mb-4">Top Spending</h2>
                <div className="space-y-3">
                  {topCategories.map(({ category, amt }) => (
                    <div key={category!.id} className="flex items-center gap-3">
                      <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: category!.color }} />
                      <span className="text-xs text-slate-600 flex-1 truncate">{category!.name}</span>
                      <span className="text-xs font-semibold text-slate-700">{formatCurrency(amt, sym)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {topCategories.length === 0 && !loading && (
              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
                <h2 className="text-sm font-semibold text-slate-800 mb-2">Top Spending</h2>
                <p className="text-xs text-slate-400">Add some expenses to see insights.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <TransactionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={load}
        categories={categories}
        currencySymbol={sym}
      />
    </Layout>
  );
}
