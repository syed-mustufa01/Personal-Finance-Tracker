import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, FileSpreadsheet, FileText } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { PageSkeleton } from '@/components/layout/PageSkeleton';
import { MonthStepper } from '@/components/shared/MonthStepper';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/States';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useFormat } from '@/hooks/useAuth';
import { useDownload } from '@/hooks/useDownload';
import { api } from '@/lib/api';
import { presetRange, type Range } from '@/lib/dates';
import type { Report } from '@/lib/types';
import { cn } from '@/lib/utils';
import { ReportView } from './ReportView';

type Kind = 'month' | 'year' | 'custom';

export default function ReportsPage() {
  const { today } = useFormat();
  const [params] = useSearchParams();
  const thisMonth = today.slice(0, 7);
  const thisYear = Number(today.slice(0, 4));
  // A notification links straight to the month it is about.
  const linked = params.get('month') ?? '';
  const [kind, setKind] = useState<Kind>('month');
  const [month, setMonth] = useState(/^\d{4}-(0[1-9]|1[0-2])$/.test(linked) ? linked : thisMonth);
  const [year, setYear] = useState(thisYear);
  const [range, setRange] = useState<Range>(() => presetRange('last-3-months', today));

  const rangeError = !range.from || !range.to ? 'Choose both dates' : range.from > range.to ? 'The end date is before the start date' : null;
  const request =
    kind === 'month' ? { path: '/reports/monthly', query: { month } } : kind === 'year' ? { path: '/reports/annual', query: { year } } : { path: '/reports/custom', query: { ...range } };

  const { data, error, isPlaceholderData, refetch } = useQuery({
    queryKey: ['reports', request],
    queryFn: () => api.get<Report>(request.path, request.query),
    enabled: kind !== 'custom' || !rangeError,
    placeholderData: keepPreviousData,
  });
  const download = useDownload();
  const save = (format: 'pdf' | 'csv') =>
    data && download.mutate({ path: '/reports/export', query: { from: data.from, to: data.to, format }, filename: `mizan-report-${data.from}-to-${data.to}.${format}` });
  const busy = (format: string) => download.isPending && download.variables.filename.endsWith(format);

  return (
    <div className="grid gap-6">
      <PageHeader title="Reports" description="Every figure here is worked out from your own records.">
        <Button variant="outline" disabled={!data || isPlaceholderData} loading={busy('csv')} onClick={() => save('csv')}>
          <FileSpreadsheet /> CSV
        </Button>
        <Button disabled={!data || isPlaceholderData} loading={busy('pdf')} onClick={() => save('pdf')}>
          <FileText /> Download PDF
        </Button>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={kind} onValueChange={(v) => setKind(v as Kind)}>
          <TabsList aria-label="Period">
            <TabsTrigger value="month">Month</TabsTrigger>
            <TabsTrigger value="year">Year</TabsTrigger>
            <TabsTrigger value="custom">Custom</TabsTrigger>
          </TabsList>
        </Tabs>
        {kind === 'month' && <MonthStepper month={month} onChange={setMonth} max={thisMonth} />}
        {kind === 'year' && (
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="icon" aria-label="Previous year" disabled={year <= 1970} onClick={() => setYear(year - 1)}>
              <ChevronLeft />
            </Button>
            <span aria-live="polite" className="figures bg-card flex h-10 min-w-24 items-center justify-center rounded-md border text-sm font-semibold">
              {year}
            </span>
            <Button variant="outline" size="icon" aria-label="Next year" disabled={year >= thisYear} onClick={() => setYear(year + 1)}>
              <ChevronRight />
            </Button>
          </div>
        )}
        {kind === 'custom' && (
          <div className="flex flex-wrap items-center gap-2">
            <Input type="date" aria-label="From" className="w-40" value={range.from} max={today} onChange={(e) => setRange({ ...range, from: e.target.value })} />
            <span className="text-muted-foreground text-sm">to</span>
            <Input type="date" aria-label="To" className="w-40" value={range.to} max={today} onChange={(e) => setRange({ ...range, to: e.target.value })} />
            {rangeError && (
              <p role="alert" className="text-destructive text-sm font-medium">
                {rangeError}
              </p>
            )}
          </div>
        )}
      </div>

      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <PageSkeleton />
      ) : (
        <div className={cn('transition-opacity', isPlaceholderData && 'opacity-60')} aria-busy={isPlaceholderData}>
          <ReportView report={data} />
        </div>
      )}
    </div>
  );
}
