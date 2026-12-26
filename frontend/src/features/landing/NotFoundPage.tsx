import { useEffect } from 'react';
import { Link } from 'react-router';
import { Logo } from '@/components/shared/Logo';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';

export function NotFoundPage() {
  const { user } = useAuth();
  useEffect(() => {
    document.title = 'Page not found | Mizan';
  }, []);
  return (
    <main className="bg-navy text-navy-foreground grid min-h-dvh place-items-center px-6 py-16">
      <div className="w-full max-w-md">
        <Logo />
        <dl className="border-navy-line figures mt-12 border-y text-lg">
          <div className="border-navy-line flex justify-between border-b py-3">
            <dt className="text-navy-muted">Pages you asked for</dt>
            <dd className="font-semibold">1</dd>
          </div>
          <div className="border-navy-line flex justify-between border-b py-3">
            <dt className="text-navy-muted">Pages found here</dt>
            <dd className="font-semibold">0</dd>
          </div>
          <div className="flex justify-between py-3">
            <dt className="text-navy-muted">Error</dt>
            <dd className="text-mint font-semibold">404</dd>
          </div>
        </dl>
        <h1 className="mt-8 text-3xl font-extrabold">This page does not add up</h1>
        <p className="text-navy-muted mt-2">The address may be mistyped, or the page has moved.</p>
        <Button asChild variant="mint" size="lg" className="mt-8">
          <Link to={user ? '/dashboard' : '/'}>{user ? 'Back to the dashboard' : 'Back to the start'}</Link>
        </Button>
      </div>
    </main>
  );
}
