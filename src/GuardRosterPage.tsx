import { useEffect, useState, type FormEvent } from 'react';
import { Badge, Button, Card, CardContent, DateField, Input, Modal, PageHeader, Spinner } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';

type Shift = {
  id: number;
  guardId: number;
  guardName: string;
  shiftDate: string;
  startTime: string;
  endTime: string;
  gate?: string | null;
  status: string;
};

type ActiveGuard = { id: number; fullName: string; assignedGate?: string | null };

function localToday() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function monthBounds(month: string) {
  const [year, monthNumber] = month.split('-').map(Number);
  const last = new Date(year, monthNumber, 0).getDate();
  return { from: month + '-01', to: month + '-' + String(last).padStart(2, '0') };
}

function statusLabel(status: string) {
  return status.replaceAll('_', ' ');
}

export default function GuardRosterPage({ allowed, canManage }: { allowed: boolean; canManage: boolean }) {
  if (!allowed) return <Card><CardContent className="p-6"><PageHeader title="Guard roster" description="The Guards module, View Guards permission and an active community are required." /></CardContent></Card>;
  return <Roster canManage={canManage} />;
}

function Roster({ canManage }: { canManage: boolean }) {
  const today = localToday();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [rows, setRows] = useState<Shift[]>([]);
  const [guards, setGuards] = useState<ActiveGuard[]>([]);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [guardId, setGuardId] = useState('');
  const [date, setDate] = useState(today);
  const [startTime, setStartTime] = useState('06:00');
  const [endTime, setEndTime] = useState('14:00');
  const [gate, setGate] = useState('');
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [guardError, setGuardError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [pendingShift, setPendingShift] = useState<ActiveGuard | null>(null);
  const bounds = monthBounds(month);

  useEffect(() => {
    let current = true;
    setRows([]); setLoading(true); setError('');
    api.get<Shift[]>('/guards/shifts/range', { params: monthBounds(month) })
      .then((result) => { if (current) setRows(result.map(({ id, guardId, guardName, shiftDate, startTime, endTime, gate, status }) => ({ id, guardId, guardName, shiftDate, startTime, endTime, gate, status }))); })
      .catch((cause) => { if (current) setError(cause instanceof Error ? cause.message : 'Could not load the roster.'); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [month, revision]);

  useEffect(() => {
    let current = true;
    setGuards([]); setGuardError('');
    if (canManage) api.get<ActiveGuard[]>('/guards/active')
      .then((result) => { if (current) setGuards(result.map(({ id, fullName, assignedGate }) => ({ id, fullName, assignedGate }))); })
      .catch((cause) => { if (current) setGuardError(cause instanceof Error ? cause.message : 'Could not load active guards.'); });
    return () => { current = false; };
  }, [canManage, revision]);

  async function schedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage || loading || saving || error || guardError) return;
    setActionError(''); setNotice('');
    const selected = guards.find((guard) => String(guard.id) === guardId);
    if (!selected || !date || date < bounds.from || date > bounds.to || !startTime || !endTime || startTime === endTime) {
      setActionError('Choose an active guard, date in the selected month, and different start and end times.');
      return;
    }
    if (rows.some((shift) => shift.guardId === selected.id && shift.shiftDate === date && shift.startTime.slice(0, 5) === startTime && shift.endTime.slice(0, 5) === endTime)) {
      setActionError('This guard already has a shift at those times. Review the roster.');
      return;
    }
    setPendingShift(selected);
  }

  async function confirmSchedule() {
    if (!pendingShift || !canManage || loading || saving || error || guardError) return;
    const selected = pendingShift;
    setPendingShift(null);
    setSaving(true);
    try {
      await api.post<Shift>('/guards/shifts', { guardId: selected.id, shiftDate: date, startTime, endTime, gate: gate.trim() || undefined });
      setNotice('Shift scheduled.');
      setGuardId(''); setGate('');
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Could not schedule shift. Refresh the roster before retrying.');
    } finally {
      setRevision((previous) => previous + 1);
      setSaving(false);
    }
  }

  const filtered = rows.filter((row) => (!status || row.status === status) &&
    [row.guardName, row.gate, row.shiftDate, row.status].some((value) => value?.toLowerCase().includes(query.trim().toLowerCase())));

  return <div className="space-y-5">
    <PageHeader title="Guard roster" description="Review scheduled security shifts for your active community." actions={<Button variant="outline" disabled={loading || saving} onClick={() => setRevision((previous) => previous + 1)}>Refresh</Button>} />
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    <Card><CardContent className="flex flex-wrap items-end gap-3 p-5">
      <label className="space-y-1 text-sm">Month<Input type="month" value={month} disabled={saving} onChange={(event) => { if (event.target.value) { setMonth(event.target.value); setStatus(''); setDate(event.target.value === today.slice(0, 7) ? today : event.target.value + '-01'); } }} /></label>
      <label className="min-w-44 flex-1 space-y-1 text-sm">Search<Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Guard, gate or date" /></label>
      <label className="space-y-1 text-sm">Status<select className="block h-10 rounded-lg border border-slate-300 bg-white px-3" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{[...new Set(rows.map((row) => row.status))].map((item) => <option value={item} key={item}>{statusLabel(item)}</option>)}</select></label>
    </CardContent></Card>
    {canManage && <Card><CardContent className="space-y-3 p-5">
      <h2 className="font-semibold">Schedule a shift</h2>
      {guardError && <p role="alert" className="text-sm text-red-700">{guardError}</p>}
      {actionError && <p role="alert" className="text-sm text-red-700">{actionError}</p>}
      <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={schedule}>
        <label className="space-y-1 text-sm">Active guard<select required className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3" value={guardId} disabled={saving} onChange={(event) => { setGuardId(event.target.value); setGate(guards.find((guard) => String(guard.id) === event.target.value)?.assignedGate ?? ''); }}><option value="">Choose guard</option>{guards.map((guard) => <option key={guard.id} value={guard.id}>{guard.fullName}</option>)}</select></label>
        <DateField label="Shift date" required value={date} min={bounds.from} max={bounds.to} disabled={saving} onChange={(event) => setDate(event.target.value)} />
        <label className="space-y-1 text-sm">Assigned gate<Input value={gate} onChange={(event) => setGate(event.target.value)} disabled={saving} /></label>
        <label className="space-y-1 text-sm">Start time<Input type="time" required value={startTime} disabled={saving} onChange={(event) => setStartTime(event.target.value)} /></label>
        <label className="space-y-1 text-sm">End time<Input type="time" required value={endTime} disabled={saving} onChange={(event) => setEndTime(event.target.value)} /></label>
        <div className="flex items-end"><Button type="submit" disabled={saving || loading || Boolean(error) || Boolean(guardError) || guards.length === 0}>{saving ? 'Scheduling…' : 'Schedule shift'}</Button></div>
      </form>
    </CardContent></Card>}
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {loading ? <Spinner label="Loading the guard roster" /> : !error && <Card><CardContent className="space-y-3 p-5">
      <h2 className="font-semibold">Shifts ({filtered.length})</h2>
      {filtered.length === 0 ? <p className="text-sm text-slate-500">No matching shifts.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm">
        <thead className="border-b text-slate-500"><tr><th className="p-2">Date</th><th className="p-2">Guard</th><th className="p-2">Time</th><th className="p-2">Gate</th><th className="p-2">Status</th></tr></thead>
        <tbody>{filtered.map((shift) => <tr key={shift.id} className="border-b last:border-b-0"><td className="whitespace-nowrap p-2">{shift.shiftDate}</td><td className="p-2">{shift.guardName}</td><td className="whitespace-nowrap p-2">{shift.startTime.slice(0, 5)}–{shift.endTime.slice(0, 5)}</td><td className="p-2">{shift.gate || '—'}</td><td className="p-2"><Badge variant={shift.status === 'MISSED' ? 'danger' : shift.status === 'COMPLETED' ? 'success' : 'default'}>{statusLabel(shift.status)}</Badge></td></tr>)}</tbody>
      </table></div>}
    </CardContent></Card>}
    <Modal
      open={Boolean(pendingShift)}
      onClose={() => { if (!saving) setPendingShift(null); }}
      title="Confirm shift schedule"
      description={pendingShift ? `Schedule ${pendingShift.fullName} for ${date}, ${startTime}–${endTime}?` : undefined}
      size="sm"
      footer={
        <>
          <Button variant="outline" disabled={saving} onClick={() => setPendingShift(null)}>Cancel</Button>
          <Button disabled={saving} onClick={() => void confirmSchedule()}>Schedule shift</Button>
        </>
      }
    >
      <p className="text-sm text-slate-600">
        {gate.trim() ? `Assigned gate: ${gate.trim()}` : 'No gate assigned.'}
      </p>
    </Modal>
  </div>;
}
