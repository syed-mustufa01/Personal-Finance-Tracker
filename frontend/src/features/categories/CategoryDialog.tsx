import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { CategoryIcon } from '@/components/shared/CategoryIcon';
import { Field } from '@/components/shared/Field';
import { ColorPicker, IconPicker } from '@/components/shared/StylePickers';
import { TypeSwitch } from '@/components/shared/TypeSwitch';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useSave } from '@/hooks/useSave';
import { api } from '@/lib/api';
import { showFormError } from '@/lib/forms';
import type { Category, TransactionType } from '@/lib/types';

const schema = z.object({
  type: z.enum(['INCOME', 'EXPENSE']),
  name: z.string().trim().min(1, 'Give the category a name').max(40, 'Use at most 40 characters'),
  icon: z.string(),
  color: z.string(),
});

function CategoryForm({ category, type, onDone }: { category?: Category; type: TransactionType; onDone: () => void }) {
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { type: category?.type ?? type, name: category?.name ?? '', icon: category?.icon ?? 'tag', color: category?.color ?? '#0e8fa3' },
  });
  const [icon, color] = useWatch({ control: form.control, name: ['icon', 'color'] });
  const save = useSave(({ type: newType, ...values }: z.output<typeof schema>) => (category ? api.patch(`/categories/${category.id}`, values) : api.post('/categories', { ...values, type: newType })), {
    success: category ? 'Category updated' : 'Category created',
    onSuccess: onDone,
    onError: (e) => showFormError(form, e),
  });
  return (
    <form noValidate onSubmit={form.handleSubmit((v) => save.mutate(v))} className="grid gap-5">
      {!category && <Controller control={form.control} name="type" render={({ field }) => <TypeSwitch value={field.value} onChange={field.onChange} />} />}
      <div className="flex items-end gap-3">
        <CategoryIcon icon={icon} color={color} className="size-10" />
        <Field label="Name" error={form.formState.errors.name?.message} className="flex-1">
          <Input autoComplete="off" readOnly={category?.isDefault} className="read-only:opacity-60" {...form.register('name')} />
        </Field>
      </div>
      <Controller control={form.control} name="icon" render={({ field }) => <Field label="Icon"><IconPicker value={field.value} onChange={field.onChange} /></Field>} />
      <Controller control={form.control} name="color" render={({ field }) => <Field label="Color"><ColorPicker value={field.value} onChange={field.onChange} /></Field>} />
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          {category ? 'Save changes' : 'Create category'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function CategoryDialog({ open, category, type, onClose }: { open: boolean; category?: Category; type: TransactionType; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{category ? `Edit ${category.name}` : 'New category'}</DialogTitle>
          <DialogDescription>
            {category?.isDefault ? 'Default categories keep their name. Icon and color are yours to change.' : 'The icon and color show in lists and charts.'}
          </DialogDescription>
        </DialogHeader>
        <CategoryForm category={category} type={type} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}
