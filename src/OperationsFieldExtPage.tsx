import { useCallback, useEffect, useState } from 'react';
import { createPortalModulesApi, type PortalRecord } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';

const ext = createPortalModulesApi(api);
type OpsTab = 'cctv' | 'patrol' | 'child-bus' | 'sos';

function textOf(row: PortalRecord, ...keys: string[]): string {
  for (const key of keys) {
    const v = row[key];
    if (v !== undefined && v !== null && String(v).trim() !== '') return String(v);
  }
  return '-';
}

export default function OperationsFieldExtPage() {
  const [tab, setTab] = useState<OpsTab>('cctv');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);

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
      const res = await Promise.allSettled([
        ext.listCctvCameras(),
        ext.listPatrolCheckpoints(),
        ext.listPatrolLogs(),
        ext.getGuardPatrolSession(),
        ext.getChildBusDashboard(),
        ext.listSchoolBuses(),
        ext.listSchoolBusRoutes(),
        ext.listActiveSosAlerts(),
      ]);
      if (res[0].status === 'fulfilled') setCameras(res[0].value);
      if (res[1].status === 'fulfilled') setCheckpoints(res[1].value);
      if (res[2].status === 'fulfilled') setPatrolLogs(res[2].value);
      if (res[3].status === 'fulfilled') setPatrolSession(res[3].value);
      if (res[4].status === 'fulfilled') setBusDash(res[4].value);
      if (res[5].status === 'fulfilled') setBuses(res[5].value);
      if (res[6].status === 'fulfilled') setRoutes(res[6].value);
      if (res[7].status === 'fulfilled') setSosAlerts(res[7].value);
    } finally {
      setLoading(false);
    }
  }, []);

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

      <div className="grid gap-4 md:grid-cols-4">
        <StatCard label="CCTV Cameras" value={cameras.length} />
        <StatCard label="Patrol Checkpoints" value={checkpoints.length} helper={`Session: ${textOf(patrolSession, 'status')}`} />
        <StatCard label="School Buses" value={buses.length} helper={`Routes: ${routes.length}`} />
        <StatCard label="Active SOS Alerts" value={sosAlerts.length} />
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
          {cameras.length === 0 ? <EmptyState title="No CCTV feeds configured" description="Configured RTSP/NVR cameras appear here." /> : cameras.map((cam, idx) => (
            <Card key={String(cam.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
              <div><p className="font-semibold">{textOf(cam, 'name', 'cameraName')}</p><p className="text-xs text-slate-500">Zone: {textOf(cam, 'zone', 'location')}</p></div>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => void runAction('Camera snapshot captured.', () => ext.captureCameraSnapshot(String(cam.id ?? idx)))}>Snapshot</Button>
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
          {sosAlerts.length === 0 ? <EmptyState title="No active SOS emergencies" description="Triggered resident SOS alerts will require acknowledgement here." /> : sosAlerts.map((sos, idx) => {
            const id = String(sos.id ?? idx);
            return (
              <Card key={id}><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div><p className="font-semibold">{textOf(sos, 'type', 'residentName')} — {textOf(sos, 'unitNumber', 'location')}</p><p className="text-xs text-slate-500">{textOf(sos, 'description', 'status')}</p></div>
                <div className="flex gap-2">
                  <Button size="sm" variant="danger" disabled={busy} onClick={() => void runAction('SOS acknowledged.', () => ext.acknowledgeSosAlert(id))}>Acknowledge</Button>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => void runAction('SOS resolved.', () => ext.resolveSosAlert(id))}>Resolve</Button>
                </div>
              </CardContent></Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
