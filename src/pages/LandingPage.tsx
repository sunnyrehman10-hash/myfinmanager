import { useRoute } from '../hooks/useRoute';
import {
  Wallet, TrendingUp, BarChart2, PieChart, RefreshCw,
  Mail, AlertTriangle, Star, Shield, Lock, Code, ArrowRight, CheckCircle
} from 'lucide-react';

const FEATURES = [
  {
    icon: TrendingUp,
    title: 'Expense Tracking',
    desc: 'Log expenses and income in seconds. 20+ categories with subcategories. Search, filter, and edit inline.',
    color: 'text-emerald-500',
    bg: 'bg-emerald-50',
  },
  {
    icon: BarChart2,
    title: 'Spending Insights',
    desc: 'See where your money goes with category breakdowns, daily trends, income vs expense charts, and savings rate.',
    color: 'text-blue-500',
    bg: 'bg-blue-50',
  },
  {
    icon: Star,
    title: 'Investment Portfolio',
    desc: 'Track Stocks, Mutual Funds, FDs, PPF, EPF, NPS, and Real Estate. See profit & loss at a glance.',
    color: 'text-teal-500',
    bg: 'bg-teal-50',
  },
  {
    icon: PieChart,
    title: 'Net Worth Dashboard',
    desc: 'Your complete financial picture — total assets, liabilities, and net worth. Allocation breakdown and growth trend.',
    color: 'text-violet-500',
    bg: 'bg-violet-50',
  },
  {
    icon: Mail,
    title: 'Email Auto-Sync',
    desc: 'Paste your bank alert emails. WelFolio extracts the transaction details for you to review and confirm.',
    color: 'text-orange-500',
    bg: 'bg-orange-50',
  },
  {
    icon: AlertTriangle,
    title: 'Budgets & Limits',
    desc: 'Set monthly limits for overall spending and per category. Visual alerts when approaching or over budget.',
    color: 'text-amber-500',
    bg: 'bg-amber-50',
  },
  {
    icon: RefreshCw,
    title: 'Recurring Expenses',
    desc: 'Set up rent, EMIs, SIPs, and subscriptions once. Auto-logged every month. Pause or stop anytime.',
    color: 'text-rose-500',
    bg: 'bg-rose-50',
  },
  {
    icon: Star,
    title: 'Learns Your Habits',
    desc: 'Correct a merchant name once and WelFolio remembers. Future transactions auto-apply the right name and category.',
    color: 'text-indigo-500',
    bg: 'bg-indigo-50',
  },
];

const STEPS = [
  { n: '01', title: 'Sign in', desc: 'Create a free account with your email. No forms, no friction.' },
  { n: '02', title: 'Set up', desc: 'Pick your currency, review expense categories, and connect email for auto-sync.' },
  { n: '03', title: 'Track & grow', desc: 'Log expenses, add investments, set budgets, and watch your net worth grow.' },
];

const PRIVACY = [
  { icon: Shield, title: 'Private by Design', desc: 'Your financial data is never shared with anyone.' },
  { icon: Lock, title: 'Secure Credentials', desc: 'All sensitive data encrypted at rest.' },
  { icon: Code, title: 'Open Source', desc: 'Full source code available to audit and verify.' },
];

export function LandingPage() {
  const { navigate } = useRoute();

  return (
    <div className="min-h-screen bg-white font-sans">
      {/* Nav */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-teal-600 rounded-lg flex items-center justify-center">
              <Wallet size={16} className="text-white" />
            </div>
            <span className="font-semibold text-slate-800 text-base">WelFolio</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('auth')}
              className="text-sm font-medium text-slate-600 hover:text-slate-900 px-4 py-2 rounded-lg hover:bg-slate-100 transition-colors"
            >
              Sign In
            </button>
            <button
              onClick={() => navigate('auth?signup=1')}
              className="text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 px-4 py-2 rounded-lg transition-colors"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="pt-32 pb-24 px-6 bg-gradient-to-br from-slate-900 via-slate-800 to-teal-900 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(13,148,136,0.15),_transparent_60%)]" />
        <div className="max-w-4xl mx-auto relative text-center">
          <div className="inline-flex items-center gap-2 bg-teal-500/10 border border-teal-500/20 rounded-full px-4 py-1.5 mb-6">
            <div className="w-1.5 h-1.5 bg-teal-400 rounded-full animate-pulse" />
            <span className="text-teal-300 text-xs font-medium">Free & Open Source</span>
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-tight tracking-tight mb-6">
            Know where your money<br />
            <span className="text-teal-400">goes. Grow what you have.</span>
          </h1>
          <p className="text-lg text-slate-300 max-w-2xl mx-auto mb-10 leading-relaxed">
            Track daily expenses, manage investments across 7 asset classes, auto-sync bank emails, set budgets, and see your net worth — all in one place.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={() => navigate('auth?signup=1')}
              className="flex items-center gap-2 bg-teal-500 hover:bg-teal-400 text-white font-semibold px-8 py-3.5 rounded-xl text-base transition-all hover:shadow-lg hover:shadow-teal-500/25 hover:-translate-y-0.5"
            >
              Start for free
              <ArrowRight size={18} />
            </button>
            <button
              onClick={() => navigate('auth')}
              className="flex items-center gap-2 bg-white/10 hover:bg-white/15 text-white font-medium px-8 py-3.5 rounded-xl text-base transition-all border border-white/10"
            >
              Sign in
            </button>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-24 px-6 bg-slate-50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-slate-800 mb-4">Everything you need to manage your money</h2>
            <p className="text-slate-500 text-lg max-w-2xl mx-auto">
              From daily spending to long-term wealth building — one app for your complete financial picture.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {FEATURES.map((f, i) => (
              <div key={i} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md hover:-translate-y-1 transition-all duration-200">
                <div className={`w-10 h-10 ${f.bg} rounded-xl flex items-center justify-center mb-4`}>
                  <f.icon size={20} className={f.color} />
                </div>
                <h3 className="font-semibold text-slate-800 mb-2 text-sm">{f.title}</h3>
                <p className="text-slate-500 text-xs leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-24 px-6 bg-white">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-slate-800 mb-4">Simple to get started</h2>
            <p className="text-slate-500 text-lg">Sign in, set up your categories, and start tracking.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
            {STEPS.map((s, i) => (
              <div key={i} className="relative text-center">
                {i < STEPS.length - 1 && (
                  <div className="hidden sm:block absolute top-6 left-1/2 w-full h-px bg-slate-200" />
                )}
                <div className="relative inline-flex w-12 h-12 items-center justify-center bg-teal-600 text-white font-bold rounded-2xl text-sm mb-5 shadow-lg shadow-teal-600/20">
                  {s.n}
                </div>
                <h3 className="font-semibold text-slate-800 mb-2">{s.title}</h3>
                <p className="text-slate-500 text-sm leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Privacy */}
      <section className="py-24 px-6 bg-slate-900">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-white mb-4">Your data is yours</h2>
          <p className="text-slate-400 text-lg mb-16 max-w-2xl mx-auto">
            WelFolio keeps your financial data private. No third-party tracking, no data selling, no ads. Your money, your business.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
            {PRIVACY.map((p, i) => (
              <div key={i} className="flex flex-col items-center">
                <div className="w-12 h-12 bg-teal-500/10 border border-teal-500/20 rounded-2xl flex items-center justify-center mb-4">
                  <p.icon size={22} className="text-teal-400" />
                </div>
                <h3 className="font-semibold text-white mb-2">{p.title}</h3>
                <p className="text-slate-400 text-sm leading-relaxed">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 px-6 bg-teal-600">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-white mb-4">Ready to take control of your finances?</h2>
          <p className="text-teal-100 text-lg mb-8">Start tracking today. It only takes a minute to set up.</p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={() => navigate('auth?signup=1')}
              className="flex items-center gap-2 bg-white text-teal-700 font-semibold px-8 py-3.5 rounded-xl text-base hover:bg-teal-50 transition-colors"
            >
              <CheckCircle size={18} />
              Create free account
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 border-t border-slate-800 py-8 px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-teal-500 rounded-md flex items-center justify-center">
              <Wallet size={12} className="text-white" />
            </div>
            <span className="text-slate-300 text-sm font-medium">WelFolio</span>
          </div>
          <p className="text-slate-500 text-sm">Personal Finance Tracker · Free &amp; Open Source</p>
        </div>
      </footer>
    </div>
  );
}
