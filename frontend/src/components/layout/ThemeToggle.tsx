import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/hooks/useTheme';
import { api } from '@/lib/api';

export function ThemeToggle({ className }: { className?: string }) {
  const { isDark, setTheme } = useTheme();
  const { user } = useAuth();
  const toggle = () => {
    const next = isDark ? 'LIGHT' : 'DARK';
    setTheme(next);
    // Kept with the account too, so other devices follow. This device has it either way.
    if (user) api.patch('/settings', { theme: next }).catch(() => {});
  };
  return (
    <Button variant="ghost" size="icon" className={className} onClick={toggle} aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}>
      {isDark ? <Sun /> : <Moon />}
    </Button>
  );
}
