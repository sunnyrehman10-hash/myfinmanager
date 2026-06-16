import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Investment, AssetClass, ASSET_CLASS_LABELS } from '../../lib/types';
import { Modal } from '../ui/Modal';
import { ChevronDown } from 'lucide-react';

interface InvestmentModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  investment?: Investment;
  currencySymbol: string;
}

const ASSET_CLASSES: AssetClass[] = ['stocks', 'mutual_funds', 'fd', 'ppf', 'epf', 'nps', 'real_estate'];

const emptyForm = {
  name: '',
  asset_class: 'stocks' as AssetClass,
  units: '',
  buy_price: '',
  current_price: '',
  purchase_date: '',
  notes: '',
};

export function InvestmentModal({ open, onClose, onSaved, investment, currencySymbol }: InvestmentModalProps) {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (investment) {
      setForm({
        name: investment.name,
        asset_class: investment.asset_class,
        units: investment.units != null ? String(investment.units) : '',
        buy_price: investment.buy_price != null ? String(investment.buy_price) : '',
        current_price: investment.current_price != null ? String(investment.current_price) : '',
        purchase_date: investment.purchase_date ?? '',
        notes: investment.notes ?? '',
      });
    } else {
      setForm(emptyForm);
    }
    setError('');
  }, [open, investment]);

  async function handleSubmit() {
    setError('');
    if (!form.name.trim()) { setError('Name is required.'); return; }

    const invested = form.units && form.buy_price
      ? parseFloat(form.units) * parseFloat(form.buy_price)
      : null;
    const current = form.units && form.current_price
      ? parseFloat(form.units) * parseFloat(form.current_price)
      : null;

    if (invested !== null && invested <= 0) { setError('Investment value must be positive.'); return; }
    if (current !== null && current < 0) { setError('Current value cannot be negative.'); return; }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        asset_class: form.asset_class,
        units: form.units ? parseFloat(form.units) : null,
        buy_price: form.buy_price ? parseFloat(form.buy_price) : null,
        current_price: form.current_price ? parseFloat(form.current_price) : null,
        purchase_date: form.purchase_date || null,
        notes: form.notes || null,
      };

      if (investment) {
        const { error: e } = await supabase.from('investments').update(payload).eq('id', investment.id);
        if (e) throw e;
      } else {
        const { error: e } = await supabase.from('investments').insert(payload);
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

  const investedValue = form.units && form.buy_price
    ? (parseFloat(form.units) * parseFloat(form.buy_price)).toLocaleString('en-IN', { maximumFractionDigits: 2 })
    : null;

  return (
    <Modal open={open} onClose={onClose} title={investment ? 'Edit Investment' : 'Add Investment'}>
      <div className="p-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Name</label>
          <input
            type="text"
            value={form.name}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            placeholder="e.g. Nifty 50 Index Fund, HDFC FD"
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Asset Class</label>
          <div className="relative">
            <select
              value={form.asset_class}
              onChange={e => setForm(f => ({ ...f, asset_class: e.target.value as AssetClass }))}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent appearance-none bg-white pr-8"
            >
              {ASSET_CLASSES.map(ac => (
                <option key={ac} value={ac}>{ASSET_CLASS_LABELS[ac]}</option>
              ))}
            </select>
            <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Units / Quantity</label>
            <input
              type="number"
              min="0"
              step="any"
              value={form.units}
              onChange={e => setForm(f => ({ ...f, units: e.target.value }))}
              placeholder="100"
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Buy Price / Unit ({currencySymbol})</label>
            <input
              type="number"
              min="0"
              step="any"
              value={form.buy_price}
              onChange={e => setForm(f => ({ ...f, buy_price: e.target.value }))}
              placeholder="500"
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Current Price / Unit ({currencySymbol})</label>
          <input
            type="number"
            min="0"
            step="any"
            value={form.current_price}
            onChange={e => setForm(f => ({ ...f, current_price: e.target.value }))}
            placeholder="650"
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
          />
        </div>

        {investedValue && (
          <div className="bg-slate-50 rounded-xl px-4 py-3 text-xs text-slate-500">
            Total invested: <span className="font-semibold text-slate-700">{currencySymbol}{investedValue}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Purchase Date</label>
          <input
            type="date"
            value={form.purchase_date}
            onChange={e => setForm(f => ({ ...f, purchase_date: e.target.value }))}
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Notes (optional)</label>
          <textarea
            value={form.notes}
            onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
            rows={2}
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent resize-none"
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
            {saving ? 'Saving...' : investment ? 'Save Changes' : 'Add Investment'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
