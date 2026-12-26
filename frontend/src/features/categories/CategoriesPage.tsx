import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { PageSkeleton } from '@/components/layout/PageSkeleton';
import { CategoryIcon } from '@/components/shared/CategoryIcon';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Field } from '@/components/shared/Field';
import { PageHeader } from '@/components/shared/PageHeader';
import { Panel } from '@/components/shared/Panel';
import { ErrorState } from '@/components/shared/States';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCategories } from '@/hooks/useData';
import { useSave } from '@/hooks/useSave';
import { api, toQuery } from '@/lib/api';
import type { Category, TransactionType } from '@/lib/types';
import { CategoryDialog } from './CategoryDialog';

function DeleteCategory({ category, others, onClose }: { category: Category; others: Category[]; onClose: () => void }) {
  const fallback = others.find((c) => c.isDefault && c.name.startsWith('Other'));
  const [moveTo, setMoveTo] = useState(fallback?.id ?? '');
  const remove = useSave(() => api.delete(`/categories/${category.id}${toQuery({ moveTo })}`), { success: 'Category deleted', onSuccess: onClose });
  const count = category.transactionCount;
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Delete "${category.name}"?`}
      description={count ? `${count} ${count === 1 ? 'transaction uses' : 'transactions use'} it. They are kept and move to another category.` : 'No transactions use it.'}
      confirmLabel="Delete category"
      pending={remove.isPending}
      onConfirm={() => remove.mutate(undefined)}
    >
      {count > 0 && (
        <Field label="Move them to">
          <CategoryChoice value={moveTo} onChange={setMoveTo} options={others} />
        </Field>
      )}
    </ConfirmDialog>
  );
}

function CategoryChoice({ value, onChange, options, ...props }: { value: string; onChange: (id: string) => void; options: Category[]; id?: string }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger {...props}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((c) => (
          <SelectItem key={c.id} value={c.id}>
            {c.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export default function CategoriesPage() {
  const { data: categories, error, refetch } = useCategories();
  const [dialog, setDialog] = useState<{ category?: Category; type: TransactionType } | null>(null);
  const [removing, setRemoving] = useState<Category | null>(null);
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!categories) return <PageSkeleton />;

  const group = (type: TransactionType, title: string) => (
    <Panel
      title={title}
      padded={false}
      className="self-start"
      action={
        <Button variant="outline" size="sm" onClick={() => setDialog({ type })}>
          <Plus /> Add
        </Button>
      }
    >
      <ul className="divide-y border-t">
        {categories
          .filter((c) => c.type === type)
          .map((c) => (
            <li key={c.id} className="flex items-center gap-3 py-2.5 pr-3 pl-5">
              <CategoryIcon icon={c.icon} color={c.color} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <span className="truncate">{c.name}</span>
                  {!c.isDefault && <Badge variant="positive">Yours</Badge>}
                </p>
                <p className="text-muted-foreground figures text-xs">
                  {c.transactionCount} {c.transactionCount === 1 ? 'transaction' : 'transactions'}
                </p>
              </div>
              <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Edit ${c.name}`} onClick={() => setDialog({ category: c, type })}>
                <Pencil />
              </Button>
              {!c.isDefault && (
                <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Delete ${c.name}`} onClick={() => setRemoving(c)}>
                  <Trash2 />
                </Button>
              )}
            </li>
          ))}
      </ul>
    </Panel>
  );

  return (
    <div className="grid gap-6">
      <PageHeader title="Categories" description="How your money is sorted. Add your own next to the standard ones.">
        <Button onClick={() => setDialog({ type: 'EXPENSE' })}>
          <Plus /> New category
        </Button>
      </PageHeader>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {group('EXPENSE', 'Expense categories')}
        {group('INCOME', 'Income categories')}
      </div>
      <CategoryDialog open={dialog !== null} category={dialog?.category} type={dialog?.type ?? 'EXPENSE'} onClose={() => setDialog(null)} />
      {removing && <DeleteCategory category={removing} others={categories.filter((c) => c.type === removing.type && c.id !== removing.id)} onClose={() => setRemoving(null)} />}
    </div>
  );
}
