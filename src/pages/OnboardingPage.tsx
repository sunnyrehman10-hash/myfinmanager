import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useRoute } from '../hooks/useRoute';
import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES, CURRENCIES } from '../lib/defaultCategories';
import { Wallet, Check, ChevronRight, ChevronLeft } from 'lucide-react';

export function OnboardingPage() {
  const { user, refreshProfile } = useAuth();
  const { navigate } = useRoute();
  const [step, setStep] = useState(0);
  const [currency, setCurrency] = useState('INR');
  const [currencySymbol, setCurrencySymbol] = useState('₹');
  const [saving, setSaving] = useState(false);

  async function handleFinish() {
    if (!user) return;
    setSaving(true);
    try {
      // Insert all default categories
      const allCategories = [
        ...DEFAULT_EXPENSE_CATEGORIES,
        ...DEFAULT_INCOME_CATEGORIES,
      ].map(c => ({ ...c, user_id: user.id }));

      await supabase.from('categories').insert(allCategories);

      // Mark onboarding done
      await supabase
        .from('profiles')
        .update({ currency, currency_symbol: currencySymbol, onboarding_done: true })
        .eq('id', user.id);

      await refreshProfile();
      navigate('dashboard');
    } catch {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-teal-900 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <div className="inline-flex w-12 h-12 bg-teal-500 rounded-2xl items-center justify-center mb-4">
            <Wallet size={22} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">Welcome to WelFolio</h1>
          <p className="text-slate-400 text-sm mt-1">Let's get you set up in 2 steps</p>
        </div>

        {/* Progress */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {[0, 1].map(i => (
            <div key={i} className={`h-1.5 rounded-full transition-all ${i === step ? 'w-8 bg-teal-400' : i < step ? 'w-4 bg-teal-600' : 'w-4 bg-slate-700'}`} />
          ))}
        </div>

        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          {step === 0 && (
            <div className="p-8">
              <h2 className="text-lg font-semibold text-slate-800 mb-1">Choose your currency</h2>
              <p className="text-sm text-slate-500 mb-6">This will be used across the app. You can change it in Settings later.</p>
              <div className="grid grid-cols-1 gap-2 max-h-72 overflow-y-auto scrollbar-thin pr-1">
                {CURRENCIES.map(c => (
                  <button
                    key={c.code}
                    onClick={() => { setCurrency(c.code); setCurrencySymbol(c.symbol); }}
                    className={`flex items-center justify-between px-4 py-3 rounded-xl border-2 transition-all text-left ${
                      currency === c.code
                        ? 'border-teal-500 bg-teal-50'
                        : 'border-slate-100 hover:border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <span className="text-sm font-medium text-slate-800">{c.name}</span>
                      <span className="text-xs text-slate-400 ml-2">{c.code}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-semibold text-slate-600">{c.symbol}</span>
                      {currency === c.code && <Check size={16} className="text-teal-500" />}
                    </div>
                  </button>
                ))}
              </div>
              <button
                onClick={() => setStep(1)}
                className="mt-6 w-full flex items-center justify-center gap-2 py-3 bg-teal-600 hover:bg-teal-700 text-white font-semibold rounded-xl text-sm transition-colors"
              >
                Continue <ChevronRight size={16} />
              </button>
            </div>
          )}

          {step === 1 && (
            <div className="p-8">
              <h2 className="text-lg font-semibold text-slate-800 mb-1">Default categories ready</h2>
              <p className="text-sm text-slate-500 mb-6">
                We've prepared a comprehensive set of expense and income categories for you. You can customize them anytime in Settings.
              </p>
              <div className="bg-slate-50 rounded-xl p-4 mb-6">
                <div className="mb-3">
                  <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">Expense Categories ({DEFAULT_EXPENSE_CATEGORIES.length})</p>
                  <div className="flex flex-wrap gap-1.5">
                    {DEFAULT_EXPENSE_CATEGORIES.map(c => (
                      <span key={c.name} className="px-2.5 py-1 rounded-lg text-xs font-medium text-white" style={{ backgroundColor: c.color }}>
                        {c.name}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">Income Categories ({DEFAULT_INCOME_CATEGORIES.length})</p>
                  <div className="flex flex-wrap gap-1.5">
                    {DEFAULT_INCOME_CATEGORIES.map(c => (
                      <span key={c.name} className="px-2.5 py-1 rounded-lg text-xs font-medium text-white" style={{ backgroundColor: c.color }}>
                        {c.name}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setStep(0)}
                  className="flex items-center gap-1 py-3 px-5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-medium rounded-xl text-sm transition-colors"
                >
                  <ChevronLeft size={16} /> Back
                </button>
                <button
                  onClick={handleFinish}
                  disabled={saving}
                  className="flex-1 flex items-center justify-center gap-2 py-3 bg-teal-600 hover:bg-teal-700 text-white font-semibold rounded-xl text-sm transition-colors disabled:opacity-50"
                >
                  {saving ? 'Setting up...' : (
                    <><Check size={16} /> Start Tracking</>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
