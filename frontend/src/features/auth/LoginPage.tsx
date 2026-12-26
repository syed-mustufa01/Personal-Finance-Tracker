import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { Field, PasswordInput } from '@/components/shared/Field';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { emailField, showFormError } from '@/lib/forms';
import type { User } from '@/lib/types';
import { AuthLayout, authLink } from './AuthLayout';

const schema = z.object({ email: emailField, password: z.string().min(1, 'Enter your password'), remember: z.boolean() });

export default function LoginPage() {
  const { signIn } = useAuth();
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', password: '', remember: true } });
  const { errors } = form.formState;
  const login = useMutation({
    mutationFn: (values: z.output<typeof schema>) => api.post<User>('/auth/login', values),
    // The route guard takes signed-in users onwards.
    onSuccess: signIn,
    onError: (error) => showFormError(form, error),
  });

  return (
    <AuthLayout
      title="Sign in"
      description="Pick up where you left off."
      footer={
        <>
          New to Mizan?{' '}
          <Link to="/register" className={authLink}>
            Create an account
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={form.handleSubmit((v) => login.mutate(v))} className="grid gap-5">
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" {...form.register('email')} />
        </Field>
        <Field label="Password" error={errors.password?.message}>
          <PasswordInput autoComplete="current-password" {...form.register('password')} />
        </Field>
        <div className="flex items-center justify-between gap-4">
          <label className="flex items-center gap-2.5 text-sm font-medium">
            <Controller
              control={form.control}
              name="remember"
              render={({ field }) => <Checkbox checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} />}
            />
            Keep me signed in
          </label>
          <Link to="/forgot-password" className={`${authLink} text-sm`}>
            Forgot password?
          </Link>
        </div>
        <Button type="submit" size="lg" loading={login.isPending}>
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}
