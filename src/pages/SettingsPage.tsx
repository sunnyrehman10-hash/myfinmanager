import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Layout } from '../components/Layout';
import { Category, formatCurrency } from '../lib/types';
import { CURRENCIES } from '../lib/defaultCategories';
import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES } from '../lib/defaultCategories';
import { Modal } from '../components/ui/Modal';
import { Pencil, Trash2, Plus, ChevronDown, Mail, Download } from 'lucide-react';

function parseEmailText(text: string): { amount: number | null; merchant: string | null; date: string | null } {
  // Common Indian bank SMS/email patterns
  const amountPatterns = [
    /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i,
    /([\d,]+(?:\.\d{1,2})?)\s*(?:rs\.?|inr|₹)/i,
    /debited.*?(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i,
    /amount.*?(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i,
  ];
  const merchantPatterns = [
    /(?:at|to|merchant|towards|for)\s+([A-Za-z0-9\s\-\.&]{2,30}?)(?:\s+on|\s+via|\s+ref|\.|,|$)/i,
    /trf\s+(?:to\s+)?([A-Za-z0-9\s\-\.&]{2,30}?)(?:\s|\.)/i,
  ];
  const datePatterns = [
    /(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/,
    /(\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\s+\d{2,4})/i,
  ];

  let amount: number | null = null;
  for (const p of amountPatterns) {
    const m = text.match(p);
    if (m) { amount = parseFloat(m[1].replace(/,/g, '')); break; }
  }

  let merchant: string | null = null;
  for (const p of merchantPatterns) {
    const m = text.match(p);
    if (m) { merchant = m[1].trim(); break; }
  }

  let date: string | null = null;
  for (const p of datePatterns) {
    const m = text.match(p);
    if (m) {
      try {
        const d = new Date(m[1].replace(/[\/\.]/g, '-'));
        if (!isNaN(d.getTime())) {
          date = d.toISOString().split('T')[0];
        }
      } catch {}
      if (date) break;
    }
  }

  return { amount, merchant, date };
}

export function SettingsPage() {
  const { profile, refreshProfile } = useAuth();
  const sym = profile?.currency_symbol ?? '₹';
  const [categories, setCategories] = useState<Category[]>([]);
  const [currency, setCurrency] = useState(profile?.currency ?? 'INR');
  const [currencySymbol, setCurrencySymbol] = useState(profile?.currency_symbol ?? '₹');
  const [savingCurrency, setSavingCurrency] = useState(false);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editCat, setEditCat] = useState<Category | undefined>();
  const [emailText, setEmailText] = useState('');
  const [parsedTx, setParsedTx] = useState<{ amount: number | null; merchant: string | null; date: string | null } | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from('categories').select('*').order('type').order('name');
    setCategories(data ?? []);
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (profile) { setCurrency(profile.currency); setCurrencySymbol(profile.currency_symbol); }
  }, [profile]);

  async function saveCurrency() {
    setSavingCurrency(true);
    const c = CURRENCIES.find(c => c.code === currency);
    if (c) {
      await supabase.from('profiles').update({ currency: c.code, currency_symbol: c.symbol }).eq('id', profile!.id);
      await refreshProfile();
    }
    setSavingCurrency(false);
  }

  async function deleteCategory(id: string) {
    if (!confirm('Delete this category? Transactions in this category will become uncategorized.')) return;
    await supabase.from('categories').delete().eq('id', id);
    setCategories(prev => prev.filter(c => c.id !== id));
  }

  async function addDefaultCategories() {
    if (!confirm('This will add all default categories that are missing. Continue?')) return;
    const existing = new Set(categories.map(c => c.name.toLowerCase()));
    const missing = [
      ...DEFAULT_EXPENSE_CATEGORIES,
      ...DEFAULT_INCOME_CATEGORIES,
    ].filter(c => !existing.has(c.name.toLowerCase()));
    if (missing.length === 0) { alert('All default categories already exist.'); return; }
    await supabase.from('categories').insert(missing);
    load();
  }

  function parseEmail() {
    if (!emailText.trim()) return;
    setParsedTx(parseEmailText(emailText));
  }

  const expenseCats = categories.filter(c => c.type === 'expense');
  const incomeCats = categories.filter(c => c.type === 'income');

  async function exportData() {
    const [txRes, invRes] = await Promise.all([
      supabase.from('transactions').select('*, category:categories(name)').order('date', { ascending: false }),
      supabase.from('investments').select('*'),
    ]);
    const txCsv = [
      'Date,Type,Amount,Category,Merchant,Notes',
      ...(txRes.data ?? []).map(t => `${t.date},${t.type},${t.amount},${t.category?.name ?? ''},${t.merchant ?? ''},${t.notes ?? ''}`),
    ].join('\n');
    const blob = new Blob([txCsv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'welfolio-transactions.csv'; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Layout>
      <div className="space-y-8 max-w-2xl">
        <h1 className="text-xl font-bold text-slate-800">Settings</h1>

        {/* Currency */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <h2 className="text-sm font-semibold text-slate-800 mb-4">Currency</h2>
          <div className="flex gap-3 items-end">
            <div className="flex-1 relative">
              <select
                value={currency}
                onChange={e => {
                  setCurrency(e.target.value);
                  const c = CURRENCIES.find(c => c.code === e.target.value);
                  if (c) setCurrencySymbol(c.symbol);
                }}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm appearance-none bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 pr-8"
              >
                {CURRENCIES.map(c => (
                  <option key={c.code} value={c.code}>{c.symbol} {c.name} ({c.code})</option>
                ))}
              </select>
              <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
            <button
              onClick={saveCurrency}
              disabled={savingCurrency}
              className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50 shrink-0"
            >
              {savingCurrency ? 'Saving...' : 'Save'}
            </button>
          </div>
          <p className="text-xs text-slate-400 mt-2">Current: {currencySymbol} · {formatCurrency(1234, currencySymbol)} example</p>
        </div>

        {/* Email Auto-Sync */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <div className="flex items-center gap-2 mb-1">
            <Mail size={16} className="text-teal-500" />
            <h2 className="text-sm font-semibold text-slate-800">Email Auto-Sync</h2>
          </div>
          <p className="text-xs text-slate-500 mb-4">
            Paste the text content of a bank transaction alert email or SMS. WelFolio will extract the transaction details for you to review.
          </p>
          <textarea
            value={emailText}
            onChange={e => { setEmailText(e.target.value); setParsedTx(null); }}
            rows={4}
            placeholder={`Paste bank alert here, e.g.:\nDear Customer, Rs.5,000.00 has been debited from your A/c No. XX1234 on 15-Jun-2025 to Zomato India Pvt Ltd. Avl Bal: Rs.12,450.00`}
            className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none font-mono"
          />
          <button
            onClick={parseEmail}
            disabled={!emailText.trim()}
            className="mt-3 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50"
          >
            Parse Email
          </button>

          {parsedTx && (
            <div className="mt-4 bg-slate-50 rounded-xl p-4">
              <p className="text-xs font-semibold text-slate-600 mb-3 uppercase tracking-wide">Extracted Details</p>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <p className="text-slate-400 mb-0.5">Amount</p>
                  <p className={`font-semibold ${parsedTx.amount ? 'text-slate-800' : 'text-slate-400'}`}>
                    {parsedTx.amount ? formatCurrency(parsedTx.amount, sym) : 'Not found'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400 mb-0.5">Merchant</p>
                  <p className={`font-semibold truncate ${parsedTx.merchant ? 'text-slate-800' : 'text-slate-400'}`}>
                    {parsedTx.merchant ?? 'Not found'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400 mb-0.5">Date</p>
                  <p className={`font-semibold ${parsedTx.date ? 'text-slate-800' : 'text-slate-400'}`}>
                    {parsedTx.date ?? 'Not found'}
                  </p>
                </div>
              </div>
              {parsedTx.amount && (
                <p className="text-xs text-teal-600 mt-3">
                  Go to <a href="#/transactions" className="font-medium underline">Transactions</a> to manually add this as a new entry using the extracted details.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Categories */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-800">Expense Categories</h2>
            <div className="flex gap-2">
              <button
                onClick={addDefaultCategories}
                className="text-xs text-slate-500 hover:text-slate-700 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors"
              >
                Reset defaults
              </button>
              <button
                onClick={() => { setEditCat(undefined); setCatModalOpen(true); }}
                className="flex items-center gap-1.5 text-xs text-teal-600 hover:text-teal-700 bg-teal-50 hover:bg-teal-100 px-3 py-1.5 rounded-lg transition-colors"
              >
                <Plus size={13} /> Add
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {expenseCats.map(c => (
              <div key={c.id} className="group flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-100 hover:border-slate-200 bg-slate-50 hover:bg-white transition-colors">
                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                <span className="text-xs font-medium text-slate-700">{c.name}</span>
                <div className="hidden group-hover:flex gap-0.5 ml-1">
                  <button onClick={() => { setEditCat(c); setCatModalOpen(true); }} className="text-slate-300 hover:text-slate-500"><Pencil size={11} /></button>
                  <button onClick={() => deleteCategory(c.id)} className="text-slate-300 hover:text-rose-500"><Trash2 size={11} /></button>
                </div>
              </div>
            ))}
          </div>

          <h2 className="text-sm font-semibold text-slate-800 mt-6 mb-3">Income Categories</h2>
          <div className="flex flex-wrap gap-2">
            {incomeCats.map(c => (
              <div key={c.id} className="group flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-100 hover:border-slate-200 bg-slate-50 hover:bg-white transition-colors">
                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                <span className="text-xs font-medium text-slate-700">{c.name}</span>
                <div className="hidden group-hover:flex gap-0.5 ml-1">
                  <button onClick={() => { setEditCat(c); setCatModalOpen(true); }} className="text-slate-300 hover:text-slate-500"><Pencil size={11} /></button>
                  <button onClick={() => deleteCategory(c.id)} className="text-slate-300 hover:text-rose-500"><Trash2 size={11} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Data export */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <h2 className="text-sm font-semibold text-slate-800 mb-2">Export Data</h2>
          <p className="text-xs text-slate-500 mb-4">Download your transactions as a CSV file.</p>
          <button
            onClick={exportData}
            className="flex items-center gap-2 px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-xl transition-colors"
          >
            <Download size={15} />
            Export Transactions (CSV)
          </button>
        </div>
      </div>

      <CategoryModal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        onSaved={load}
        category={editCat}
      />
    </Layout>
  );
}

function CategoryModal({ open, onClose, onSaved, category }: {
  open: boolean; onClose: () => void; onSaved: () => void; category?: Category;
}) {
  const [name, setName] = useState('');
  const [color, setColor] = useState('#6b7280');
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const PRESET_COLORS = [
    '#f97316', '#f59e0b', '#84cc16', '#10b981', '#0d9488',
    '#3b82f6', '#6366f1', '#8b5cf6', '#ec4899', '#f43f5e',
    '#94a3b8', '#64748b', '#0ea5e9', '#dc2626', '#059669',
  ];

  useEffect(() => {
    if (!open) return;
    if (category) { setName(category.name); setColor(category.color); setType(category.type); }
    else { setName(''); setColor('#6b7280'); setType('expense'); }
    setError('');
  }, [open, category]);

  async function handleSubmit() {
    if (!name.trim()) { setError('Name is required.'); return; }
    setSaving(true);
    try {
      const payload = { name: name.trim(), color, type };
      if (category) {
        const { error: e } = await supabase.from('categories').update(payload).eq('id', category.id);
        if (e) throw e;
      } else {
        const { error: e } = await supabase.from('categories').insert(payload);
        if (e) throw e;
      }
      onSaved(); onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={category ? 'Edit Category' : 'Add Category'}>
      <div className="p-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Name</label>
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Category name"
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-2">Type</label>
          <div className="flex rounded-xl overflow-hidden border border-slate-200 p-1 gap-1">
            {(['expense', 'income'] as const).map(t => (
              <button key={t} onClick={() => setType(t)}
                className={`flex-1 py-2 text-sm font-medium rounded-lg capitalize transition-all ${type === t ? 'bg-teal-600 text-white' : 'text-slate-500 hover:text-slate-700'}`}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-2">Color</label>
          <div className="flex flex-wrap gap-2">
            {PRESET_COLORS.map(c => (
              <button key={c} onClick={() => setColor(c)}
                className={`w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 ${color === c ? 'border-slate-600 scale-110' : 'border-transparent'}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>
        {error && <p className="text-xs text-rose-500">{error}</p>}
        <div className="flex gap-3 pt-1">
          <button onClick={onClose} className="flex-1 py-2.5 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl">Cancel</button>
          <button onClick={handleSubmit} disabled={saving} className="flex-1 py-2.5 text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 rounded-xl disabled:opacity-50">
            {saving ? 'Saving...' : category ? 'Save' : 'Add'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
