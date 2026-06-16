import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Loan } from '../../lib/types';
import { Modal } from '../ui/Modal';

interface LoanModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  loan?: Loan;
  currencySymbol: string;
}

const emptyForm = {
  name: '',
  principal: '',
  emi_amount: '',
  outstanding_balance: '',
  interest_rate: '',
  start_date: '',
  tenure_months: '',
};

export function LoanModal({ open, onClose, onSaved, loan, currencySymbol }: LoanModalProps) {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (loan) {
      setForm({
        name: loan.name,
        principal: String(loan.principal),
        emi_amount: String(loan.emi_amount),
        outstanding_balance: String(loan.outstanding_balance),
        interest_rate: loan.interest_rate != null ? String(loan.interest_rate) : '',
        start_date: loan.start_date ?? '',
        tenure_months: loan.tenure_months != null ? String(loan.tenure_months) : '',
      });
    } else {
      setForm(emptyForm);
    }
    setError('');
  }, [open, loan]);

  async function handleSubmit() {
    setError('');
    if (!form.name.trim()) { setError('Name is required.'); return; }
    if (!form.principal || parseFloat(form.principal) <= 0) { setError('Principal must be positive.'); return; }
    if (!form.emi_amount || parseFloat(form.emi_amount) <= 0) { setError('EMI amount must be positive.'); return; }
    if (form.outstanding_balance === '' || parseFloat(form.outstanding_balance) < 0) { setError('Outstanding balance cannot be negative.'); return; }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        principal: parseFloat(form.principal),
        emi_amount: parseFloat(form.emi_amount),
        outstanding_balance: parseFloat(form.outstanding_balance),
        interest_rate: form.interest_rate ? parseFloat(form.interest_rate) : null,
        start_date: form.start_date || null,
        tenure_months: form.tenure_months ? parseInt(form.tenure_months) : null,
      };

      if (loan) {
        const { error: e } = await supabase.from('loans').update(payload).eq('id', loan.id);
        if (e) throw e;
      } else {
        const { error: e } = await supabase.from('loans').insert(payload);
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

  const repaymentPct = form.principal && form.outstanding_balance
    ? Math.max(0, Math.min(100, ((parseFloat(form.principal) - parseFloat(form.outstanding_balance)) / parseFloat(form.principal)) * 100))
    : null;

  return (
    <Modal open={open} onClose={onClose} title={loan ? 'Edit Loan' : 'Add Loan'}>
      <div className="p-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Loan Name</label>
          <input
            type="text"
            value={form.name}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            placeholder="e.g. Home Loan, Car Loan"
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Principal ({currencySymbol})</label>
            <input
              type="number" min="0" step="any"
              value={form.principal}
              onChange={e => setForm(f => ({ ...f, principal: e.target.value }))}
              placeholder="5000000"
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Monthly EMI ({currencySymbol})</label>
            <input
              type="number" min="0" step="any"
              value={form.emi_amount}
              onChange={e => setForm(f => ({ ...f, emi_amount: e.target.value }))}
              placeholder="25000"
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Outstanding Balance ({currencySymbol})</label>
          <input
            type="number" min="0" step="any"
            value={form.outstanding_balance}
            onChange={e => setForm(f => ({ ...f, outstanding_balance: e.target.value }))}
            placeholder="4200000"
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
          />
        </div>

        {repaymentPct !== null && (
          <div className="bg-slate-50 rounded-xl px-4 py-3">
            <div className="flex justify-between text-xs text-slate-500 mb-1.5">
              <span>Repaid</span>
              <span className="font-medium text-slate-700">{repaymentPct.toFixed(1)}%</span>
            </div>
            <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
              <div className="h-full bg-teal-500 rounded-full transition-all" style={{ width: `${repaymentPct}%` }} />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Interest Rate (%)</label>
            <input
              type="number" min="0" max="100" step="0.1"
              value={form.interest_rate}
              onChange={e => setForm(f => ({ ...f, interest_rate: e.target.value }))}
              placeholder="8.5"
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Tenure (months)</label>
            <input
              type="number" min="1"
              value={form.tenure_months}
              onChange={e => setForm(f => ({ ...f, tenure_months: e.target.value }))}
              placeholder="240"
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Start Date</label>
          <input
            type="date"
            value={form.start_date}
            onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))}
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
            {saving ? 'Saving...' : loan ? 'Save Changes' : 'Add Loan'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
