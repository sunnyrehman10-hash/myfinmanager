export interface Profile {
  id: string;
  currency: string;
  currency_symbol: string;
  onboarding_done: boolean;
  created_at: string;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  parent_id: string | null;
  color: string;
  icon: string;
  type: 'expense' | 'income';
  created_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  type: 'income' | 'expense';
  amount: number;
  category_id: string | null;
  merchant: string | null;
  notes: string | null;
  date: string;
  source: 'manual' | 'email' | 'recurring';
  is_duplicate_of: string | null;
  created_at: string;
  category?: Category;
}

export type AssetClass = 'stocks' | 'mutual_funds' | 'fd' | 'ppf' | 'epf' | 'nps' | 'real_estate';

export interface Investment {
  id: string;
  user_id: string;
  name: string;
  asset_class: AssetClass;
  units: number | null;
  buy_price: number | null;
  current_price: number | null;
  purchase_date: string | null;
  notes: string | null;
  created_at: string;
}

export interface Loan {
  id: string;
  user_id: string;
  name: string;
  principal: number;
  emi_amount: number;
  outstanding_balance: number;
  interest_rate: number | null;
  start_date: string | null;
  tenure_months: number | null;
  created_at: string;
}

export interface Budget {
  id: string;
  user_id: string;
  category_id: string | null;
  monthly_limit: number;
  month: string;
  created_at: string;
  category?: Category;
}

export interface RecurringExpense {
  id: string;
  user_id: string;
  name: string;
  amount: number;
  category_id: string | null;
  frequency: 'monthly' | 'yearly';
  next_due_date: string;
  status: 'active' | 'paused' | 'stopped';
  created_at: string;
  category?: Category;
}

export interface MerchantAlias {
  id: string;
  user_id: string;
  raw_name: string;
  normalized_name: string;
  category_id: string | null;
  created_at: string;
}

export interface NetWorthSnapshot {
  id: string;
  user_id: string;
  snapshot_month: string;
  total_assets: number;
  total_liabilities: number;
  net_worth: number;
  created_at: string;
}

export const ASSET_CLASS_LABELS: Record<AssetClass, string> = {
  stocks: 'Stocks',
  mutual_funds: 'Mutual Funds',
  fd: 'Fixed Deposits',
  ppf: 'PPF',
  epf: 'EPF',
  nps: 'NPS',
  real_estate: 'Real Estate',
};

export const ASSET_CLASS_COLORS: Record<AssetClass, string> = {
  stocks: '#0d9488',
  mutual_funds: '#2563eb',
  fd: '#d97706',
  ppf: '#7c3aed',
  epf: '#059669',
  nps: '#dc2626',
  real_estate: '#b45309',
};

export function formatCurrency(amount: number, symbol: string = '₹'): string {
  return `${symbol}${amount.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function currentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(key: string): string {
  const [year, month] = key.split('-');
  return new Date(Number(year), Number(month) - 1, 1).toLocaleString('en-US', { month: 'short', year: 'numeric' });
}

export function daysUntil(dateStr: string): number {
  const target = new Date(dateStr);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}
