import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Transaction, Category, MerchantAlias, formatCurrency } from '../../lib/types';
import { Modal } from '../ui/Modal';
import { AlertTriangle, ChevronDown } from 'lucide-react';

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  transaction?: Transaction;
  categories: Category[];
  currencySymbol: string;
}

const emptyForm = {
  type: 'expense' as 'income' | 'expense',
  amount: '',
  date: new Date().toISOString().split('T')[0],
  category_id: '',
  merchant: '',
  notes: '',
};

export function TransactionModal({ open, onClose, onSaved, transaction, categories, currencySymbol }: TransactionModalProps) {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [duplicates, setDuplicates] = useState<Transaction[]>([]);
  const [showDupWarning, setShowDupWarning] = useState(false);
  const [aliases, setAliases] = useState<MerchantAlias[]>([]);
  const [saveAlias, setSaveAlias] = useState(false);
  const [originalCategoryId, setOriginalCategoryId] = useState('');

  useEffect(() => {
    if (!open) return;
    if (transaction) {
      setForm({
        type: transaction.type,
        amount: String(transaction.amount),
        date: transaction.date,
        category_id: transaction.category_id ?? '',
        merchant: transaction.merchant ?? '',
        notes: transaction.notes ?? '',
      });
      setOriginalCategoryId(transaction.category_id ?? '');
    } else {
      setForm(emptyForm);
      setOriginalCategoryId('');
    }
    setError('');
    setDuplicates([]);
    setShowDupWarning(false);
    setSaveAlias(false);
    loadAliases();
  }, [open, transaction]);

  async function loadAliases() {
    const { data } = await supabase.from('merchant_aliases').select('*');
    setAliases(data ?? []);
  }

  function handleMerchantChange(value: string) {
    setForm(f => ({ ...f, merchant: value }));
    const alias = aliases.find(a => a.raw_name.toLowerCase() === value.toLowerCase());
    if (alias && !transaction) {
      setForm(f => ({ ...f, merchant: value, category_id: alias.category_id ?? f.category_id }));
    }
  }

  const filteredCategories = categories.filter(c => c.type === form.type);

  async function checkDuplicates(): Promise<Transaction[]> {
    if (!form.amount || !form.merchant) return [];
    const amount = parseFloat(form.amount);
    const date = new Date(form.date);
    const from = new Date(date); from.setDate(from.getDate() - 3);
    const to = new Date(date); to.setDate(to.getDate() + 3);

    const { data } = await supabase
      .from('transactions')
      .select('*')
      .eq('type', form.type)
      .gte('date', from.toISOString().split('T')[0])
      .lte('date', to.toISOString().split('T')[0])
      .neq('id', transaction?.id ?? '00000000-0000-0000-0000-000000000000');

    return (data ?? []).filter(
      t => Math.abs(t.amount - amount) / amount < 0.05 &&
        t.merchant?.toLowerCase() === form.merchant.toLowerCase()
    );
  }

  async function handleSubmit(force = false) {
    setError('');
    if (!form.amount || parseFloat(form.amount) <= 0) {
      setError('Please enter a valid amount.');
      return;
    }
    if (!form.date) {
      setError('Please select a date.');
      return;
    }

    if (!force && !transaction) {
      const dups = await checkDuplicates();
      if (dups.length > 0) {
        setDuplicates(dups);
        setShowDupWarning(true);
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        type: form.type,
        amount: parseFloat(form.amount),
        date: form.date,
        category_id: form.category_id || null,
        merchant: form.merchant || null,
        notes: form.notes || null,
      };

      if (transaction) {
        const { error: e } = await supabase.from('transactions').update(payload).eq('id', transaction.id);
        if (e) throw e;
      } else {
        const { error: e } = await supabase.from('transactions').insert(payload);
        if (e) throw e;
      }

      if (saveAlias && form.merchant && form.category_id) {
        await supabase
          .from('merchant_aliases')
          .upsert({ raw_name: form.merchant, normalized_name: form.merchant, category_id: form.category_id }, { onConflict: 'user_id,raw_name' });
      }

      onSaved();
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save.');
    } finally {
      setSaving(false);
    }
  }

  const categoryChanged = transaction && form.category_id && form.category_id !== originalCategoryId;

  return (
    <Modal open={open} onClose={onClose} title={transaction ? 'Edit Transaction' : 'Add Transaction'}>
      <div className="p-6 space-y-4">
        {/* Type toggle */}
        <div className="flex rounded-xl overflow-hidden border border-slate-200 p-1 gap-1">
          {(['expense', 'income'] as const).map(t => (
            <button
              key={t}
              onClick={() => setForm(f => ({ ...f, type: t, category_id: '' }))}
              className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
                form.type === t
                  ? t === 'expense' ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-white'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {t === 'expense' ? '− Expense' : '+ Income'}
            </button>
          ))}
        </div>

        {/* Amount */}
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Amount</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-medium">{currencySymbol}</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.amount}
              onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
              placeholder="0.00"
              className="w-full pl-8 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>
        </div>

        {/* Date */}
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Date</label>
          <input
            type="date"
            value={form.date}
            onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
          />
        </div>

        {/* Category */}
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Category</label>
          <div className="relative">
            <select
              value={form.category_id}
              onChange={e => setForm(f => ({ ...f, category_id: e.target.value }))}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent appearance-none bg-white pr-8"
            >
              <option value="">Select category</option>
              {filteredCategories.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>
        </div>

        {/* Merchant */}
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Merchant / Description</label>
          <input
            type="text"
            value={form.merchant}
            onChange={e => handleMerchantChange(e.target.value)}
            placeholder="e.g. Zomato, Amazon, Salary"
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
          />
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Notes (optional)</label>
          <textarea
            value={form.notes}
            onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
            rows={2}
            placeholder="Add a note..."
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent resize-none"
          />
        </div>

        {/* Remember alias */}
        {(categoryChanged || (!transaction && form.merchant && form.category_id)) && (
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={saveAlias}
              onChange={e => setSaveAlias(e.target.checked)}
              className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
            />
            <span className="text-xs text-slate-500">Remember category for "{form.merchant}"</span>
          </label>
        )}

        {/* Duplicate warning */}
        {showDupWarning && duplicates.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <div className="flex items-start gap-2">
              <AlertTriangle size={16} className="text-amber-500 mt-0.5 shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-medium text-amber-800">Possible duplicate detected</p>
                <p className="text-xs text-amber-600 mt-1">
                  {duplicates.length} similar transaction{duplicates.length > 1 ? 's' : ''} found:
                </p>
                {duplicates.map(d => (
                  <div key={d.id} className="mt-1.5 text-xs text-amber-700 bg-amber-100 rounded-lg px-3 py-2">
                    {formatCurrency(d.amount, currencySymbol)} · {d.merchant} · {d.date}
                  </div>
                ))}
                <div className="flex gap-2 mt-3">
                  <button
                    onClick={() => { setShowDupWarning(false); setDuplicates([]); handleSubmit(true); }}
                    className="text-xs bg-amber-600 text-white px-3 py-1.5 rounded-lg hover:bg-amber-700"
                  >
                    Save anyway
                  </button>
                  <button
                    onClick={() => { setShowDupWarning(false); setDuplicates([]); }}
                    className="text-xs bg-white text-amber-700 px-3 py-1.5 rounded-lg border border-amber-300 hover:bg-amber-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {error && <p className="text-xs text-rose-500">{error}</p>}

        <div className="flex gap-3 pt-1">
          <button onClick={onClose} className="flex-1 py-2.5 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors">
            Cancel
          </button>
          <button
            onClick={() => handleSubmit(false)}
            disabled={saving}
            className={`flex-1 py-2.5 text-sm font-medium text-white rounded-xl transition-colors ${
              form.type === 'expense' ? 'bg-rose-500 hover:bg-rose-600' : 'bg-emerald-500 hover:bg-emerald-600'
            } disabled:opacity-50`}
          >
            {saving ? 'Saving...' : transaction ? 'Save Changes' : 'Add Transaction'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
