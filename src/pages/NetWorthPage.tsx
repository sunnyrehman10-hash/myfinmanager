import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Layout } from '../components/Layout';
import { Investment, Loan, NetWorthSnapshot, formatCurrency, currentMonthKey, monthLabel } from '../lib/types';
import { LineChart } from '../components/charts/LineChart';
import { TrendingUp, TrendingDown, RefreshCw } from 'lucide-react';

function calcCurrent(inv: Investment) {
  if (inv.units != null && inv.current_price != null) return inv.units * inv.current_price;
  if (inv.units != null && inv.buy_price != null) return inv.units * inv.buy_price;
  return 0;
}

export function NetWorthPage() {
  const { profile } = useAuth();
  const sym = profile?.currency_symbol ?? '₹';
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [snapshots, setSnapshots] = useState<NetWorthSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const [invRes, loanRes, snapRes] = await Promise.all([
      supabase.from('investments').select('*'),
      supabase.from('loans').select('*'),
      supabase.from('net_worth_snapshots').select('*').order('snapshot_month'),
    ]);
    setInvestments(invRes.data ?? []);
    setLoans(loanRes.data ?? []);
    setSnapshots(snapRes.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const totalAssets = investments.reduce((s, i) => s + calcCurrent(i), 0);
  const totalLiabilities = loans.reduce((s, l) => s + l.outstanding_balance, 0);
  const netWorth = totalAssets - totalLiabilities;
  const monthKey = currentMonthKey();

  async function saveSnapshot() {
    setSaving(true);
    await supabase
      .from('net_worth_snapshots')
      .upsert(
        {
          snapshot_month: monthKey,
          total_assets: totalAssets,
          total_liabilities: totalLiabilities,
          net_worth: netWorth,
        },
        { onConflict: 'user_id,snapshot_month' }
      );
    await load();
    setSaving(false);
  }

  const chartData = snapshots.map(s => ({
    label: monthLabel(s.snapshot_month).split(' ')[0],
    value: s.net_worth,
  }));

  const prevSnapshot = snapshots.length >= 2 ? snapshots[snapshots.length - 2] : null;
  const netWorthChange = prevSnapshot ? netWorth - prevSnapshot.net_worth : null;
  const netWorthChangePct = prevSnapshot && prevSnapshot.net_worth !== 0
    ? ((netWorthChange! / Math.abs(prevSnapshot.net_worth)) * 100)
    : null;

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-800">Net Worth</h1>
            <p className="text-sm text-slate-500 mt-0.5">{monthLabel(monthKey)}</p>
          </div>
          <button
            onClick={saveSnapshot}
            disabled={saving}
            className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors disabled:opacity-50"
          >
            <RefreshCw size={15} className={saving ? 'animate-spin' : ''} />
            Save Snapshot
          </button>
        </div>

        {/* Main cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-gradient-to-br from-teal-600 to-teal-700 rounded-2xl p-6 text-white shadow-lg shadow-teal-600/20">
            <p className="text-teal-100 text-xs font-medium mb-2">Net Worth</p>
            <p className="text-3xl font-bold">{formatCurrency(netWorth, sym)}</p>
            {netWorthChange !== null && (
              <div className={`flex items-center gap-1 mt-2 text-sm ${netWorthChange >= 0 ? 'text-teal-100' : 'text-rose-200'}`}>
                {netWorthChange >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                <span>{netWorthChange >= 0 ? '+' : ''}{formatCurrency(netWorthChange, sym)}</span>
                {netWorthChangePct !== null && <span>({netWorthChangePct.toFixed(1)}%)</span>}
                <span className="text-teal-200 text-xs">vs last month</span>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
            <p className="text-xs text-slate-400 mb-2 font-medium">Total Assets</p>
            <p className="text-2xl font-bold text-slate-800">{formatCurrency(totalAssets, sym)}</p>
            <p className="text-xs text-slate-400 mt-2">
              {investments.length} investment{investments.length !== 1 ? 's' : ''}
            </p>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
            <p className="text-xs text-slate-400 mb-2 font-medium">Total Liabilities</p>
            <p className="text-2xl font-bold text-rose-600">{formatCurrency(totalLiabilities, sym)}</p>
            <p className="text-xs text-slate-400 mt-2">
              {loans.length} loan{loans.length !== 1 ? 's' : ''}
            </p>
          </div>
        </div>

        {/* Net worth trend */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-sm font-semibold text-slate-800">Net Worth Trend</h2>
            {snapshots.length === 0 && (
              <p className="text-xs text-slate-400">Click "Save Snapshot" to start tracking</p>
            )}
          </div>
          {loading ? (
            <div className="h-48 bg-slate-50 rounded-xl animate-pulse" />
          ) : chartData.length < 2 ? (
            <div className="flex items-center justify-center h-48 bg-slate-50 rounded-xl">
              <p className="text-slate-400 text-sm">Need at least 2 months of data to show trend.</p>
            </div>
          ) : (
            <LineChart
              data={chartData}
              width={700}
              height={220}
              showDots
              color="#0d9488"
              fillColor="rgba(13,148,136,0.08)"
              formatValue={v => `${sym}${Math.round(v / 1000)}k`}
            />
          )}
        </div>

        {/* Breakdown */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {/* Assets breakdown */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
            <h2 className="text-sm font-semibold text-slate-800 mb-4">Assets Breakdown</h2>
            {investments.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">No investments tracked.</p>
            ) : (
              <div className="space-y-3">
                {Array.from(new Set(investments.map(i => i.asset_class))).map(ac => {
                  const acVal = investments.filter(i => i.asset_class === ac).reduce((s, i) => s + calcCurrent(i), 0);
                  const pct = totalAssets > 0 ? (acVal / totalAssets) * 100 : 0;
                  return (
                    <div key={ac}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-600 font-medium">{ac.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase())}</span>
                        <span className="text-slate-700 font-semibold">{formatCurrency(acVal, sym)}</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-teal-500 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Liabilities breakdown */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
            <h2 className="text-sm font-semibold text-slate-800 mb-4">Liabilities Breakdown</h2>
            {loans.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">No loans tracked.</p>
            ) : (
              <div className="space-y-3">
                {loans.map(loan => {
                  const pct = totalLiabilities > 0 ? (loan.outstanding_balance / totalLiabilities) * 100 : 0;
                  return (
                    <div key={loan.id}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-600 font-medium">{loan.name}</span>
                        <span className="text-rose-600 font-semibold">{formatCurrency(loan.outstanding_balance, sym)}</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-rose-400 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Historical snapshots */}
        {snapshots.length > 0 && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-50">
              <h2 className="text-sm font-semibold text-slate-800">Monthly Snapshots</h2>
            </div>
            <div className="divide-y divide-slate-50">
              {[...snapshots].reverse().map(s => (
                <div key={s.id} className="px-6 py-3.5 flex items-center gap-4">
                  <span className="text-xs text-slate-500 w-20 shrink-0">{monthLabel(s.snapshot_month)}</span>
                  <span className="text-xs text-slate-400 flex-1">Assets: {formatCurrency(s.total_assets, sym)}</span>
                  <span className="text-xs text-slate-400">Liab: {formatCurrency(s.total_liabilities, sym)}</span>
                  <span className={`text-sm font-semibold w-28 text-right ${s.net_worth >= 0 ? 'text-teal-600' : 'text-rose-600'}`}>
                    {formatCurrency(s.net_worth, sym)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
