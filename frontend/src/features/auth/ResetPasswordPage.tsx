import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { Field, PasswordInput } from '@/components/shared/Field';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { api, ApiError } from '@/lib/api';
import { passwordField, showFormError } from '@/lib/forms';
import { AuthLayout, authLink } from './AuthLayout';

const schema = z
  .object({ password: passwordField, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: 'The passwords do not match', path: ['confirm'] });

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { forget } = useAuth();
  // The token comes after the #, so it never reaches a server log.
  const { hash } = useLocation();
  const token = new URLSearchParams(hash.slice(1)).get('token');
  const [expired, setExpired] = useState(!token);
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { password: '', confirm: '' } });
  const { errors } = form.formState;
  const reset = useMutation({
    mutationFn: ({ password }: z.output<typeof schema>) => api.post('/auth/reset-password', { token, password }),
    onSuccess: () => {
      forget();
      toast.success('Your password is changed. Sign in with the new one.');
      void navigate('/login', { replace: true });
    },
    onError: (error) => (error instanceof ApiError && error.code === 'INVALID_TOKEN' ? setExpired(true) : showFormError(form, error)),
  });

  if (expired) {
    return (
      <AuthLayout title="This link no longer works" description="Reset links work once and expire after an hour. Ask for a new one to continue.">
        <Button asChild size="lg" className="w-full">
          <Link to="/forgot-password">Get a new link</Link>
        </Button>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout
      title="Choose a new password"
      description="You will be signed out on all devices."
      footer={
        <Link to="/login" className={authLink}>
          Back to sign in
        </Link>
      }
    >
      <form noValidate onSubmit={form.handleSubmit((v) => reset.mutate(v))} className="grid gap-5">
        <Field label="New password" error={errors.password?.message} hint="At least 10 characters, with a letter and a number">
          <PasswordInput autoComplete="new-password" {...form.register('password')} />
        </Field>
        <Field label="Repeat the new password" error={errors.confirm?.message}>
          <PasswordInput autoComplete="new-password" {...form.register('confirm')} />
        </Field>
        <Button type="submit" size="lg" loading={reset.isPending}>
          Change password
        </Button>
      </form>
    </AuthLayout>
  );
}
