import { useCallback, useEffect, useState } from 'react';
import { createPortalModulesApi, type PortalRecord } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';
import { countOf, NO_PROBLEMS, trackLoads } from './lib/loadProblems';
import { LoadProblemsBanner } from './lib/LoadProblemsBanner';

const ext = createPortalModulesApi(api);
type OpsTab = 'cctv' | 'patrol' | 'child-bus' | 'sos';

function textOf(row: PortalRecord, ...keys: string[]): string {
  for (const key of keys) {
    const v = row[key];
    if (v !== undefined && v !== null && String(v).trim() !== '') return String(v);
  }
  return '-';
}

export default function OperationsFieldExtPage({ canManageSchoolBus = false }: { canManageSchoolBus?: boolean }) {
  const [tab, setTab] = useState<OpsTab>('cctv');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);

  const [problems, setProblems] = useState(NO_PROBLEMS);

  const [cameras, setCameras] = useState<PortalRecord[]>([]);
  const [checkpoints, setCheckpoints] = useState<PortalRecord[]>([]);
  const [patrolLogs, setPatrolLogs] = useState<PortalRecord[]>([]);
  const [patrolSession, setPatrolSession] = useState<PortalRecord>({});
  const [busDash, setBusDash] = useState<PortalRecord>({});
  const [buses, setBuses] = useState<PortalRecord[]>([]);
  const [routes, setRoutes] = useState<PortalRecord[]>([]);
  const [sosAlerts, setSosAlerts] = useState<PortalRecord[]>([]);

  const [rfidTag, setRfidTag] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const loads = trackLoads();
      const [cctv, points, records, session, dashboard, busRows, routeRows, alerts] = await Promise.all([
        loads.load('cameras', ext.listCctvCameras(), []),
        loads.load('patrol checkpoints', ext.listPatrolCheckpoints(), []),
        loads.load('patrol records', ext.listPatrolLogs(), []),
        loads.load('your patrol session', ext.getGuardPatrolSession(), {}),
        loads.load('the bus dashboard', ext.getChildBusDashboard(), {}),
        canManageSchoolBus ? loads.load('school buses', ext.listSchoolBuses(), []) : Promise.resolve([]),
        loads.load('bus routes', ext.listSchoolBusRoutes(), []),
        loads.load('SOS alerts', ext.listActiveSosAlerts(), []),
      ]);
      setCameras(cctv);
      setCheckpoints(points);
      setPatrolLogs(records);
      setPatrolSession(session);
      setBusDash(dashboard);
      setBuses(busRows);
      setRoutes(routeRows);
      setSosAlerts(alerts);
      setProblems(loads.problems());
    } finally {
      setLoading(false);
    }
  }, [canManageSchoolBus]);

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
        title="CCTV Wall, Guard Patrols, Child/School Bus RFID & Active SOS"
        description="Capture live CCTV camera snapshots, verify guard NFC/QR patrol checkpoints, scan school bus RFID tags, and dispatch emergency SOS responders."
      />

      {notice && <NotificationBanner variant={notice.variant} onDismiss={() => setNotice(null)}>{notice.text}</NotificationBanner>}

      <LoadProblemsBanner problems={problems} onRetry={() => void loadAll()} />

      <div className="grid gap-4 md:grid-cols-4">
        <StatCard label="CCTV Cameras" value={countOf(problems, cameras.length, 'cameras')} />
        <StatCard label="Patrol Checkpoints" value={countOf(problems, checkpoints.length, 'patrol checkpoints')} helper={`Session: ${textOf(patrolSession, 'status')}`} />
        <StatCard label="School Buses" value={countOf(problems, buses.length, 'school buses')} helper={`Routes: ${countOf(problems, routes.length, 'bus routes')}`} />
        <StatCard label="Active SOS Alerts" value={countOf(problems, sosAlerts.length, 'SOS alerts')} />
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['cctv', 'CCTV Cameras'],
            ['patrol', 'Guard Patrols'],
            ['child-bus', 'Child Security & Bus RFID'],
            ['sos', 'Active Emergency SOS'],
          ] as Array<[OpsTab, string]>
        ).map(([id, label]) => (
          <Button key={id} variant={tab === id ? 'primary' : 'outline'} size="sm" onClick={() => setTab(id)}>{label}</Button>
        ))}
      </div>

      {loading ? <div className="grid min-h-40 place-items-center"><Spinner label="Loading field command modules" /></div> : null}

      {!loading && tab === 'cctv' && (
        <div className="grid gap-3 md:grid-cols-2">
          {problems.failed.has('cameras') ? null : cameras.length === 0 ? <EmptyState title="No CCTV feeds configured" description="Configured RTSP/NVR cameras appear here." /> : cameras.map((cam, idx) => (
            <Card key={String(cam.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
              <div><p className="font-semibold">{textOf(cam, 'name', 'cameraName')}</p><p className="text-xs text-slate-500">Zone: {textOf(cam, 'zone', 'location')}</p></div>
              <Button size="sm" variant="outline" disabled={busy || cam.id == null} onClick={() => cam.id != null && void runAction('Camera snapshot captured.', () => ext.captureCameraSnapshot(String(cam.id)))}>Snapshot</Button>
            </CardContent></Card>
          ))}
        </div>
      )}

      {!loading && tab === 'patrol' && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Guard Checkpoints</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <Button size="sm" disabled={busy} onClick={() => void runAction('Patrol session started/updated.', () => ext.updateGuardPatrolSession({ action: 'START' }))}>Start / Sync Patrol Shift</Button>
              {checkpoints.map((cp, idx) => (
                <div key={String(cp.id ?? idx)} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                  <span>{textOf(cp, 'name', 'location')}</span>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => void runAction('Checkpoint scanned.', () => ext.scanPatrolCheckpoint({ checkpointId: cp.id }))}>Log Scan</Button>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Recent Patrol Logs</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {patrolLogs.slice(0, 8).map((log, idx) => (
                <div key={String(log.id ?? idx)} className="flex items-center justify-between rounded-lg border p-2.5 text-xs">
                  <span>{textOf(log, 'checkpointName', 'guardName')}</span>
                  <span>{textOf(log, 'scannedAt', 'status')}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && tab === 'child-bus' && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Bus Boarding RFID Scan</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-slate-500">Tracked Trips Today: {textOf(busDash, 'activeTrips', 'boardedCount')}</p>
              <div className="flex gap-2">
                <Input placeholder="Student RFID tag" value={rfidTag} onChange={(e) => setRfidTag(e.target.value)} />
                <Button disabled={busy || !rfidTag.trim()} onClick={() => void runAction('RFID boarding event recorded.', async () => {
                  await ext.scanChildBusRfid({ rfidTag: rfidTag.trim() });
                  setRfidTag('');
                })}>Scan RFID</Button>
              </div>
              {routes.map((rt, idx) => (
                <div key={String(rt.id ?? idx)} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
                  <span>{textOf(rt, 'routeName', 'name')}</span>
                  <Badge>{textOf(rt, 'status')}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Registered School Buses</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {buses.map((b, idx) => (
                <div key={String(b.id ?? idx)} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
                  <span>{textOf(b, 'busNumber', 'registrationNumber')}</span>
                  <Badge variant="success">{textOf(b, 'driverName', 'status')}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && tab === 'sos' && (
        <div className="space-y-3">
          {problems.failed.has('SOS alerts') ? <EmptyState title="SOS alerts are unavailable" description="There may be active emergencies that are not shown here." /> : sosAlerts.length === 0 ? <EmptyState title="No active SOS emergencies" description="Triggered resident SOS alerts will require acknowledgement here." /> : sosAlerts.map((sos, idx) => {
            const id = sos.id != null ? String(sos.id) : null;
            return (
              <Card key={id ?? `sos-${idx}`}><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div><p className="font-semibold">{textOf(sos, 'type', 'residentName')} — {textOf(sos, 'unitNumber', 'location')}</p><p className="text-xs text-slate-500">{textOf(sos, 'description', 'status')}</p></div>
                <div className="flex gap-2">
                  <Button size="sm" variant="danger" disabled={busy || !id} onClick={() => id && void runAction('SOS acknowledged.', () => ext.acknowledgeSosAlert(id))}>Acknowledge</Button>
                  <Button size="sm" variant="outline" disabled={busy || !id} onClick={() => id && void runAction('SOS resolved.', () => ext.resolveSosAlert(id))}>Resolve</Button>
                </div>
              </CardContent></Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
