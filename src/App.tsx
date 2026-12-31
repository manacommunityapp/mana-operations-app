import { useEffect, useRef, useState, type FormEvent } from 'react';
import { evaluatePortalAccess, getPortalAccessRule, hasAnyRole } from '@manacommunityapp/auth-sdk';
import { PortalAccessProvider } from '@manacommunityapp/auth-sdk/react';
import { createAuthApi, createMyAccessApi, ManaApiError, type StoredUser } from '@manacommunityapp/api-sdk';
import { AppShell, AuthPanel, Badge, Button, Card, CardContent, MyAccessView, NotificationBanner, PageHeader, Spinner, StatCard, UserProfileMenu, type AppShellNavGroup } from '@manacommunityapp/ui-kit';
import { api, onUnauthorized } from './lib/api';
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

const portalName = 'Mana Operations';
const portalId = 'operations' as const;
const workspaceLabel = 'operations workspace';
const auth = createAuthApi(api);
const myAccess = createMyAccessApi(api);
const accessRule = getPortalAccessRule(portalId);
const navGroups: readonly AppShellNavGroup[] = [{ id: 'workspace', title: 'Workspace', items: [
  { id: 'overview', label: 'Overview', href: '/' },
  { id: 'fresh-ops', label: 'Mana Fresh Dispatch', href: '/fresh-ops' },
  { id: 'visitor-entry', label: 'Visitor Entry', href: '/visitor-entry' },
  { id: 'gate-management', label: 'Gate Management', href: '/gate-management' },
  { id: 'deliveries', label: 'Deliveries', href: '/deliveries' },
  { id: 'group-arrivals', label: 'Group Arrivals', href: '/group-arrivals' },
  { id: 'tower-arrivals', label: 'Tower Arrivals', href: '/tower-arrivals' },
  { id: 'amenity-gate', label: 'Amenity Gate', href: '/amenity-gate' },
  { id: 'parcels', label: 'Parcel Desk', href: '/parcels' },
  { id: 'utility-vehicles', label: 'Utility Vehicles', href: '/utility-vehicles' },
  { id: 'material-passes', label: 'Material Passes', href: '/material-passes' },
  { id: 'move-requests', label: 'Move-In / Move-Out', href: '/move-requests' },
  { id: 'handovers', label: 'Shift Handover', href: '/handovers' },
  { id: 'housekeeping', label: 'Housekeeping Tasks', href: '/housekeeping' },
  { id: 'guard-roster', label: 'Guard Roster', href: '/guard-roster' },
  { id: 'parking-sessions', label: 'Parking Sessions', href: '/parking-sessions' },
  { id: 'turnstiles-sos', label: 'Turnstiles, ANPR & SOS', href: '/security-hardware' },
  { id: 'field-command', label: 'CCTV, Patrol, Bus & SOS', href: '/field-command' },
  { id: 'terminals-crew', label: 'Intercom, Displays & Crew', href: '/terminals-crew' },
  { id: 'analytics', label: 'Analytics', href: '/analytics' },
  { id: 'staff-tasks', label: 'Staff & Workforce', href: '/workforce' },
] }];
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
    items: group.items.map((item) => ({ ...item, disabled: item.disabled || available[item.id] === false })),
  }));
  const deniedFeature = available[activeItemId] === false;
  const mode = activeItemId === 'gate-management' ? 'gate' : activeItemId === 'deliveries' ? 'deliveries' : 'entry';
  return (
    <PortalAccessProvider
      portal={portalId}
      subject={user}
      rule={accessRule}
      fallback={<main className="grid min-h-screen place-items-center"><Spinner label="Verifying workspace access" /></main>}
      denied={(decision) => <main className="mx-auto grid min-h-screen max-w-xl place-items-center p-6"><Card><CardContent className="space-y-4 p-6"><PageHeader title="Workspace unavailable" description={decision.message} />{decision.reason === 'role_or_permission_required' ? <MyAccessView client={myAccess} /> : null}<Button variant="outline" onClick={onLogout} disabled={busy}>Sign out</Button></CardContent></Card></main>}
    >
      <AppShell
        brand={<span className="font-bold tracking-tight text-white">Mana</span>}
        portalName={portalName}
        sidebarVariant="brand"
        activeItemId={activeItemId}
        navGroups={workspaceNavigation}
        onNavigate={(item) => { if (item.href && !item.disabled) navigateTo(item.href); }}
        headerActions={<Badge variant="success">{workspaceLabel} access verified</Badge>}
        userMenu={
          <UserProfileMenu
            name={user.fullName || user.name || user.email || String(user.userId)}
            email={user.email}
            roleLabel={user.role || 'Operations'}
            contextLabel={user.communityName || (user.communityId ? `Community #${user.communityId}` : 'Operations workspace')}
            onLogout={onLogout}
            busy={busy}
          />
        }
      >
        {deniedFeature ? <Card><CardContent className="p-6"><PageHeader title="Workflow unavailable" description="The required community module, staff role or account permission is unavailable." /></CardContent></Card> : activeItemId === 'fresh-ops' ? <FreshOpsPage /> : activeItemId === 'move-requests' ? <MoveRequestsDeskPage canDecide={canDecidePass} /> : activeItemId === 'staff-tasks' ? <WorkforcePage key={user.communityId} /> : activeItemId === 'turnstiles-sos' ? <OperationsSecurityExtensionsPage /> : activeItemId === 'field-command' ? <OperationsFieldExtPage canManageSchoolBus={canManageSchoolBus} /> : activeItemId === 'terminals-crew' ? <OperationsTerminalsPage canManageDevices={canManageDevices} /> : activeItemId === 'analytics' ? <OperationsAnalyticsPage key={user.communityId} locationHref={locationHref} onNavigate={navigateTo} /> : activeItemId === 'parking-sessions' ? <ParkingSessionsPage allowed={canViewParking} canManage={canManageParking} communityId={user.communityId} /> : activeItemId === 'guard-roster' ? <GuardRosterPage key={user.communityId} allowed={canViewRoster} canManage={canManageRoster} /> : activeItemId === 'housekeeping' ? <HousekeepingPage allowed={canViewHousekeeping} /> : activeItemId === 'utility-vehicles' ? <UtilityVehiclesPage allowed={visitorsEnabled && canManageRegisters} /> : activeItemId === 'material-passes' ? <MaterialPassesPage allowed={visitorsEnabled && canManageRegisters} canDecide={canDecidePass} /> : activeItemId === 'group-arrivals' ? <GroupArrivalsPage allowed={canManageGate} /> : activeItemId === 'tower-arrivals' ? <TowerArrivalsPage allowed={canManageGate} /> : activeItemId === 'amenity-gate' ? <AmenityGatePage allowed={canManageAmenity} /> : activeItemId === 'handovers' ? <ShiftHandoverPage key={user.communityId} canManage={canManageGate && canManageRegisters} /> : activeItemId === 'overview' ? <>
          <PageHeader title={portalName} description={`Workspace for authorised ${workspaceLabel} accounts.`} />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Account" value={user.fullName || user.email || user.userId} />
            <StatCard label="Workspace" value={workspaceLabel} />
            <StatCard label="Authentication" value="Verified session" />
            <StatCard label="Visitor workflows" value={canManageGate ? 'Available' : 'Unavailable'} />
          </div>
          <Card className="mt-6"><CardContent className="space-y-2 p-6">
            <h2 className="font-semibold">Operations workspace</h2>
            <p className="text-sm text-slate-600">Visitor entry, gate status, and delivery check-in/out use the shared backend and its community-scoped permissions.</p>
          </CardContent></Card>
        </> : activeItemId === 'parcels' ? <ParcelDeskPage /> : <VisitorOperationsPage mode={mode} canManage={canManageGate} guardName={user.fullName || user.name || user.email || 'Gate staff'} />}
      </AppShell>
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
  if (session.status === 'loading') return <main className="grid min-h-screen place-items-center"><Spinner label="Checking your Mana session" /></main>;
  if (session.status === 'error') return <main className="mx-auto grid min-h-screen max-w-xl place-items-center p-6"><Card><CardContent className="space-y-4 p-6"><PageHeader title="Could not verify your session" description={session.message} /><Button onClick={() => window.location.reload()}>Try again</Button></CardContent></Card></main>;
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
