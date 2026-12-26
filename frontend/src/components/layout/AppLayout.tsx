import { Gauge, LayoutDashboard, ListOrdered, Menu, Plus } from 'lucide-react';
import { Suspense, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Logo } from '@/components/shared/Logo';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { TransactionDialogProvider, useTransactionDialog } from '@/features/transactions/TransactionDialog';
import { useStoredFlag } from '@/hooks/useStored';
import { cn } from '@/lib/utils';
import { PageSkeleton } from './PageSkeleton';
import { Sidebar, SidebarContent } from './Sidebar';
import { ThemeToggle } from './ThemeToggle';
import { UserMenu } from './UserMenu';

function MobileNav({ onMenu }: { onMenu: () => void }) {
  const { openNew } = useTransactionDialog();
  const tab = 'text-muted-foreground flex h-14 flex-col items-center justify-center gap-1 text-[0.6875rem] font-semibold outline-none focus-visible:bg-accent';
  const link = (to: string, label: string, Icon: typeof Menu) => (
    <NavLink to={to} className={({ isActive }) => cn(tab, isActive && 'text-primary')}>
      <Icon className="size-5" aria-hidden /> {label}
    </NavLink>
  );
  return (
    <nav aria-label="Shortcuts" className="bg-card fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t pb-[env(safe-area-inset-bottom)] lg:hidden">
      {link('/dashboard', 'Home', LayoutDashboard)}
      {link('/transactions', 'Activity', ListOrdered)}
      <div className="grid place-items-center">
        <Button size="icon" className="size-12 rounded-full" aria-label="Add transaction" onClick={() => openNew()}>
          <Plus className="size-5" />
        </Button>
      </div>
      {link('/budgets', 'Budgets', Gauge)}
      <button type="button" className={tab} onClick={onMenu}>
        <Menu className="size-5" aria-hidden /> Menu
      </button>
    </nav>
  );
}

function AddButton() {
  const { openNew } = useTransactionDialog();
  return (
    <Button className="mr-1 hidden lg:inline-flex" onClick={() => openNew()}>
      <Plus /> Add transaction
    </Button>
  );
}

export default function AppLayout() {
  const [collapsed, setCollapsed] = useStoredFlag('sidebar-collapsed');
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  return (
    <TransactionDialogProvider>
      <a href="#main" className="bg-primary text-primary-foreground sr-only z-50 rounded-md px-4 py-2 font-semibold focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      <div className="flex min-h-dvh">
        <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetContent className="bg-navy">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <SheetDescription className="sr-only">All pages of the app</SheetDescription>
            <SidebarContent onNavigate={() => setMenuOpen(false)} />
          </SheetContent>
        </Sheet>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="bg-background/90 sticky top-0 z-20 flex h-16 items-center gap-1 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
            <Link to="/dashboard" className="rounded-md lg:hidden" aria-label="Mizan, go to the dashboard">
              <Logo />
            </Link>
            <div className="ml-auto flex items-center gap-1">
              <AddButton />
              <ThemeToggle />
              <NotificationBell />
              <UserMenu />
            </div>
          </header>
          <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[84rem] flex-1 px-4 pt-2 pb-28 outline-none sm:px-6 lg:px-8 lg:pb-12">
            {/* A new page fades in once. The key restarts it on navigation. */}
            <div key={pathname} className="animate-in fade-in-0 slide-in-from-bottom-1 duration-300">
              <Suspense fallback={<PageSkeleton />}>
                <Outlet />
              </Suspense>
            </div>
          </main>
        </div>
      </div>
      <MobileNav onMenu={() => setMenuOpen(true)} />
    </TransactionDialogProvider>
  );
}
