import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Badge, Button, Card, CardContent, Input, PageHeader, Spinner } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';
import { acknowledgedItemIds, createHandoverApi, createHandoverPayload, handoverCategories, type HandoverDraftItem, type HandoverView, type ShiftHandover } from './lib/handovers';

const handoverApi = createHandoverApi(api);
function readable(value: string) { return value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()); }
function currentView(): HandoverView { return new URLSearchParams(window.location.search).get('view') === 'history' ? 'history' : 'today'; }
type DraftItem = HandoverDraftItem & { key: string };

export default function ShiftHandoverPage({ canManage }: { canManage: boolean }) {
  const [view, setView] = useState<HandoverView>(currentView);
  const [handovers, setHandovers] = useState<ShiftHandover[]>([]);
  const [shiftType, setShiftType] = useState('MORNING');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<DraftItem[]>([]);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('ALL');
  const [acknowledged, setAcknowledged] = useState<Record<number, Set<number>>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [notice, setNotice] = useState('');
  const mounted = useRef(false);
  const requestId = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const mutating = useRef(false);
  const busy = saving || busyId !== null;

  const refresh = useCallback(async () => {
    if (!canManage) return;
    const id = ++requestId.current;
    controller.current?.abort();
    const pending = new AbortController();
    controller.current = pending;
    setLoading(true); setError(''); setAcknowledged({});
    try {
      const records = await handoverApi.list(view, { signal: pending.signal });
      if (mounted.current && id === requestId.current) { setHandovers(records); setLoadFailed(false); }
    } catch (cause) {
      if (mounted.current && id === requestId.current && !pending.signal.aborted) {
        setHandovers([]); setLoadFailed(true);
        setError(cause instanceof Error ? cause.message : 'Could not load shift handovers.');
      }
    } finally { if (mounted.current && id === requestId.current) setLoading(false); }
  }, [canManage, view]);
  const latestRefresh = useRef(refresh);
  useEffect(() => { latestRefresh.current = refresh; }, [refresh]);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    return () => { mounted.current = false; ++requestId.current; controller.current?.abort(); };
  }, [refresh]);
  useEffect(() => {
    const onHistory = () => { setView(currentView()); setAcknowledged({}); };
    window.addEventListener('popstate', onHistory);
    return () => window.removeEventListener('popstate', onHistory);
  }, []);

  function changeView(next: HandoverView) {
    if (busy) return;
    const url = new URL(window.location.href);
    if (next === 'history') url.searchParams.set('view', next); else url.searchParams.delete('view');
    window.history.pushState({}, '', url);
    setView(next); setQuery(''); setStatus('ALL'); setNotice('');
  }

  async function createHandover(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage || loading || loadFailed || mutating.current) return;
    mutating.current = true;
    setSaving(true); setError(''); setNotice('');
    try {
      await handoverApi.create(createHandoverPayload(shiftType, notes, items));
      if (!mounted.current) return;
      setNotes(''); setItems([]); setNotice('Shift handover recorded.');
      await latestRefresh.current();
    } catch (cause) { if (mounted.current) setError(cause instanceof Error ? cause.message : 'Could not record this handover.'); }
    finally { mutating.current = false; if (mounted.current) setSaving(false); }
  }

  async function acknowledge(handover: ShiftHandover) {
    if (!canManage || loading || loadFailed || mutating.current) return;
    mutating.current = true;
    setBusyId(handover.id); setError(''); setNotice('');
    try {
      await handoverApi.acknowledge(handover, acknowledged[handover.id] ?? new Set());
      if (!mounted.current) return;
      setNotice(`Shift handover #${handover.id} acknowledged.`);
      await latestRefresh.current();
    } catch (cause) { if (mounted.current) setError(cause instanceof Error ? cause.message : 'Could not acknowledge this handover.'); }
    finally { mutating.current = false; if (mounted.current) setBusyId(null); }
  }

  function updateItem(key: string, change: Partial<HandoverDraftItem>) {
    setItems((current) => current.map((entry) => entry.key === key ? { ...entry, ...change } : entry));
  }

  if (!canManage) return <Card><CardContent className="p-6"><PageHeader title="Shift handover" description="This workflow requires a community staff role, the Visitors module and Manage Gate permission." /></CardContent></Card>;

  const filtered = handovers.filter((handover) => (status === 'ALL' || handover.status === status) &&
    `${handover.id} ${handover.shiftType} ${handover.shiftDate} ${handover.notes ?? ''} ${handover.items.map((item) => `${item.category} ${item.description}`).join(' ')}`.toLowerCase().includes(query.trim().toLowerCase()));
  const writesDisabled = busy || loading || loadFailed;
  return <div className="space-y-5">
    <PageHeader title="Shift handover" description="Record shift notes and confirm receipt of each unresolved item before taking over." actions={<Button variant="outline" disabled={busy || loading} onClick={() => void refresh()}>Refresh</Button>} />
    <div className="flex gap-2" role="group" aria-label="Handover period">
      <Button variant={view === 'today' ? 'primary' : 'outline'} aria-pressed={view === 'today'} disabled={busy} onClick={() => changeView('today')}>Today</Button>
      <Button variant={view === 'history' ? 'primary' : 'outline'} aria-pressed={view === 'history'} disabled={busy} onClick={() => changeView('history')}>History</Button>
    </div>
    {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p> : null}
    {notice ? <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p> : null}
    {view === 'today' ? <Card><CardContent className="space-y-3 p-5"><h2 className="font-semibold">Record a handover</h2>
      <form onSubmit={(event) => void createHandover(event)}>
        <fieldset disabled={writesDisabled} className="space-y-4 disabled:opacity-60">
          <label className="block space-y-1 text-sm">Shift<select className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3" value={shiftType} onChange={(event) => setShiftType(event.target.value)}><option value="MORNING">Morning</option><option value="AFTERNOON">Afternoon</option><option value="NIGHT">Night</option></select></label>
          <label className="block space-y-1 text-sm">Notes<textarea className="min-h-20 w-full rounded-lg border border-slate-300 px-3 py-2" maxLength={4000} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Handover items ({items.length}/50)</h3>
            {items.map((entry, index) => <fieldset key={entry.key} className="grid gap-3 rounded-lg border border-slate-200 p-3 md:grid-cols-2">
              <legend className="px-1 text-sm font-medium">Item {index + 1}</legend>
              <label className="space-y-1 text-sm">Category<select className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3" value={entry.category} onChange={(event) => updateItem(entry.key, { category: event.target.value as HandoverDraftItem['category'] })}>{handoverCategories.map((category) => <option key={category} value={category}>{readable(category)}</option>)}</select></label>
              <label className="space-y-1 text-sm">Priority<select className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3" value={entry.priority} onChange={(event) => updateItem(entry.key, { priority: event.target.value as HandoverDraftItem['priority'] })}><option>LOW</option><option>MEDIUM</option><option>HIGH</option></select></label>
              <label className="space-y-1 text-sm md:col-span-2">Description<Input required maxLength={1000} value={entry.description} onChange={(event) => updateItem(entry.key, { description: event.target.value })} /></label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={entry.resolvedBefore} onChange={(event) => updateItem(entry.key, { resolvedBefore: event.target.checked })} />Resolved before handover</label>
              <Button type="button" variant="outline" onClick={() => setItems((current) => current.filter((item) => item.key !== entry.key))}>Remove item {index + 1}</Button>
            </fieldset>)}
            <Button type="button" variant="outline" disabled={items.length >= 50} onClick={() => setItems((current) => [...current, { key: crypto.randomUUID(), category: 'OTHER', priority: 'MEDIUM', description: '', resolvedBefore: false }])}>Add handover item</Button>
          </div>
          <Button type="submit">{saving ? 'Saving…' : 'Record handover'}</Button>
        </fieldset>
      </form>
    </CardContent></Card> : null}
    <Card><CardContent className="space-y-3 p-5">
      <h2 className="font-semibold">{view === 'today' ? 'Today’s handovers' : 'Handover history'}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">Search handovers<Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Shift, notes or item description" /></label>
        <label className="space-y-1 text-sm">Status<select className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3" value={status} onChange={(event) => setStatus(event.target.value)}><option value="ALL">All statuses</option><option value="PENDING">Pending</option><option value="ACKNOWLEDGED">Acknowledged</option></select></label>
      </div>
      {loading ? <Spinner label="Loading shift handovers" /> : loadFailed ? <p className="py-5 text-sm text-slate-600">Handovers could not be loaded. Use Refresh to try again.</p> : filtered.length === 0 ? <p className="py-5 text-center text-sm text-slate-500">{handovers.length ? 'No handovers match these filters.' : view === 'today' ? 'No handovers recorded today.' : 'No handovers have been recorded.'}</p> : <div className="space-y-3">{filtered.map((handover) => {
        const selected = acknowledged[handover.id] ?? new Set<number>();
        let canAcknowledge = false;
        try { acknowledgedItemIds(handover, selected); canAcknowledge = true; } catch { /* All unresolved items must be explicitly received. */ }
        return <article key={handover.id} className="space-y-3 rounded-lg border border-slate-200 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">#{handover.id} · {readable(handover.shiftType)} shift · {handover.shiftDate || handover.date}</h3><p className="whitespace-pre-wrap text-sm text-slate-600">{handover.notes || 'No shift notes.'}</p></div><Badge variant={handover.status === 'ACKNOWLEDGED' ? 'success' : 'warning'}>{readable(handover.status)}</Badge></div>
          {handover.items.length ? <ul className="space-y-2">{handover.items.map((entry) => <li key={entry.id} className="rounded-md bg-slate-50 p-3 text-sm"><p><strong>{readable(entry.category)}</strong> · {entry.description} <span className="text-slate-500">({readable(entry.priority)})</span></p>{entry.resolvedBefore ? <p className="text-xs text-emerald-700">Resolved before handover</p> : handover.status === 'PENDING' ? <label className="mt-2 flex items-center gap-2 text-xs"><input type="checkbox" disabled={writesDisabled} checked={selected.has(entry.id)} onChange={(event) => { const checked = event.target.checked; setAcknowledged((current) => { const next = new Set(current[handover.id] ?? []); if (checked) next.add(entry.id); else next.delete(entry.id); return { ...current, [handover.id]: next }; }); }} />I have received this unresolved item</label> : null}</li>)}</ul> : <p className="text-xs text-slate-500">No handover items.</p>}
          {handover.status === 'PENDING' ? <Button size="sm" disabled={writesDisabled || !canAcknowledge} onClick={() => void acknowledge(handover)}>{busyId === handover.id ? 'Saving…' : 'Acknowledge handover'}</Button> : null}
        </article>;
      })}</div>}
    </CardContent></Card>
  </div>;
}
