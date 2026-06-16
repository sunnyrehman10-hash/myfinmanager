import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Layout } from '../components/Layout';
import { TransactionModal } from '../components/modals/TransactionModal';
import { Transaction, Category, formatCurrency, monthLabel } from '../lib/types';
import { DonutChart } from '../components/charts/DonutChart';
import { LineChart } from '../components/charts/LineChart';
import { BarChart } from '../components/charts/BarChart';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';

function getMonthBounds(key: string) {
  const [year, month] = key.split('-').map(Number);
  const start = `${key}-01`;
  const end = new Date(year, month, 0).toISOString().split('T')[0];
  return { start, end };
}

function prevMonth(key: string) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function nextMonth(key: string) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function currentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function InsightsPage() {
  const { profile } = useAuth();
  const sym = profile?.currency_symbol ?? '₹';
  const [monthKey, setMonthKey] = useState(currentMonthKey());
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [last6, setLast6] = useState<{ key: string; income: number; expense: number }[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCatId, setSelectedCatId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { start, end } = getMonthBounds(monthKey);
    const [txRes, catRes] = await Promise.all([
      supabase.from('transactions').select('*, category:categories(*)').gte('date', start).lte('date', end).order('date'),
      supabase.from('categories').select('*'),
    ]);
    setTransactions(txRes.data ?? []);
    setCategories(catRes.data ?? []);

    // Load last 6 months comparison
    const months6: { key: string; income: number; expense: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const [ky, km] = monthKey.split('-').map(Number);
      const d = new Date(ky, km - 1 - i, 1);
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const { start: s, end: e } = getMonthBounds(k);
      const { data } = await supabase.from('transactions').select('type,amount').gte('date', s).lte('date', e);
      const inc = (data ?? []).filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const exp = (data ?? []).filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      months6.push({ key: k, income: inc, expense: exp });
    }
    setLast6(months6);
    setLoading(false);
  }, [monthKey]);

  useEffect(() => { load(); }, [load]);

  const totalIncome = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpense = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const savings = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? Math.round((savings / totalIncome) * 100) : 0;

  // Category breakdown
  const catSpend: Record<string, number> = {};
  transactions.filter(t => t.type === 'expense').forEach(t => {
    const cid = t.category_id ?? 'uncategorized';
    catSpend[cid] = (catSpend[cid] ?? 0) + t.amount;
  });
  const donutData = Object.entries(catSpend)
    .sort((a, b) => b[1] - a[1])
    .map(([cid, val]) => {
      const cat = categories.find(c => c.id === cid);
      return { label: cat?.name ?? 'Uncategorized', value: val, color: cat?.color ?? '#94a3b8' };
    });

  // Daily spending trend
  const dailyMap: Record<string, number> = {};
  transactions.filter(t => t.type === 'expense').forEach(t => {
    dailyMap[t.date] = (dailyMap[t.date] ?? 0) + t.amount;
  });
  const [year, month] = monthKey.split('-').map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const dailyData = Array.from({ length: daysInMonth }, (_, i) => {
    const day = String(i + 1).padStart(2, '0');
    const date = `${monthKey}-${day}`;
    return { label: String(i + 1), value: dailyMap[date] ?? 0 };
  });

  // Bar chart
  const barData = last6.map(m => ({
    label: monthLabel(m.key).split(' ')[0],
    values: [m.income, m.expense],
    colors: ['#059669', '#f43f5e'],
  }));

  // Drill-down transactions
  const drillTxs = selectedCatId
    ? transactions.filter(t => t.type === 'expense' && (t.category_id ?? 'uncategorized') === selectedCatId)
    : [];

  const isCurrentMonth = monthKey === currentMonthKey();

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-800">Spending Insights</h1>
          <button
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors"
          >
            <Plus size={16} /> Add
          </button>
        </div>

        {/* Month picker */}
        <div className="flex items-center gap-3 bg-white rounded-2xl shadow-sm border border-slate-100 px-5 py-3 w-fit">
          <button onClick={() => setMonthKey(prevMonth(monthKey))} className="text-slate-400 hover:text-slate-600 transition-colors">
            <ChevronLeft size={18} />
          </button>
          <span className="text-sm font-semibold text-slate-800 min-w-28 text-center">{monthLabel(monthKey)}</span>
          <button
            onClick={() => !isCurrentMonth && setMonthKey(nextMonth(monthKey))}
            disabled={isCurrentMonth}
            className="text-slate-400 hover:text-slate-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Income', value: formatCurrency(totalIncome, sym), color: 'text-emerald-600' },
            { label: 'Expenses', value: formatCurrency(totalExpense, sym), color: 'text-rose-600' },
            { label: 'Savings', value: formatCurrency(savings, sym), color: savings >= 0 ? 'text-teal-600' : 'text-rose-600' },
            { label: 'Savings Rate', value: `${savingsRate}%`, color: savingsRate >= 20 ? 'text-emerald-600' : savingsRate >= 0 ? 'text-amber-600' : 'text-rose-600' },
          ].map(s => (
            <div key={s.label} className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
              <p className="text-xs text-slate-400 mb-1">{s.label}</p>
              <p className={`text-lg font-bold ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Category breakdown */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
            <h2 className="text-sm font-semibold text-slate-800 mb-5">Spending by Category</h2>
            {loading ? (
              <div className="h-48 bg-slate-50 rounded-xl animate-pulse" />
            ) : donutData.length === 0 ? (
              <p className="text-slate-400 text-sm text-center py-12">No expenses this month.</p>
            ) : (
              <div className="flex items-start gap-6">
                <DonutChart
                  data={donutData}
                  size={160}
                  centerValue={formatCurrency(totalExpense, sym)}
                  centerLabel="total"
                />
                <div className="flex-1 space-y-2 overflow-y-auto max-h-48 scrollbar-thin">
                  {donutData.map(d => (
                    <button
                      key={d.label}
                      onClick={() => setSelectedCatId(selectedCatId === catSpend[Object.keys(catSpend).find(k => categories.find(c => c.id === k)?.name === d.label) ?? ''] ? null : Object.keys(catSpend).find(k => categories.find(c => c.id === k)?.name === d.label) ?? null)}
                      className="w-full flex items-center gap-2 hover:bg-slate-50 rounded-lg px-2 py-1.5 transition-colors text-left"
                    >
                      <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                      <span className="text-xs text-slate-600 flex-1 truncate">{d.label}</span>
                      <span className="text-xs font-semibold text-slate-700">{formatCurrency(d.value, sym)}</span>
                      <span className="text-xs text-slate-400">{totalExpense > 0 ? Math.round((d.value / totalExpense) * 100) : 0}%</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Daily trend */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
            <h2 className="text-sm font-semibold text-slate-800 mb-5">Daily Spending Trend</h2>
            {loading ? (
              <div className="h-48 bg-slate-50 rounded-xl animate-pulse" />
            ) : (
              <LineChart
                data={dailyData}
                width={360}
                height={190}
                formatValue={v => `${sym}${Math.round(v / 1000)}k`}
              />
            )}
          </div>
        </div>

        {/* Monthly comparison */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <h2 className="text-sm font-semibold text-slate-800 mb-5">6-Month Comparison</h2>
          {loading ? (
            <div className="h-48 bg-slate-50 rounded-xl animate-pulse" />
          ) : (
            <BarChart
              data={barData}
              width={700}
              height={220}
              seriesLabels={['Income', 'Expenses']}
              formatValue={v => `${sym}${Math.round(v / 1000)}k`}
            />
          )}
        </div>

        {/* Drill-down */}
        {selectedCatId && drillTxs.length > 0 && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-50 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-800">
                {categories.find(c => c.id === selectedCatId)?.name ?? 'Category'} — Details
              </h2>
              <button onClick={() => setSelectedCatId(null)} className="text-xs text-slate-400 hover:text-slate-600">Close</button>
            </div>
            <div className="divide-y divide-slate-50">
              {drillTxs.map(tx => (
                <div key={tx.id} className="px-6 py-3 flex items-center gap-3">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-slate-700">{tx.merchant ?? 'No description'}</p>
                    <p className="text-xs text-slate-400">{new Date(tx.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>
                  </div>
                  <span className="text-sm font-semibold text-rose-600">-{formatCurrency(tx.amount, sym)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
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
