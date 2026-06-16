import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Layout } from '../components/Layout';
import { BudgetModal } from '../components/modals/BudgetModal';
import { Budget, Category, formatCurrency, currentMonthKey } from '../lib/types';
import { Plus, Pencil, Trash2, AlertTriangle, TrendingUp } from 'lucide-react';

export function BudgetsPage() {
  const { profile } = useAuth();
  const sym = profile?.currency_symbol ?? '₹';
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [spending, setSpending] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editBudget, setEditBudget] = useState<Budget | undefined>();

  const monthKey = currentMonthKey();
  const [year, month] = monthKey.split('-');
  const startDate = `${year}-${month}-01`;
  const endDate = new Date(Number(year), Number(month), 0).toISOString().split('T')[0];

  const load = useCallback(async () => {
    const [budRes, catRes, txRes] = await Promise.all([
      supabase.from('budgets').select('*, category:categories(*)').order('created_at'),
      supabase.from('categories').select('*').order('name'),
      supabase
        .from('transactions')
        .select('category_id, amount, type')
        .eq('type', 'expense')
        .gte('date', startDate)
        .lte('date', endDate),
    ]);
    setBudgets(budRes.data ?? []);
    setCategories(catRes.data ?? []);

    // Compute spending per category + total
    const spendMap: Record<string, number> = { overall: 0 };
    (txRes.data ?? []).forEach(tx => {
      spendMap.overall = (spendMap.overall ?? 0) + tx.amount;
      if (tx.category_id) {
        spendMap[tx.category_id] = (spendMap[tx.category_id] ?? 0) + tx.amount;
      }
    });
    setSpending(spendMap);
    setLoading(false);
  }, [startDate, endDate]);

  useEffect(() => { load(); }, [load]);

  async function deleteBudget(id: string) {
    if (!confirm('Remove this budget?')) return;
    await supabase.from('budgets').delete().eq('id', id);
    setBudgets(prev => prev.filter(b => b.id !== id));
  }

  function getSpent(budget: Budget): number {
    if (!budget.category_id) return spending.overall ?? 0;
    return spending[budget.category_id] ?? 0;
  }

  function getPct(budget: Budget) {
    const spent = getSpent(budget);
    return Math.min(100, (spent / budget.monthly_limit) * 100);
  }

  function getStatus(pct: number): 'ok' | 'warning' | 'over' {
    if (pct >= 100) return 'over';
    if (pct >= 80) return 'warning';
    return 'ok';
  }

  const overBudgetCount = budgets.filter(b => getPct(b) >= 100).length;
  const warningCount = budgets.filter(b => { const p = getPct(b); return p >= 80 && p < 100; }).length;

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-800">Budgets & Limits</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {new Date(startDate).toLocaleString('en-US', { month: 'long', year: 'numeric' })}
            </p>
          </div>
          <button
            onClick={() => { setEditBudget(undefined); setModalOpen(true); }}
            className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors"
          >
            <Plus size={16} /> Set Budget
          </button>
        </div>

        {/* Alert banners */}
        {!loading && overBudgetCount > 0 && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl px-5 py-4 flex items-center gap-3">
            <AlertTriangle size={18} className="text-rose-500 shrink-0" />
            <div>
              <p className="text-sm font-medium text-rose-800">
                {overBudgetCount} budget{overBudgetCount !== 1 ? 's' : ''} exceeded this month
              </p>
              <p className="text-xs text-rose-600 mt-0.5">Review your spending and adjust your budget if needed.</p>
            </div>
          </div>
        )}
        {!loading && warningCount > 0 && overBudgetCount === 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl px-5 py-4 flex items-center gap-3">
            <TrendingUp size={18} className="text-amber-500 shrink-0" />
            <p className="text-sm text-amber-800">
              {warningCount} budget{warningCount !== 1 ? 's are' : ' is'} over 80% — approaching limit.
            </p>
          </div>
        )}

        {/* Budget cards */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 animate-pulse h-36" />
            ))}
          </div>
        ) : budgets.length === 0 ? (
          <div className="bg-white rounded-2xl p-16 shadow-sm border border-slate-100 text-center">
            <p className="text-slate-400 text-sm mb-3">No budgets set yet.</p>
            <button onClick={() => setModalOpen(true)} className="text-teal-600 text-sm font-medium hover:underline">
              Set your first budget
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {budgets.map(budget => {
              const spent = getSpent(budget);
              const pct = getPct(budget);
              const status = getStatus(pct);
              const remaining = budget.monthly_limit - spent;

              const barColor = status === 'over' ? 'bg-rose-500' : status === 'warning' ? 'bg-amber-500' : 'bg-teal-500';
              const badgeBg = status === 'over' ? 'bg-rose-50 text-rose-600' : status === 'warning' ? 'bg-amber-50 text-amber-600' : 'bg-teal-50 text-teal-600';

              return (
                <div key={budget.id} className={`bg-white rounded-2xl p-6 shadow-sm border ${status === 'over' ? 'border-rose-200' : status === 'warning' ? 'border-amber-200' : 'border-slate-100'} group`}>
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-2">
                      {budget.category && (
                        <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: budget.category.color }} />
                      )}
                      <div>
                        <p className="text-sm font-semibold text-slate-800">
                          {budget.category?.name ?? 'Overall Budget'}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">Monthly limit</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${badgeBg}`}>
                        {pct.toFixed(0)}%
                      </span>
                      <div className="hidden group-hover:flex gap-1">
                        <button onClick={() => { setEditBudget(budget); setModalOpen(true); }} className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-600">
                          <Pencil size={13} />
                        </button>
                        <button onClick={() => deleteBudget(budget.id)} className="p-1 rounded hover:bg-rose-100 text-slate-400 hover:text-rose-600">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden mb-3">
                    <div className={`h-full ${barColor} rounded-full transition-all duration-500`} style={{ width: `${Math.min(100, pct)}%` }} />
                  </div>

                  <div className="flex justify-between text-xs">
                    <div>
                      <span className="text-slate-500">Spent: </span>
                      <span className="font-semibold text-slate-700">{formatCurrency(spent, sym)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">of </span>
                      <span className="font-semibold text-slate-700">{formatCurrency(budget.monthly_limit, sym)}</span>
                    </div>
                  </div>

                  {remaining >= 0 ? (
                    <p className="text-xs text-slate-400 mt-1">
                      {formatCurrency(remaining, sym)} remaining
                    </p>
                  ) : (
                    <p className="text-xs text-rose-500 font-medium mt-1">
                      {formatCurrency(Math.abs(remaining), sym)} over budget
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <BudgetModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={load}
        budget={editBudget}
        categories={categories}
        currencySymbol={sym}
      />
    </Layout>
  );
}
