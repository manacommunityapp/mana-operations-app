import { useEffect, useState, type ReactNode } from 'react';
import { cn } from '../lib/cn';
import { OpsIcon, OpsStatusBadge, type OpsIconName } from './OpsPrimitives';

export interface OpsNavItem {
  id: string;
  label: string;
  href: string;
  icon: OpsIconName;
  accent?: 'mint' | 'saffron';
  disabled?: boolean;
  disabledReason?: string;
}

export interface OpsNavGroup {
  id: string;
  title: string;
  items: readonly OpsNavItem[];
}

export interface OpsShellProps {
  navGroups: readonly OpsNavGroup[];
  activeItemId: string;
  onNavigate: (item: OpsNavItem) => void;
  communityLabel: string;
  userName: string;
  userRole: string;
  onLogout: () => void;
  busy?: boolean;
  children: ReactNode;
}

export function OpsShell({
  navGroups,
  activeItemId,
  onNavigate,
  communityLabel,
  userName,
  userRole,
  onLogout,
  busy = false,
  children,
}: OpsShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <div className="flex min-h-screen bg-light-background text-light-on-background">
      {mobileOpen ? (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-midnight-ink/40 lg:hidden"
          aria-hidden="true"
        />
      ) : null}

      <aside
        aria-label="Workspace navigation"
        className={cn(
          'ops-sidebar-gradient fixed inset-y-0 left-0 z-40 flex min-h-screen w-[240px] flex-col text-light-inverse-on-surface transition-transform duration-220 ease-[cubic-bezier(0.2,0,0,1)] lg:sticky lg:top-0 lg:max-h-screen lg:w-[220px] lg:shrink-0 lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-on-primary">
              <OpsIcon name="apartment" className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[14px] font-bold leading-tight tracking-[-0.01em] text-white">Mana Ops</p>
              <p className="truncate text-[12px] font-semibold leading-[14px] tracking-[0.02em] text-light-inverse-primary">
                Staff Portal
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-light-inverse-primary hover:bg-white/10 hover:text-white lg:hidden"
          >
            <OpsIcon name="close" className="h-5 w-5" />
          </button>
        </div>

        <nav className="hide-scrollbar flex flex-1 flex-col gap-0.5 overflow-y-auto px-2.5 py-3" aria-label="Workspace">
          {navGroups.map((group, groupIndex) => (
            <div
              key={group.id}
              className={cn(
                'flex flex-col gap-0.5',
                groupIndex > 0 && 'mt-2 border-t border-white/10 pt-3',
              )}
            >
              <p className="px-3 py-1 text-[11px] font-semibold uppercase leading-[14px] tracking-wider text-light-inverse-primary">
                {group.title}
              </p>
              {group.items.map((item) => {
                const active = item.id === activeItemId;
                if (item.disabled) {
                  return (
                    <span
                      key={item.id}
                      aria-disabled="true"
                      title={item.disabledReason ?? 'Requires additional role or module permission'}
                      className="flex min-h-8 cursor-not-allowed items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-medium leading-[15px] text-light-inverse-on-surface/40"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <OpsIcon name={item.icon} className="h-[18px] w-[18px] text-light-inverse-primary/40" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <OpsIcon name="lock" className="h-3.5 w-3.5 text-light-inverse-primary/50" />
                    </span>
                  );
                }

                const iconColor = active
                  ? 'text-success'
                  : item.accent === 'mint'
                    ? 'text-mint-accent'
                    : item.accent === 'saffron'
                      ? 'text-saffron-accent'
                      : 'text-light-inverse-primary';

                return (
                  <a
                    key={item.id}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    onClick={(event) => {
                      event.preventDefault();
                      onNavigate(item);
                      setMobileOpen(false);
                    }}
                    className={cn(
                      'flex min-h-8 items-center gap-3 rounded-lg px-2.5 py-1.5 text-[12px] font-medium leading-[15px] transition-colors duration-120 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60',
                      active
                        ? 'bg-success-container font-semibold text-on-success-container'
                        : 'text-light-inverse-on-surface/85 hover:bg-white/10 hover:text-white',
                    )}
                  >
                    <OpsIcon name={item.icon} className={cn('h-[18px] w-[18px]', iconColor)} />
                    <span className="truncate">{item.label}</span>
                  </a>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-12 items-center justify-between gap-4 border-b border-light-outline-variant bg-light-surface-container-lowest px-4 lg:h-14">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:hidden"
            >
              <OpsIcon name="menu" className="h-5 w-5" />
            </button>

            <OpsStatusBadge tone="success">Workspace Active</OpsStatusBadge>
            <span className="hidden truncate text-[12px] leading-[15px] text-light-on-surface-variant sm:inline">
              {communityLabel}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden flex-col items-end md:flex">
              <span className="text-[12px] font-medium leading-[15px] text-light-on-surface">{userName}</span>
              <span className="text-[12px] leading-[15px] text-light-on-surface-variant">{userRole}</span>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={onLogout}
              className="inline-flex min-h-[32px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 text-[12px] font-medium leading-[15px] text-light-on-surface transition-colors duration-120 ease-out hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
            >
              <OpsIcon name="logout" className="h-4 w-4 text-light-on-surface-variant" />
              <span>{busy ? 'Signing out…' : 'Sign Out'}</span>
            </button>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-2.5 px-3 pt-2 pb-20 lg:gap-3 lg:px-4 lg:pt-3 lg:pb-4">
          {children}
        </main>
      </div>
    </div>
  );
}
