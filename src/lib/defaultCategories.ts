import { Category } from './types';

export const DEFAULT_EXPENSE_CATEGORIES: Omit<Category, 'id' | 'user_id' | 'parent_id' | 'created_at'>[] = [
  { name: 'Food & Dining', color: '#f97316', icon: 'Utensils', type: 'expense' },
  { name: 'Transport', color: '#3b82f6', icon: 'Car', type: 'expense' },
  { name: 'Housing', color: '#8b5cf6', icon: 'Home', type: 'expense' },
  { name: 'Utilities', color: '#6b7280', icon: 'Zap', type: 'expense' },
  { name: 'Healthcare', color: '#ec4899', icon: 'Heart', type: 'expense' },
  { name: 'Shopping', color: '#f59e0b', icon: 'ShoppingBag', type: 'expense' },
  { name: 'Entertainment', color: '#10b981', icon: 'Tv', type: 'expense' },
  { name: 'Education', color: '#6366f1', icon: 'BookOpen', type: 'expense' },
  { name: 'Personal Care', color: '#f43f5e', icon: 'Sparkles', type: 'expense' },
  { name: 'Travel', color: '#0ea5e9', icon: 'Plane', type: 'expense' },
  { name: 'Insurance', color: '#64748b', icon: 'Shield', type: 'expense' },
  { name: 'Subscriptions', color: '#84cc16', icon: 'RefreshCw', type: 'expense' },
  { name: 'Investment', color: '#0d9488', icon: 'TrendingUp', type: 'expense' },
  { name: 'EMI / Loan', color: '#dc2626', icon: 'CreditCard', type: 'expense' },
  { name: 'Gifts & Donations', color: '#d946ef', icon: 'Gift', type: 'expense' },
  { name: 'Others', color: '#94a3b8', icon: 'MoreHorizontal', type: 'expense' },
];

export const DEFAULT_INCOME_CATEGORIES: Omit<Category, 'id' | 'user_id' | 'parent_id' | 'created_at'>[] = [
  { name: 'Salary', color: '#059669', icon: 'Briefcase', type: 'income' },
  { name: 'Freelance', color: '#0d9488', icon: 'Code', type: 'income' },
  { name: 'Business', color: '#2563eb', icon: 'Building', type: 'income' },
  { name: 'Investment Returns', color: '#7c3aed', icon: 'TrendingUp', type: 'income' },
  { name: 'Rental Income', color: '#b45309', icon: 'Home', type: 'income' },
  { name: 'Bonus', color: '#d97706', icon: 'Award', type: 'income' },
  { name: 'Gift Received', color: '#db2777', icon: 'Gift', type: 'income' },
  { name: 'Other Income', color: '#6b7280', icon: 'PlusCircle', type: 'income' },
];

export const CURRENCIES = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar' },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham' },
];
