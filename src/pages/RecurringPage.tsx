import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Layout } from '../components/Layout';
import { RecurringModal } from '../components/modals/RecurringModal';
import { TransactionModal } from '../components/modals/TransactionModal';
import { RecurringExpense, Category, formatCurrency, daysUntil } from '../lib/types';
import { Plus, Pencil, Trash2, Pause, Play, Square, Calendar, CheckCircle } from 'lucide-react';

type StatusFilter = 'active' | 'paused' | 'stopped';

export function RecurringPage() {
  const { profile } = useAuth();
  const sym = profile?.currency_symbol ?? '₹';
  const [items, setItems] = useState<RecurringExpense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<RecurringExpense | undefined>();
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [logItem, setLogItem] = useState<RecurringExpense | undefined>();

  const load = useCallback(async () => {
    const [recRes, catRes] = await Promise.all([
      supabase.from('recurring_expenses').select('*, category:categories(*)').order('next_due_date'),
      supabase.from('categories').select('*').order('name'),
    ]);
    setItems(recRes.data ?? []);
    setCategories(catRes.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function updateStatus(id: string, status: RecurringExpense['status']) {
    await supabase.from('recurring_expenses').update({ status }).eq('id', id);
    setItems(prev => prev.map(i => i.id === id ? { ...i, status } : i));
  }

  async function deleteItem(id: string) {
    if (!confirm('Delete this recurring entry?')) return;
    await supabase.from('recurring_expenses').delete().eq('id', id);
    setItems(prev => prev.filter(i => i.id !== id));
  }

  async function advanceDueDate(item: RecurringExpense) {
    const d = new Date(item.next_due_date);
    if (item.frequency === 'monthly') {
      d.setMonth(d.getMonth() + 1);
    } else {
      d.setFullYear(d.getFullYear() + 1);
    }
    const nextDate = d.toISOString().split('T')[0];
    await supabase.from('recurring_expenses').update({ next_due_date: nextDate }).eq('id', item.id);
    setItems(prev => prev.map(i => i.id === item.id ? { ...i, next_due_date: nextDate } : i));
  }

  const filtered = items.filter(i => i.status === statusFilter);
  const upcoming = items.filter(i => i.status === 'active' && daysUntil(i.next_due_date) <= 7 && daysUntil(i.next_due_date) >= 0);
  const monthlyTotal = items.filter(i => i.status === 'active' && i.frequency === 'monthly').reduce((s, i) => s + i.amount, 0);
  const yearlyTotal = items.filter(i => i.status === 'active' && i.frequency === 'yearly').reduce((s, i) => s + i.amount / 12, 0);

  const tabs: StatusFilter[] = ['active', 'paused', 'stopped'];

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-800">Recurring Expenses</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {formatCurrency(monthlyTotal + yearlyTotal, sym)}/mo active
            </p>
          </div>
          <button
            onClick={() => { setEditItem(undefined); setModalOpen(true); }}
            className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors"
          >
            <Plus size={16} /> Add Recurring
          </button>
        </div>

        {/* Upcoming due */}
        {upcoming.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <Calendar size={16} className="text-amber-500" />
              <p className="text-sm font-semibold text-amber-800">Due this week</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {upcoming.map(item => {
                const days = daysUntil(item.next_due_date);
                return (
                  <div key={item.id} className="bg-white border border-amber-200 rounded-xl px-3 py-2 flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-700">{item.name}</span>
                    <span className="text-xs font-semibold text-amber-600">
                      {days === 0 ? 'Today' : `${days}d`}
                    </span>
                    <span className="text-xs text-slate-500">{formatCurrency(item.amount, sym)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1 bg-slate-100 rounded-xl p-1 w-fit">
          {tabs.map(t => (
            <button
              key={t}
              onClick={() => setStatusFilter(t)}
              className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all ${
                statusFilter === t ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {t}
              <span className="ml-1.5 text-xs text-slate-400">
                ({items.filter(i => i.status === t).length})
              </span>
            </button>
          ))}
        </div>

        {/* List */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          {loading ? (
            <div className="divide-y divide-slate-50">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="px-6 py-4 animate-pulse flex items-center gap-3">
                  <div className="w-10 h-10 bg-slate-100 rounded-xl" />
                  <div className="flex-1"><div className="h-3.5 bg-slate-100 rounded w-36 mb-2" /><div className="h-2.5 bg-slate-50 rounded w-24" /></div>
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-slate-400 text-sm">No {statusFilter} recurring entries.</p>
              {statusFilter === 'active' && (
                <button onClick={() => setModalOpen(true)} className="mt-2 text-teal-600 text-sm font-medium hover:underline">
                  Add one now
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-50">
              {filtered.map(item => {
                const days = daysUntil(item.next_due_date);
                const isDue = days <= 0;
                const isSoon = days >= 0 && days <= 7;

                return (
                  <div key={item.id} className="px-6 py-4 flex items-center gap-3 group hover:bg-slate-50 transition-colors">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white text-sm font-bold"
                      style={{ backgroundColor: item.category?.color ?? '#94a3b8' }}
                    >
                      {item.name.charAt(0).toUpperCase()}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-slate-700 truncate">{item.name}</p>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 capitalize shrink-0">
                          {item.frequency}
                        </span>
                        {item.category && (
                          <span className="text-xs rounded-full px-2 py-0.5 font-medium shrink-0" style={{ color: item.category.color, backgroundColor: `${item.category.color}18` }}>
                            {item.category.name}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <p className="text-xs text-slate-400">
                          Next: {new Date(item.next_due_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </p>
                        {isDue && <span className="text-xs font-medium text-rose-500">Due today</span>}
                        {isSoon && !isDue && <span className="text-xs font-medium text-amber-500">Due in {days}d</span>}
                      </div>
                    </div>

                    <span className="text-sm font-semibold text-slate-700 shrink-0">
                      {formatCurrency(item.amount, sym)}
                    </span>

                    {/* Actions */}
                    <div className="hidden group-hover:flex items-center gap-1 shrink-0">
                      {item.status === 'active' && (
                        <button
                          onClick={() => { setLogItem(item); setTxModalOpen(true); }}
                          title="Log as transaction"
                          className="p-1.5 rounded-lg hover:bg-emerald-100 text-slate-400 hover:text-emerald-600 transition-colors"
                        >
                          <CheckCircle size={14} />
                        </button>
                      )}
                      <button
                        onClick={() => { setEditItem(item); setModalOpen(true); }}
                        className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-slate-600 transition-colors"
                      >
                        <Pencil size={13} />
                      </button>
                      {item.status === 'active' && (
                        <button onClick={() => updateStatus(item.id, 'paused')} title="Pause" className="p-1.5 rounded-lg hover:bg-amber-100 text-slate-400 hover:text-amber-600 transition-colors">
                          <Pause size={13} />
                        </button>
                      )}
                      {item.status === 'paused' && (
                        <button onClick={() => updateStatus(item.id, 'active')} title="Resume" className="p-1.5 rounded-lg hover:bg-emerald-100 text-slate-400 hover:text-emerald-600 transition-colors">
                          <Play size={13} />
                        </button>
                      )}
                      {item.status !== 'stopped' && (
                        <button onClick={() => updateStatus(item.id, 'stopped')} title="Stop" className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-slate-600 transition-colors">
                          <Square size={13} />
                        </button>
                      )}
                      <button onClick={() => deleteItem(item.id)} className="p-1.5 rounded-lg hover:bg-rose-100 text-slate-400 hover:text-rose-600 transition-colors">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <RecurringModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={load}
        recurring={editItem}
        categories={categories}
        currencySymbol={sym}
      />

      {logItem && (
        <TransactionModal
          open={txModalOpen}
          onClose={() => setTxModalOpen(false)}
          onSaved={async () => {
            await advanceDueDate(logItem!);
            load();
          }}
          transaction={{
            id: '',
            user_id: '',
            type: 'expense',
            amount: logItem.amount,
            category_id: logItem.category_id,
            merchant: logItem.name,
            notes: `Recurring: ${logItem.name}`,
            date: new Date().toISOString().split('T')[0],
            source: 'recurring',
            is_duplicate_of: null,
            created_at: '',
            category: logItem.category,
          }}
          categories={categories}
          currencySymbol={sym}
        />
      )}
    </Layout>
  );
}
