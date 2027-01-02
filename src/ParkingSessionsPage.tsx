import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Badge, Button, Card, CardContent, Input, Modal, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';

const kinds = ['RESIDENT', 'VISITOR', 'DELIVERY', 'STAFF'] as const;
type SessionKind = typeof kinds[number];
type ParkingSession = {
  id: number;
  vehicleNumber: string;
  entryTime: string;
  sessionType: SessionKind;
  overstayFlag: boolean | null;
  slotId?: number | null;
};

function displayTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function ParkingSessionsPage({ allowed, canManage, communityId }: { allowed: boolean; canManage: boolean; communityId?: number }) {
  if (!allowed || !communityId) return <Card><CardContent className="p-6"><PageHeader title="Parking sessions" description="The Parking module, View Parking permission and a community staff role are required." /></CardContent></Card>;
  return <ParkingRegister key={communityId} communityId={communityId} canManage={canManage} />;
}

function ParkingRegister({ communityId, canManage }: { communityId: number; canManage: boolean }) {
  const [rows, setRows] = useState<ParkingSession[]>([]);
  const [vehicle, setVehicle] = useState('');
  const [kind, setKind] = useState<SessionKind>('VISITOR');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [overstayOnly, setOverstayOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [pendingCheckIn, setPendingCheckIn] = useState<string | null>(null);
  const [pendingCheckOut, setPendingCheckOut] = useState<ParkingSession | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true); setLoadError('');
    try {
      const active = await api.get<ParkingSession[]>('/parking/sessions/active/summary', { params: { communityId } });
      setRows(active);
    } catch (cause) {
      setRows([]);
      setLoadError(cause instanceof Error ? cause.message : 'Could not load the parking register.');
    } finally { setLoading(false); }
  }, [communityId]);

  useEffect(() => { void refresh(); }, [refresh]);

  function checkIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = vehicle.toUpperCase().replace(/\s+/g, '');
    if (!canManage || !normalized || normalized.length > 30 || busy || loading || loadError) return;
    setActionError(''); setNotice('');
    if (rows.some((row) => row.vehicleNumber === normalized)) {
      setActionError('This vehicle is already in the active register. Review its current session.');
      return;
    }
    setPendingCheckIn(normalized);
  }

  async function confirmCheckIn() {
    if (!pendingCheckIn || !canManage || busy || loading || loadError) return;
    const normalized = pendingCheckIn;
    setPendingCheckIn(null);
    setBusy(true);
    try {
      await api.post('/parking/sessions/check-in', { communityId, vehicleNumber: normalized, sessionType: kind });
      setVehicle('');
      setNotice('Parking entry recorded.');
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Could not record parking entry. Refresh before retrying.');
    } finally {
      await refresh();
      setBusy(false);
    }
  }

  async function confirmCheckOut() {
    const session = pendingCheckOut;
    if (!session || !canManage || busy || loading || loadError) return;
    setPendingCheckOut(null);
    setBusy(true); setActionError(''); setNotice('');
    try {
      await api.post('/parking/sessions/' + session.id + '/check-out', undefined, { params: { communityId } });
      setNotice('Parking departure recorded.');
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Could not record departure. Refresh before retrying.');
    } finally {
      await refresh();
      setBusy(false);
    }
  }

  const filtered = rows.filter((row) => (!typeFilter || row.sessionType === typeFilter) &&
    (!overstayOnly || row.overstayFlag) && row.vehicleNumber.toLowerCase().includes(query.trim().toLowerCase()));

  return <div className="space-y-5">
    <PageHeader title="Parking sessions" description="Record arrivals and departures and review vehicles currently parked in your community." actions={<Button variant="outline" disabled={busy || loading} onClick={() => void refresh()}>Refresh</Button>} />
    {notice && <NotificationBanner variant="success">{notice}</NotificationBanner>}
    {loadError && <NotificationBanner variant="error">{loadError}</NotificationBanner>}
    {actionError && <NotificationBanner variant="error">{actionError}</NotificationBanner>}
    {canManage && <Card><CardContent className="space-y-3 p-5">
      <h2 className="font-semibold">Record parking entry</h2>
      <form className="flex flex-wrap items-end gap-3" onSubmit={checkIn}>
        <label className="min-w-44 flex-1 space-y-1 text-sm">Vehicle number<Input required maxLength={30} value={vehicle} disabled={busy} onChange={(event) => setVehicle(event.target.value.toUpperCase())} /></label>
        <label className="space-y-1 text-sm">Session type<select className="block h-10 rounded-lg border border-slate-300 bg-white px-3" value={kind} disabled={busy} onChange={(event) => setKind(event.target.value as SessionKind)}>{kinds.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
        <Button type="submit" disabled={busy || loading || Boolean(loadError) || !vehicle.trim()}>{busy ? 'Working…' : 'Record entry'}</Button>
      </form>
    </CardContent></Card>}
    {loading ? <Spinner label="Loading active parking sessions" /> : !loadError && <>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Active sessions" value={rows.length} />
        <StatCard label="Visitors" value={rows.filter((row) => row.sessionType === 'VISITOR').length} />
        <StatCard label="Overstay flags" value={rows.filter((row) => row.overstayFlag).length} />
      </div>
      <Card><CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-40 flex-1 space-y-1 text-sm">Search vehicle<Input value={query} onChange={(event) => setQuery(event.target.value)} /></label>
          <label className="space-y-1 text-sm">Type<select className="block h-10 rounded-lg border border-slate-300 bg-white px-3" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}><option value="">All types</option>{kinds.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
          <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={overstayOnly} onChange={(event) => setOverstayOnly(event.target.checked)} />Overstay only</label>
        </div>
        <h2 className="font-semibold">Active vehicles ({filtered.length})</h2>
        {filtered.length === 0 ? <p className="text-sm text-slate-500">No matching parking sessions.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <thead className="border-b text-slate-500"><tr><th className="p-2">Vehicle</th><th className="p-2">Type</th><th className="p-2">Entry</th><th className="p-2">Slot ID</th><th className="p-2">Status</th><th className="p-2" /></tr></thead>
          <tbody>{filtered.map((session) => <tr key={session.id} className="border-b last:border-b-0"><td className="whitespace-nowrap p-2 font-medium">{session.vehicleNumber}</td><td className="p-2">{session.sessionType}</td><td className="whitespace-nowrap p-2">{displayTime(session.entryTime)}</td><td className="p-2">{session.slotId ?? '—'}</td><td className="p-2"><Badge variant={session.overstayFlag ? 'warning' : 'success'}>{session.overstayFlag ? 'Overstay' : 'Active'}</Badge></td><td className="p-2">{canManage && <Button size="sm" variant="outline" disabled={busy} onClick={() => setPendingCheckOut(session)}>Record departure</Button>}</td></tr>)}</tbody>
        </table></div>}
      </CardContent></Card>
    </>}
    <Modal
      open={Boolean(pendingCheckIn)}
      onClose={() => { if (!busy) setPendingCheckIn(null); }}
      title="Confirm parking entry"
      description={pendingCheckIn ? `Record parking entry for ${pendingCheckIn} (${kind})?` : undefined}
      size="sm"
      footer={
        <>
          <Button variant="outline" disabled={busy} onClick={() => setPendingCheckIn(null)}>Cancel</Button>
          <Button disabled={busy} onClick={() => void confirmCheckIn()}>Record entry</Button>
        </>
      }
    >
      <p className="text-sm text-slate-600">This starts an active parking session in the register.</p>
    </Modal>
    <Modal
      open={Boolean(pendingCheckOut)}
      onClose={() => { if (!busy) setPendingCheckOut(null); }}
      title="Confirm parking departure"
      description={pendingCheckOut ? `Record departure for ${pendingCheckOut.vehicleNumber}?` : undefined}
      size="sm"
      footer={
        <>
          <Button variant="outline" disabled={busy} onClick={() => setPendingCheckOut(null)}>Cancel</Button>
          <Button disabled={busy} onClick={() => void confirmCheckOut()}>Record departure</Button>
        </>
      }
    >
      <p className="text-sm text-slate-600">This closes the active parking session.</p>
    </Modal>
  </div>;
}
