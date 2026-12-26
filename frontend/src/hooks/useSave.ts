import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { messageOf } from '@/lib/forms';

interface SaveOptions<T> {
  success?: string;
  onSuccess?: (data: T) => void;
  /** Replaces the default error toast, for example to mark form fields. */
  onError?: (error: unknown) => void;
}

/**
 * A change to money records can move balances, budgets, goals, reports and
 * alerts at once, so every cached answer is refreshed after a save.
 */
export function useSave<Input, T = unknown>(save: (input: Input) => Promise<T>, { success, onSuccess, onError }: SaveOptions<T> = {}) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: save,
    onSuccess: (data) => {
      void client.invalidateQueries();
      if (success) toast.success(success);
      onSuccess?.(data);
    },
    onError: onError ?? ((error) => toast.error(messageOf(error))),
  });
}
