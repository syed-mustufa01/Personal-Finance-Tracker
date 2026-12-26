import { useQuery } from '@tanstack/react-query';
import { Monitor, Smartphone } from 'lucide-react';
import { RowsSkeleton } from '@/components/layout/PageSkeleton';
import { Panel } from '@/components/shared/Panel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useSave } from '@/hooks/useSave';
import { api } from '@/lib/api';
import { timeAgo } from '@/lib/dates';
import type { SessionInfo } from '@/lib/types';

/** Enough to recognise your own devices. Browsers no longer tell more than this reliably. */
export function describeDevice(userAgent: string | null) {
  const ua = userAgent ?? '';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Unknown browser';
  const system = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'an unknown system';
  return { name: `${browser} on ${system}`, isMobile: system === 'iOS' || system === 'Android' };
}

export function Sessions() {
  const { data } = useQuery({ queryKey: ['sessions'], queryFn: () => api.get<SessionInfo[]>('/auth/sessions') });
  const end = useSave((id: string) => api.delete(`/auth/sessions/${id}`), { success: 'Device signed out' });
  const endOthers = useSave(() => api.delete('/auth/sessions'), { success: 'All other devices are signed out' });
  return (
    <Panel
      title="Signed-in devices"
      description="Sign out any you do not recognise, then change your password."
      padded={false}
      action={
        data &&
        data.length > 1 && (
          <Button variant="outline" size="sm" loading={endOthers.isPending} onClick={() => endOthers.mutate(undefined)}>
            Sign out the others
          </Button>
        )
      }
    >
      {data ? (
        <ul className="divide-y border-t">
          {data.map((s) => {
            const device = describeDevice(s.userAgent);
            const Icon = device.isMobile ? Smartphone : Monitor;
            return (
              <li key={s.id} className="flex items-center gap-4 px-5 py-3">
                <Icon className="text-muted-foreground size-5 shrink-0" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{device.name}</p>
                  <p className="text-muted-foreground truncate text-xs">
                    Active {timeAgo(s.lastActiveAt)}
                    {s.ipAddress && `, ${s.ipAddress}`}
                  </p>
                </div>
                {s.isCurrent ? (
                  <Badge variant="positive">This device</Badge>
                ) : (
                  <Button variant="ghost" size="sm" onClick={() => end.mutate(s.id)}>
                    Sign out
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <RowsSkeleton rows={2} />
      )}
    </Panel>
  );
}
