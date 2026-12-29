import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { createFreshApi } from '@manacommunityapp/api-sdk';
import type { FreshDeliveryRouteSummary, FreshFulfilmentLocationSummary, FreshPicklistSummary } from '@manacommunityapp/types';
import { Badge, Button, Card, CardContent, EmptyState, Input, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';
import { LoadProblemsBanner } from './lib/LoadProblemsBanner';
import { countOf, NO_PROBLEMS, trackLoads } from './lib/loadProblems';
import { localDate } from './lib/dates';

const freshApi = createFreshApi(api);

export default function FreshOpsPage() {
  const [manifestDate, setManifestDate] = useState(() => localDate());
  const [picklists, setPicklists] = useState<FreshPicklistSummary[]>([]);
  const [routes, setRoutes] = useState<FreshDeliveryRouteSummary[]>([]);
  const [failedAttempts, setFailedAttempts] = useState<Array<Record<string, unknown>>>([]);
  const [locations, setLocations] = useState<FreshFulfilmentLocationSummary[]>([]);

  const [failOrderId, setFailOrderId] = useState('');
  const [failReason, setFailReason] = useState('Resident unreachable');
  const [isPerishable, setIsPerishable] = useState(true);

  const [loading, setLoading] = useState(true);
  const [problems, setProblems] = useState(NO_PROBLEMS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const loads = trackLoads();
      const [pkl, rte, failed, locs] = await Promise.all([
        loads.load('picklists', freshApi.getPicklists(manifestDate), []),
        loads.load('delivery routes', freshApi.getRoutes(manifestDate), []),
        loads.load('failed deliveries', freshApi.getFailedDeliveryAttempts(), []),
        loads.load('locations', freshApi.getLocations(), []),
      ]);
      setPicklists(pkl);
      setRoutes(rte);
      setFailedAttempts(failed);
      setLocations(locs);
      setProblems(loads.problems());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load Fresh dispatch operations.');
    } finally {
      setLoading(false);
    }
  }, [manifestDate]);

  useEffect(() => { void load(); }, [load]);

  async function generateManifests() {
    setBusy(true); setError(''); setNotice('');
    try {
      const res = await freshApi.generateManifests(manifestDate);
      setNotice(`Generated ${String(res.vendorPicklistsCount ?? 0)} picklists and ${String(res.deliveryRoutesCount ?? 0)} routes for ${manifestDate}.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Manifest generation failed.');
    } finally {
      setBusy(false);
    }
  }

  async function reportFailure(e: FormEvent) {
    e.preventDefault();
    if (!failOrderId.trim()) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await freshApi.markDeliveryFailed(Number(failOrderId), {
        isPerishable,
        callAttempts: 2,
        doorWaitMinutes: 15,
        reason: failReason.trim() || 'Resident unreachable',
      });
      setFailOrderId('');
      setNotice('Delivery exception recorded.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not record delivery failure.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Mana Fresh Dispatch & Fulfilment"
        description="Nightly picklist generation, tower/flat TSP delivery routes, hub locations, and perishable delivery exception logs."
        actions={(
          <div className="flex flex-wrap items-center gap-2">
            <Input className="w-40" type="date" value={manifestDate} onChange={(e) => setManifestDate(e.target.value)} />
            <Button size="sm" disabled={busy} onClick={() => void generateManifests()}>Generate Manifests</Button>
            <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>Refresh</Button>
          </div>
        )}
      />

      {error ? <NotificationBanner variant="error">{error}</NotificationBanner> : null}
      {loading ? null : <LoadProblemsBanner problems={problems} onRetry={() => void load()} />}
      {notice ? <NotificationBanner variant="success">{notice}</NotificationBanner> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Vendor Picklists" value={countOf(problems, picklists.length, 'picklists')} />
        <StatCard label="Delivery Routes" value={countOf(problems, routes.length, 'delivery routes')} />
        <StatCard label="Fulfilment Hubs" value={countOf(problems, locations.length, 'locations')} />
        <StatCard label="Failed Attempts" value={countOf(problems, failedAttempts.length, 'failed deliveries')} />
      </div>

      {loading ? <div className="grid min-h-36 place-items-center"><Spinner label="Loading Fresh dispatch desk" /></div> : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card><CardContent className="space-y-3 p-5 text-sm">
            <h2 className="font-semibold">Delivery Routes ({routes.length})</h2>
            {routes.length === 0 ? <EmptyState title="No routes" description="Generate manifests for this date to compute sequenced delivery routes." /> : routes.map((r) => (
              <div key={r.id} className="rounded border p-3">
                <div className="flex items-center justify-between font-medium">
                  <span>{r.routeRef} · {r.runnerName || 'Unassigned Runner'}</span>
                  <Badge>{r.status}</Badge>
                </div>
                <p className="text-xs text-slate-500">Slot: {r.slotLabel} · Stops: {r.totalStops} · COD ₹{r.codCashToCollect ?? 0}</p>
              </div>
            ))}
          </CardContent></Card>

          <Card><CardContent className="space-y-3 p-5 text-sm">
            <h2 className="font-semibold">Vendor Picklists ({picklists.length})</h2>
            {picklists.length === 0 ? <EmptyState title="No picklists" description="Vendor picklists generated for this date appear here." /> : picklists.map((p) => (
              <div key={p.id} className="rounded border p-3">
                <div className="flex items-center justify-between font-medium">
                  <span>{p.picklistRef}</span>
                  <Badge>{p.status}</Badge>
                </div>
                <p className="text-xs text-slate-500">{p.totalOrders} orders · {p.totalItems} items</p>
              </div>
            ))}
          </CardContent></Card>

          <Card><CardContent className="space-y-3 p-5 text-sm">
            <h2 className="font-semibold">Report Delivery Exception</h2>
            <form className="flex flex-wrap gap-2" onSubmit={(e) => void reportFailure(e)}>
              <Input className="w-32" type="number" placeholder="Order ID" value={failOrderId} onChange={(e) => setFailOrderId(e.target.value)} />
              <Input className="w-56" placeholder="Failure reason" value={failReason} onChange={(e) => setFailReason(e.target.value)} />
              <label className="flex items-center gap-1.5 text-xs">
                <input type="checkbox" checked={isPerishable} onChange={(e) => setIsPerishable(e.target.checked)} />
                Perishable
              </label>
              <Button size="sm" type="submit" disabled={busy}>Log Exception</Button>
            </form>
            {failedAttempts.map((a, idx) => (
              <div key={idx} className="flex justify-between rounded border p-2.5 text-xs">
                <span>Order #{String(a.orderNumber || a.orderId)} — {String(a.failureReason || '')}</span>
                <Badge variant={a.autoRefundTriggered ? 'warning' : 'default'}>{String(a.status || 'FAILED')}</Badge>
              </div>
            ))}
          </CardContent></Card>

          <Card><CardContent className="space-y-3 p-5 text-sm">
            <h2 className="font-semibold">Active Hub & Dark Store Network ({locations.length})</h2>
            {locations.map((loc) => (
              <div key={loc.id} className="flex justify-between rounded border p-2.5">
                <div>
                  <div className="font-medium">{loc.name}</div>
                  <div className="text-xs text-slate-500">{loc.cityName} · {loc.zoneName} · {loc.postalCode || 'No PIN'}</div>
                </div>
                <Badge>{loc.locationType || 'HUB'}</Badge>
              </div>
            ))}
          </CardContent></Card>
        </div>
      )}
    </div>
  );
}
