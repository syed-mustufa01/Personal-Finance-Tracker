import { type ReactNode, useEffect } from 'react';
import { Link } from 'react-router';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { Logo } from '@/components/shared/Logo';

const LEDGER = [
  ['Salary', '+4,850.00', 'Income'],
  ['Apartment rent', '−1,380.00', 'Expense'],
  ['Checking to travel card', '612.40', 'Transfer, not spending'],
  ['Emergency fund', '450.00', 'Saved, not spending'],
] as const;

/** The left side shows what makes the app's numbers trustworthy, with sample figures. */
function Aside() {
  return (
    <aside className="bg-navy text-navy-foreground hidden flex-col justify-between p-10 lg:flex xl:p-14">
      <Link to="/" className="focus-visible:ring-mint w-fit rounded-md outline-none focus-visible:ring-2">
        <Logo />
      </Link>
      <div className="max-w-md">
        <p className="text-3xl leading-tight font-extrabold tracking-tight text-balance xl:text-4xl">Every amount is counted once, in the right place.</p>
        <dl className="border-navy-line mt-10 border-t">
          {LEDGER.map(([name, amount, kind]) => (
            <div key={name} className="border-navy-line flex items-baseline justify-between gap-6 border-b py-3.5">
              <dt>
                <span className="block font-semibold">{name}</span>
                <span className="text-navy-muted text-sm">{kind}</span>
              </dt>
              <dd className={amount.startsWith('+') ? 'text-mint figures font-semibold' : 'figures font-semibold'}>{amount}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="text-navy-muted text-sm">Sample figures</p>
    </aside>
  );
}

export function AuthLayout({ title, description, children, footer }: { title: string; description: ReactNode; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    document.title = `${title} | Mizan`;
  }, [title]);
  return (
    <div className="bg-card grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <Aside />
      <div className="flex flex-col px-5 py-5 sm:px-10">
        <div className="flex items-center justify-between lg:justify-end">
          <Link to="/" className="rounded-md lg:hidden">
            <Logo />
          </Link>
          <ThemeToggle />
        </div>
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-8">
          <h1 className="text-3xl font-extrabold">{title}</h1>
          <p className="text-muted-foreground mt-2">{description}</p>
          <div className="mt-8">{children}</div>
          {footer && <p className="text-muted-foreground mt-8 text-sm">{footer}</p>}
        </main>
      </div>
    </div>
  );
}

export const authLink = 'text-primary focus-visible:ring-ring/45 rounded-sm font-semibold underline-offset-4 outline-none hover:underline focus-visible:ring-[3px]';
