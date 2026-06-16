import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Budget, Category } from '../../lib/types';
import { Modal } from '../ui/Modal';
import { ChevronDown } from 'lucide-react';

interface BudgetModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  budget?: Budget;
  categories: Category[];
  currencySymbol: string;
}

export function BudgetModal({ open, onClose, onSaved, budget, categories, currencySymbol }: BudgetModalProps) {
  const [categoryId, setCategoryId] = useState('');
  const [limit, setLimit] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const expenseCategories = categories.filter(c => c.type === 'expense');

  useEffect(() => {
    if (!open) return;
    if (budget) {
      setCategoryId(budget.category_id ?? '');
      setLimit(String(budget.monthly_limit));
    } else {
      setCategoryId('');
      setLimit('');
    }
    setError('');
  }, [open, budget]);

  async function handleSubmit() {
    setError('');
    if (!limit || parseFloat(limit) <= 0) { setError('Limit must be positive.'); return; }

    setSaving(true);
    try {
      const payload = {
        category_id: categoryId || null,
        monthly_limit: parseFloat(limit),
        month: 'all',
      };

      if (budget) {
        const { error: e } = await supabase.from('budgets').update(payload).eq('id', budget.id);
        if (e) throw e;
      } else {
        const { error: e } = await supabase.from('budgets').insert(payload);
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
    <Modal open={open} onClose={onClose} title={budget ? 'Edit Budget' : 'Set Budget'}>
      <div className="p-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Budget Type</label>
          <div className="relative">
            <select
              value={categoryId}
              onChange={e => setCategoryId(e.target.value)}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent appearance-none bg-white pr-8"
            >
              <option value="">Overall monthly budget</option>
              {expenseCategories.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {categoryId ? 'Limit applies to this category each month.' : 'Limit applies to all expenses each month.'}
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Monthly Limit ({currencySymbol})</label>
          <input
            type="number"
            min="0"
            step="any"
            value={limit}
            onChange={e => setLimit(e.target.value)}
            placeholder="50000"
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
            {saving ? 'Saving...' : budget ? 'Save Changes' : 'Set Budget'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
