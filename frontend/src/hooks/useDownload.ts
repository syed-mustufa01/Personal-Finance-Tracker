import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, type Query } from '@/lib/api';
import { messageOf } from '@/lib/forms';

export const useDownload = () =>
  useMutation({
    mutationFn: ({ path, query = {}, filename }: { path: string; query?: Query; filename: string }) => api.download(path, query, filename),
    onSuccess: (_, { filename }) => toast.success(`Downloaded ${filename}`),
    onError: (error) => toast.error(messageOf(error)),
  });
