import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { createFreshApi } from '@manacommunityapp/api-sdk';
import type { FreshDeliveryRouteSummary, FreshFulfilmentLocationSummary, FreshPicklistSummary } from '@manacommunityapp/types';
import { api } from './lib/api';
import { LoadProblemsBanner } from './lib/LoadProblemsBanner';
import { countOf, NO_PROBLEMS, trackLoads } from './lib/loadProblems';
import { localDate } from './lib/dates';
import { buildFreshOpsManifestHtml, openPrintWindow } from './lib/printManifest';
import {
  OpsBanner,
  OpsButton,
  OpsCard,
  OpsEmptyState,
  OpsIcon,
  OpsInput,
  OpsPageHeader,
  OpsStatCard,
  OpsStatusBadge,
  type OpsBadgeTone,
} from './components/OpsPrimitives';

const freshApi = createFreshApi(api);

function formatStatusLabel(status?: string | null) {
  if (!status) return 'Unknown';
  return status
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusTone(status?: string | null): OpsBadgeTone {
  const s = (status ?? '').toUpperCase();
  if (s === 'COMPLETED' || s === 'READY' || s === 'DELIVERED') return 'success';
  if (s === 'IN_TRANSIT' || s === 'DISPATCHED' || s === 'DARK_STORE') return 'info';
  if (s === 'LOADING' || s === 'PARTIAL' || s === 'PENDING') return 'warning';
  if (s === 'FAILED' || s === 'CANCELLED') return 'error';
  if (s === 'HUB' || s === 'CENTRAL_HUB') return 'primary';
  return 'neutral';
}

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

  const picklistSubtext = useMemo(() => {
    if (problems.failed.has('picklists')) return 'Feed unavailable';
    const readyCount = picklists.filter((p) => (p.status ?? '').toUpperCase() === 'READY').length;
    return `${readyCount} ready · ${Math.max(0, picklists.length - readyCount)} other`;
  }, [picklists, problems]);

  const routeSubtext = useMemo(() => {
    if (problems.failed.has('delivery routes')) return 'Feed unavailable';
    const completedCount = routes.filter((r) => (r.status ?? '').toUpperCase() === 'COMPLETED').length;
    return `${Math.max(0, routes.length - completedCount)} active · ${completedCount} completed`;
  }, [routes, problems]);

  const hubSubtext = useMemo(() => {
    if (problems.failed.has('locations')) return 'Feed unavailable';
    return `${locations.length} active locations`;
  }, [locations.length, problems]);

  const failedSubtext = useMemo(() => {
    if (problems.failed.has('failed deliveries')) return 'Feed unavailable';
    const perishableCount = failedAttempts.filter((a) => Boolean(a.isPerishable || a.autoRefundTriggered)).length;
    return `${perishableCount} priority · ${failedAttempts.length} logged`;
  }, [failedAttempts, problems]);

  return (
    <div className="flex flex-col gap-2.5 lg:gap-3">
      <OpsPageHeader
        title="Mana Fresh Dispatch"
        description="Nightly picklist generation, tower/flat delivery routes, hub locations, and perishable delivery exception logs."
        actions={
          <>
            <label className="flex items-center gap-2">
              <span className="text-[12px] font-medium leading-[15px] text-light-on-surface-variant">Dispatch Date</span>
              <input
                type="date"
                value={manifestDate}
                onChange={(e) => setManifestDate(e.target.value)}
                className="h-9 rounded-lg border border-light-outline-variant bg-light-surface-container-low px-2.5 font-mono text-[12px] font-medium leading-[16px] text-light-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </label>
            <OpsButton variant="secondary" onClick={() => void load()} disabled={loading}>
              <OpsIcon name="refresh" className="h-4 w-4 text-light-on-surface-variant" />
              <span>Refresh Data</span>
            </OpsButton>
            <OpsButton
              variant="secondary"
              disabled={loading || (picklists.length === 0 && routes.length === 0)}
              onClick={() => {
                const res = openPrintWindow(buildFreshOpsManifestHtml({ manifestDate, picklists, routes }));
                if (!res.ok) setError(res.message);
                else setNotice(res.message);
              }}
            >
              <OpsIcon name="receipt_long" className="h-4 w-4 text-light-on-surface-variant" />
              <span>Print Manifest</span>
            </OpsButton>
            <OpsButton variant="primary" disabled={busy} onClick={() => void generateManifests()}>
              <OpsIcon name="receipt_long" className="h-4 w-4" />
              <span>{busy ? 'Generating…' : 'Generate Manifests'}</span>
            </OpsButton>
          </>
        }
      />

      {error ? (
        <OpsBanner tone="error" title="Dispatch Operation Error" onDismiss={() => setError('')}>
          <p>{error}</p>
        </OpsBanner>
      ) : null}
      {loading ? null : <LoadProblemsBanner problems={problems} onRetry={() => void load()} />}
      {notice ? (
        <OpsBanner tone="success" title="Dispatch Update" onDismiss={() => setNotice('')}>
          <p>{notice}</p>
        </OpsBanner>
      ) : null}

      <section aria-label="Dispatch summary" className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <OpsStatCard
          label="Vendor Picklists"
          value={countOf(problems, picklists.length, 'picklists')}
          subtext={picklistSubtext}
          icon="fact_check"
          iconTone="primary"
        />
        <OpsStatCard
          label="Delivery Routes"
          value={countOf(problems, routes.length, 'delivery routes')}
          subtext={routeSubtext}
          icon="route"
          iconTone="primary"
        />
        <OpsStatCard
          label="Fulfillment Hubs"
          value={countOf(problems, locations.length, 'locations')}
          subtext={hubSubtext}
          icon="warehouse"
          iconTone="primary"
        />
        <OpsStatCard
          label="Failed Attempts"
          value={countOf(problems, failedAttempts.length, 'failed deliveries')}
          subtext={failedSubtext}
          icon="report"
          iconTone="error"
        />
      </section>

      {loading ? (
        <OpsCard className="flex flex-col gap-2.5 p-4" aria-live="polite">
          <div className="flex items-center gap-2 text-light-on-surface-variant">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-hidden="true" />
            <span className="text-[12px] font-medium leading-[15px]">Loading Fresh dispatch desk…</span>
          </div>
          <div className="h-8 animate-pulse rounded-lg bg-light-surface-container" />
          <div className="h-8 animate-pulse rounded-lg bg-light-surface-container" />
        </OpsCard>
      ) : (
        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
          {/* Left Column: Delivery Routes + Hub Network */}
          <div className="flex flex-col gap-3">
            <OpsCard className="overflow-hidden">
              <header className="flex items-center justify-between gap-2 border-b border-light-outline-variant px-3.5 py-2.5">
                <h2 className="text-[14px] font-bold leading-[20px] tracking-[-0.01em] text-light-on-surface">
                  Delivery Routes
                </h2>
                <span className="ops-tabular text-[12px] leading-[15px] text-light-on-surface-variant">
                  {routes.length} total
                </span>
              </header>
              {routes.length === 0 ? (
                <OpsEmptyState
                  icon="route"
                  title="No routes"
                  description="Generate manifests for this date to compute sequenced delivery routes."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead className="border-b border-light-outline-variant bg-light-surface-container-low">
                      <tr>
                        <th scope="col" className="whitespace-nowrap px-3.5 py-2 text-[12px] font-semibold leading-[14px] tracking-[0.02em] text-light-on-surface-variant">
                          Route
                        </th>
                        <th scope="col" className="whitespace-nowrap px-3.5 py-2 text-[12px] font-semibold leading-[14px] tracking-[0.02em] text-light-on-surface-variant">
                          Runner
                        </th>
                        <th scope="col" className="whitespace-nowrap px-3.5 py-2 text-[12px] font-semibold leading-[14px] tracking-[0.02em] text-light-on-surface-variant">
                          Slot
                        </th>
                        <th scope="col" className="whitespace-nowrap px-3.5 py-2 text-right text-[12px] font-semibold leading-[14px] tracking-[0.02em] text-light-on-surface-variant">
                          Stops
                        </th>
                        <th scope="col" className="whitespace-nowrap px-3.5 py-2 text-right text-[12px] font-semibold leading-[14px] tracking-[0.02em] text-light-on-surface-variant">
                          COD
                        </th>
                        <th scope="col" className="whitespace-nowrap px-3.5 py-2 text-[12px] font-semibold leading-[14px] tracking-[0.02em] text-light-on-surface-variant">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant">
                      {routes.map((r) => (
                        <tr key={r.id} className="transition-colors duration-120 hover:bg-light-surface-container-low">
                          <td className="ops-tabular whitespace-nowrap px-3.5 py-2.5 font-mono text-[12px] font-medium leading-[15px] text-light-on-surface">
                            {r.routeRef}
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-2.5 text-[12px] leading-[15px] text-light-on-surface">
                            {r.runnerName || 'Unassigned Runner'}
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[12px] leading-[15px] text-light-on-surface-variant">
                            {r.slotLabel}
                          </td>
                          <td className="ops-tabular whitespace-nowrap px-3.5 py-2.5 text-right text-[12px] leading-[15px] text-light-on-surface">
                            {r.totalStops}
                          </td>
                          <td className="ops-tabular whitespace-nowrap px-3.5 py-2.5 text-right font-mono text-[12px] leading-[15px] text-light-on-surface">
                            ₹{r.codCashToCollect ?? 0}
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-2.5">
                            <OpsStatusBadge dot={false} tone={statusTone(r.status)}>
                              {formatStatusLabel(r.status)}
                            </OpsStatusBadge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </OpsCard>

            <OpsCard className="overflow-hidden">
              <header className="flex items-center justify-between gap-2 border-b border-light-outline-variant px-3.5 py-2.5">
                <h2 className="text-[14px] font-bold leading-[20px] tracking-[-0.01em] text-light-on-surface">
                  Active Hub &amp; Dark Store Network
                </h2>
                <span className="ops-tabular text-[12px] leading-[15px] text-light-on-surface-variant">
                  {locations.length} active
                </span>
              </header>
              {locations.length === 0 ? (
                <OpsEmptyState
                  icon="warehouse"
                  title="No active locations"
                  description="Configured fulfillment hubs and dark stores will appear here."
                />
              ) : (
                <ul className="divide-y divide-light-outline-variant">
                  {locations.map((loc) => (
                    <li key={loc.id} className="flex items-center justify-between gap-4 px-3.5 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-medium leading-[15px] text-light-on-surface">{loc.name}</p>
                        <p className="truncate text-[12px] leading-[15px] text-light-on-surface-variant">
                          {[loc.cityName, loc.zoneName, loc.postalCode || 'No PIN'].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <OpsStatusBadge dot={false} tone={statusTone(loc.locationType || 'HUB')}>
                        {formatStatusLabel(loc.locationType || 'HUB')}
                      </OpsStatusBadge>
                    </li>
                  ))}
                </ul>
              )}
            </OpsCard>
          </div>

          {/* Right Column: Vendor Picklists + Delivery Exception Entry */}
          <div className="flex flex-col gap-3">
            <OpsCard className="overflow-hidden">
              <header className="flex items-center justify-between gap-2 border-b border-light-outline-variant px-3.5 py-2.5">
                <h2 className="text-[14px] font-bold leading-[20px] tracking-[-0.01em] text-light-on-surface">
                  Vendor Picklists
                </h2>
                <span className="ops-tabular text-[12px] leading-[15px] text-light-on-surface-variant">
                  {picklists.length} total
                </span>
              </header>
              {picklists.length === 0 ? (
                <OpsEmptyState
                  icon="fact_check"
                  title="No picklists"
                  description="Vendor picklists generated for this date appear here."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead className="border-b border-light-outline-variant bg-light-surface-container-low">
                      <tr>
                        <th scope="col" className="px-3.5 py-2 text-[12px] font-semibold leading-[14px] tracking-[0.02em] text-light-on-surface-variant">
                          Reference
                        </th>
                        <th scope="col" className="px-3.5 py-2 text-[12px] font-semibold leading-[14px] tracking-[0.02em] text-light-on-surface-variant">
                          Status
                        </th>
                        <th scope="col" className="px-3.5 py-2 text-right text-[12px] font-semibold leading-[14px] tracking-[0.02em] text-light-on-surface-variant">
                          Orders
                        </th>
                        <th scope="col" className="px-3.5 py-2 text-right text-[12px] font-semibold leading-[14px] tracking-[0.02em] text-light-on-surface-variant">
                          Items
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant">
                      {picklists.map((p) => (
                        <tr key={p.id} className="transition-colors duration-120 hover:bg-light-surface-container-low">
                          <td className="ops-tabular px-3.5 py-2.5 font-mono text-[12px] font-medium leading-[15px] text-light-on-surface">
                            {p.picklistRef}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <OpsStatusBadge dot={false} tone={statusTone(p.status)}>
                              {formatStatusLabel(p.status)}
                            </OpsStatusBadge>
                          </td>
                          <td className="ops-tabular px-3.5 py-2.5 text-right text-[12px] leading-[15px] text-light-on-surface">
                            {p.totalOrders}
                          </td>
                          <td className="ops-tabular px-3.5 py-2.5 text-right text-[12px] leading-[15px] text-light-on-surface">
                            {p.totalItems}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </OpsCard>

            <OpsCard className="flex flex-col gap-3 px-3.5 py-2.5">
              <header className="border-b border-light-outline-variant pb-2">
                <h2 className="text-[14px] font-bold leading-[20px] tracking-[-0.01em] text-light-on-surface">
                  Delivery Exception Entry
                </h2>
                <p className="mt-0.5 text-[12px] leading-[15px] text-light-on-surface-variant">
                  Log failed deliveries and flag perishable items for priority cold-chain return.
                </p>
              </header>

              <form className="flex flex-col gap-3" onSubmit={(e) => void reportFailure(e)}>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium leading-[15px] text-light-on-surface">Order ID</span>
                    <OpsInput
                      type="number"
                      placeholder="Order ID"
                      value={failOrderId}
                      onChange={(e) => setFailOrderId(e.target.value)}
                      className="font-mono placeholder:font-sans"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium leading-[15px] text-light-on-surface">Failure Reason</span>
                    <OpsInput
                      list="fresh-failure-reasons"
                      placeholder="Failure reason"
                      value={failReason}
                      onChange={(e) => setFailReason(e.target.value)}
                    />
                    <datalist id="fresh-failure-reasons">
                      <option value="Resident unreachable" />
                      <option value="Gate entry denied" />
                      <option value="Damaged in transit" />
                      <option value="Incorrect flat number" />
                    </datalist>
                  </label>
                </div>

                <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={isPerishable}
                      onChange={(e) => setIsPerishable(e.target.checked)}
                      className="h-4 w-4 rounded border-light-outline-variant text-primary focus:ring-primary"
                    />
                    <span className="text-[12px] font-medium leading-[15px] text-light-on-surface">
                      Perishable item (cold-chain priority)
                    </span>
                  </label>
                  <OpsButton variant="secondary" type="submit" disabled={busy}>
                    <span>Log Exception</span>
                  </OpsButton>
                </div>
              </form>

              {failedAttempts.length > 0 ? (
                <div className="flex flex-col gap-2 border-t border-light-outline-variant pt-2.5">
                  <h3 className="text-[12px] font-medium leading-[15px] text-light-on-surface-variant">
                    Recent Exceptions ({failedAttempts.length})
                  </h3>
                  {failedAttempts.map((a, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-3 rounded-lg border border-light-outline-variant bg-light-surface-container-low p-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-mono text-[12px] font-medium leading-[15px] text-light-on-surface">
                          Order #{String(a.orderNumber || a.orderId)}
                          {a.failureReason ? ` · ${String(a.failureReason)}` : ''}
                        </p>
                      </div>
                      <OpsStatusBadge dot={false} tone={a.autoRefundTriggered ? 'error' : 'warning'}>
                        {String(a.status || 'FAILED')}
                      </OpsStatusBadge>
                    </div>
                  ))}
                </div>
              ) : null}
            </OpsCard>
          </div>
        </div>
      )}
    </div>
  );
}
