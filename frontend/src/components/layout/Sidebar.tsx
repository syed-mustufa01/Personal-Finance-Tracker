import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Link, NavLink } from 'react-router';
import { Logo } from '@/components/shared/Logo';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { NAVIGATION, type NavItem } from './navigation';

const focus = 'outline-none focus-visible:ring-2 focus-visible:ring-mint';

function SidebarLink({ item, collapsed, onNavigate }: { item: NavItem; collapsed: boolean; onNavigate?: () => void }) {
  const Icon = item.icon;
  return (
    <Tooltip label={item.label} side="right" disabled={!collapsed}>
      <NavLink
        to={item.to}
        onClick={onNavigate}
        aria-label={collapsed ? item.label : undefined}
        className={({ isActive }) =>
          cn(
            'flex h-10 items-center gap-3 rounded-md text-sm font-medium transition-colors',
            focus,
            collapsed ? 'justify-center' : 'px-3',
            isActive ? 'bg-navy-raised [&_svg]:text-mint font-semibold text-white' : 'text-navy-muted hover:bg-navy-raised/60 hover:text-white',
          )
        }
      >
        <Icon className="size-4.5 shrink-0" aria-hidden />
        {!collapsed && item.label}
      </NavLink>
    </Tooltip>
  );
}

export function SidebarContent({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  return (
    <>
      <Link to="/dashboard" onClick={onNavigate} className={cn('text-navy-foreground mx-3 mt-4 mb-2 flex h-12 items-center rounded-md', focus, collapsed ? 'justify-center' : 'px-3')}>
        <Logo markOnly={collapsed} />
      </Link>
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4">
        {NAVIGATION.map(({ heading, items }, i) => (
          <div key={heading ?? i} className="mt-3">
            {heading &&
              (collapsed ? <div className="border-navy-line mx-2 mb-3 border-t" /> : <p className="text-navy-muted px-3 pt-2 pb-1.5 text-xs font-medium">{heading}</p>)}
            <ul className="grid gap-0.5">
              {items.map((item) => (
                <li key={item.to}>
                  <SidebarLink item={item} collapsed={collapsed} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </>
  );
}

export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const label = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  return (
    <aside className={cn('bg-navy sticky top-0 hidden h-dvh shrink-0 flex-col transition-[width] duration-200 lg:flex dark:border-r', collapsed ? 'w-[4.5rem]' : 'w-60')}>
      <SidebarContent collapsed={collapsed} />
      <div className="border-navy-line border-t p-3">
        <Tooltip label={label} side="right" disabled={!collapsed}>
          <button
            type="button"
            onClick={onToggle}
            aria-label={label}
            className={cn('text-navy-muted hover:bg-navy-raised/60 flex h-10 w-full items-center gap-3 rounded-md text-sm font-medium transition-colors hover:text-white', focus, collapsed ? 'justify-center' : 'px-3')}
          >
            <Icon className="size-4.5" aria-hidden />
            {!collapsed && 'Collapse'}
          </button>
        </Tooltip>
      </div>
    </aside>
  );
}
