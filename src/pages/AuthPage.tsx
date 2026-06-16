import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useRoute } from '../hooks/useRoute';
import { Wallet, Mail, Lock, Eye, EyeOff } from 'lucide-react';

export function AuthPage() {
  const { signIn, signUp, user } = useAuth();
  const { navigate, route } = useRoute();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (route.includes('signup=1')) setIsSignUp(true);
  }, [route]);

  useEffect(() => {
    if (user) navigate('dashboard');
  }, [user]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!email.trim()) { setError('Email is required.'); return; }
    if (!password) { setError('Password is required.'); return; }
    if (isSignUp && password.length < 6) { setError('Password must be at least 6 characters.'); return; }
    if (isSignUp && password !== confirm) { setError('Passwords do not match.'); return; }

    setLoading(true);
    if (isSignUp) {
      const { error: e } = await signUp(email.trim(), password);
      if (e) {
        setError(e);
      } else {
        setSuccess('Account created! Signing you in...');
      }
    } else {
      const { error: e } = await signIn(email.trim(), password);
      if (e) setError('Invalid email or password.');
    }
    setLoading(false);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-teal-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex w-14 h-14 bg-teal-500 rounded-2xl items-center justify-center mb-4 shadow-lg shadow-teal-500/30">
            <Wallet size={26} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">WelFolio</h1>
          <p className="text-slate-400 text-sm mt-1">Personal Finance Tracker</p>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          {/* Tabs */}
          <div className="flex border-b border-slate-100">
            {(['Sign In', 'Sign Up'] as const).map((tab, i) => (
              <button
                key={tab}
                onClick={() => { setIsSignUp(i === 1); setError(''); setSuccess(''); }}
                className={`flex-1 py-4 text-sm font-medium transition-colors ${
                  (isSignUp ? i === 1 : i === 0)
                    ? 'text-teal-600 border-b-2 border-teal-600 bg-teal-50/50'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="p-8 space-y-5">
            {/* Email */}
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">Email address</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">Password</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder={isSignUp ? 'At least 6 characters' : '••••••••'}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  className="w-full pl-10 pr-10 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(v => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Confirm password */}
            {isSignUp && (
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">Confirm Password</label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={confirm}
                    onChange={e => setConfirm(e.target.value)}
                    placeholder="Repeat password"
                    autoComplete="new-password"
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-600 text-xs rounded-xl px-4 py-3">
                {error}
              </div>
            )}
            {success && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-600 text-xs rounded-xl px-4 py-3">
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-teal-600 hover:bg-teal-700 text-white font-semibold rounded-xl text-sm transition-colors disabled:opacity-50 shadow-sm"
            >
              {loading ? 'Please wait...' : isSignUp ? 'Create Account' : 'Sign In'}
            </button>

            <p className="text-center text-xs text-slate-400">
              {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
              <button
                type="button"
                onClick={() => { setIsSignUp(v => !v); setError(''); }}
                className="text-teal-600 hover:text-teal-700 font-medium"
              >
                {isSignUp ? 'Sign in' : 'Sign up free'}
              </button>
            </p>
          </form>
        </div>

        <p className="text-center text-xs text-slate-500 mt-6">
          Free & Open Source · Your data stays private
        </p>
      </div>
    </div>
  );
}
