import { useEffect, useRef, useState, type FormEvent } from 'react';
import { evaluatePortalAccess, getPortalAccessRule, hasAnyRole } from '@manacommunityapp/auth-sdk';
import { PortalAccessProvider } from '@manacommunityapp/auth-sdk/react';
import { createAuthApi, createMyAccessApi, createNodApi, listPortalNodModules, ManaApiError, NOD_PORTAL_PROFILES, resolveNodModuleContext, type StoredUser } from '@manacommunityapp/api-sdk';
import { AuthPanel, Button, Card, CardContent, MyAccessView, NodModuleDrawerButton, PageHeader, Spinner } from '@manacommunityapp/ui-kit';

const nodApi = createNodApi({ portal: 'operations' });
const nodProfile = NOD_PORTAL_PROFILES.operations;
const nodModules = [...listPortalNodModules('operations')];
import { api, onUnauthorized } from './lib/api';
import { OpsShell, type OpsNavGroup } from './components/OpsShell';
import { OpsBanner, OpsButton, OpsCard, OpsIcon, OpsPageHeader, OpsStatusBadge } from './components/OpsPrimitives';
import VisitorOperationsPage from './VisitorOperationsPage';
import ParcelDeskPage from './ParcelDeskPage';
import ShiftHandoverPage from './ShiftHandoverPage';
import { AmenityGatePage, GroupArrivalsPage, TowerArrivalsPage } from './GateDeskPages';
import { MaterialPassesPage, UtilityVehiclesPage } from './GateRegisterPages';
import HousekeepingPage from './HousekeepingPage';
import GuardRosterPage from './GuardRosterPage';
import ParkingSessionsPage from './ParkingSessionsPage';
import OperationsAnalyticsPage from './AnalyticsPage';
import WorkforcePage from './WorkforcePage';
import OperationsSecurityExtensionsPage from './OperationsSecurityExtensionsPage';
import OperationsFieldExtPage from './OperationsFieldExtPage';
import OperationsTerminalsPage from './OperationsTerminalsPage';
import FreshOpsPage from './FreshOpsPage';
import MoveRequestsDeskPage from './MoveRequestsDeskPage';
import './index.css';

const portalId = 'operations' as const;
const workspaceLabel = 'operations workspace';
const auth = createAuthApi(api);
const myAccess = createMyAccessApi(api);
const accessRule = getPortalAccessRule(portalId);

const navGroups: readonly OpsNavGroup[] = [
  {
    id: 'workspace',
    title: 'Workspace',
    items: [
      { id: 'overview', label: 'Overview', href: '/', icon: 'dashboard' },
      { id: 'fresh-ops', label: 'Mana Fresh Dispatch', href: '/fresh-ops', icon: 'local_shipping', accent: 'mint' },
    ],
  },
  {
    id: 'gate-desk',
    title: 'Gate & Desk',
    items: [
      { id: 'visitor-entry', label: 'Visitor Entry', href: '/visitor-entry', icon: 'person_add' },
      { id: 'gate-management', label: 'Gate Management', href: '/gate-management', icon: 'badge' },
      { id: 'deliveries', label: 'Deliveries', href: '/deliveries', icon: 'inventory_2' },
      { id: 'group-arrivals', label: 'Group Arrivals', href: '/group-arrivals', icon: 'groups' },
      { id: 'tower-arrivals', label: 'Tower Arrivals', href: '/tower-arrivals', icon: 'domain' },
      { id: 'amenity-gate', label: 'Amenity Gate', href: '/amenity-gate', icon: 'pool' },
      { id: 'parcels', label: 'Parcel Desk', href: '/parcels', icon: 'package_2' },
    ],
  },
  {
    id: 'logistics',
    title: 'Logistics & Fleet',
    items: [
      { id: 'utility-vehicles', label: 'Utility Vehicles', href: '/utility-vehicles', icon: 'fire_truck' },
      { id: 'material-passes', label: 'Material Passes', href: '/material-passes', icon: 'assignment' },
      { id: 'move-requests', label: 'Move-In / Move-Out', href: '/move-requests', icon: 'moving' },
      { id: 'parking-sessions', label: 'Parking Sessions', href: '/parking-sessions', icon: 'local_parking' },
    ],
  },
  {
    id: 'safety',
    title: 'Operations & Safety',
    items: [
      { id: 'handovers', label: 'Shift Handover', href: '/handovers', icon: 'swap_horiz' },
      { id: 'housekeeping', label: 'Housekeeping Tasks', href: '/housekeeping', icon: 'cleaning_services' },
      { id: 'guard-roster', label: 'Guard Roster', href: '/guard-roster', icon: 'shield_person' },
      { id: 'turnstiles-sos', label: 'Turnstiles, ANPR & SOS', href: '/security-hardware', icon: 'crisis_alert', accent: 'saffron' },
      { id: 'field-command', label: 'CCTV, Patrol, Bus & SOS', href: '/field-command', icon: 'videocam' },
      { id: 'terminals-crew', label: 'Intercom, Displays & Crew', href: '/terminals-crew', icon: 'call' },
    ],
  },
  {
    id: 'admin',
    title: 'Admin',
    items: [
      { id: 'analytics', label: 'Analytics', href: '/analytics', icon: 'bar_chart' },
      { id: 'staff-tasks', label: 'Staff & Workforce', href: '/workforce', icon: 'group' },
    ],
  },
];

type Session = { status: 'loading' } | { status: 'signed-out' } | { status: 'ready'; user: StoredUser } | { status: 'error'; message: string };
function errorMessage(error: unknown): string { return error instanceof Error ? error.message : 'Something went wrong. Please try again.'; }

function moduleEnabled(user: StoredUser, modules: string[]) {
  return evaluatePortalAccess(portalId, user, {
    portal: portalId, description: 'Operations module', requireCommunity: true,
    allowAnyAuthenticated: true, anyModules: modules, allowSuperAdmin: false,
  }).allowed;
}

function Workspace({ user, onLogout, busy }: { user: StoredUser; onLogout(): void; busy: boolean }) {
  const [locationHref, setLocationHref] = useState(() => `${window.location.pathname}${window.location.search}`);
  useEffect(() => {
    const sync = () => setLocationHref(`${window.location.pathname}${window.location.search}`);
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  const navigateTo = (href: string, replace = false) => {
    if (`${window.location.pathname}${window.location.search}` !== href) {
      if (replace) window.history.replaceState(null, '', href);
      else window.history.pushState(null, '', href);
    }
    setLocationHref(href);
  };
  const pathname = new URL(locationHref, 'http://localhost').pathname;
  const gatePermission = user.permissions?.includes('Manage Gate') ?? false;
  const visitorsEnabled = moduleEnabled(user, ['VISITORS']);
  const canManageGate = gatePermission && visitorsEnabled;
  const canManageAmenity = moduleEnabled(user, ['BOOKINGS', 'AMENITY_MGMT', 'FACILITIES']) && (gatePermission || (user.permissions?.includes('Manage Resources') ?? false));
  const canDecidePass = Boolean(user.communityId) && hasAnyRole(user.role, user.roles, ['SUPER_ADMIN', 'ADMIN', 'COMMUNITY_ADMIN', 'ESTATE_MANAGER', 'FACILITY_MANAGER', 'SECURITY_HEAD']);
  const canManageRegisters = canDecidePass || (Boolean(user.communityId) && hasAnyRole(user.role, user.roles, ['SECURITY', 'SECURITY_STAFF', 'SECURITY_GUARD', 'GUARD']));
  const canViewHousekeeping = Boolean(user.communityId) && hasAnyRole(user.role, user.roles, ['ADMIN', 'SUPER_ADMIN', 'COMMUNITY_ADMIN', 'ESTATE_MANAGER', 'FACILITY_MANAGER', 'FACILITY_ADMIN', 'STAFF', 'MANAGER']);
  const canManageSchoolBus = Boolean(user.communityId) && hasAnyRole(user.role, user.roles, ['ADMIN', 'SUPER_ADMIN', 'COMMUNITY_ADMIN', 'ESTATE_MANAGER', 'FACILITY_MANAGER', 'FACILITY_ADMIN']);
  const isPlatformAdmin = hasAnyRole(user.role, user.roles, ['SUPER_ADMIN']);
  const canViewRoster = evaluatePortalAccess(portalId, user, {
    portal: portalId, description: 'Guard roster', requireCommunity: true, anyModules: ['GUARDS'],
    anyPermissions: ['View Guards'], anyRoles: ['SUPER_ADMIN'], allowSuperAdmin: false,
  }).allowed;
  const canViewParking = canManageRegisters && evaluatePortalAccess(portalId, user, {
    portal: portalId, description: 'Parking sessions', requireCommunity: true, anyModules: ['PARKING', 'PARKING_MGMT'],
    anyPermissions: ['View Parking'], anyRoles: ['SUPER_ADMIN'], allowSuperAdmin: false,
  }).allowed;
  const canManageParking = canViewParking && (isPlatformAdmin || (user.permissions?.includes('Manage Parking') ?? false));
  const canManageRoster = canViewRoster && (isPlatformAdmin || (user.permissions?.includes('Manage Guards') ?? false));
  const isAnalyticsRoute = pathname === '/analytics' || pathname.startsWith('/analytics/');
  const activeItemId = isAnalyticsRoute
    ? 'analytics'
    : (navGroups.flatMap((group) => group.items).find((item) => item.href === pathname)?.id ?? 'overview');
  const canUseParcels = visitorsEnabled &&
    hasAnyRole(user.role, user.roles, ['ADMIN', 'SUPER_ADMIN', 'COMMUNITY_ADMIN', 'ESTATE_MANAGER', 'FACILITY_MANAGER', 'FACILITY_ADMIN', 'GUARD', 'SECURITY', 'SECURITY_GUARD', 'SECURITY_STAFF', 'STAFF']) &&
    (isPlatformAdmin || (user.permissions?.some((permission) => ['View Visitors', 'View Admin'].includes(permission)) ?? false));
  // Fresh dispatch belongs to the platform team; the server refuses it to society staff.
  const canDispatchFresh = hasAnyRole(user.role, user.roles, ['ADMIN', 'SUPER_ADMIN']);
  const canManageDevices = Boolean(user.communityId) && hasAnyRole(user.role, user.roles, ['ADMIN', 'SUPER_ADMIN', 'COMMUNITY_ADMIN', 'ESTATE_MANAGER', 'FACILITY_MANAGER']);
  const available: Record<string, boolean> = {
    'fresh-ops': canDispatchFresh,
    'visitor-entry': canManageGate,
    'gate-management': canManageGate,
    deliveries: canManageGate,
    'group-arrivals': canManageGate,
    'tower-arrivals': canManageGate,
    'amenity-gate': canManageAmenity,
    parcels: canUseParcels,
    'utility-vehicles': visitorsEnabled && canManageRegisters,
    'material-passes': visitorsEnabled && canManageRegisters,
    handovers: canManageGate && canManageRegisters,
    housekeeping: canViewHousekeeping,
    'guard-roster': canViewRoster,
    'parking-sessions': canViewParking,
    'staff-tasks': canViewHousekeeping,
  };
  const workspaceNavigation = navGroups.map((group) => ({
    ...group,
    items: group.items.map((item) => ({ ...item, disabled: available[item.id] === false })),
  }));
  const deniedFeature = available[activeItemId] === false;
  const mode = activeItemId === 'gate-management' ? 'gate' : activeItemId === 'deliveries' ? 'deliveries' : 'entry';

  const displayName = user.fullName || user.name || user.email || String(user.userId);
  const roleLabel = user.role || 'Operations';
  const communityLabel = user.communityName || (user.communityId ? `Community #${user.communityId}` : 'Operations workspace');

  return (
    <PortalAccessProvider
      portal={portalId}
      subject={user}
      rule={accessRule}
      fallback={<main className="grid min-h-screen place-items-center bg-light-background"><Spinner label="Verifying workspace access" /></main>}
      denied={(decision) => <main className="mx-auto grid min-h-screen max-w-xl place-items-center bg-light-background p-6"><Card><CardContent className="space-y-4 p-6"><PageHeader title="Workspace unavailable" description={decision.message} />{decision.reason === 'role_or_permission_required' ? <MyAccessView client={myAccess} /> : null}<Button variant="outline" onClick={onLogout} disabled={busy}>Sign out</Button></CardContent></Card></main>}
    >
      <OpsShell
        navGroups={workspaceNavigation}
        activeItemId={activeItemId}
        onNavigate={(item) => { if (!item.disabled) navigateTo(item.href); }}
        communityLabel={communityLabel}
        userName={displayName}
        userRole={roleLabel}
        onLogout={onLogout}
        busy={busy}
      >
        {deniedFeature ? (
          <OpsCard className="p-4">
            <header className="border-b border-light-outline-variant pb-2.5">
              <h1 className="text-[14px] font-bold leading-[20px] tracking-[-0.01em] text-light-on-surface">
                Workflow Unavailable
              </h1>
              <p className="mt-0.5 text-[12px] leading-[15px] text-light-on-surface-variant">
                The required community module, staff role, or account permission is unavailable for this account.
              </p>
            </header>
            <div className="pt-3">
              <OpsButton variant="secondary" onClick={() => navigateTo('/')}>Return to Overview</OpsButton>
            </div>
          </OpsCard>
        ) : activeItemId === 'fresh-ops' ? <FreshOpsPage />
          : activeItemId === 'move-requests' ? <MoveRequestsDeskPage canDecide={canDecidePass} />
          : activeItemId === 'staff-tasks' ? <WorkforcePage key={user.communityId} />
          : activeItemId === 'turnstiles-sos' ? <OperationsSecurityExtensionsPage />
          : activeItemId === 'field-command' ? <OperationsFieldExtPage canManageSchoolBus={canManageSchoolBus} />
          : activeItemId === 'terminals-crew' ? <OperationsTerminalsPage canManageDevices={canManageDevices} />
          : activeItemId === 'analytics' ? <OperationsAnalyticsPage key={user.communityId} locationHref={locationHref} onNavigate={navigateTo} />
          : activeItemId === 'parking-sessions' ? <ParkingSessionsPage allowed={canViewParking} canManage={canManageParking} communityId={user.communityId} />
          : activeItemId === 'guard-roster' ? <GuardRosterPage key={user.communityId} allowed={canViewRoster} canManage={canManageRoster} />
          : activeItemId === 'housekeeping' ? <HousekeepingPage allowed={canViewHousekeeping} />
          : activeItemId === 'utility-vehicles' ? <UtilityVehiclesPage allowed={visitorsEnabled && canManageRegisters} />
          : activeItemId === 'material-passes' ? <MaterialPassesPage allowed={visitorsEnabled && canManageRegisters} canDecide={canDecidePass} />
          : activeItemId === 'group-arrivals' ? <GroupArrivalsPage allowed={canManageGate} />
          : activeItemId === 'tower-arrivals' ? <TowerArrivalsPage allowed={canManageGate} />
          : activeItemId === 'amenity-gate' ? <AmenityGatePage allowed={canManageAmenity} />
          : activeItemId === 'handovers' ? <ShiftHandoverPage key={user.communityId} canManage={canManageGate && canManageRegisters} />
          : activeItemId === 'overview' ? (
            <>
              <OpsPageHeader
                title="Overview"
                description={`Workspace access, session health, and daily gate workflow readiness for ${communityLabel}.`}
                actions={
                  canManageGate ? (
                    <OpsButton variant="primary" onClick={() => navigateTo('/gate-management')}>
                      <OpsIcon name="badge" className="h-4 w-4" />
                      <span>Open Gate Management</span>
                    </OpsButton>
                  ) : (
                    <OpsButton variant="primary" onClick={() => navigateTo('/fresh-ops')}>
                      <OpsIcon name="local_shipping" className="h-4 w-4" />
                      <span>Open Mana Fresh Dispatch</span>
                    </OpsButton>
                  )
                }
              />

              <OpsBanner tone="info" title="Operations Desk Ready">
                <p>
                  Signed in to {communityLabel} as {roleLabel}. Select any active module from the Workspace navigation to manage gate entries, dispatch, or community operations.
                </p>
              </OpsBanner>

              <section aria-label="Workspace summary" className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <article className="ops-card-shadow flex h-full flex-col justify-between gap-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-3">
                  <header className="flex items-center justify-between gap-2">
                    <h2 className="text-[12px] font-medium leading-[15px] text-light-on-surface-variant">Signed-In Account</h2>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-light-surface-container-low text-primary">
                      <OpsIcon name="account_circle" className="h-[18px] w-[18px]" />
                    </span>
                  </header>
                  <div>
                    <p className="text-[14px] font-bold leading-[20px] tracking-[-0.01em] text-light-on-surface">{displayName}</p>
                    <p className="mt-0.5 truncate text-[12px] leading-[15px] text-light-on-surface-variant">
                      {user.email || `Account ID #${user.userId}`}
                    </p>
                  </div>
                </article>

                <article className="ops-card-shadow flex h-full flex-col justify-between gap-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-3">
                  <header className="flex items-center justify-between gap-2">
                    <h2 className="text-[12px] font-medium leading-[15px] text-light-on-surface-variant">Workspace</h2>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-light-surface-container-low text-primary">
                      <OpsIcon name="location_city" className="h-[18px] w-[18px]" />
                    </span>
                  </header>
                  <div>
                    <p className="text-[14px] font-bold leading-[20px] tracking-[-0.01em] text-light-on-surface">{communityLabel}</p>
                    <p className="ops-tabular mt-0.5 text-[12px] leading-[15px] text-light-on-surface-variant">
                      {workspaceLabel} · {roleLabel}
                    </p>
                  </div>
                </article>

                <article className="ops-card-shadow flex h-full flex-col justify-between gap-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-3">
                  <header className="flex items-center justify-between gap-2">
                    <h2 className="text-[12px] font-medium leading-[15px] text-light-on-surface-variant">Authentication State</h2>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-success-container text-success">
                      <OpsIcon name="verified_user" className="h-[18px] w-[18px]" />
                    </span>
                  </header>
                  <div className="flex flex-col items-start gap-1.5">
                    <OpsStatusBadge tone="success">Verified Session</OpsStatusBadge>
                    <p className="text-[12px] leading-[15px] text-light-on-surface-variant">
                      Community-scoped access active
                    </p>
                  </div>
                </article>

                <article className="ops-card-shadow flex h-full flex-col justify-between gap-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-3">
                  <header className="flex items-center justify-between gap-2">
                    <h2 className="text-[12px] font-medium leading-[15px] text-light-on-surface-variant">Visitor Workflow</h2>
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        canManageGate ? 'bg-success-container text-success' : 'bg-warning-container text-warning'
                      }`}
                    >
                      <OpsIcon name="sensors" className="h-[18px] w-[18px]" />
                    </span>
                  </header>
                  <div className="flex flex-col items-start gap-1.5">
                    <OpsStatusBadge tone={canManageGate ? 'success' : 'warning'}>
                      {canManageGate ? 'Available' : 'Unavailable'}
                    </OpsStatusBadge>
                    <p className="text-[12px] leading-[15px] text-light-on-surface-variant">
                      {canManageGate
                        ? 'Visitor entry, gate & delivery workflows ready'
                        : 'Requires Manage Gate permission & Visitors module'}
                    </p>
                  </div>
                </article>
              </section>

              <OpsCard className="flex flex-col gap-3 px-3.5 py-2.5">
                <header className="border-b border-light-outline-variant pb-2">
                  <h2 className="text-[14px] font-bold leading-[20px] tracking-[-0.01em] text-light-on-surface">
                    About This Operations Workspace
                  </h2>
                </header>
                <div className="flex max-w-prose flex-col gap-2">
                  <p className="text-[12px] leading-[16px] text-light-on-surface">
                    Mana Operations is a dedicated workplace portal for security, gate, facilities, and dispatch staff. Select any workflow from the Workspace navigation on the left to record entries, verify passes, or manage active operations.
                  </p>
                  <p className="text-[12px] leading-[16px] text-light-on-surface-variant">
                    Routes marked with a lock icon require supervisor, module, or analytics permissions. If a feed or backend module is temporarily unreachable, screens display an explicit unavailable state rather than showing misleading zero values.
                  </p>
                </div>
                <footer className="flex flex-wrap items-center gap-2 pt-1">
                  <OpsButton variant="secondary" onClick={() => navigateTo('/fresh-ops')}>
                    <OpsIcon name="local_shipping" className="h-4 w-4 text-primary" />
                    <span>View Mana Fresh Dispatch</span>
                  </OpsButton>
                  {canManageGate ? (
                    <OpsButton variant="secondary" onClick={() => navigateTo('/visitor-entry')}>
                      <OpsIcon name="person_add" className="h-4 w-4 text-primary" />
                      <span>Record Walk-In Visitor</span>
                    </OpsButton>
                  ) : null}
                </footer>
              </OpsCard>
            </>
          )
          : activeItemId === 'parcels' ? <ParcelDeskPage />
          : (
            <VisitorOperationsPage
              mode={mode}
              canManage={canManageGate}
              guardName={displayName || 'Gate staff'}
              onNavigate={navigateTo}
            />
          )}
      </OpsShell>
      <NodModuleDrawerButton
        variant="floating"
        client={nodApi}
        appId={nodProfile.id}
        portalName={nodProfile.name}
        skillName={nodProfile.skill}
        activeModule={resolveNodModuleContext('operations', pathname)}
        modules={nodModules}
        reviewerName={user.fullName || user.email}
        guardrails={nodProfile.guardrails}
      />
    </PortalAccessProvider>
  );
}

export default function App() {
  const [session, setSession] = useState<Session>({ status: 'loading' });
  const [sessionNotice, setSessionNotice] = useState('');
  const sessionStatusRef = useRef<Session['status']>('loading');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    sessionStatusRef.current = session.status;
  }, [session.status]);
  useEffect(() => {
    return onUnauthorized(() => {
      if (sessionStatusRef.current !== 'ready') return;
      sessionStatusRef.current = 'signed-out';
      setSessionNotice('Your session expired. Please sign in again.');
      setSession({ status: 'signed-out' });
    });
  }, []);
  useEffect(() => {
    let active = true;
    auth.getMe().then((user) => { if (active) setSession({ status: 'ready', user }); })
      .catch((cause: unknown) => {
        if (!active) return;
        if (cause instanceof ManaApiError && cause.status === 401) setSession({ status: 'signed-out' });
        else setSession({ status: 'error', message: errorMessage(cause) });
      });
    return () => { active = false; };
  }, []);
  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      await auth.login({ identifier: identifier.trim(), password });
      setPassword('');
      setSession({ status: 'ready', user: await auth.getMe() });
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }
  async function handleLogout() {
    setBusy(true);
    try { await auth.logout(); } catch { /* clear the local view if the server session expired */ }
    setSessionNotice('');
    setSession({ status: 'signed-out' }); setBusy(false);
  }
  if (session.status === 'loading') return <main className="grid min-h-screen place-items-center bg-light-background"><Spinner label="Checking your Mana session" /></main>;
  if (session.status === 'error') return <main className="mx-auto grid min-h-screen max-w-xl place-items-center bg-light-background p-6"><Card><CardContent className="space-y-4 p-6"><PageHeader title="Could not verify your session" description={session.message} /><Button onClick={() => window.location.reload()}>Try again</Button></CardContent></Card></main>;
  if (session.status === 'signed-out') return (
    <AuthPanel
      description={`Use your Mana account to open the ${workspaceLabel}.`}
      auth={auth}
      signUpNote="New accounts start as standard Mana members. After signing in, submit an access request or ask your administrator for operations access."
      notice={sessionNotice || undefined}
      onAuthenticated={async () => {
        setSessionNotice('');
        setSession({ status: 'ready', user: await auth.getMe() });
      }}
    />
  );
  return <Workspace user={session.user} onLogout={() => void handleLogout()} busy={busy} />;
}
