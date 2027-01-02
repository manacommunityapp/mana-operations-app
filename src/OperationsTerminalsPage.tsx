import { useCallback, useEffect, useState } from 'react';
import { createPortalModulesApi, type PortalRecord } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';
import { countOf, NO_PROBLEMS, trackLoads } from './lib/loadProblems';
import { LoadProblemsBanner } from './lib/LoadProblemsBanner';

const ext = createPortalModulesApi(api);
type TermTab = 'intercom' | 'devices-lobby' | 'bus-crew';

function textOf(row: PortalRecord, ...keys: string[]): string {
  for (const key of keys) {
    const v = row[key];
    if (v !== undefined && v !== null && String(v).trim() !== '') return String(v);
  }
  return '-';
}

export default function OperationsTerminalsPage({ canManageDevices = false }: { canManageDevices?: boolean }) {
  const [tab, setTab] = useState<TermTab>('intercom');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);

  const [problems, setProblems] = useState(NO_PROBLEMS);

  const [intercomDevices, setIntercomDevices] = useState<PortalRecord[]>([]);
  const [intercomCalls, setIntercomCalls] = useState<PortalRecord[]>([]);
  const [matrixResult, setMatrixResult] = useState<PortalRecord | null>(null);
  const [communityDevices, setCommunityDevices] = useState<PortalRecord[]>([]);
  const [lobbyNotices, setLobbyNotices] = useState<PortalRecord[]>([]);
  const [crewBuses, setCrewBuses] = useState<PortalRecord[]>([]);
  const [selectedBus, setSelectedBus] = useState<PortalRecord | null>(null);

  const [targetFlat, setTargetFlat] = useState('');
  const [callerName, setCallerName] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const loads = trackLoads();
      const [terminals, calls, devices, notices, assigned] = await Promise.all([
        loads.load('intercom terminals', ext.listIntercomDevices(), []),
        loads.load('intercom calls', ext.listIntercomCalls(), []),
        canManageDevices ? loads.load('community devices', ext.listCommunityDevices(), []) : [],
        loads.load('lobby notices', api.get<PortalRecord[]>('/notices'), []),
        loads.load('your buses', ext.listCrewBuses(), []),
      ]);
      setIntercomDevices(terminals);
      setIntercomCalls(calls);
      setCommunityDevices(devices);
      setLobbyNotices(Array.isArray(notices) ? notices : []);
      setCrewBuses(assigned);
      setProblems(loads.problems());
    } finally {
      setLoading(false);
    }
  }, [canManageDevices]);

  useEffect(() => { void loadAll(); }, [loadAll]);

  async function runAction(msg: string, fn: () => Promise<unknown>) {
    setBusy(true);
    setNotice(null);
    try {
      await fn();
      setNotice({ variant: 'success', text: msg });
      await loadAll();
    } catch (err) {
      setNotice({ variant: 'error', text: err instanceof Error ? err.message : 'Request failed' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Intercom Console, Lobby Terminals & Bus Crew Mode"
        description="Place gate intercom calls & test push wakeup matrix, manage kiosk/lobby display terminals, and operate school bus crew trip boarding."
      />

      {notice && <NotificationBanner variant={notice.variant} onDismiss={() => setNotice(null)}>{notice.text}</NotificationBanner>}

      <LoadProblemsBanner problems={problems} onRetry={() => void loadAll()} />

      <div className="grid gap-4 md:grid-cols-4">
        <StatCard label="Intercom Terminals" value={countOf(problems, intercomDevices.length, 'intercom terminals')} helper={`Recent calls: ${countOf(problems, intercomCalls.length, 'intercom calls')}`} />
        {canManageDevices ? <StatCard label="Community Devices" value={countOf(problems, communityDevices.length, 'community devices')} /> : null}
        <StatCard label="Lobby Notices" value={countOf(problems, lobbyNotices.length, 'lobby notices')} />
        <StatCard label="Assigned Buses" value={countOf(problems, crewBuses.length, 'your buses')} />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant={tab === 'intercom' ? 'primary' : 'outline'} size="sm" onClick={() => setTab('intercom')}>Intercom & Wakeup Matrix</Button>
        {canManageDevices ? <Button variant={tab === 'devices-lobby' ? 'primary' : 'outline'} size="sm" onClick={() => setTab('devices-lobby')}>Kiosk & Lobby Displays</Button> : null}
        <Button variant={tab === 'bus-crew' ? 'primary' : 'outline'} size="sm" onClick={() => setTab('bus-crew')}>Bus Crew Trip Mode</Button>
      </div>

      {loading ? <div className="grid min-h-40 place-items-center"><Spinner label="Loading field terminals" /></div> : null}

      {!loading && tab === 'intercom' && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Gate Intercom & Push Wakeup Matrix</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input placeholder="Flat number (e.g. A-402)" value={targetFlat} onChange={(e) => setTargetFlat(e.target.value)} />
                <Input placeholder="Visitor's name" value={callerName} onChange={(e) => setCallerName(e.target.value)} />
                <Button disabled={busy || !targetFlat.trim() || !callerName.trim()} onClick={() => void runAction('Intercom call initiated.', async () => {
                  await ext.initiateIntercomCall({ flatNumber: targetFlat.trim(), callerName: callerName.trim() });
                  setTargetFlat('');
                  setCallerName('');
                })}>Call Flat</Button>
              </div>
              {canManageDevices ? <Button size="sm" variant="outline" disabled={busy} onClick={() => void runAction('OEM wakeup probe completed.', async () => {
                const res = await ext.evaluateOemWakeup({ oemVendor: 'XIAOMI_MIUI', appState: 'KILLED_APP', fcmHighPriority: true, fcmTtlSeconds: 15, oemAutostartWhitelisted: true });
                setMatrixResult(res);
              })}>Test OEM Wakeup Matrix</Button> : null}
              {matrixResult ? <pre className="rounded bg-slate-50 p-2 text-xs">{JSON.stringify(matrixResult, null, 2)}</pre> : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Intercom Terminals & Door Unlock</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {intercomDevices.map((d, idx) => (
                <div key={String(d.id ?? idx)} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                  <span>{textOf(d, 'name', 'deviceName')}</span>
                  <Button size="sm" variant="outline" disabled={busy || d.id == null} onClick={() => d.id != null && void runAction('Unlock signal dispatched.', () => ext.unlockIntercomDevice(String(d.id)))}>Unlock Gate</Button>
                </div>
              ))}
              {intercomCalls.slice(0, 5).map((c, idx) => (
                <div key={'call-' + String(c.id ?? idx)} className="flex items-center justify-between rounded-lg bg-slate-50 p-2 text-xs">
                  <span>{textOf(c, 'callerName')} · {textOf(c, 'deviceName')}</span>
                  <Badge>{textOf(c, 'status')}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && canManageDevices && tab === 'devices-lobby' && (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Kiosks and lobby displays</CardTitle></CardHeader>
            <CardContent className="text-sm text-slate-600">
              A tablet registers itself when it is set up as a kiosk or lobby display. It then appears here, where you approve or block it.
            </CardContent>
          </Card>
          <div className="grid gap-3 md:grid-cols-2">
            {communityDevices.map((dev, idx) => {
              const id = dev.id != null ? String(dev.id) : null;
              return (
                <Card key={id ?? `dev-${idx}`}><CardContent className="flex items-center justify-between p-4 text-sm">
                  <div><p className="font-semibold">{textOf(dev, 'label', 'deviceName')}</p><p className="text-xs text-slate-500">{textOf(dev, 'kind')} · {textOf(dev, 'status')}</p></div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" disabled={busy || !id} onClick={() => id && void runAction('Device approved.', () => ext.approveCommunityDevice(id))}>Approve</Button>
                    <Button size="sm" variant="outline" disabled={busy || !id} onClick={() => id && void runAction('Block state updated.', () => ext.toggleCommunityDeviceBlocked(id, !Boolean(dev.blocked)))}>{dev.blocked ? 'Unblock' : 'Block'}</Button>
                  </div>
                </CardContent></Card>
              );
            })}
          </div>
        </div>
      )}

      {!loading && tab === 'bus-crew' && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Assigned Crew Buses</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {problems.failed.has('your buses') ? null : crewBuses.length === 0 ? <EmptyState title="No buses assigned to your crew account" description="Assigned school buses appear here." /> : crewBuses.map((bus, idx) => {
                const bid = bus.id != null ? String(bus.id) : null;
                return (
                  <div key={bid ?? `bus-${idx}`} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                    <div><p className="font-semibold">{textOf(bus, 'busNumber')}</p><p className="text-xs text-slate-500">{textOf(bus, 'routeName', 'schoolName')}</p></div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" disabled={!bid} onClick={async () => bid && setSelectedBus(await ext.getCrewBus(bid))}>Roster</Button>
                      <Button size="sm" disabled={busy || !bid} onClick={() => bid && void runAction('Morning trip started.', () => ext.startCrewTrip(bid, 'TO_SCHOOL'))}>Start Trip</Button>
                      <Button size="sm" variant="outline" disabled={busy || !bid} onClick={() => bid && void runAction('Trip ended.', () => ext.endCrewTrip(bid))}>End</Button>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Student Manifest</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {!selectedBus || !Array.isArray(selectedBus.children) ? (
                <EmptyState title="Select a bus roster" description="Click Roster next to a bus to mark students boarded or dropped." />
              ) : (selectedBus.children as PortalRecord[]).map((kid, idx) => (
                <div key={String(kid.id ?? idx)} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
                  <span>{textOf(kid, 'name')} ({textOf(kid, 'status')})</span>
                  <div className="flex gap-1.5">
                    <Button size="sm" disabled={busy} onClick={() => void runAction('Marked ON BOARD.', () => ext.markCrewChild(String(selectedBus.id), String(kid.id), 'board'))}>Board</Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void runAction('Marked DROPPED.', () => ext.markCrewChild(String(selectedBus.id), String(kid.id), 'drop'))}>Drop</Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
