import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSave } from '@/hooks/useSave';
import { api } from '@/lib/api';
import type { NotificationPage } from '@/lib/types';

export type ReadFilter = 'all' | 'unread' | 'read';

export const useNotifications = (page: number, status: ReadFilter, pageSize = 20) =>
  useQuery({
    queryKey: ['notifications', { page, status, pageSize }],
    queryFn: () => api.get<NotificationPage>('/notifications', { page, status, pageSize }),
    placeholderData: keepPreviousData,
    refetchInterval: 5 * 60_000,
  });

export const useSetRead = () => useSave(({ id, isRead }: { id: string; isRead: boolean }) => api.patch(`/notifications/${id}`, { isRead }));
export const useMarkAllRead = () => useSave(() => api.post('/notifications/read-all'));
