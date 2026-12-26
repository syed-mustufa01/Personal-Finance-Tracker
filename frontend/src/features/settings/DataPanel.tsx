import { zodResolver } from '@hookform/resolvers/zod';
import { Download, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { Field, PasswordInput } from '@/components/shared/Field';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/hooks/useAuth';
import { useDownload } from '@/hooks/useDownload';
import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { showFormError } from '@/lib/forms';

const schema = z.object({ password: z.string().min(1, 'Enter your password') });

function DeleteAccount({ onClose }: { onClose: () => void }) {
  const { forget } = useAuth();
  const navigate = useNavigate();
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { password: '' } });
  const remove = useMutation({
    mutationFn: (body: z.output<typeof schema>) => api.delete('/users/me', body),
    onSuccess: async () => {
      await navigate('/', { replace: true });
      forget();
      toast.success('Your account and all of its data are deleted.');
    },
    onError: (e) => showFormError(form, e),
  });
  return (
    <form noValidate onSubmit={form.handleSubmit((v) => remove.mutate(v))} className="grid gap-5">
      <Field label="Your password" error={form.formState.errors.password?.message}>
        <PasswordInput autoComplete="current-password" {...form.register('password')} />
      </Field>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Keep my account
        </Button>
        <Button type="submit" variant="destructive" loading={remove.isPending}>
          Delete everything
        </Button>
      </DialogFooter>
    </form>
  );
}

export function DataPanel() {
  const download = useDownload();
  const [deleting, setDeleting] = useState(false);
  return (
    <div className="divide-y">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5">
        <div className="max-w-md">
          <p className="text-sm font-semibold">Export your data</p>
          <p className="text-muted-foreground mt-1 text-sm">Everything you entered, in one JSON file.</p>
        </div>
        <Button variant="outline" loading={download.isPending} onClick={() => download.mutate({ path: '/users/me/export', filename: 'mizan-data.json' })}>
          <Download /> Export
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 pt-5">
        <div className="max-w-md">
          <p className="text-sm font-semibold">Delete your account</p>
          <p className="text-muted-foreground mt-1 text-sm">Removes your profile and every record at once. This cannot be undone.</p>
        </div>
        <Button variant="destructive" onClick={() => setDeleting(true)}>
          <Trash2 /> Delete account
        </Button>
      </div>
      <Dialog open={deleting} onOpenChange={setDeleting}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription>
              All transactions, accounts, budgets, goals and reports are removed for good. Export your data first if you may need it.
            </DialogDescription>
          </DialogHeader>
          <DeleteAccount onClose={() => setDeleting(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
