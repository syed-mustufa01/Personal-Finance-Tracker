import { Eye, EyeOff } from 'lucide-react';
import { cloneElement, type ComponentProps, type ReactElement, type ReactNode, useId, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { currencySymbol } from '@/lib/money';
import type { Currency } from '@/lib/types';
import { cn } from '@/lib/utils';

interface FieldProps {
  label: ReactNode;
  error?: string;
  hint?: ReactNode;
  className?: string;
  /** One control. It receives the id and the links to its hint and error. */
  children: ReactElement<{ id?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }>;
}

export function Field({ label, error, hint, className, children }: FieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  return (
    <div className={cn('grid min-w-0 content-start gap-2', className)}>
      <Label htmlFor={id}>{label}</Label>
      {cloneElement(children, { id, 'aria-describedby': error || hint ? noteId : undefined, 'aria-invalid': error ? true : undefined })}
      {(error || hint) && (
        <p id={noteId} className={cn('text-xs', error ? 'text-destructive font-medium' : 'text-muted-foreground')} role={error ? 'alert' : undefined}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

export function PasswordInput(props: ComponentProps<'input'>) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="relative">
      <Input {...props} type={visible ? 'text' : 'password'} className="pr-11" autoCapitalize="none" spellCheck={false} />
      <button
        type="button"
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        onClick={() => setVisible(!visible)}
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/45 absolute inset-y-0 right-0 grid w-10 place-items-center rounded-md outline-none focus-visible:ring-[3px]"
      >
        <Icon className="size-4" />
      </button>
    </div>
  );
}

export function MoneyInput({ currency, className, ...props }: ComponentProps<'input'> & { currency: Currency }) {
  const symbol = currencySymbol(currency);
  return (
    <div className="relative">
      <span className="text-muted-foreground pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm" aria-hidden>
        {symbol}
      </span>
      <Input inputMode="decimal" autoComplete="off" placeholder="0.00" {...props} className={cn('figures', symbol.length > 1 ? 'pl-12' : 'pl-8', className)} />
    </div>
  );
}
