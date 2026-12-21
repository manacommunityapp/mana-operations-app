import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Badge, Button, Card, CardContent, Input, PageHeader, Spinner } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';

const vehicleTypes = ['WATER_TANKER', 'DIESEL_SUPPLY', 'GARBAGE', 'SEPTIC', 'GAS', 'OTHER'] as const;
const utilityPath = '/gate/utility-vehicles';
const materialPath = '/gate/material-passes';

type Vehicle = {
  id: number;
  vehicleType: string;
  vehicleNumber: string;
  supplier: string | null;
  driverName: string | null;
  quantity: number | null;
  unit: string | null;
  enteredAt: string;
  exitedAt: string | null;
};

type VehicleLog = {
  entries: Vehicle[];
  totals: { vehicleType: string; visits: number }[];
};

type MaterialPass = {
  id: number;
  direction: 'IN' | 'OUT';
  description: string;
  items: string | null;
  vehicleNumber: string | null;
  carrierName: string | null;
  expectedDate: string;
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'CLEARED' | 'CANCELLED';
  requestedByName: string | null;
  flatNumber: string | null;
  decisionNote: string | null;
  clearedAt: string | null;
};

function readable(value: string) {
  return value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="space-y-1 text-sm">{label}{children}</label>;
}

function Feedback({ error, notice }: { error: string; notice: string }) {
  return <>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
  </>;
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

function StaffRequired({ title }: { title: string }) {
  return <Card><CardContent className="p-6"><PageHeader title={title} description="A community staff role and active community are required." /></CardContent></Card>;
}

const emptyVehicle = { vehicleType: 'WATER_TANKER', vehicleNumber: '', driverName: '', supplier: '', quantity: '', unit: '' };

export function UtilityVehiclesPage({ allowed }: { allowed: boolean }) {
  return allowed ? <UtilityVehicles /> : <StaffRequired title="Utility vehicles" />;
}

function UtilityVehicles() {
  const [form, setForm] = useState(emptyVehicle);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [inside, setInside] = useState<Vehicle[]>([]);
  const [log, setLog] = useState<VehicleLog | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load(start: string, end: string) {
    const query = new URLSearchParams({ from: start, to: end });
    const [current, history] = await Promise.all([
      api.get<Vehicle[]>(`${utilityPath}/inside`),
      api.get<VehicleLog>(`${utilityPath}?${query}`),
    ]);
    setInside(current);
    setLog(history);
  }

  async function refresh(start: string, end: string) {
    setBusy(true);
    setError('');
    try { await load(start, end); }
    catch (cause) { setError(errorMessage(cause, 'Could not load the utility vehicle register.')); setLog(null); }
    finally { setBusy(false); }
  }

  useEffect(() => { void refresh(from, to); }, []);

  async function arrive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.post<Vehicle>(utilityPath, {
        vehicleType: form.vehicleType,
        vehicleNumber: form.vehicleNumber.trim(),
        driverName: form.driverName.trim() || undefined,
        supplier: form.supplier.trim() || undefined,
        quantity: form.quantity === '' ? undefined : Number(form.quantity),
        unit: form.unit.trim() || undefined,
      });
      setForm(emptyVehicle);
      setNotice('Vehicle entry recorded.');
      await load(from, to);
    } catch (cause) {
      setError(errorMessage(cause, 'Could not record entry or refresh the register.'));
      setLog(null);
    } finally { setBusy(false); }
  }

  async function depart(vehicle: Vehicle) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.put<Vehicle>(`${utilityPath}/${vehicle.id}/exit`, {});
      setNotice(`${vehicle.vehicleNumber} exit recorded.`);
      await load(from, to);
    } catch (cause) {
      setError(errorMessage(cause, 'Could not record exit or refresh the register.'));
      setLog(null);
    } finally { setBusy(false); }
  }

  function update(name: keyof typeof emptyVehicle, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  return <div className="space-y-5">
    <PageHeader title="Utility vehicles" description="Record tanker and service vehicle arrivals, departures and visit history." />
    <Feedback error={error} notice={notice} />
    <Card><CardContent className="space-y-4 p-5">
      <h2 className="font-semibold">Record vehicle entry</h2>
      <form className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" onSubmit={(event) => void arrive(event)}>
        <Field label="Vehicle type"><select className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3" value={form.vehicleType} onChange={(event) => update('vehicleType', event.target.value)}>{vehicleTypes.map((type) => <option key={type} value={type}>{readable(type)}</option>)}</select></Field>
        <Field label="Vehicle number"><Input required maxLength={20} value={form.vehicleNumber} onChange={(event) => update('vehicleNumber', event.target.value)} /></Field>
        <Field label="Driver name (optional)"><Input maxLength={150} value={form.driverName} onChange={(event) => update('driverName', event.target.value)} /></Field>
        <Field label="Supplier (optional)"><Input maxLength={150} value={form.supplier} onChange={(event) => update('supplier', event.target.value)} /></Field>
        <Field label="Quantity (optional)"><Input type="number" min="0" max="9999999999.99" step="0.01" value={form.quantity} onChange={(event) => update('quantity', event.target.value)} /></Field>
        <Field label="Unit (optional)"><Input maxLength={20} placeholder="Litres, kg, etc." value={form.unit} onChange={(event) => update('unit', event.target.value)} /></Field>
        <div><Button type="submit" disabled={busy || !form.vehicleNumber.trim()}>Record entry</Button></div>
      </form>
    </CardContent></Card>
    <Card><CardContent className="space-y-4 p-5">
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); void refresh(from, to); }}>
        <Field label="From"><Input type="date" required value={from} max={to} onChange={(event) => { setFrom(event.target.value); setLog(null); }} /></Field>
        <Field label="To"><Input type="date" required value={to} min={from} onChange={(event) => { setTo(event.target.value); setLog(null); }} /></Field>
        <Button type="submit" variant="outline" disabled={busy || !from || !to || from > to}>Refresh register</Button>
      </form>
      {busy && !log ? <Spinner label="Loading utility vehicles" /> : log ? <>
        <h2 className="font-semibold">Currently inside ({inside.length})</h2>
        {inside.length === 0 && <p className="text-sm text-slate-500">No utility vehicles inside.</p>}
        {inside.map((vehicle) => <div key={vehicle.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
          <div><p className="font-medium">{vehicle.vehicleNumber} · {readable(vehicle.vehicleType)}</p><p className="text-sm text-slate-600">{[vehicle.driverName, vehicle.supplier, vehicle.enteredAt.replace('T', ' ')].filter(Boolean).join(' · ')}</p></div>
          <Button size="sm" disabled={busy} onClick={() => void depart(vehicle)}>Record exit</Button>
        </div>)}
        <h2 className="font-semibold">Visit history ({log.entries.length})</h2>
        {log.totals.length > 0 && <p className="text-sm text-slate-600">{log.totals.map((total) => `${readable(total.vehicleType)}: ${total.visits}`).join(' · ')}</p>}
        {log.entries.length === 0 && <p className="text-sm text-slate-500">No visits in this date range.</p>}
        {log.entries.map((vehicle) => <div key={vehicle.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
          <div><p className="font-medium">{vehicle.vehicleNumber} · {readable(vehicle.vehicleType)}</p><p className="text-sm text-slate-600">{vehicle.enteredAt.replace('T', ' ')}{vehicle.exitedAt ? ` – ${vehicle.exitedAt.replace('T', ' ')}` : ''}{vehicle.quantity != null ? ` · ${vehicle.quantity} ${vehicle.unit || ''}` : ''}</p></div>
          <Badge variant={vehicle.exitedAt ? 'default' : 'success'}>{vehicle.exitedAt ? 'Exited' : 'Inside'}</Badge>
        </div>)}
      </> : <p className="text-sm text-slate-500">Refresh to view the register.</p>}
    </CardContent></Card>
  </div>;
}

export function MaterialPassesPage({ allowed, canDecide }: { allowed: boolean; canDecide: boolean }) {
  return allowed ? <MaterialPasses canDecide={canDecide} /> : <StaffRequired title="Material gate passes" />;
}

function MaterialPasses({ canDecide }: { canDecide: boolean }) {
  const [passes, setPasses] = useState<MaterialPass[]>([]);
  const [code, setCode] = useState('');
  const [gate, setGate] = useState('');
  const [found, setFound] = useState<MaterialPass | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [busy, setBusy] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function refresh() {
    setBusy(true);
    setLoaded(false);
    setFound(null);
    setError('');
    try { setPasses(await api.get<MaterialPass[]>(materialPath)); setLoaded(true); }
    catch (cause) { setError(errorMessage(cause, 'Could not load the material pass register.')); }
    finally { setBusy(false); }
  }

  useEffect(() => { void refresh(); }, []);

  async function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFound(null);
    setError('');
    setNotice('');
    try {
      const query = new URLSearchParams({ code: code.trim() });
      setFound(await api.get<MaterialPass>(`${materialPath}/lookup?${query}`));
    } catch (cause) { setError(errorMessage(cause, 'Could not find the pass.')); }
    finally { setBusy(false); }
  }

  function replacePass(updated: MaterialPass) {
    setPasses((current) => current.map((pass) => pass.id === updated.id ? updated : pass));
    setFound((current) => current?.id === updated.id ? updated : current);
  }

  async function clear() {
    if (!found || found.status !== 'APPROVED') return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      replacePass(await api.post<MaterialPass>(`${materialPath}/clear`, { passCode: code.trim(), gate: gate.trim() || undefined }));
      setNotice('Pass cleared.');
    } catch (cause) {
      setError(errorMessage(cause, 'Could not clear pass. Look up the code again.'));
      setFound(null);
    } finally { setBusy(false); }
  }

  async function decide(pass: MaterialPass, approved: boolean) {
    if (!canDecide || pass.status !== 'REQUESTED') return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      replacePass(await api.put<MaterialPass>(`${materialPath}/${pass.id}/decision`, { approved, note: decisionNote.trim() || undefined }));
      setDecisionNote('');
      setNotice(approved ? 'Pass approved.' : 'Pass rejected.');
    } catch (cause) {
      setError(errorMessage(cause, 'Could not update the pass. Refresh the register.'));
      setLoaded(false);
      setFound(null);
    } finally { setBusy(false); }
  }

  function details(pass: MaterialPass) {
    return <div className="space-y-1">
      <p className="font-medium">{pass.description} · {pass.direction}</p>
      <p className="text-sm text-slate-600">{[pass.expectedDate, pass.requestedByName, pass.flatNumber, pass.vehicleNumber, pass.carrierName].filter(Boolean).join(' · ')}</p>
      {pass.items && <p className="text-sm">{pass.items}</p>}
      {pass.decisionNote && <p className="text-sm text-slate-600">{pass.decisionNote}</p>}
      <Badge variant={pass.status === 'APPROVED' || pass.status === 'CLEARED' ? 'success' : 'warning'}>{readable(pass.status)}</Badge>
    </div>;
  }

  return <div className="space-y-5">
    <PageHeader title="Material gate passes" description="Look up and clear approved goods movement passes. Managers may approve or reject requests." actions={<Button variant="outline" disabled={busy} onClick={() => void refresh()}>Refresh</Button>} />
    <Feedback error={error} notice={notice} />
    <Card><CardContent className="space-y-4 p-5">
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => void lookup(event)}>
        <Field label="Pass code"><Input required value={code} disabled={busy} onChange={(event) => { setCode(event.target.value); setFound(null); setNotice(''); }} /></Field>
        <Button type="submit" disabled={busy || !code.trim()}>Look up</Button>
      </form>
      {found && <div className="space-y-3 border-t border-slate-200 pt-3">{details(found)}
        {found.status === 'APPROVED' && <div className="flex flex-wrap items-end gap-3">
          <Field label="Gate (optional)"><Input maxLength={100} value={gate} onChange={(event) => setGate(event.target.value)} /></Field>
          <Button disabled={busy} onClick={() => void clear()}>Clear pass</Button>
        </div>}
      </div>}
    </CardContent></Card>
    <Card><CardContent className="space-y-4 p-5">
      <h2 className="font-semibold">Community pass register</h2>
      {canDecide && <Field label="Decision note (optional, applies to next decision)"><Input maxLength={500} value={decisionNote} onChange={(event) => setDecisionNote(event.target.value)} /></Field>}
      {busy && !loaded ? <Spinner label="Loading material passes" /> : loaded ? <>
        {passes.length === 0 && <p className="text-sm text-slate-500">No material passes recorded.</p>}
        {passes.map((pass) => <div key={pass.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
          {details(pass)}
          {canDecide && pass.status === 'REQUESTED' && <div className="flex gap-2">
            <Button size="sm" disabled={busy} onClick={() => void decide(pass, true)}>Approve</Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => void decide(pass, false)}>Reject</Button>
          </div>}
        </div>)}
      </> : <p className="text-sm text-slate-500">Refresh to view the pass register.</p>}
    </CardContent></Card>
  </div>;
}
