import { useAuth } from './contexts/AuthContext';
import { useRoute } from './hooks/useRoute';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { InsightsPage } from './pages/InsightsPage';
import { InvestmentsPage } from './pages/InvestmentsPage';
import { NetWorthPage } from './pages/NetWorthPage';
import { BudgetsPage } from './pages/BudgetsPage';
import { RecurringPage } from './pages/RecurringPage';
import { SettingsPage } from './pages/SettingsPage';
import { GmailSyncPage } from './pages/GmailSyncPage';
import { Wallet } from 'lucide-react';

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-14 h-14 bg-teal-500 rounded-2xl flex items-center justify-center animate-pulse">
          <Wallet size={26} className="text-white" />
        </div>
        <p className="text-slate-400 text-sm">Loading WelFolio...</p>
      </div>
    </div>
  );
}

export default function App() {
  const { user, profile, loading } = useAuth();
  const { route, navigate } = useRoute();

  if (loading) return <LoadingScreen />;

  // Unauthenticated routes
  if (!user) {
    if (route === 'auth' || route.startsWith('auth?')) return <AuthPage />;
    return <LandingPage />;
  }

  // Onboarding
  if (profile && !profile.onboarding_done) return <OnboardingPage />;

  // Authenticated app routes
  const appRoute = route || 'dashboard';

  // Redirect unknown routes to dashboard
  const VALID_ROUTES = ['dashboard', 'transactions', 'insights', 'investments', 'net-worth', 'budgets', 'recurring', 'gmail-sync', 'settings'];
  if (!VALID_ROUTES.includes(appRoute)) {
    navigate('dashboard');
    return null;
  }

  const ROUTE_MAP: Record<string, JSX.Element> = {
    dashboard: <DashboardPage />,
    transactions: <TransactionsPage />,
    insights: <InsightsPage />,
    investments: <InvestmentsPage />,
    'net-worth': <NetWorthPage />,
    budgets: <BudgetsPage />,
    recurring: <RecurringPage />,
    'gmail-sync': <GmailSyncPage />,
    settings: <SettingsPage />,
  };

  return ROUTE_MAP[appRoute] ?? <DashboardPage />;
}
