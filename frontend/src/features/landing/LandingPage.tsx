import { motion } from 'framer-motion';
import { ArrowRight, Check, Minus } from 'lucide-react';
import { type ReactNode, useEffect } from 'react';
import { Link } from 'react-router';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { Logo } from '@/components/shared/Logo';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/lib/utils';

const container = 'mx-auto w-full max-w-[76rem] px-5 sm:px-8';

/** Pictures of the real app with its demo data, in the visitor's theme. */
function Shot({ name, alt, width, height, className, eager }: { name: string; alt: string; width: number; height: number; className?: string; eager?: boolean }) {
  const { isDark } = useTheme();
  return (
    <img
      src={`${import.meta.env.BASE_URL}landing/${name}-${isDark ? 'dark' : 'light'}.webp`}
      alt={alt}
      width={width}
      height={height}
      loading={eager ? 'eager' : 'lazy'}
      className={cn('h-auto w-full', className)}
    />
  );
}

const FEATURES: { title: string; text: string; points: string[]; shot: { name: string; alt: string; width: number; height: number } }[] = [
  {
    title: 'A budget that speaks up in time',
    text: 'Set a total for the month and limits for the categories that tend to run away. You hear from Mizan at 80%, not after the fact.',
    points: ['Limits per category', 'A daily amount that is still safe to spend', 'Last month copied in one click'],
    shot: { name: 'budget', alt: 'The budget planner with limits for housing, food and other categories', width: 1200, height: 860 },
  },
  {
    title: 'Goals you can see getting closer',
    text: 'Give each goal a target and a date, and Mizan tells you what to put aside each month. Take money out again whenever life asks for it.',
    points: ['Several goals side by side', 'Monthly amount worked out for you', 'Linked to the account the money leaves'],
    shot: { name: 'goals', alt: 'Savings goals for an emergency fund, a vacation and a home', width: 1200, height: 860 },
  },
  {
    title: 'Reports that answer the question',
    text: 'Any month, any year or any dates you choose, compared with the period before. Download it as a PDF to share or a CSV to work with.',
    points: ['Income, expense and cash flow trends', 'Every category against last time', 'PDF and CSV downloads'],
    shot: { name: 'reports', alt: 'A report with income, expenses, savings rate and a monthly chart', width: 1200, height: 860 },
  },
];

const COUNTING: { what: string; example: string; income: boolean; spending: boolean; note: string }[] = [
  { what: 'Your salary arrives', example: '4,850.00', income: true, spending: false, note: 'Income' },
  { what: 'You buy groceries', example: '64.20', income: false, spending: true, note: 'Spending' },
  { what: 'You pay the card bill', example: '612.40', income: false, spending: false, note: 'A transfer. The purchases already counted.' },
  { what: 'You take out cash', example: '100.00', income: false, spending: false, note: 'A transfer, until you spend it' },
  { what: 'You save for a vacation', example: '180.00', income: false, spending: false, note: 'Still yours, in a goal' },
];

const Mark = ({ yes, label }: { yes: boolean; label: string }) =>
  yes ? <Check className="text-primary mx-auto size-5" strokeWidth={2.5} aria-label={`Counts as ${label}`} /> : <Minus className="text-muted-foreground/60 mx-auto size-5" aria-label={`Does not count as ${label}`} />;

const BENEFITS = [
  ['Yours alone', 'Your records are visible to your account only. No bank login is asked for, and nothing is shared or sold.'],
  ['Exact to the cent', 'Amounts are stored as exact decimals, and balances are always worked out from the entries behind them.'],
  ['Less typing', 'Salary, rent and subscriptions repeat by themselves on the right day, even on the 31st.'],
  ['Free to leave', 'Export everything as one file at any time, or delete your account and all of its data yourself.'],
] as const;

function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.45, ease: 'easeOut' }} className={className}>
      {children}
    </motion.div>
  );
}

function Header({ signedIn }: { signedIn: boolean }) {
  const link = 'text-navy-muted rounded-sm text-sm font-semibold transition-colors outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-mint';
  return (
    <header className={cn(container, 'flex h-18 items-center gap-8')}>
      <Link to="/" className="focus-visible:ring-mint rounded-md outline-none focus-visible:ring-2">
        <Logo />
      </Link>
      <nav aria-label="On this page" className="hidden gap-6 md:flex">
        <a href="#features" className={link}>
          Features
        </a>
        <a href="#counting" className={link}>
          How it counts
        </a>
        <a href="#benefits" className={link}>
          Why Mizan
        </a>
      </nav>
      <div className="ml-auto flex items-center gap-1.5 sm:gap-3">
        <ThemeToggle className="hover:bg-navy-raised text-navy-muted hover:text-white" />
        {signedIn ? (
          <Button asChild variant="mint">
            <Link to="/dashboard">Open dashboard</Link>
          </Button>
        ) : (
          <>
            <Link to="/login" className={cn(link, 'px-2 py-2')}>
              Sign in
            </Link>
            <Button asChild variant="mint" className="hidden sm:inline-flex">
              <Link to="/register">Get started</Link>
            </Button>
          </>
        )}
      </div>
    </header>
  );
}

export function LandingPage() {
  const { user } = useAuth();
  const start = user ? '/dashboard' : '/register';
  useEffect(() => {
    document.title = 'Mizan | Personal finance tracker';
  }, []);
  return (
    <div className="bg-card">
      <div className="bg-navy text-navy-foreground relative">
        <Header signedIn={Boolean(user)} />
        <div className={cn(container, 'pt-14 pb-56 sm:pt-20 sm:pb-80 lg:pb-[26rem]')}>
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="grid items-end gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
            <h1 className="text-[2.6rem] leading-[1.05] font-extrabold tracking-[-0.03em] sm:text-6xl lg:text-7xl">Know where your money went. Decide where it goes.</h1>
            <div>
              <p className="text-navy-muted max-w-md text-lg">Mizan is the balance of your financial life: income, spending, budgets and savings in one clear picture.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button asChild variant="mint" size="lg">
                  <Link to={start}>
                    {user ? 'Open dashboard' : 'Create your account'} <ArrowRight />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="ghost" className="border-navy-line hover:bg-navy-raised border hover:text-white">
                  <a href="#features">See what it does</a>
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      <main>
        <motion.figure initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1 }} className={cn(container, 'relative -mt-44 sm:-mt-64 lg:-mt-[22rem]')}>
          <Shot name="dashboard" alt="The Mizan dashboard with the total balance, income and expenses, spending by category and budgets" width={1440} height={960} eager className="rounded-xl border shadow-2xl shadow-[#0b1f3a]/25" />
          <figcaption className="text-muted-foreground mt-3 text-sm">The dashboard, with sample data</figcaption>
        </motion.figure>

        <section id="features" aria-label="Features" className={cn(container, 'grid scroll-mt-8 gap-20 py-20 sm:gap-28 sm:py-28')}>
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
              <div className={cn('lg:col-span-5', i % 2 === 1 && 'lg:order-last')}>
                <h2 className="text-3xl leading-tight font-extrabold sm:text-4xl">{f.title}</h2>
                <p className="text-muted-foreground mt-4 text-lg">{f.text}</p>
                <ul className="mt-6 grid gap-2.5">
                  {f.points.map((p) => (
                    <li key={p} className="flex items-start gap-3 font-medium">
                      <Check className="text-primary mt-1 size-4 shrink-0" strokeWidth={3} aria-hidden /> {p}
                    </li>
                  ))}
                </ul>
              </div>
              <Shot {...f.shot} className="rounded-xl border shadow-lg lg:col-span-7" />
            </Reveal>
          ))}
        </section>

        <section id="counting" className="bg-background scroll-mt-8 border-y py-20 sm:py-28">
          <Reveal className={container}>
            <h2 className="max-w-2xl text-3xl leading-tight font-extrabold sm:text-4xl">Moving money is not spending it</h2>
            <p className="text-muted-foreground mt-4 max-w-2xl text-lg">Many trackers count a card payment twice, or show savings as an expense. Mizan keeps the three apart, so your totals can be trusted.</p>
            <div className="bg-card mt-10 overflow-hidden rounded-xl border">
              <table className="w-full text-left text-sm sm:text-base">
                <thead>
                  <tr className="text-muted-foreground border-b text-xs sm:text-sm">
                    <th scope="col" className="px-4 py-3 font-semibold sm:px-6">
                      What happens
                    </th>
                    <th scope="col" className="hidden px-4 py-3 text-right font-semibold md:table-cell">
                      Amount
                    </th>
                    <th scope="col" className="px-2 py-3 text-center font-semibold sm:px-4">
                      Income
                    </th>
                    <th scope="col" className="px-2 py-3 text-center font-semibold sm:px-4">
                      Spending
                    </th>
                    <th scope="col" className="hidden px-4 py-3 font-semibold sm:px-6 lg:table-cell">
                      Recorded as
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {COUNTING.map((row) => (
                    <tr key={row.what}>
                      <th scope="row" className="px-4 py-4 font-semibold sm:px-6">
                        {row.what}
                        <span className="text-muted-foreground block text-sm font-normal lg:hidden">{row.note}</span>
                      </th>
                      <td className="figures hidden px-4 py-4 text-right md:table-cell">{row.example}</td>
                      <td className="px-2 py-4 sm:px-4">
                        <Mark yes={row.income} label="income" />
                      </td>
                      <td className="px-2 py-4 sm:px-4">
                        <Mark yes={row.spending} label="spending" />
                      </td>
                      <td className="text-muted-foreground hidden px-4 py-4 sm:px-6 lg:table-cell">{row.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
        </section>

        <section id="benefits" className="scroll-mt-8 py-20 sm:py-28">
          <Reveal className={container}>
            <h2 className="text-3xl leading-tight font-extrabold sm:text-4xl">Quiet, careful and on your side</h2>
            <dl className="mt-10 grid gap-x-12 border-t sm:grid-cols-2">
              {BENEFITS.map(([title, text]) => (
                <div key={title} className="border-b py-7">
                  <dt className="text-lg font-bold">{title}</dt>
                  <dd className="text-muted-foreground mt-2 max-w-md">{text}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </section>
      </main>

      <div className="bg-navy text-navy-foreground">
        <div className={cn(container, 'flex flex-col items-start justify-between gap-8 py-16 sm:py-20 lg:flex-row lg:items-center')}>
          <h2 className="max-w-2xl text-3xl leading-tight font-extrabold sm:text-4xl">Start with what you spent today. The picture builds from there.</h2>
          <Button asChild variant="mint" size="lg">
            <Link to={start}>
              {user ? 'Open dashboard' : 'Create your account'} <ArrowRight />
            </Link>
          </Button>
        </div>
        <footer className={cn(container, 'border-navy-line text-navy-muted flex flex-wrap items-center justify-between gap-4 border-t py-6 text-sm')}>
          <p>Mizan, a personal finance tracker. A portfolio project.</p>
          <p>"Mizan" means balance, or a pair of scales.</p>
        </footer>
      </div>
    </div>
  );
}
