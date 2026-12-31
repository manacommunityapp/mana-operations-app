import type { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { cn } from '../lib/cn';

export type OpsIconName =
  | 'apartment'
  | 'dashboard'
  | 'local_shipping'
  | 'person_add'
  | 'badge'
  | 'inventory_2'
  | 'groups'
  | 'domain'
  | 'pool'
  | 'package_2'
  | 'fire_truck'
  | 'assignment'
  | 'moving'
  | 'local_parking'
  | 'swap_horiz'
  | 'cleaning_services'
  | 'shield_person'
  | 'crisis_alert'
  | 'videocam'
  | 'call'
  | 'bar_chart'
  | 'group'
  | 'lock'
  | 'menu'
  | 'close'
  | 'logout'
  | 'info'
  | 'check_circle'
  | 'warning'
  | 'error'
  | 'account_circle'
  | 'location_city'
  | 'verified_user'
  | 'sensors'
  | 'qr_code_scanner'
  | 'search'
  | 'refresh'
  | 'fact_check'
  | 'route'
  | 'warehouse'
  | 'report'
  | 'receipt_long'
  | 'arrow_forward';

function renderIconPath(name: OpsIconName): ReactNode {
  switch (name) {
    case 'apartment':
    case 'domain':
    case 'location_city':
      return (
        <>
          <rect x="4" y="3" width="16" height="18" rx="1.5" />
          <path d="M9 21v-4h6v4" />
          <path d="M8 7h.01M12 7h.01M16 7h.01M8 11h.01M12 11h.01M16 11h.01M8 15h.01M16 15h.01" />
        </>
      );
    case 'dashboard':
      return (
        <>
          <rect x="3" y="3" width="8" height="9" rx="1.5" />
          <rect x="13" y="3" width="8" height="5" rx="1.5" />
          <rect x="13" y="10" width="8" height="11" rx="1.5" />
          <rect x="3" y="14" width="8" height="7" rx="1.5" />
        </>
      );
    case 'local_shipping':
    case 'fire_truck':
      return (
        <>
          <rect x="1" y="4" width="14" height="11" rx="1" />
          <path d="M15 8h4l3 3v4h-7V8z" />
          <circle cx="5.5" cy="17.5" r="2" />
          <circle cx="18.5" cy="17.5" r="2" />
        </>
      );
    case 'person_add':
      return (
        <>
          <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="8.5" cy="7" r="4" />
          <line x1="20" y1="8" x2="20" y2="14" />
          <line x1="17" y1="11" x2="23" y2="11" />
        </>
      );
    case 'badge':
      return (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <circle cx="9" cy="11.5" r="2" />
          <path d="M6.5 16c.5-1.4 1.5-2 2.5-2s2 .6 2.5 2" />
          <line x1="14" y1="10" x2="18" y2="10" />
          <line x1="14" y1="14" x2="17" y2="14" />
        </>
      );
    case 'inventory_2':
    case 'package_2':
      return (
        <>
          <path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" />
          <path d="M3.3 8.2L12 13l8.7-4.8" />
          <line x1="12" y1="13" x2="12" y2="21" />
        </>
      );
    case 'groups':
    case 'group':
      return (
        <>
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </>
      );
    case 'pool':
      return (
        <>
          <path d="M2 16c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 4.5 0 3 1 4.5 0" />
          <path d="M2 20c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 4.5 0 3 1 4.5 0" />
          <path d="M8 12V6a2 2 0 0 1 4 0" />
          <path d="M15 12V7a2 2 0 0 1 4 0" />
        </>
      );
    case 'assignment':
    case 'fact_check':
    case 'receipt_long':
      return (
        <>
          <rect x="5" y="3" width="14" height="18" rx="2" />
          <path d="M9 3h6v3H9z" />
          <path d="M9 11l2 2 4-4" />
          <line x1="9" y1="16" x2="15" y2="16" />
        </>
      );
    case 'moving':
      return (
        <>
          <path d="M3 16l5-5 4 4 8-8" />
          <polyline points="15 7 20 7 20 12" />
        </>
      );
    case 'local_parking':
      return (
        <>
          <rect x="4" y="3" width="16" height="18" rx="2" />
          <path d="M9 16V8h4a2.5 2.5 0 0 1 0 5H9" />
        </>
      );
    case 'swap_horiz':
      return (
        <>
          <polyline points="17 2 21 6 17 10" />
          <line x1="3" y1="6" x2="21" y2="6" />
          <polyline points="7 22 3 18 7 14" />
          <line x1="21" y1="18" x2="3" y2="18" />
        </>
      );
    case 'cleaning_services':
      return (
        <>
          <path d="M12 3v7" />
          <path d="M8 10h8l2 10H6l2-10z" />
          <path d="M7 15h10" />
        </>
      );
    case 'shield_person':
    case 'verified_user':
      return (
        <>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="M9 12l2 2 4-4" />
        </>
      );
    case 'crisis_alert':
    case 'report':
      return (
        <>
          <polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </>
      );
    case 'videocam':
      return (
        <>
          <polygon points="23 7 16 12 23 17 23 7" />
          <rect x="1" y="5" width="15" height="14" rx="2" />
        </>
      );
    case 'call':
      return (
        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z" />
      );
    case 'bar_chart':
      return (
        <>
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
        </>
      );
    case 'lock':
      return (
        <>
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </>
      );
    case 'menu':
      return (
        <>
          <line x1="4" y1="6" x2="20" y2="6" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <line x1="4" y1="18" x2="20" y2="18" />
        </>
      );
    case 'close':
      return (
        <>
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </>
      );
    case 'logout':
      return (
        <>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </>
      );
    case 'info':
      return (
        <>
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </>
      );
    case 'check_circle':
      return (
        <>
          <circle cx="12" cy="12" r="10" />
          <path d="M9 12l2 2 4-4" />
        </>
      );
    case 'warning':
      return (
        <>
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </>
      );
    case 'error':
      return (
        <>
          <circle cx="12" cy="12" r="10" />
          <line x1="15" y1="9" x2="9" y2="15" />
          <line x1="9" y1="9" x2="15" y2="15" />
        </>
      );
    case 'account_circle':
      return (
        <>
          <circle cx="12" cy="12" r="10" />
          <circle cx="12" cy="10" r="3" />
          <path d="M7 18.8c1.1-1.7 2.9-2.8 5-2.8s3.9 1.1 5 2.8" />
        </>
      );
    case 'sensors':
      return (
        <>
          <circle cx="12" cy="12" r="2" />
          <path d="M16.24 7.76a6 6 0 0 1 0 8.48" />
          <path d="M7.76 16.24a6 6 0 0 1 0-8.48" />
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
          <path d="M4.93 19.07a10 10 0 0 1 0-14.14" />
        </>
      );
    case 'qr_code_scanner':
      return (
        <>
          <path d="M4 7V4h3M17 4h3v3M4 17v3h3M17 20h3v-3" />
          <rect x="7" y="7" width="4" height="4" />
          <rect x="13" y="7" width="4" height="4" />
          <rect x="7" y="13" width="4" height="4" />
          <path d="M13 13h4v4h-2" />
        </>
      );
    case 'search':
      return (
        <>
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </>
      );
    case 'refresh':
      return (
        <>
          <polyline points="23 4 23 10 17 10" />
          <polyline points="1 20 1 14 7 14" />
          <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
        </>
      );
    case 'route':
      return (
        <>
          <circle cx="6" cy="19" r="3" />
          <path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15" />
          <circle cx="18" cy="5" r="3" />
        </>
      );
    case 'warehouse':
      return (
        <>
          <path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35z" />
          <path d="M6 18h12M6 14h12M8 10h8" />
        </>
      );
    case 'arrow_forward':
      return (
        <>
          <line x1="5" y1="12" x2="19" y2="12" />
          <polyline points="12 5 19 12 12 19" />
        </>
      );
  }
}

export function OpsIcon({ name, className }: { name: OpsIconName; className?: string }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      {renderIconPath(name)}
    </svg>
  );
}

export type OpsBadgeTone = 'success' | 'warning' | 'error' | 'info' | 'primary' | 'neutral';

const BADGE_STYLES: Record<OpsBadgeTone, { pill: string; dot: string }> = {
  success: { pill: 'bg-success-container text-on-success-container', dot: 'bg-success' },
  warning: { pill: 'bg-warning-container text-on-warning-container', dot: 'bg-warning' },
  error: { pill: 'bg-error-container text-on-error-container', dot: 'bg-error' },
  info: { pill: 'bg-info-container text-on-info-container', dot: 'bg-info' },
  primary: { pill: 'bg-primary-container text-on-primary-container', dot: 'bg-white' },
  neutral: { pill: 'bg-light-surface-container text-light-on-surface-variant', dot: 'bg-light-outline' },
};

export function OpsStatusBadge({
  tone = 'neutral',
  dot = true,
  children,
  className,
}: {
  tone?: OpsBadgeTone;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const style = BADGE_STYLES[tone];
  return (
    <span
      role="status"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold leading-[14px] tracking-[0.02em] whitespace-nowrap',
        style.pill,
        className,
      )}
    >
      {dot ? <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', style.dot)} aria-hidden="true" /> : null}
      <span>{children}</span>
    </span>
  );
}

export type OpsBannerTone = 'info' | 'success' | 'warning' | 'error';

const BANNER_STYLES: Record<OpsBannerTone, { box: string; iconColor: string; icon: OpsIconName }> = {
  info: {
    box: 'bg-info-container border-light-outline-variant text-on-info-container',
    iconColor: 'text-info',
    icon: 'info',
  },
  success: {
    box: 'bg-success-container border-success/20 text-on-success-container',
    iconColor: 'text-success',
    icon: 'check_circle',
  },
  warning: {
    box: 'bg-warning-container border-warning/20 text-on-warning-container',
    iconColor: 'text-warning',
    icon: 'warning',
  },
  error: {
    box: 'bg-error-container border-error/20 text-on-error-container',
    iconColor: 'text-error',
    icon: 'error',
  },
};

export function OpsBanner({
  tone = 'info',
  title,
  children,
  action,
  onDismiss,
  className,
}: {
  tone?: OpsBannerTone;
  title?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
  onDismiss?: () => void;
  className?: string;
}) {
  const style = BANNER_STYLES[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-[12px] leading-[16px]',
        style.box,
        className,
      )}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <OpsIcon name={style.icon} className={cn('h-[18px] w-[18px] mt-0.5', style.iconColor)} />
        <div className="min-w-0">
          {title ? <h2 className="text-[14px] font-bold leading-[20px] tracking-[-0.01em]">{title}</h2> : null}
          <div className={title ? 'mt-0.5' : undefined}>{children}</div>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {action}
        {onDismiss ? (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="rounded p-1 hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <OpsIcon name="close" className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function OpsPageHeader({
  title,
  description,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
      <div className="min-w-0">
        <h1 className="text-[16px] font-bold leading-[22px] tracking-[-0.01em] text-light-on-background">
          {title}
        </h1>
        {description ? (
          <p className="mt-0.5 max-w-prose text-[12px] leading-[15px] text-light-on-surface-variant">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div> : null}
    </section>
  );
}

const STAT_ICON_TONE: Record<'primary' | 'success' | 'error' | 'warning', string> = {
  primary: 'bg-light-surface-container-low text-primary',
  success: 'bg-success-container text-success',
  error: 'bg-error-container text-error',
  warning: 'bg-warning-container text-warning',
};

export function OpsStatCard({
  label,
  value,
  subtext,
  icon,
  iconTone = 'primary',
}: {
  label: ReactNode;
  value: ReactNode;
  subtext?: ReactNode;
  icon: OpsIconName;
  iconTone?: 'primary' | 'success' | 'error' | 'warning';
}) {
  return (
    <article className="ops-card-shadow flex h-full flex-col justify-between gap-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-3">
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-[12px] font-medium leading-[15px] text-light-on-surface-variant">{label}</h2>
        <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', STAT_ICON_TONE[iconTone])}>
          <OpsIcon name={icon} className="h-[18px] w-[18px]" />
        </span>
      </header>
      <div className="flex items-baseline justify-between gap-2">
        <p className="ops-tabular text-[20px] font-bold leading-[26px] tracking-[-0.02em] text-light-on-surface">
          {value}
        </p>
        {subtext ? (
          <span className="text-[12px] leading-[15px] text-light-on-surface-variant text-right truncate">
            {subtext}
          </span>
        ) : null}
      </div>
    </article>
  );
}

export function OpsCard({ children, className, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <section
      className={cn(
        'ops-card-shadow rounded-xl border border-light-outline-variant bg-light-surface-container-lowest',
        className,
      )}
      {...props}
    >
      {children}
    </section>
  );
}

export function OpsButton({
  variant = 'secondary',
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'destructive';
}) {
  const styles =
    variant === 'primary'
      ? 'bg-primary text-on-primary hover:bg-primary-hover focus-visible:ring-primary focus-visible:ring-offset-2'
      : variant === 'destructive'
        ? 'bg-error text-on-error hover:opacity-90 focus-visible:ring-error focus-visible:ring-offset-2'
        : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low focus-visible:ring-primary';
  return (
    <button
      type={props.type ?? 'button'}
      className={cn(
        'inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[12px] font-semibold leading-[15px] transition-colors duration-120 ease-out focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-60',
        styles,
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function OpsInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'h-9 w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 text-[12px] leading-[16px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-light-surface-container disabled:text-light-on-surface-variant',
        className,
      )}
      {...props}
    />
  );
}

export function OpsSelect({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'h-9 rounded-lg border border-light-outline-variant bg-light-surface-container-low px-2.5 text-[12px] leading-[16px] text-light-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function OpsEmptyState({
  icon = 'badge',
  title,
  description,
  action,
}: {
  icon?: OpsIconName;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2.5 p-8 text-center">
      <OpsIcon name={icon} className="h-7 w-7 text-light-on-surface-variant" />
      <div>
        <h3 className="text-[14px] font-bold leading-[20px] tracking-[-0.01em] text-light-on-surface">{title}</h3>
        {description ? (
          <p className="mt-0.5 max-w-sm text-[12px] leading-[15px] text-light-on-surface-variant">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
