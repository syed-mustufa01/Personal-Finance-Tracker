import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { PageMeta } from '@/lib/types';

export function Pagination({ meta, onPage, noun }: { meta: PageMeta; onPage: (page: number) => void; noun: string }) {
  if (meta.total === 0) return null;
  const first = (meta.page - 1) * meta.pageSize + 1;
  const last = Math.min(meta.total, meta.page * meta.pageSize);
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-4 border-t px-5 py-3">
      <p className="text-muted-foreground figures text-sm">
        {first}–{last} of {meta.total} {noun}
      </p>
      {meta.totalPages > 1 && (
        <div className="flex gap-1.5">
          <Button variant="outline" size="icon-sm" aria-label="Previous page" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="icon-sm" aria-label="Next page" disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)}>
            <ChevronRight />
          </Button>
        </div>
      )}
    </nav>
  );
}
