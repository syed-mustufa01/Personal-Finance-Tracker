import { ArrowDownLeft, ArrowUpRight, ChartNoAxesCombined, Gauge, LayoutDashboard, ListOrdered, type LucideIcon, PiggyBank, Repeat, Settings, Tags, Wallet } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

export const NAVIGATION: { heading: string | null; items: NavItem[] }[] = [
  { heading: null, items: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }] },
  {
    heading: 'Money',
    items: [
      { to: '/transactions', label: 'Transactions', icon: ListOrdered },
      { to: '/income', label: 'Income', icon: ArrowDownLeft },
      { to: '/expenses', label: 'Expenses', icon: ArrowUpRight },
      { to: '/recurring', label: 'Recurring', icon: Repeat },
      { to: '/accounts', label: 'Accounts', icon: Wallet },
    ],
  },
  {
    heading: 'Plan',
    items: [
      { to: '/budgets', label: 'Budget planner', icon: Gauge },
      { to: '/goals', label: 'Savings goals', icon: PiggyBank },
      { to: '/categories', label: 'Categories', icon: Tags },
    ],
  },
  {
    heading: 'Review',
    items: [
      { to: '/reports', label: 'Reports', icon: ChartNoAxesCombined },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];
