import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { type ReactNode, useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { Toaster } from 'sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AuthProvider } from '@/hooks/useAuth';
import { ThemeProvider, useTheme } from '@/hooks/useTheme';
import { ApiError } from '@/lib/api';
import { AppRoutes } from './routes';

const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Trying again helps with a lost connection, not with a refused request.
        retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
    },
  });

function Toasts() {
  const { isDark } = useTheme();
  return <Toaster theme={isDark ? 'dark' : 'light'} position="top-center" richColors closeButton toastOptions={{ style: { fontFamily: 'inherit' } }} />;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    // Newer browsers return a promise from scrollTo, which React would treat as a clean-up function.
    void window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

/** Everything except the router, which differs between the app and the offline preview. */
export function App({ children }: { children?: ReactNode }) {
  const [client] = useState(createQueryClient);
  return (
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <AuthProvider>
          <MotionConfig reducedMotion="user">
            <TooltipProvider delayDuration={200}>
              <ScrollToTop />
              {children}
              <AppRoutes />
              <Toasts />
            </TooltipProvider>
          </MotionConfig>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
