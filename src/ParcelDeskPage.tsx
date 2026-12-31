import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { createOperationsParcelApi, type OperationsParcel } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, Input, PageHeader, Spinner } from '@manacommunityapp/ui-kit';
import { ManaApiError } from '@manacommunityapp/api-sdk';
import { BarcodeScanButton } from './components/BarcodeScanButton';
import { api } from './lib/api';

const parcelsApi = createOperationsParcelApi(api);

export default function ParcelDeskPage() {
  const [parcels, setParcels] = useState<OperationsParcel[]>([]);
  const [flatNumber, setFlatNumber] = useState('');
  const [courierName, setCourierName] = useState('');
  const [senderName, setSenderName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [batchCode, setBatchCode] = useState('');
  const [batchStatus, setBatchStatus] = useState('');
  const [batchBusy, setBatchBusy] = useState(false);
  const [otpById, setOtpById] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const generation = useRef(0);
  const mounted = useRef(false);
  const mutation = useRef(false);

  const refresh = useCallback(async () => {
    if (!mounted.current) return;
    const current = ++generation.current;
    setLoading(true); setError('');
    try { const rows = await parcelsApi.getPendingParcels(); if (mounted.current && current === generation.current) { setParcels(rows); setLoadFailed(false); } }
    catch (cause) { if (mounted.current && current === generation.current) { setParcels([]); setLoadFailed(true); setError(cause instanceof Error ? cause.message : 'Could not load pending parcels.'); } }
    finally { if (mounted.current && current === generation.current) setLoading(false); }
  }, []);
  useEffect(() => { mounted.current = true; void refresh(); return () => { mounted.current = false; ++generation.current; }; }, [refresh]);

  async function receive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || loadFailed || mutation.current) return;
    if (!flatNumber.trim()) { setError('Enter the resident flat or unit.'); return; }
    mutation.current = true; setBusy(true); setError(''); setNotice('');
    try {
      await parcelsApi.receiveParcel({
        flatNumber: flatNumber.trim(), courierName: courierName.trim() || undefined,
        senderName: senderName.trim() || undefined, trackingNumber: trackingNumber.trim() || undefined,
      });
      if (!mounted.current) return;
      setFlatNumber(''); setCourierName(''); setSenderName(''); setTrackingNumber('');
      setNotice('Parcel registered for the selected flat.');
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not register this parcel.'); }
    finally { mutation.current = false; if (mounted.current) setBusy(false); }
  }

  async function confirmCollection(parcel: OperationsParcel) {
    if (loading || loadFailed || mutation.current) return;
    const otp = otpById[parcel.id]?.trim();
    if (!otp) { setError('Enter the collection OTP provided by the resident.'); return; }
    mutation.current = true; setBusyId(parcel.id); setError(''); setNotice('');
    try {
      await parcelsApi.acknowledgeParcel(parcel.id, otp);
      if (!mounted.current) return;
      setOtpById((previous) => { const next = { ...previous }; delete next[parcel.id]; return next; });
      setNotice(`Parcel for ${parcel.flatNumber} was marked as collected.`);
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Collection verification failed.'); }
    finally { mutation.current = false; if (mounted.current) setBusyId(null); }
  }

  async function verifyBatchManifest(code: string) {
    const trimmed = code.trim();
    if (!trimmed) return;
    setBatchBusy(true); setError(''); setBatchStatus('');
    try {
      const res = await api.post<{ manifestCode?: string; status?: string; requiredCount?: number; scannedCount?: number }>(
        '/v1/express-delivery/batches/verify',
        { manifestCode: trimmed },
      );
      setBatchStatus(
        `Batch ${res?.manifestCode || trimmed}: ${res?.status || 'VERIFIED'} (${res?.scannedCount ?? 0}/${res?.requiredCount ?? 0} packages).`,
      );
    } catch (cause) {
      if (cause instanceof ManaApiError && (cause.status === 404 || cause.status === 405 || cause.status === 501)) {
        setBatchStatus('Batch manifest verification endpoint (/api/v1/express-delivery/batches/verify) is not enabled on this server yet.');
      } else {
        setError(cause instanceof Error ? cause.message : 'Batch manifest verification failed.');
      }
    } finally {
      setBatchBusy(false);
    }
  }

  return <div className="space-y-5">
    <PageHeader title="Parcel desk" description="Register parcels (camera/USB scan or manual), verify vendor batch manifests, and confirm resident pickup codes." actions={<Button variant="outline" disabled={loading || busy || busyId !== null} onClick={() => void refresh()}>{loadFailed ? 'Retry' : 'Refresh'}</Button>} />
    {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p> : null}
    {notice ? <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p> : null}
    <Card><CardContent className="space-y-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Receive parcel</h2>
        <BarcodeScanButton label="Scan tracking barcode" disabled={loading || loadFailed || busy || busyId !== null} onDetected={(code) => setTrackingNumber(code)} />
      </div>
      <form onSubmit={(event) => void receive(event)}><fieldset disabled={loading || loadFailed || busy || busyId !== null} className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <Input required aria-label="Flat number" placeholder="Flat / unit" value={flatNumber} onChange={(event) => setFlatNumber(event.target.value)} />
        <Input aria-label="Courier" placeholder="Courier" value={courierName} onChange={(event) => setCourierName(event.target.value)} />
        <Input aria-label="Sender" placeholder="Sender" value={senderName} onChange={(event) => setSenderName(event.target.value)} />
        <Input aria-label="Tracking number" placeholder="Tracking / AWB (scan or type)" className="font-mono" value={trackingNumber} onChange={(event) => setTrackingNumber(event.target.value)} />
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Register parcel'}</Button>
      </fieldset></form>
    </CardContent></Card>
    <Card><CardContent className="space-y-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">Vendor batch manifest check (EXP-B)</h2>
          <p className="text-xs text-slate-500">Scan or enter a vendor dispatch batch manifest before allowing bulk parcel entry at the gate.</p>
        </div>
        <BarcodeScanButton label="Scan batch QR" disabled={batchBusy} onDetected={(code) => { setBatchCode(code); void verifyBatchManifest(code); }} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Input aria-label="Batch manifest code" className="min-w-56 flex-1 font-mono" placeholder="EXP-B-..." value={batchCode} onChange={(event) => setBatchCode(event.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && batchCode.trim()) { e.preventDefault(); void verifyBatchManifest(batchCode); } }} />
        <Button type="button" variant="outline" disabled={batchBusy || !batchCode.trim()} onClick={() => void verifyBatchManifest(batchCode)}>{batchBusy ? 'Checking…' : 'Verify manifest'}</Button>
      </div>
      {batchStatus ? <p role="status" className="rounded-lg bg-slate-100 p-2.5 text-xs text-slate-800">{batchStatus}</p> : null}
    </CardContent></Card>
    <Card><CardContent className="space-y-4 p-5">
      <h2 className="font-semibold">Pending pickup <span className="text-slate-500">({parcels.length})</span></h2>
      {loading ? <Spinner label="Loading pending parcels" /> : loadFailed ? <p className="py-5 text-sm text-slate-600">Pending parcels could not be loaded. Use Retry before receiving or collecting parcels.</p> : parcels.length === 0 ? <p className="py-7 text-center text-sm text-slate-500">No parcels are waiting for pickup.</p> : <div className="space-y-3">
        {parcels.map((parcel) => <div key={parcel.id} className="grid gap-3 rounded-lg border border-slate-200 p-4 md:grid-cols-[1fr_auto] md:items-center">
          <div><div className="flex flex-wrap items-center gap-2"><strong>{parcel.flatNumber}</strong><Badge variant="warning">{parcel.status}</Badge></div><p className="mt-1 text-sm text-slate-600">{parcel.courierName || 'Courier not listed'}{parcel.senderName ? ` · from ${parcel.senderName}` : ''}</p><p className="text-xs text-slate-500">{parcel.trackingNumber || 'No tracking number'} · received {new Date(parcel.receivedAt).toLocaleString()}</p></div>
          <div className="flex gap-2"><Input aria-label={`Collection OTP for parcel ${parcel.id}`} inputMode="numeric" autoComplete="one-time-code" placeholder="Resident OTP" value={otpById[parcel.id] ?? ''} onChange={(event) => setOtpById((previous) => ({ ...previous, [parcel.id]: event.target.value }))} /><Button disabled={busy || busyId !== null || loading || loadFailed} onClick={() => void confirmCollection(parcel)}>{busyId === parcel.id ? 'Verifying…' : 'Confirm pickup'}</Button></div>
        </div>)}
      </div>}
    </CardContent></Card>
  </div>;
}
