import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, ApiError, setSessionEndHandler } from '@/lib/api';
import { formatDate, todayIn } from '@/lib/dates';
import { formatCompact, formatMoney } from '@/lib/money';
import type { IsoDate, Money, User } from '@/lib/types';
import { readStored, writeStored } from './useStored';
import { useTheme } from './useTheme';

interface AuthState {
  user: User | null;
  isLoading: boolean;
  error: Error | null;
  retry: () => void;
  signIn: (user: User) => void;
  signOut: () => Promise<void>;
  /** True after signing out by choice, when there is no page to return to. */
  leftByChoice: boolean;
  /** Forgets the user on this device without asking the server. */
  forget: () => void;
}
const AuthContext = createContext<AuthState | null>(null);
export const ME = ['me'];

export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const { setTheme } = useTheme();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ME,
    queryFn: async () => {
      // First-time visitors have no session, so the public pages need not ask for one.
      if (readStored('signed-in') !== 'true') return null;
      try {
        return await api.get<User>('/users/me');
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 5 * 60_000,
  });

  /**
   * Changes who is signed in. Nothing of one user may show up for the next, so all other
   * data goes. The session query itself stays: removing it would leave this provider
   * watching a query that no longer gets updates.
   */
  const switchTo = useCallback(
    (user: User | null) => {
      writeStored('signed-in', user ? 'true' : null);
      client.removeQueries({ predicate: (q) => q.queryKey[0] !== ME[0] });
      client.setQueryData<User | null>(ME, user);
    },
    [client],
  );
  const [leftByChoice, setLeftByChoice] = useState(false);
  const forget = useCallback(() => switchTo(null), [switchTo]);

  useEffect(() => setSessionEndHandler(forget), [forget]);

  const value = useMemo<AuthState>(
    () => ({
      user: data ?? null,
      isLoading,
      error,
      retry: () => void refetch(),
      signIn: (user) => {
        setLeftByChoice(false);
        switchTo(user);
        setTheme(user.settings.theme);
      },
      signOut: async () => {
        await api.post('/auth/logout');
        setLeftByChoice(true);
        forget();
      },
      leftByChoice,
      forget,
    }),
    [data, isLoading, error, refetch, switchTo, leftByChoice, forget, setTheme],
  );
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const state = useContext(AuthContext);
  if (!state) throw new Error('useAuth needs an AuthProvider above it');
  return state;
}

/** For components inside protected routes, where a user is always present. */
export function useUser() {
  const { user } = useAuth();
  if (!user) throw new Error('useUser was used outside a protected route');
  return user;
}

/** Formatting that follows the user's currency, date and time zone preferences. */
export function useFormat() {
  const { currency, dateFormat, timezone } = useUser().settings;
  return useMemo(
    () => ({
      currency,
      today: todayIn(timezone),
      money: (value: Money | number) => formatMoney(value, currency),
      compact: (value: number) => formatCompact(value, currency),
      date: (iso: IsoDate) => formatDate(iso, dateFormat),
    }),
    [currency, dateFormat, timezone],
  );
}
