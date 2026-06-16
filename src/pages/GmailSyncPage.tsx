import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Layout } from '../components/Layout';
import { Mail, RefreshCw, Unlink, CheckCircle, AlertCircle, Clock, Inbox, ChevronDown, ChevronUp, Settings, ExternalLink } from 'lucide-react';

const FUNCTION_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/gmail-sync`;

async function callGmailSync(path: string, method = 'GET', body?: object) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(`${FUNCTION_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${session?.access_token ?? ''}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? `Request failed (${res.status})`);
  return json;
}

interface SyncLog {
  id: string;
  synced_at: string;
  emails_found: number;
  transactions_imported: number;
  error: string | null;
}

interface StatusData {
  connected: boolean;
  token: { gmail_email: string; connected_at: string; token_expiry: string } | null;
  logs: SyncLog[];
}

const ACCOUNT_COLORS: Record<string, string> = {
  'HDFC Account': '#2563eb',
  'HDFC Tata NeuCard': '#0d9488',
  'HDFC - Debit Card': '#0ea5e9',
  'ICICI Account': '#7c3aed',
  'ICICI Amazon Card': '#f97316',
  'Axis Account': '#dc2626',
  'Axis IOCL Card': '#b45309',
  'SBI Card - PhonePe': '#059669',
};

const WATCHED_SENDERS = [
  'onlinesbicard@sbicard.com',
  'alerts@hdfcbank.bank.in',
  'hsbc@mail.hsbc.co.in',
  'alerts@axis.bank.in',
  'credit_cards@icici.bank.in',
  'alerts@hdfcbank.net',
  'customercare@icicibank.com',
  'customernotification@icici.bank.in',
];

export function GmailSyncPage() {
  const { user } = useAuth();
  const [status, setStatus] = useState<StatusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [syncResult, setSyncResult] = useState<{ emails_found: number; imported: number } | null>(null);
  const [error, setError] = useState('');
  const [showSenders, setShowSenders] = useState(false);
  const [showAccounts, setShowAccounts] = useState(false);
  const [gclientId, setGclientId] = useState('');
  const [gclientSecret, setGclientSecret] = useState('');
  const [showSetup, setShowSetup] = useState(false);
  const [savingSecrets, setSavingSecrets] = useState(false);

  // Handle OAuth redirect result
  useEffect(() => {
    const hash = window.location.hash;
    if (hash.includes('connected=1')) {
      window.location.hash = '#/gmail-sync';
      loadStatus();
    } else if (hash.includes('error=')) {
      const errParam = new URLSearchParams(hash.split('?')[1] ?? '').get('error') ?? 'unknown';
      setError(`OAuth error: ${errParam.replace(/_/g, ' ')}`);
      window.location.hash = '#/gmail-sync';
    }
  }, []);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await callGmailSync('/status', 'GET');
      setStatus(data);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to load status';
      if (msg.includes('GOOGLE_CLIENT_ID not configured')) {
        setShowSetup(true);
        setStatus({ connected: false, token: null, logs: [] });
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadStatus(); }, [loadStatus]);

  async function handleConnect() {
    setConnecting(true);
    setError('');
    try {
      const { url } = await callGmailSync('/auth-url', 'GET');
      window.location.href = url;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to get auth URL';
      if (msg.includes('GOOGLE_CLIENT_ID not configured')) {
        setShowSetup(true);
        setError('');
      } else {
        setError(msg);
      }
      setConnecting(false);
    }
  }

  async function handleSync() {
    setSyncing(true);
    setSyncResult(null);
    setError('');
    try {
      const result = await callGmailSync('/sync', 'POST');
      setSyncResult({ emails_found: result.emails_found, imported: result.imported });
      await loadStatus();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sync failed');
    } finally {
      setSyncing(false);
    }
  }

  async function handleDisconnect() {
    if (!confirm('Disconnect Gmail? Your imported transactions will remain.')) return;
    setDisconnecting(true);
    try {
      await callGmailSync('/disconnect', 'DELETE');
      setStatus(s => s ? { ...s, connected: false, token: null } : s);
      setSyncResult(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to disconnect');
    } finally {
      setDisconnecting(false);
    }
  }

  async function saveSecrets() {
    if (!gclientId.trim() || !gclientSecret.trim()) {
      setError('Both Client ID and Client Secret are required.');
      return;
    }
    setSavingSecrets(true);
    setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/gmail-sync/set-secrets`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${session?.access_token ?? ''}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ client_id: gclientId.trim(), client_secret: gclientSecret.trim() }),
        }
      );
      if (!res.ok) throw new Error(`Failed to save`);
      setShowSetup(false);
      await loadStatus();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save credentials');
    } finally {
      setSavingSecrets(false);
    }
  }

  const totalImported = status?.logs.reduce((s, l) => s + l.transactions_imported, 0) ?? 0;
  const lastSync = status?.logs[0];

  return (
    <Layout>
      <div className="space-y-6 max-w-2xl">
        {/* Header */}
        <div>
          <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <Mail size={20} className="text-teal-600" />
            Gmail Auto-Sync
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Connect Gmail to automatically detect and import bank transaction emails.
          </p>
        </div>

        {/* Google Cloud Setup Card */}
        {showSetup && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6">
            <div className="flex items-start gap-3 mb-4">
              <Settings size={18} className="text-amber-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-amber-800">Google OAuth credentials required</p>
                <p className="text-xs text-amber-600 mt-1">
                  Create a project in{' '}
                  <a href="https://console.cloud.google.com" target="_blank" rel="noopener noreferrer" className="underline inline-flex items-center gap-0.5">
                    Google Cloud Console <ExternalLink size={11} />
                  </a>
                  , enable the Gmail API, create OAuth 2.0 credentials, and set the redirect URI to:
                </p>
                <code className="block mt-2 text-xs bg-amber-100 rounded-lg px-3 py-2 text-amber-800 break-all font-mono">
                  {import.meta.env.VITE_SUPABASE_URL}/functions/v1/gmail-sync/callback
                </code>
              </div>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">Google Client ID</label>
                <input
                  type="text"
                  value={gclientId}
                  onChange={e => setGclientId(e.target.value)}
                  placeholder="123456789-abc.apps.googleusercontent.com"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">Google Client Secret</label>
                <input
                  type="password"
                  value={gclientSecret}
                  onChange={e => setGclientSecret(e.target.value)}
                  placeholder="GOCSPX-..."
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              {error && <p className="text-xs text-rose-500">{error}</p>}
              <button
                onClick={saveSecrets}
                disabled={savingSecrets}
                className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50"
              >
                {savingSecrets ? 'Saving...' : 'Save & Continue'}
              </button>
            </div>
          </div>
        )}

        {/* Connection status card */}
        {loading ? (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-8 flex items-center justify-center">
            <RefreshCw size={20} className="text-slate-300 animate-spin" />
          </div>
        ) : (
          <div className={`bg-white rounded-2xl shadow-sm border ${status?.connected ? 'border-emerald-200' : 'border-slate-100'} p-6`}>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${status?.connected ? 'bg-emerald-50' : 'bg-slate-100'}`}>
                  <Mail size={18} className={status?.connected ? 'text-emerald-500' : 'text-slate-400'} />
                </div>
                <div>
                  {status?.connected ? (
                    <>
                      <div className="flex items-center gap-1.5">
                        <CheckCircle size={14} className="text-emerald-500" />
                        <p className="text-sm font-semibold text-slate-800">Connected</p>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{status.token?.gmail_email}</p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-semibold text-slate-800">Not connected</p>
                      <p className="text-xs text-slate-500 mt-0.5">Connect your Gmail to auto-import transactions</p>
                    </>
                  )}
                </div>
              </div>

              <div className="flex gap-2 shrink-0">
                {status?.connected ? (
                  <>
                    <button
                      onClick={handleSync}
                      disabled={syncing}
                      className="flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50"
                    >
                      <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} />
                      {syncing ? 'Syncing...' : 'Sync Now'}
                    </button>
                    <button
                      onClick={handleDisconnect}
                      disabled={disconnecting}
                      className="flex items-center gap-1.5 px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-500 hover:text-rose-600 text-sm rounded-xl transition-colors"
                    >
                      <Unlink size={14} />
                    </button>
                  </>
                ) : !showSetup ? (
                  <button
                    onClick={handleConnect}
                    disabled={connecting}
                    className="flex items-center gap-2 px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50 shadow-sm"
                  >
                    <Mail size={15} />
                    {connecting ? 'Redirecting...' : 'Connect Gmail'}
                  </button>
                ) : null}
              </div>
            </div>

            {/* Sync result */}
            {syncResult && (
              <div className="mt-4 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex items-start gap-2">
                <CheckCircle size={15} className="text-emerald-500 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-emerald-800">Sync complete</p>
                  <p className="text-xs text-emerald-600 mt-0.5">
                    Scanned {syncResult.emails_found} finance emails ·{' '}
                    <span className="font-semibold">{syncResult.imported} new transactions</span> imported
                    {syncResult.imported === 0 && syncResult.emails_found > 0 && ' (all already imported)'}
                  </p>
                </div>
              </div>
            )}

            {error && !showSetup && (
              <div className="mt-4 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3 flex items-start gap-2">
                <AlertCircle size={15} className="text-rose-500 mt-0.5 shrink-0" />
                <p className="text-sm text-rose-700">{error}</p>
              </div>
            )}

            {/* Stats */}
            {status?.connected && (
              <div className="mt-5 grid grid-cols-3 gap-3">
                <div className="bg-slate-50 rounded-xl p-3 text-center">
                  <p className="text-lg font-bold text-slate-800">{totalImported}</p>
                  <p className="text-xs text-slate-400 mt-0.5">Total imported</p>
                </div>
                <div className="bg-slate-50 rounded-xl p-3 text-center">
                  <p className="text-lg font-bold text-slate-800">{status.logs.length}</p>
                  <p className="text-xs text-slate-400 mt-0.5">Sync runs</p>
                </div>
                <div className="bg-slate-50 rounded-xl p-3 text-center">
                  <p className="text-xs font-semibold text-slate-700 mt-1">
                    {lastSync
                      ? new Date(lastSync.synced_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                      : '—'}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">Last sync</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* How it works */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-800">How it works</h2>
          <div className="space-y-3">
            {[
              { n: '1', title: 'Read-only access', desc: 'WelFolio requests read-only access to your Gmail. It cannot send emails or modify anything.' },
              { n: '2', title: 'Finance emails only', desc: 'Only emails from known Indian bank senders (HDFC, ICICI, Axis, SBI, HSBC) are scanned.' },
              { n: '3', title: 'Smart parsing', desc: 'Amount, merchant, date, and account are extracted from each alert email automatically.' },
              { n: '4', title: 'Duplicate-safe', desc: 'Each email is imported only once. Re-syncing will not create duplicate transactions.' },
            ].map(step => (
              <div key={step.n} className="flex items-start gap-3">
                <div className="w-6 h-6 bg-teal-100 rounded-full flex items-center justify-center shrink-0 mt-0.5">
                  <span className="text-xs font-bold text-teal-700">{step.n}</span>
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-700">{step.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Account detection rules */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <button
            onClick={() => setShowAccounts(v => !v)}
            className="w-full flex items-center justify-between px-6 py-4 hover:bg-slate-50 transition-colors"
          >
            <span className="text-sm font-semibold text-slate-800">Account detection rules</span>
            {showAccounts ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
          </button>
          {showAccounts && (
            <div className="border-t border-slate-100 px-6 pb-5 pt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {Object.entries(ACCOUNT_COLORS).map(([name, color]) => (
                  <div key={name} className="flex items-center gap-2.5 bg-slate-50 rounded-xl px-3 py-2">
                    <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: color }} />
                    <span className="text-xs font-medium text-slate-700">{name}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-400 mt-3">Detected from card/account numbers in email text.</p>
            </div>
          )}
        </div>

        {/* Watched senders */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <button
            onClick={() => setShowSenders(v => !v)}
            className="w-full flex items-center justify-between px-6 py-4 hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-800">Watched senders</span>
              <span className="text-xs bg-teal-100 text-teal-700 px-2 py-0.5 rounded-full font-medium">{WATCHED_SENDERS.length}</span>
            </div>
            {showSenders ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
          </button>
          {showSenders && (
            <div className="border-t border-slate-100 px-6 pb-5 pt-4">
              <div className="space-y-1.5">
                {WATCHED_SENDERS.map(s => (
                  <div key={s} className="flex items-center gap-2 text-xs text-slate-600 font-mono bg-slate-50 rounded-lg px-3 py-1.5">
                    <Inbox size={12} className="text-slate-400 shrink-0" />
                    {s}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sync history */}
        {status?.logs && status.logs.length > 0 && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-50">
              <h2 className="text-sm font-semibold text-slate-800">Sync History</h2>
            </div>
            <div className="divide-y divide-slate-50">
              {status.logs.map(log => (
                <div key={log.id} className="px-6 py-3.5 flex items-center gap-4">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${log.error ? 'bg-rose-50' : 'bg-emerald-50'}`}>
                    {log.error ? <AlertCircle size={14} className="text-rose-500" /> : <CheckCircle size={14} className="text-emerald-500" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-slate-700">
                      {log.error ? `Error: ${log.error}` : `${log.transactions_imported} imported · ${log.emails_found} emails scanned`}
                    </p>
                    <div className="flex items-center gap-1 mt-0.5">
                      <Clock size={10} className="text-slate-300" />
                      <p className="text-xs text-slate-400">
                        {new Date(log.synced_at).toLocaleString('en-US', {
                          month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
