import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation, useSearchParams } from 'react-router';
import { PageSkeleton } from '@/components/layout/PageSkeleton';
import { ErrorState } from '@/components/shared/States';
import { LandingPage } from '@/features/landing/LandingPage';
import { NotFoundPage } from '@/features/landing/NotFoundPage';
import { useAuth } from '@/hooks/useAuth';
import { safeNext } from '@/lib/navigation';

const AppLayout = lazy(() => import('@/components/layout/AppLayout'));
const LoginPage = lazy(() => import('@/features/auth/LoginPage'));
const RegisterPage = lazy(() => import('@/features/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('@/features/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('@/features/auth/ResetPasswordPage'));
const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'));
const TransactionsPage = lazy(() => import('@/features/transactions/TransactionsPage'));
const RecurringPage = lazy(() => import('@/features/recurring/RecurringPage'));
const BudgetsPage = lazy(() => import('@/features/budgets/BudgetsPage'));
const GoalsPage = lazy(() => import('@/features/goals/GoalsPage'));
const AccountsPage = lazy(() => import('@/features/accounts/AccountsPage'));
const CategoriesPage = lazy(() => import('@/features/categories/CategoriesPage'));
const ReportsPage = lazy(() => import('@/features/reports/ReportsPage'));
const NotificationsPage = lazy(() => import('@/features/notifications/NotificationsPage'));
const ProfilePage = lazy(() => import('@/features/settings/ProfilePage'));
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'));

const Waiting = () => (
  <div className="mx-auto max-w-[84rem] p-8">
    <PageSkeleton />
  </div>
);

function ProtectedRoute() {
  const { user, isLoading, error, retry, leftByChoice } = useAuth();
  const { pathname, search } = useLocation();
  if (isLoading) return <Waiting />;
  if (error) {
    return (
      <div className="mx-auto max-w-xl p-8">
        <ErrorState error={error} onRetry={retry} />
      </div>
    );
  }
  if (!user) return <Navigate to={leftByChoice ? '/login' : `/login?next=${encodeURIComponent(pathname + search)}`} replace />;
  return <Outlet />;
}

/** Signed-in users have no use for the sign-in pages. This also sends people on right after they sign in. */
function GuestRoute() {
  const { user, isLoading } = useAuth();
  const [params] = useSearchParams();
  if (isLoading) return <Waiting />;
  return user ? <Navigate to={safeNext(params.get('next'))} replace /> : <Outlet />;
}

export function AppRoutes() {
  return (
    <Suspense fallback={<Waiting />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/transactions" element={<TransactionsPage key="all" />} />
            <Route path="/income" element={<TransactionsPage key="income" type="INCOME" />} />
            <Route path="/expenses" element={<TransactionsPage key="expenses" type="EXPENSE" />} />
            <Route path="/recurring" element={<RecurringPage />} />
            <Route path="/budgets" element={<BudgetsPage />} />
            <Route path="/goals" element={<GoalsPage />} />
            <Route path="/accounts" element={<AccountsPage />} />
            <Route path="/categories" element={<CategoriesPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
