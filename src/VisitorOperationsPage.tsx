import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { createVisitorOperationsApi, type VisitorPass, type VisitorQrScanResponse } from '@manacommunityapp/api-sdk';
import { api } from './lib/api';
import {
  OpsBanner,
  OpsButton,
  OpsCard,
  OpsEmptyState,
  OpsIcon,
  OpsInput,
  OpsPageHeader,
  OpsSelect,
  OpsStatusBadge,
  type OpsBadgeTone,
} from './components/OpsPrimitives';

const visitors = createVisitorOperationsApi(api);
type Mode = 'entry' | 'gate' | 'deliveries';

function formatDate(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function formatStatusLabel(status: string) {
  return status
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusTone(status: string): OpsBadgeTone {
  if (status === 'CHECKED_IN') return 'success';
  if (status === 'PENDING' || status === 'OVERSTAY') return 'warning';
  if (status === 'REJECTED' || status === 'DENIED' || status === 'EXPIRED') return 'error';
  if (status === 'APPROVED') return 'info';
  return 'neutral';
}

export default function VisitorOperationsPage({
  mode,
  canManage,
  guardName,
  onNavigate,
}: {
  mode: Mode;
  canManage: boolean;
  guardName: string;
  onNavigate?: (href: string) => void;
}) {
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

  const basePasses = useMemo(
    () =>
      passes.filter(
        (pass) =>
          !isDeliveries ||
          (pass.passType ?? '').toUpperCase() === 'DELIVERY' ||
          /delivery|parcel/i.test(pass.purpose ?? ''),
      ),
    [isDeliveries, passes],
  );

  const visiblePasses = useMemo(
    () =>
      basePasses
        .filter((pass) => statusFilter === 'ALL' || pass.status === statusFilter)
        .filter((pass) => {
          const term = query.trim().toLowerCase();
          return (
            !term ||
            [pass.visitorName, pass.passCode, pass.flatNumber, pass.vehicleNumber, pass.purpose].some((value) =>
              value?.toLowerCase().includes(term),
            )
          );
        }),
    [basePasses, query, statusFilter],
  );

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

  const title = mode === 'gate' ? 'Gate Management' : isDeliveries ? 'Deliveries' : 'Visitor Entry';
  const description = mode === 'gate'
    ? 'Verify visitor pass QR tokens, monitor people currently inside, and record gate check-in or check-out actions.'
    : isDeliveries
      ? 'Record delivery arrivals and review delivery passes for today.'
      : 'Record walk-in visitors and review today’s entry activity.';

  if (!canManage) {
    return (
      <OpsCard className="flex flex-col gap-3 p-4">
        <header className="border-b border-light-outline-variant pb-2.5">
          <h1 className="text-[14px] font-bold leading-[20px] tracking-[-0.01em] text-light-on-surface">{title}</h1>
          <p className="mt-0.5 text-[12px] leading-[15px] text-light-on-surface-variant">Manage Gate permission required</p>
        </header>
        <p className="text-[12px] leading-[16px] text-light-on-surface-variant">
          Your signed-in account does not have the Manage Gate permission required for this workspace.
        </p>
      </OpsCard>
    );
  }

  const hasFilters = query.trim() !== '' || statusFilter !== 'ALL';

  return (
    <div className="flex flex-col gap-2.5 lg:gap-3">
      <OpsPageHeader
        title={title}
        description={description}
        actions={
          <>
            <OpsButton variant="secondary" onClick={() => void refresh()} disabled={loading}>
              <OpsIcon name="refresh" className="h-4 w-4 text-light-on-surface-variant" />
              <span>Refresh</span>
            </OpsButton>
            {mode === 'gate' && onNavigate ? (
              <OpsButton variant="primary" onClick={() => onNavigate('/visitor-entry')}>
                <OpsIcon name="person_add" className="h-4 w-4" />
                <span>Record Walk-In</span>
              </OpsButton>
            ) : null}
          </>
        }
      />

      {error ? (
        <OpsBanner tone="error" title="Gate Action Error" onDismiss={() => setError('')}>
          <p>{error}</p>
        </OpsBanner>
      ) : null}

      {message ? (
        <OpsBanner tone="success" title="Gate Action Recorded" onDismiss={() => setMessage('')}>
          <p>{message}</p>
        </OpsBanner>
      ) : null}

      {mode === 'gate' ? (
        <OpsCard className="flex flex-col gap-3 px-3.5 py-2.5">
          <header>
            <h2 className="text-[14px] font-bold leading-[20px] tracking-[-0.01em] text-light-on-surface">
              Pass QR Token Lookup
            </h2>
            <p className="mt-0.5 text-[12px] leading-[15px] text-light-on-surface-variant">
              Scan or enter a signed visitor pass QR token to verify entry eligibility.
            </p>
          </header>

          <form className="flex flex-col gap-2.5 sm:flex-row sm:items-end" onSubmit={(event) => void scanPass(event)}>
            <label className="flex flex-1 flex-col gap-1">
              <span className="text-[12px] font-medium leading-[15px] text-light-on-surface">QR Token or Pass Code</span>
              <div className="relative flex items-center">
                <OpsIcon
                  name="qr_code_scanner"
                  className="pointer-events-none absolute left-3 h-[18px] w-[18px] text-light-on-surface-variant"
                />
                <input
                  required
                  type="text"
                  aria-label="Signed visitor QR token"
                  placeholder="Paste the signed QR token"
                  value={qrToken}
                  onChange={(event) => setQrToken(event.target.value)}
                  className="h-9 w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low pl-9 pr-3 font-mono text-[12px] leading-[16px] text-light-on-surface placeholder:font-sans placeholder:text-light-on-surface-variant focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </label>
            <OpsButton type="submit" variant="primary" disabled={busy} className="shrink-0">
              <span>{busy ? 'Verifying…' : 'Verify and Check In'}</span>
            </OpsButton>
          </form>

          {scanResult ? (
            <div
              role="status"
              className="flex flex-col justify-between gap-2 rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 sm:flex-row sm:items-center"
            >
              <div className="flex flex-col gap-0.5">
                <p className="text-[12px] font-semibold leading-[15px] text-light-on-surface">
                  {scanResult.result.replaceAll('_', ' ')}
                  {scanResult.pass ? (
                    <span className="ml-2 font-mono text-primary">{scanResult.pass.passCode}</span>
                  ) : null}
                </p>
                <p className="text-[12px] leading-[15px] text-light-on-surface-variant">{scanResult.message}</p>
                {scanResult.pass ? (
                  <p className="text-[12px] leading-[15px] text-light-on-surface-variant">
                    {scanResult.pass.visitorName} · {scanResult.pass.flatNumber || 'Flat not listed'}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}
        </OpsCard>
      ) : null}

      {mode !== 'gate' ? (
        <OpsCard className="flex flex-col gap-3 px-3.5 py-2.5">
          <header>
            <h2 className="text-[14px] font-bold leading-[20px] tracking-[-0.01em] text-light-on-surface">
              Record a Walk-In {isDeliveries ? 'Delivery' : 'Visitor'}
            </h2>
            <p className="mt-0.5 text-[12px] leading-[15px] text-light-on-surface-variant">
              Log walk-in arrivals directly at the gate desk; community entry rules are applied automatically.
            </p>
          </header>
          <form className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-6 xl:items-end" onSubmit={(event) => void createWalkIn(event)}>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium leading-[15px] text-light-on-surface">Visitor Name</span>
              <OpsInput
                required
                aria-label="Visitor name"
                placeholder="Visitor name"
                value={visitorName}
                onChange={(event) => setVisitorName(event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium leading-[15px] text-light-on-surface">Phone</span>
              <OpsInput
                aria-label="Phone number"
                placeholder="Phone (optional)"
                value={visitorPhone}
                onChange={(event) => setVisitorPhone(event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium leading-[15px] text-light-on-surface">Flat / Unit</span>
              <OpsInput
                aria-label="Flat number"
                placeholder="Flat / unit"
                value={flatNumber}
                onChange={(event) => setFlatNumber(event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium leading-[15px] text-light-on-surface">Purpose</span>
              <OpsInput
                aria-label="Purpose"
                placeholder={isDeliveries ? 'Delivery purpose' : 'Purpose'}
                value={purpose}
                onChange={(event) => setPurpose(event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium leading-[15px] text-light-on-surface">Gate</span>
              <OpsInput
                aria-label="Gate name"
                value={gate}
                onChange={(event) => setGate(event.target.value)}
              />
            </label>
            <OpsButton type="submit" variant="primary" disabled={busy}>
              <OpsIcon name="person_add" className="h-4 w-4" />
              <span>{busy ? 'Recording…' : 'Record Entry'}</span>
            </OpsButton>
          </form>
        </OpsCard>
      ) : null}

      <OpsCard className="overflow-hidden">
        <div className="flex flex-col justify-between gap-2.5 border-b border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 lg:flex-row lg:items-center">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1 max-w-sm">
              <OpsIcon
                name="search"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-light-on-surface-variant"
              />
              <input
                type="search"
                aria-label="Search visitor entries"
                placeholder="Search name, pass, flat or vehicle..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="h-8 w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low pl-8 pr-3 text-[12px] leading-[15px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <OpsSelect
              aria-label="Filter visitor status"
              className="h-8 text-[12px]"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="ALL">All statuses</option>
              {[...new Set(basePasses.map((pass) => pass.status))].sort().map((status) => (
                <option key={status} value={status}>
                  {formatStatusLabel(status)}
                </option>
              ))}
            </OpsSelect>
          </div>

          <div className="flex items-center justify-between gap-2.5 lg:justify-end">
            <span className="ops-tabular text-[12px] leading-[15px] text-light-on-surface-variant">
              {mode === 'gate' ? 'Currently inside' : 'Today’s entries'} · Showing {visiblePasses.length} of {basePasses.length}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col gap-2.5 p-4" aria-live="polite">
            <div className="flex items-center gap-2 text-light-on-surface-variant">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-hidden="true" />
              <span className="text-[12px] font-medium leading-[15px]">Loading visitor entries…</span>
            </div>
            <div className="h-8 animate-pulse rounded-lg bg-light-surface-container" />
            <div className="h-8 animate-pulse rounded-lg bg-light-surface-container" />
            <div className="h-8 animate-pulse rounded-lg bg-light-surface-container" />
          </div>
        ) : visiblePasses.length === 0 ? (
          <OpsEmptyState
            icon="badge"
            title="No matching entries"
            description={
              hasFilters
                ? 'No visitors match the active filter. Clear your search or status filter to view all records.'
                : 'No active gate records found for this view.'
            }
            action={
              hasFilters ? (
                <OpsButton
                  variant="secondary"
                  onClick={() => {
                    setQuery('');
                    setStatusFilter('ALL');
                  }}
                >
                  Reset Filters
                </OpsButton>
              ) : null
            }
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[760px] border-collapse text-left">
                <thead className="sticky top-0 z-10 border-b border-light-outline-variant bg-light-surface-container-low">
                  <tr>
                    <th scope="col" className="whitespace-nowrap px-3.5 py-2.5 text-[12px] font-medium leading-[15px] text-light-on-surface-variant">
                      Visitor
                    </th>
                    <th scope="col" className="whitespace-nowrap px-3.5 py-2.5 text-[12px] font-medium leading-[15px] text-light-on-surface-variant">
                      Flat / Purpose
                    </th>
                    <th scope="col" className="whitespace-nowrap px-3.5 py-2.5 text-[12px] font-medium leading-[15px] text-light-on-surface-variant">
                      Pass Code
                    </th>
                    <th scope="col" className="whitespace-nowrap px-3.5 py-2.5 text-[12px] font-medium leading-[15px] text-light-on-surface-variant">
                      Status
                    </th>
                    <th scope="col" className="whitespace-nowrap px-3.5 py-2.5 text-[12px] font-medium leading-[15px] text-light-on-surface-variant">
                      Entry Time
                    </th>
                    <th scope="col" className="whitespace-nowrap px-3.5 py-2.5 text-right text-[12px] font-medium leading-[15px] text-light-on-surface-variant">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {visiblePasses.map((pass) => (
                    <tr key={pass.id} className="transition-colors duration-120 ease-out hover:bg-light-surface-container-low">
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-[12px] leading-[16px] text-light-on-surface">
                        <div className="font-medium">{pass.visitorName}</div>
                        <div className="text-[11px] text-light-on-surface-variant">
                          {pass.vehicleNumber || pass.visitorPhone || '—'}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 text-[12px] leading-[16px] text-light-on-surface-variant">
                        <span className="font-medium text-light-on-surface">{pass.flatNumber || '—'}</span>
                        {' · '}
                        <span>{pass.purpose || pass.passType || '—'}</span>
                      </td>
                      <td className="ops-tabular whitespace-nowrap px-3.5 py-2.5 font-mono text-[12px] font-medium leading-[16px] text-light-on-surface">
                        {pass.passCode}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <OpsStatusBadge tone={statusTone(pass.status)}>
                          {formatStatusLabel(pass.status)}
                        </OpsStatusBadge>
                      </td>
                      <td className="ops-tabular whitespace-nowrap px-3.5 py-2.5 font-mono text-[12px] leading-[15px] text-light-on-surface-variant">
                        {formatDate(pass.checkedInAt || pass.expectedAt || pass.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-right">
                        {pass.status === 'CHECKED_IN' ? (
                          <OpsButton
                            variant="secondary"
                            className="min-h-[28px] px-3 py-1"
                            disabled={busyId === pass.id}
                            onClick={() => void markPass(pass, 'check-out')}
                          >
                            {busyId === pass.id ? 'Updating…' : 'Check Out'}
                          </OpsButton>
                        ) : pass.status === 'APPROVED' ? (
                          <OpsButton
                            variant="primary"
                            className="min-h-[28px] px-3 py-1"
                            disabled={busyId === pass.id}
                            onClick={() => void markPass(pass, 'check-in')}
                          >
                            {busyId === pass.id ? 'Updating…' : 'Check In'}
                          </OpsButton>
                        ) : (
                          <span className="text-[12px] text-light-on-surface-variant">No gate action</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-light-outline-variant md:hidden">
              {visiblePasses.map((pass) => (
                <article key={pass.id} className="flex flex-col gap-2 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-[12px] font-semibold leading-[15px] text-light-on-surface">
                        {pass.visitorName}
                      </h3>
                      <p className="text-[12px] leading-[15px] text-light-on-surface-variant">
                        {pass.flatNumber || '—'} · {pass.purpose || pass.passType || '—'}
                      </p>
                    </div>
                    <OpsStatusBadge tone={statusTone(pass.status)}>
                      {formatStatusLabel(pass.status)}
                    </OpsStatusBadge>
                  </div>
                  <div className="flex items-center justify-between text-[12px] leading-[15px] text-light-on-surface-variant">
                    <span className="ops-tabular font-mono font-medium text-light-on-surface">{pass.passCode}</span>
                    <span className="ops-tabular font-mono">
                      {formatDate(pass.checkedInAt || pass.expectedAt || pass.createdAt)}
                    </span>
                  </div>
                  {pass.status === 'CHECKED_IN' ? (
                    <OpsButton
                      variant="secondary"
                      className="w-full"
                      disabled={busyId === pass.id}
                      onClick={() => void markPass(pass, 'check-out')}
                    >
                      {busyId === pass.id ? 'Updating…' : 'Check Out'}
                    </OpsButton>
                  ) : pass.status === 'APPROVED' ? (
                    <OpsButton
                      variant="primary"
                      className="w-full"
                      disabled={busyId === pass.id}
                      onClick={() => void markPass(pass, 'check-in')}
                    >
                      {busyId === pass.id ? 'Updating…' : 'Check In'}
                    </OpsButton>
                  ) : null}
                </article>
              ))}
            </div>
          </>
        )}
      </OpsCard>
    </div>
  );
}
