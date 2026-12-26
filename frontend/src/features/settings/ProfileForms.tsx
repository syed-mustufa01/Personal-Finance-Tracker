import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { ImageUp } from 'lucide-react';
import { type ChangeEvent, useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Field, PasswordInput } from '@/components/shared/Field';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ME, useUser } from '@/hooks/useAuth';
import { useSave } from '@/hooks/useSave';
import { api, ApiError, assetUrl } from '@/lib/api';
import { emailField, passwordField, showFormError } from '@/lib/forms';
import { toAvatar } from '@/lib/image';
import type { User } from '@/lib/types';

/** Shows the new profile at once, without waiting for the refetch. */
function useStoreUser() {
  const client = useQueryClient();
  return (user: User) => client.setQueryData(ME, user);
}

export function AvatarForm() {
  const user = useUser();
  const store = useStoreUser();
  const input = useRef<HTMLInputElement>(null);
  const upload = useSave(
    async (file: File) => {
      const body = new FormData();
      body.append('avatar', await toAvatar(file), 'avatar.jpg');
      return api.put<User>('/users/me/avatar', body);
    },
    {
      success: 'Picture updated',
      onSuccess: store,
      onError: (e) => toast.error(e instanceof ApiError || e instanceof Error ? e.message : 'The picture could not be uploaded.'),
    },
  );
  const remove = useSave(() => api.delete<User>('/users/me/avatar'), { success: 'Picture removed', onSuccess: store });
  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Cleared so that choosing the same file again still counts as a change.
    event.target.value = '';
    if (file) upload.mutate(file);
  };
  return (
    <div className="flex flex-wrap items-center gap-5">
      <Avatar name={user.name} src={assetUrl(user.avatarUrl)} className="size-20 text-2xl" />
      <div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" loading={upload.isPending} onClick={() => input.current?.click()}>
            <ImageUp /> {user.avatarUrl ? 'Change picture' : 'Upload picture'}
          </Button>
          {user.avatarUrl && (
            <Button variant="ghost" loading={remove.isPending} onClick={() => remove.mutate(undefined)}>
              Remove
            </Button>
          )}
        </div>
        <p className="text-muted-foreground mt-2 text-xs">PNG, JPEG or WebP. It is cropped to a square.</p>
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} aria-label="Profile picture" onChange={choose} />
      </div>
    </div>
  );
}

const profileSchema = z.object({ name: z.string().trim().min(1, 'Enter your name').max(80, 'Use at most 80 characters'), email: emailField, currentPassword: z.string() });

export function ProfileForm() {
  const user = useUser();
  const store = useStoreUser();
  const form = useForm({ resolver: zodResolver(profileSchema), values: { name: user.name, email: user.email, currentPassword: '' }, resetOptions: { keepDirtyValues: true } });
  const { errors } = form.formState;
  const emailChanged = useWatch({ control: form.control, name: 'email' }).trim().toLowerCase() !== user.email;
  const save = useSave(
    ({ currentPassword, ...v }: z.output<typeof profileSchema>) => api.patch<User>('/users/me', { ...v, currentPassword: emailChanged ? currentPassword : undefined }),
    {
      success: 'Profile saved',
      onSuccess: (next) => {
        store(next);
        form.reset({ name: next.name, email: next.email, currentPassword: '' });
      },
      onError: (e) => showFormError(form, e),
    },
  );
  return (
    <form noValidate onSubmit={form.handleSubmit((v) => save.mutate(v))} className="grid gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Name" error={errors.name?.message}>
          <Input autoComplete="name" {...form.register('name')} />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" {...form.register('email')} />
        </Field>
        {emailChanged && (
          <Field label="Current password" error={errors.currentPassword?.message} hint="Needed to change your email" className="sm:col-start-2">
            <PasswordInput autoComplete="current-password" {...form.register('currentPassword')} />
          </Field>
        )}
      </div>
      <Button type="submit" className="w-fit" loading={save.isPending} disabled={!form.formState.isDirty}>
        Save profile
      </Button>
    </form>
  );
}

const passwordSchema = z
  .object({ currentPassword: z.string().min(1, 'Enter your current password'), newPassword: passwordField, confirm: z.string() })
  .refine((v) => v.newPassword === v.confirm, { message: 'The passwords do not match', path: ['confirm'] });

export function PasswordForm() {
  const form = useForm({ resolver: zodResolver(passwordSchema), defaultValues: { currentPassword: '', newPassword: '', confirm: '' } });
  const { errors } = form.formState;
  const save = useSave(({ confirm: _, ...body }: z.output<typeof passwordSchema>) => api.post('/users/me/password', body), {
    success: 'Password changed. Other devices are signed out.',
    onSuccess: () => form.reset(),
    onError: (e) => showFormError(form, e),
  });
  return (
    <form noValidate onSubmit={form.handleSubmit((v) => save.mutate(v))} className="grid gap-4">
      <Field label="Current password" error={errors.currentPassword?.message} className="sm:max-w-[calc(50%-0.5rem)]">
        <PasswordInput autoComplete="current-password" {...form.register('currentPassword')} />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="New password" error={errors.newPassword?.message} hint="At least 10 characters, with a letter and a number">
          <PasswordInput autoComplete="new-password" {...form.register('newPassword')} />
        </Field>
        <Field label="Repeat the new password" error={errors.confirm?.message}>
          <PasswordInput autoComplete="new-password" {...form.register('confirm')} />
        </Field>
      </div>
      <Button type="submit" className="w-fit" loading={save.isPending}>
        Change password
      </Button>
    </form>
  );
}
