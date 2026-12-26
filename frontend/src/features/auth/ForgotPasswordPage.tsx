import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { MailCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { Field } from '@/components/shared/Field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { emailField, showFormError } from '@/lib/forms';
import { AuthLayout, authLink } from './AuthLayout';

const schema = z.object({ email: emailField });
const backLink = (
  <Link to="/login" className={authLink}>
    Back to sign in
  </Link>
);

export default function ForgotPasswordPage() {
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { email: '' } });
  const request = useMutation({
    mutationFn: (values: z.output<typeof schema>) => api.post<{ message: string; resetLink?: string }>('/auth/forgot-password', values),
    onError: (error) => showFormError(form, error),
  });

  if (request.data) {
    const { resetLink } = request.data;
    return (
      <AuthLayout title="Check your email" description={request.data.message} footer={backLink}>
        <div className="flex items-start gap-3 rounded-lg border p-4 text-sm">
          <MailCheck className="text-primary mt-0.5 size-5 shrink-0" aria-hidden />
          <p>The link works once, for one hour. If nothing arrives, look in your spam folder or ask again.</p>
        </div>
        {resetLink && (
          <div className="border-warning/40 bg-warning/8 mt-4 grid gap-3 rounded-lg border p-4 text-sm">
            <p>
              <strong>Local setup:</strong> email is not configured here, so the link is shown instead of sent.
            </p>
            <Button asChild variant="outline">
              <a href={resetLink}>Open the reset link</a>
            </Button>
          </div>
        )}
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Reset your password" description="Enter your email and we will send you a link to choose a new one." footer={backLink}>
      <form noValidate onSubmit={form.handleSubmit((v) => request.mutate(v))} className="grid gap-5">
        <Field label="Email" error={form.formState.errors.email?.message}>
          <Input type="email" autoComplete="email" {...form.register('email')} />
        </Field>
        <Button type="submit" size="lg" loading={request.isPending}>
          Send reset link
        </Button>
      </form>
    </AuthLayout>
  );
}
