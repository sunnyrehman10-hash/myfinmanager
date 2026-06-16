import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Layout } from '../components/Layout';
import { InvestmentModal } from '../components/modals/InvestmentModal';
import { LoanModal } from '../components/modals/LoanModal';
import { Investment, Loan, AssetClass, ASSET_CLASS_LABELS, ASSET_CLASS_COLORS, formatCurrency } from '../lib/types';
import { DonutChart } from '../components/charts/DonutChart';
import { Plus, Pencil, Trash2, ChevronDown, ChevronUp } from 'lucide-react';

function calcInvested(inv: Investment) {
  if (inv.units != null && inv.buy_price != null) return inv.units * inv.buy_price;
  return 0;
}
function calcCurrent(inv: Investment) {
  if (inv.units != null && inv.current_price != null) return inv.units * inv.current_price;
  if (inv.units != null && inv.buy_price != null) return inv.units * inv.buy_price;
  return 0;
}

export function InvestmentsPage() {
  const { profile } = useAuth();
  const sym = profile?.currency_symbol ?? '₹';
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState(true);
  const [invModal, setInvModal] = useState(false);
  const [loanModal, setLoanModal] = useState(false);
  const [editInv, setEditInv] = useState<Investment | undefined>();
  const [editLoan, setEditLoan] = useState<Loan | undefined>();
  const [expandedClass, setExpandedClass] = useState<AssetClass | null>(null);

  const load = useCallback(async () => {
    const [invRes, loanRes] = await Promise.all([
      supabase.from('investments').select('*').order('asset_class').order('name'),
      supabase.from('loans').select('*').order('name'),
    ]);
    setInvestments(invRes.data ?? []);
    setLoans(loanRes.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function deleteInv(id: string) {
    if (!confirm('Delete this investment?')) return;
    await supabase.from('investments').delete().eq('id', id);
    setInvestments(prev => prev.filter(i => i.id !== id));
  }
  async function deleteLoan(id: string) {
    if (!confirm('Delete this loan?')) return;
    await supabase.from('loans').delete().eq('id', id);
    setLoans(prev => prev.filter(l => l.id !== id));
  }

  const totalInvested = investments.reduce((s, i) => s + calcInvested(i), 0);
  const totalCurrent = investments.reduce((s, i) => s + calcCurrent(i), 0);
  const totalPnL = totalCurrent - totalInvested;
  const pnlPct = totalInvested > 0 ? (totalPnL / totalInvested) * 100 : 0;

  const assetClasses = Array.from(new Set(investments.map(i => i.asset_class))) as AssetClass[];
  const donutData = assetClasses.map(ac => ({
    label: ASSET_CLASS_LABELS[ac],
    value: investments.filter(i => i.asset_class === ac).reduce((s, i) => s + calcCurrent(i), 0),
    color: ASSET_CLASS_COLORS[ac],
  })).filter(d => d.value > 0);

  const totalLiabilities = loans.reduce((s, l) => s + l.outstanding_balance, 0);

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-800">Investment Portfolio</h1>
          <div className="flex gap-2">
            <button
              onClick={() => { setEditInv(undefined); setInvModal(true); }}
              className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors"
            >
              <Plus size={16} /> Investment
            </button>
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Total Invested', value: formatCurrency(totalInvested, sym), color: 'text-slate-800' },
            { label: 'Current Value', value: formatCurrency(totalCurrent, sym), color: 'text-slate-800' },
            { label: 'Profit / Loss', value: `${totalPnL >= 0 ? '+' : ''}${formatCurrency(totalPnL, sym)}`, color: totalPnL >= 0 ? 'text-emerald-600' : 'text-rose-600' },
            { label: 'P&L %', value: `${pnlPct >= 0 ? '+' : ''}${pnlPct.toFixed(2)}%`, color: pnlPct >= 0 ? 'text-emerald-600' : 'text-rose-600' },
          ].map(c => (
            <div key={c.label} className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
              <p className="text-xs text-slate-400 mb-1">{c.label}</p>
              <p className={`text-lg font-bold ${c.color}`}>{c.value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Holdings */}
          <div className="lg:col-span-2 space-y-3">
            {loading ? (
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 animate-pulse h-48" />
            ) : investments.length === 0 ? (
              <div className="bg-white rounded-2xl p-12 shadow-sm border border-slate-100 text-center">
                <p className="text-slate-400 text-sm mb-3">No investments yet.</p>
                <button onClick={() => setInvModal(true)} className="text-teal-600 text-sm font-medium hover:underline">
                  Add your first investment
                </button>
              </div>
            ) : (
              assetClasses.map(ac => {
                const acInvs = investments.filter(i => i.asset_class === ac);
                const acInvested = acInvs.reduce((s, i) => s + calcInvested(i), 0);
                const acCurrent = acInvs.reduce((s, i) => s + calcCurrent(i), 0);
                const acPnL = acCurrent - acInvested;
                const isExpanded = expandedClass === ac;

                return (
                  <div key={ac} className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                    <button
                      onClick={() => setExpandedClass(isExpanded ? null : ac)}
                      className="w-full flex items-center gap-3 px-6 py-4 hover:bg-slate-50 transition-colors"
                    >
                      <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: ASSET_CLASS_COLORS[ac] }} />
                      <span className="text-sm font-semibold text-slate-700 flex-1 text-left">{ASSET_CLASS_LABELS[ac]}</span>
                      <span className="text-xs text-slate-400">{acInvs.length} holding{acInvs.length !== 1 ? 's' : ''}</span>
                      <span className="text-sm font-semibold text-slate-700">{formatCurrency(acCurrent, sym)}</span>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${acPnL >= 0 ? 'text-emerald-700 bg-emerald-50' : 'text-rose-700 bg-rose-50'}`}>
                        {acPnL >= 0 ? '+' : ''}{formatCurrency(acPnL, sym)}
                      </span>
                      {isExpanded ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
                    </button>

                    {isExpanded && (
                      <div className="border-t border-slate-100 divide-y divide-slate-50">
                        {acInvs.map(inv => {
                          const invested = calcInvested(inv);
                          const current = calcCurrent(inv);
                          const pnl = current - invested;
                          const pnlP = invested > 0 ? (pnl / invested) * 100 : 0;
                          return (
                            <div key={inv.id} className="px-6 py-3 flex items-center gap-3 group hover:bg-slate-50">
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-slate-700 truncate">{inv.name}</p>
                                {inv.units != null && (
                                  <p className="text-xs text-slate-400 mt-0.5">
                                    {inv.units} units · Buy: {sym}{inv.buy_price ?? '-'} · Now: {sym}{inv.current_price ?? '-'}
                                  </p>
                                )}
                              </div>
                              <div className="text-right shrink-0">
                                <p className="text-sm font-semibold text-slate-700">{formatCurrency(current, sym)}</p>
                                <p className={`text-xs ${pnl >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                  {pnl >= 0 ? '+' : ''}{formatCurrency(pnl, sym)} ({pnlP.toFixed(1)}%)
                                </p>
                              </div>
                              <div className="hidden group-hover:flex gap-1 shrink-0">
                                <button onClick={() => { setEditInv(inv); setInvModal(true); }} className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-slate-600">
                                  <Pencil size={13} />
                                </button>
                                <button onClick={() => deleteInv(inv.id)} className="p-1.5 rounded-lg hover:bg-rose-100 text-slate-400 hover:text-rose-600">
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Allocation chart */}
          <div className="space-y-4">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
              <h2 className="text-sm font-semibold text-slate-800 mb-4">Allocation</h2>
              {donutData.length > 0 ? (
                <>
                  <div className="flex justify-center mb-4">
                    <DonutChart data={donutData} size={160} centerValue={formatCurrency(totalCurrent, sym)} centerLabel="current" />
                  </div>
                  <div className="space-y-2">
                    {donutData.map(d => (
                      <div key={d.label} className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                        <span className="text-xs text-slate-600 flex-1 truncate">{d.label}</span>
                        <span className="text-xs font-semibold text-slate-700">
                          {totalCurrent > 0 ? Math.round((d.value / totalCurrent) * 100) : 0}%
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-slate-400 text-xs text-center py-8">Add investments to see allocation.</p>
              )}
            </div>
          </div>
        </div>

        {/* Loans section */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-50 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-800">Loans & Liabilities</h2>
              <p className="text-xs text-slate-400 mt-0.5">Total outstanding: <span className="font-semibold text-rose-600">{formatCurrency(totalLiabilities, sym)}</span></p>
            </div>
            <button
              onClick={() => { setEditLoan(undefined); setLoanModal(true); }}
              className="flex items-center gap-1.5 text-xs font-medium text-teal-600 hover:text-teal-700 bg-teal-50 hover:bg-teal-100 px-3 py-1.5 rounded-lg transition-colors"
            >
              <Plus size={13} /> Add Loan
            </button>
          </div>

          {loans.length === 0 ? (
            <div className="px-6 py-8 text-center">
              <p className="text-slate-400 text-sm">No loans tracked.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-50">
              {loans.map(loan => {
                const pct = Math.max(0, Math.min(100, ((loan.principal - loan.outstanding_balance) / loan.principal) * 100));
                return (
                  <div key={loan.id} className="px-6 py-4 group hover:bg-slate-50">
                    <div className="flex items-start gap-3 mb-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-700">{loan.name}</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          EMI: {formatCurrency(loan.emi_amount, sym)}/mo
                          {loan.interest_rate != null && ` · ${loan.interest_rate}% p.a.`}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-semibold text-rose-600">{formatCurrency(loan.outstanding_balance, sym)}</p>
                        <p className="text-xs text-slate-400">of {formatCurrency(loan.principal, sym)}</p>
                      </div>
                      <div className="hidden group-hover:flex gap-1 shrink-0 mt-0.5">
                        <button onClick={() => { setEditLoan(loan); setLoanModal(true); }} className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-slate-600">
                          <Pencil size={13} />
                        </button>
                        <button onClick={() => deleteLoan(loan.id)} className="p-1.5 rounded-lg hover:bg-rose-100 text-slate-400 hover:text-rose-600">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-teal-500 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-xs text-slate-400 shrink-0">{pct.toFixed(0)}% repaid</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <InvestmentModal open={invModal} onClose={() => setInvModal(false)} onSaved={load} investment={editInv} currencySymbol={sym} />
      <LoanModal open={loanModal} onClose={() => setLoanModal(false)} onSaved={load} loan={editLoan} currencySymbol={sym} />
    </Layout>
  );
}
