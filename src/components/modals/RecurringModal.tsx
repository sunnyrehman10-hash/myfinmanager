import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { RecurringExpense, Category } from '../../lib/types';
import { Modal } from '../ui/Modal';
import { ChevronDown } from 'lucide-react';

interface RecurringModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  recurring?: RecurringExpense;
  categories: Category[];
  currencySymbol: string;
}

const emptyForm = {
  name: '',
  amount: '',
  category_id: '',
  frequency: 'monthly' as 'monthly' | 'yearly',
  next_due_date: new Date().toISOString().split('T')[0],
};

export function RecurringModal({ open, onClose, onSaved, recurring, categories, currencySymbol }: RecurringModalProps) {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const expenseCategories = categories.filter(c => c.type === 'expense');

  useEffect(() => {
    if (!open) return;
    if (recurring) {
      setForm({
        name: recurring.name,
        amount: String(recurring.amount),
        category_id: recurring.category_id ?? '',
        frequency: recurring.frequency,
        next_due_date: recurring.next_due_date,
      });
    } else {
      setForm(emptyForm);
    }
    setError('');
  }, [open, recurring]);

  async function handleSubmit() {
    setError('');
    if (!form.name.trim()) { setError('Name is required.'); return; }
    if (!form.amount || parseFloat(form.amount) <= 0) { setError('Amount must be positive.'); return; }
    if (!form.next_due_date) { setError('Next due date is required.'); return; }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        amount: parseFloat(form.amount),
        category_id: form.category_id || null,
        frequency: form.frequency,
        next_due_date: form.next_due_date,
      };

      if (recurring) {
        const { error: e } = await supabase.from('recurring_expenses').update(payload).eq('id', recurring.id);
        if (e) throw e;
      } else {
        const { error: e } = await supabase.from('recurring_expenses').insert({ ...payload, status: 'active' });
        if (e) throw e;
      }
      onSaved();
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={recurring ? 'Edit Recurring' : 'Add Recurring Expense'}>
      <div className="p-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Name</label>
          <input
            type="text"
            value={form.name}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            placeholder="e.g. Netflix, Rent, SIP — HDFC Nifty"
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Amount ({currencySymbol})</label>
          <input
            type="number" min="0" step="any"
            value={form.amount}
            onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
            placeholder="5000"
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Category</label>
          <div className="relative">
            <select
              value={form.category_id}
              onChange={e => setForm(f => ({ ...f, category_id: e.target.value }))}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent appearance-none bg-white pr-8"
            >
              <option value="">Select category</option>
              {expenseCategories.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Frequency</label>
          <div className="flex rounded-xl overflow-hidden border border-slate-200 p-1 gap-1">
            {(['monthly', 'yearly'] as const).map(f => (
              <button
                key={f}
                onClick={() => setForm(v => ({ ...v, frequency: f }))}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
                  form.frequency === f ? 'bg-teal-600 text-white' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {f === 'monthly' ? 'Monthly' : 'Yearly'}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Next Due Date</label>
          <input
            type="date"
            value={form.next_due_date}
            onChange={e => setForm(f => ({ ...f, next_due_date: e.target.value }))}
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
          />
        </div>

        {error && <p className="text-xs text-rose-500">{error}</p>}

        <div className="flex gap-3 pt-1">
          <button onClick={onClose} className="flex-1 py-2.5 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving}
            className="flex-1 py-2.5 text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 rounded-xl transition-colors disabled:opacity-50"
          >
            {saving ? 'Saving...' : recurring ? 'Save Changes' : 'Add Recurring'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
