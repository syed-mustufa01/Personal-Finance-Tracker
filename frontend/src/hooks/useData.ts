import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { Account, Budget, BudgetSummary, Category, Goal, Recurring } from '@/lib/types';

/** Shared lists. Each is one cache entry, however many components use it. */
export const useAccounts = () => useQuery({ queryKey: ['accounts'], queryFn: () => api.get<Account[]>('/accounts') });
export const useCategories = () => useQuery({ queryKey: ['categories'], queryFn: () => api.get<Category[]>('/categories') });
export const useGoals = () => useQuery({ queryKey: ['goals'], queryFn: () => api.get<Goal[]>('/goals') });
export const useRecurring = () => useQuery({ queryKey: ['recurring'], queryFn: () => api.get<Recurring[]>('/recurring') });
export const useBudgets = () => useQuery({ queryKey: ['budgets'], queryFn: () => api.get<BudgetSummary[]>('/budgets') });
export const useBudget = (month: string) =>
  useQuery({ queryKey: ['budgets', month], queryFn: () => api.get<{ budget: Budget | null }>(`/budgets/month/${month}`).then((r) => r.budget) });
