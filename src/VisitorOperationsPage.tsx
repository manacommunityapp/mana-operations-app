import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { createVisitorOperationsApi, type VisitorPass, type VisitorQrScanResponse } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, Input, PageHeader, Spinner } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';

const visitors = createVisitorOperationsApi(api);
type Mode = 'entry' | 'gate' | 'deliveries';

function formatDate(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function statusVariant(status: string): 'success' | 'warning' | 'danger' | 'default' {
  if (status === 'CHECKED_IN') return 'success';
  if (status === 'PENDING') return 'warning';
  if (status === 'REJECTED' || status === 'DENIED' || status === 'EXPIRED') return 'danger';
  return 'default';
}

export default function VisitorOperationsPage({ mode, canManage, guardName }: { mode: Mode; canManage: boolean; guardName: string }) {
  const [passes, setPasses] = useState<VisitorPass[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [gate, setGate] = useState('MAIN_GATE');
  const [visitorName, setVisitorName] = useState('');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [flatNumber, setFlatNumber] = useState('');
  const [purpose, setPurpose] = useState('');
  const [qrToken, setQrToken] = useState('');
  const [scanResult, setScanResult] = useState<VisitorQrScanResponse | null>(null);
  const isDeliveries = mode === 'deliveries';

  const refresh = useCallback(async () => {
    if (!canManage) { setLoading(false); return; }
    setLoading(true); setError('');
    try {
      const result = mode === 'gate' ? await visitors.getActivePasses() : await visitors.getTodayPasses();
      setPasses(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load visitor entries.');
    } finally { setLoading(false); }
  }, [canManage, mode]);

  useEffect(() => { void refresh(); }, [refresh]);

  const visiblePasses = useMemo(() => passes
    .filter((pass) => !isDeliveries || (pass.passType ?? '').toUpperCase() === 'DELIVERY' || /delivery|parcel/i.test(pass.purpose ?? ''))
    .filter((pass) => statusFilter === 'ALL' || pass.status === statusFilter)
    .filter((pass) => {
      const term = query.trim().toLowerCase();
      return !term || [pass.visitorName, pass.passCode, pass.flatNumber, pass.vehicleNumber, pass.purpose].some((value) => value?.toLowerCase().includes(term));
    }), [isDeliveries, passes, query, statusFilter]);

  async function createWalkIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      await visitors.createWalkIn({
        visitorName: visitorName.trim(),
        visitorPhone: visitorPhone.trim() || undefined,
        flatNumber: flatNumber.trim() || undefined,
        purpose: purpose.trim() || (isDeliveries ? 'Delivery' : 'Walk-in visitor'),
        passType: isDeliveries ? 'DELIVERY' : 'GUEST',
        gate,
        guard: guardName,
      }, crypto.randomUUID());
      setVisitorName(''); setVisitorPhone(''); setFlatNumber(''); setPurpose('');
      setMessage('Entry recorded. The backend will apply the current community gate rules.');
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not record this visitor.'); }
    finally { setBusy(false); }
  }

  async function markPass(pass: VisitorPass, action: 'check-in' | 'check-out') {
    setBusyId(pass.id); setError(''); setMessage('');
    try {
      if (action === 'check-in') await visitors.checkIn(pass.id, gate, guardName);
      else await visitors.checkOut(pass.id, gate, guardName);
      setMessage(`${pass.visitorName} ${action === 'check-in' ? 'checked in' : 'checked out'}.`);
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The gate action failed.'); }
    finally { setBusyId(null); }
  }

  async function scanPass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setScanResult(null);
    try {
      const result = await visitors.scanQr(qrToken.trim(), gate, guardName);
      setScanResult(result);
      if (result.result === 'CHECKED_IN') { setQrToken(''); await refresh(); }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'QR verification failed.'); }
    finally { setBusy(false); }
  }

  const title = mode === 'gate' ? 'Gate management' : isDeliveries ? 'Deliveries' : 'Visitor entry';
  const description = mode === 'gate'
    ? 'Review visitors currently inside the community and record their exit.'
    : isDeliveries
      ? 'Record delivery arrivals and review delivery passes for today.'
      : 'Record walk-in visitors and review today’s entry activity.';

  if (!canManage) return <Card><CardContent className="p-6"><PageHeader title={title} description="Your signed-in account does not have the Manage Gate permission required for this workspace." /></CardContent></Card>;

  return <div className="space-y-5">
    <PageHeader title={title} description={description} actions={<Button variant="outline" onClick={() => void refresh()} disabled={loading}>Refresh</Button>} />
    {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p> : null}
    {message ? <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p> : null}

    {mode === 'gate' ? <Card><CardContent className="p-5">
      <h2 className="mb-3 font-semibold">Scan or paste a visitor pass QR token</h2>
      <form className="flex flex-col gap-3 sm:flex-row" onSubmit={(event) => void scanPass(event)}>
        <Input required aria-label="Signed visitor QR token" placeholder="Paste the signed QR token" value={qrToken} onChange={(event) => setQrToken(event.target.value)} />
        <Button type="submit" disabled={busy}>{busy ? 'Verifying…' : 'Verify and check in'}</Button>
      </form>
      {scanResult ? <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm" role="status"><strong>{scanResult.result.replaceAll('_', ' ')}</strong><p>{scanResult.message}</p>{scanResult.pass ? <p>{scanResult.pass.visitorName} · {scanResult.pass.flatNumber || 'Flat not listed'} · {scanResult.pass.passCode}</p> : null}</div> : null}
    </CardContent></Card> : null}

    {mode !== 'gate' ? <Card><CardContent className="p-5">
      <h2 className="mb-4 font-semibold">Record a walk-in {isDeliveries ? 'delivery' : 'visitor'}</h2>
      <form className="grid gap-3 md:grid-cols-2 xl:grid-cols-5" onSubmit={(event) => void createWalkIn(event)}>
        <Input required aria-label="Visitor name" placeholder="Visitor name" value={visitorName} onChange={(event) => setVisitorName(event.target.value)} />
        <Input aria-label="Phone number" placeholder="Phone (optional)" value={visitorPhone} onChange={(event) => setVisitorPhone(event.target.value)} />
        <Input aria-label="Flat number" placeholder="Flat / unit" value={flatNumber} onChange={(event) => setFlatNumber(event.target.value)} />
        <Input aria-label="Purpose" placeholder={isDeliveries ? 'Delivery purpose' : 'Purpose'} value={purpose} onChange={(event) => setPurpose(event.target.value)} />
        <Button type="submit" disabled={busy}>{busy ? 'Recording…' : 'Record entry'}</Button>
      </form>
      <div className="mt-3 max-w-xs"><Input aria-label="Gate name" value={gate} onChange={(event) => setGate(event.target.value)} /></div>
    </CardContent></Card> : null}

    <Card><CardContent className="space-y-4 p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-semibold">{mode === 'gate' ? 'Currently inside' : 'Today’s entries'} <span className="text-slate-500">({visiblePasses.length})</span></h2>
        <div className="flex flex-col gap-2 sm:flex-row">
          <select aria-label="Filter visitor status" className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="ALL">All statuses</option>
            {[...new Set(passes.map((pass) => pass.status))].sort().map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}
          </select>
          <Input className="sm:max-w-xs" aria-label="Search visitor entries" placeholder="Search name, pass, flat or vehicle" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
      </div>
      {loading ? <Spinner label="Loading visitor entries" /> : visiblePasses.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">No matching entries.</p> : <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead><tr className="border-b text-xs uppercase tracking-wide text-slate-500"><th className="p-3">Visitor</th><th className="p-3">Flat / purpose</th><th className="p-3">Pass</th><th className="p-3">Status</th><th className="p-3">Entry time</th><th className="p-3">Action</th></tr></thead>
          <tbody>{visiblePasses.map((pass) => <tr key={pass.id} className="border-b last:border-0">
            <td className="p-3"><div className="font-medium">{pass.visitorName}</div><div className="text-xs text-slate-500">{pass.vehicleNumber || pass.visitorPhone || '—'}</div></td>
            <td className="p-3">{pass.flatNumber || '—'}<div className="text-xs text-slate-500">{pass.purpose || pass.passType || '—'}</div></td>
            <td className="p-3 font-mono">{pass.passCode}</td>
            <td className="p-3"><Badge variant={statusVariant(pass.status)}>{pass.status.replaceAll('_', ' ')}</Badge></td>
            <td className="p-3">{formatDate(pass.checkedInAt || pass.expectedAt || pass.createdAt)}</td>
            <td className="p-3">{pass.status === 'CHECKED_IN' ? <Button size="sm" variant="outline" disabled={busyId === pass.id} onClick={() => void markPass(pass, 'check-out')}>Check out</Button> : pass.status === 'APPROVED' ? <Button size="sm" disabled={busyId === pass.id} onClick={() => void markPass(pass, 'check-in')}>Check in</Button> : <span className="text-xs text-slate-500">No gate action</span>}</td>
          </tr>)}</tbody>
        </table>
      </div>}
    </CardContent></Card>
  </div>;
}
