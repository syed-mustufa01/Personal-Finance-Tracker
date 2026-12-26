import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { CurrencySelect } from '@/components/shared/CurrencySelect';
import { Field, PasswordInput } from '@/components/shared/Field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { emailField, passwordField, showFormError } from '@/lib/forms';
import type { Currency, User } from '@/lib/types';
import { AuthLayout, authLink } from './AuthLayout';

const schema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(80, 'Use at most 80 characters'),
  email: emailField,
  password: passwordField,
  currency: z.string(),
});

/** A first guess from the device's time zone. The user can change it here and later. */
function likelyCurrency(timezone: string): Currency {
  const byZone: [RegExp, Currency][] = [
    [/^Asia\/Karachi$/, 'PKR'],
    [/^Asia\/(Kolkata|Calcutta)$/, 'INR'],
    [/^Asia\/Dubai$/, 'AED'],
    [/^Europe\/London$/, 'GBP'],
    [/^Europe\/(Berlin|Paris|Madrid|Rome|Amsterdam|Vienna|Brussels|Dublin|Lisbon|Athens|Helsinki)$/, 'EUR'],
    [/^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina)$/, 'CAD'],
  ];
  return byZone.find(([zone]) => zone.test(timezone))?.[1] ?? 'USD';
}

export default function RegisterPage() {
  const { signIn } = useAuth();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', password: '', currency: likelyCurrency(timezone) as string } });
  const { errors } = form.formState;
  const create = useMutation({
    mutationFn: (values: z.output<typeof schema>) => api.post<User>('/auth/register', { ...values, timezone }),
    // The route guard takes signed-in users onwards.
    onSuccess: signIn,
    onError: (error) => showFormError(form, error),
  });

  return (
    <AuthLayout
      title="Create your account"
      description="It takes a minute. Your categories are already set up."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className={authLink}>
            Sign in
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={form.handleSubmit((v) => create.mutate(v))} className="grid gap-5">
        <Field label="Name" error={errors.name?.message}>
          <Input autoComplete="name" {...form.register('name')} />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" {...form.register('email')} />
        </Field>
        <Field label="Password" error={errors.password?.message} hint="At least 10 characters, with a letter and a number">
          <PasswordInput autoComplete="new-password" {...form.register('password')} />
        </Field>
        <Controller
          control={form.control}
          name="currency"
          render={({ field }) => (
            <Field label="Currency" hint="All your amounts use this one currency">
              <CurrencySelect value={field.value as Currency} onChange={field.onChange} />
            </Field>
          )}
        />
        <Button type="submit" size="lg" loading={create.isPending}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
