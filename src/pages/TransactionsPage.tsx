import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Layout } from '../components/Layout';
import { TransactionModal } from '../components/modals/TransactionModal';
import { Transaction, Category, formatCurrency } from '../lib/types';
import { Plus, Search, Filter, Pencil, Trash2, ChevronDown, X } from 'lucide-react';

type FilterType = 'all' | 'income' | 'expense';

function groupByDate(txs: Transaction[]): Record<string, Transaction[]> {
  return txs.reduce((acc, tx) => {
    const key = tx.date;
    acc[key] = acc[key] ? [...acc[key], tx] : [tx];
    return acc;
  }, {} as Record<string, Transaction[]>);
}

export function TransactionsPage() {
  const { profile } = useAuth();
  const sym = profile?.currency_symbol ?? '₹';
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<FilterType>('all');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterMonth, setFilterMonth] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editTx, setEditTx] = useState<Transaction | undefined>();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const PER_PAGE = 50;

  const load = useCallback(async () => {
    setLoading(true);
    const [txRes, catRes] = await Promise.all([
      supabase
        .from('transactions')
        .select('*, category:categories(*)')
        .order('date', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase.from('categories').select('*').order('name'),
    ]);
    setTransactions(txRes.data ?? []);
    setCategories(catRes.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = transactions.filter(tx => {
    if (filterType !== 'all' && tx.type !== filterType) return false;
    if (filterCategory && tx.category_id !== filterCategory) return false;
    if (filterMonth && !tx.date.startsWith(filterMonth)) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        tx.merchant?.toLowerCase().includes(q) ||
        tx.notes?.toLowerCase().includes(q) ||
        tx.category?.name.toLowerCase().includes(q) ||
        String(tx.amount).includes(q)
      );
    }
    return true;
  });

  const paged = filtered.slice(0, (page + 1) * PER_PAGE);
  const grouped = groupByDate(paged);
  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a));

  const totalIncome = filtered.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpense = filtered.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  async function handleDelete(id: string) {
    if (!confirm('Delete this transaction?')) return;
    setDeleting(id);
    await supabase.from('transactions').delete().eq('id', id);
    setTransactions(prev => prev.filter(t => t.id !== id));
    setDeleting(null);
  }

  const months: string[] = [];
  const seen = new Set<string>();
  transactions.forEach(t => {
    const m = t.date.substring(0, 7);
    if (!seen.has(m)) { seen.add(m); months.push(m); }
  });

  function clearFilters() {
    setFilterType('all');
    setFilterCategory('');
    setFilterMonth('');
    setSearch('');
  }

  const hasFilters = filterType !== 'all' || filterCategory || filterMonth || search;

  return (
    <Layout>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-800">Transactions</h1>
            <p className="text-sm text-slate-500 mt-0.5">{filtered.length} entries</p>
          </div>
          <button
            onClick={() => { setEditTx(undefined); setModalOpen(true); }}
            className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors shadow-sm"
          >
            <Plus size={16} /> Add
          </button>
        </div>

        {/* Summary strip */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Income', value: formatCurrency(totalIncome, sym), color: 'text-emerald-600' },
            { label: 'Expenses', value: formatCurrency(totalExpense, sym), color: 'text-rose-600' },
            { label: 'Net', value: formatCurrency(totalIncome - totalExpense, sym), color: totalIncome >= totalExpense ? 'text-teal-600' : 'text-rose-600' },
          ].map(s => (
            <div key={s.label} className="bg-white rounded-xl p-4 shadow-sm border border-slate-100 text-center">
              <p className="text-xs text-slate-400 mb-1">{s.label}</p>
              <p className={`text-sm font-bold ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>

        {/* Search + Filters */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 space-y-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search transactions..."
                className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              />
            </div>
            <button
              onClick={() => setShowFilters(v => !v)}
              className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-sm font-medium border transition-colors ${showFilters ? 'bg-teal-50 border-teal-200 text-teal-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
            >
              <Filter size={14} /> Filters
            </button>
            {hasFilters && (
              <button onClick={clearFilters} className="p-2.5 rounded-xl border border-slate-200 text-slate-400 hover:text-slate-600 hover:bg-slate-50">
                <X size={15} />
              </button>
            )}
          </div>

          {showFilters && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="relative">
                <select
                  value={filterType}
                  onChange={e => setFilterType(e.target.value as FilterType)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm appearance-none bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  <option value="all">All types</option>
                  <option value="income">Income only</option>
                  <option value="expense">Expenses only</option>
                </select>
                <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
              <div className="relative">
                <select
                  value={filterCategory}
                  onChange={e => setFilterCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm appearance-none bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  <option value="">All categories</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
              <div className="relative">
                <select
                  value={filterMonth}
                  onChange={e => setFilterMonth(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm appearance-none bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  <option value="">All months</option>
                  {months.map(m => (
                    <option key={m} value={m}>{new Date(m + '-01').toLocaleString('en-US', { month: 'long', year: 'numeric' })}</option>
                  ))}
                </select>
                <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>
          )}
        </div>

        {/* Transaction list */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          {loading ? (
            <div className="divide-y divide-slate-50">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="px-6 py-4 flex items-center gap-3 animate-pulse">
                  <div className="w-10 h-10 bg-slate-100 rounded-xl" />
                  <div className="flex-1"><div className="h-3.5 bg-slate-100 rounded w-36 mb-2" /><div className="h-2.5 bg-slate-50 rounded w-24" /></div>
                  <div className="h-4 bg-slate-100 rounded w-20" />
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-slate-400 text-sm">No transactions found.</p>
              {hasFilters && <button onClick={clearFilters} className="mt-2 text-teal-600 text-sm hover:underline">Clear filters</button>}
            </div>
          ) : (
            <>
              {sortedDates.map(date => (
                <div key={date}>
                  <div className="px-6 py-2 bg-slate-50 border-y border-slate-100">
                    <span className="text-xs font-semibold text-slate-500">
                      {new Date(date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' })}
                    </span>
                  </div>
                  {grouped[date].map(tx => (
                    <div key={tx.id} className="px-6 py-3.5 flex items-center gap-3 hover:bg-slate-50 group transition-colors">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white text-sm font-bold"
                        style={{ backgroundColor: tx.category?.color ?? '#94a3b8' }}
                      >
                        {(tx.merchant ?? tx.category?.name ?? '?').charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-700 truncate">{tx.merchant ?? 'No description'}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {tx.category && (
                            <span className="text-xs rounded-full px-2 py-0.5 font-medium" style={{ color: tx.category.color, backgroundColor: `${tx.category.color}18` }}>
                              {tx.category.name}
                            </span>
                          )}
                          {tx.notes && <span className="text-xs text-slate-400 truncate">{tx.notes}</span>}
                          {tx.source !== 'manual' && (
                            <span className="text-xs text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">{tx.source}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className={`text-sm font-semibold ${tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount, sym)}
                        </span>
                        <div className="hidden group-hover:flex items-center gap-1">
                          <button
                            onClick={() => { setEditTx(tx); setModalOpen(true); }}
                            className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-slate-600 transition-colors"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            onClick={() => handleDelete(tx.id)}
                            disabled={deleting === tx.id}
                            className="p-1.5 rounded-lg hover:bg-rose-100 text-slate-400 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
              {filtered.length > paged.length && (
                <div className="px-6 py-4 border-t border-slate-100 text-center">
                  <button
                    onClick={() => setPage(p => p + 1)}
                    className="text-sm text-teal-600 hover:text-teal-700 font-medium"
                  >
                    Load more ({filtered.length - paged.length} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <TransactionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={load}
        transaction={editTx}
        categories={categories}
        currencySymbol={sym}
      />
    </Layout>
  );
}
