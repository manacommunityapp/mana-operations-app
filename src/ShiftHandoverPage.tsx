import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Badge, Button, Card, CardContent, Input, PageHeader, Spinner } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';

type HandoverItem = { id: number; category: string; description: string; priority: string; resolvedBefore: boolean };
type ShiftHandover = { id: number; shiftDate: string; date?: string; shiftType: string; status: string; notes?: string | null; items: HandoverItem[] };

function readable(value: string) { return value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()); }

export default function ShiftHandoverPage({ canManage }: { canManage: boolean }) {
  const [handovers, setHandovers] = useState<ShiftHandover[]>([]);
  const [shiftType, setShiftType] = useState('MORNING');
  const [notes, setNotes] = useState('');
  const [item, setItem] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [acknowledged, setAcknowledged] = useState<Record<number, Set<number>>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    try { setHandovers(await api.get<ShiftHandover[]>('/guard/handovers/today')); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load shift handovers.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  async function createHandover(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(''); setNotice('');
    try {
      const items = item.trim() ? [{ category: 'OTHER', description: item.trim(), priority, resolvedBefore: false }] : [];
      await api.post<ShiftHandover>('/guard/handovers', { shiftType, notes: notes.trim() || undefined, items });
      setNotes(''); setItem(''); setPriority('MEDIUM');
      setNotice('Shift handover recorded.');
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not record this handover.'); }
    finally { setSaving(false); }
  }

  async function acknowledge(handover: ShiftHandover) {
    const open = handover.items.filter((entry) => !entry.resolvedBefore);
    const selected = acknowledged[handover.id] ?? new Set<number>();
    if (open.some((entry) => !selected.has(entry.id))) return;
    setBusyId(handover.id); setError(''); setNotice('');
    try {
      await api.post<ShiftHandover>(`/guard/handovers/${handover.id}/acknowledge`, { acknowledgedOpenItemIds: open.map((entry) => entry.id) });
      setNotice(`Shift handover #${handover.id} acknowledged.`);
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not acknowledge this handover.'); }
    finally { setBusyId(null); }
  }

  if (!canManage) return <Card><CardContent className="p-6"><PageHeader title="Shift handover" description="Your account needs Manage Gate permission to use this workflow." /></CardContent></Card>;

  return <div className="space-y-5">
    <PageHeader title="Shift handover" description="Record shift notes and explicitly acknowledge unresolved items from this community’s handovers." actions={<Button variant="outline" disabled={loading} onClick={() => void refresh()}>Refresh</Button>} />
    {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p> : null}
    {notice ? <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p> : null}
    <Card><CardContent className="space-y-3 p-5"><h2 className="font-semibold">Record a handover</h2>
      <form className="grid gap-3 md:grid-cols-2" onSubmit={(event) => void createHandover(event)}>
        <label className="space-y-1 text-sm">Shift<select className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3" value={shiftType} onChange={(event) => setShiftType(event.target.value)}><option value="MORNING">Morning</option><option value="AFTERNOON">Afternoon</option><option value="NIGHT">Night</option></select></label>
        <label className="space-y-1 text-sm">Open item (optional)<Input value={item} onChange={(event) => setItem(event.target.value)} placeholder="Visitor, parcel, incident, or equipment issue" /></label>
        {item.trim() ? <label className="space-y-1 text-sm">Item priority<select className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3" value={priority} onChange={(event) => setPriority(event.target.value)}><option>LOW</option><option>MEDIUM</option><option>HIGH</option></select></label> : null}
        <label className="space-y-1 text-sm md:col-span-2">Notes<textarea className="min-h-20 w-full rounded-lg border border-slate-300 px-3 py-2" maxLength={4000} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
        <div><Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Record handover'}</Button></div>
      </form>
    </CardContent></Card>
    <Card><CardContent className="space-y-3 p-5"><h2 className="font-semibold">Today’s handovers <span className="text-slate-500">({handovers.length})</span></h2>
      {loading ? <Spinner label="Loading shift handovers" /> : handovers.length === 0 ? <p className="py-5 text-center text-sm text-slate-500">No handovers recorded today.</p> : <div className="space-y-3">{handovers.map((handover) => {
        const openItems = handover.items.filter((entry) => !entry.resolvedBefore);
        const selected = acknowledged[handover.id] ?? new Set<number>();
        const canAcknowledge = openItems.every((entry) => selected.has(entry.id));
        return <article key={handover.id} className="space-y-3 rounded-lg border border-slate-200 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">{readable(handover.shiftType)} shift · {handover.shiftDate || handover.date}</h3><p className="text-sm text-slate-600">{handover.notes || 'No shift notes.'}</p></div><Badge variant={handover.status === 'ACKNOWLEDGED' ? 'success' : 'warning'}>{readable(handover.status)}</Badge></div>
          {handover.items.length ? <ul className="space-y-2">{handover.items.map((entry) => <li key={entry.id} className="rounded-md bg-slate-50 p-3 text-sm"><p><strong>{readable(entry.category)}</strong> · {entry.description} <span className="text-slate-500">({readable(entry.priority)})</span></p>{!entry.resolvedBefore && handover.status !== 'ACKNOWLEDGED' ? <label className="mt-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={selected.has(entry.id)} onChange={(event) => setAcknowledged((current) => { const next = new Set(current[handover.id] ?? []); if (event.target.checked) next.add(entry.id); else next.delete(entry.id); return { ...current, [handover.id]: next }; })} />I have received this unresolved item</label> : null}</li>)}</ul> : <p className="text-xs text-slate-500">No unresolved items.</p>}
          {handover.status !== 'ACKNOWLEDGED' ? <Button size="sm" disabled={busyId === handover.id || !canAcknowledge} onClick={() => void acknowledge(handover)}>{busyId === handover.id ? 'Saving…' : 'Acknowledge handover'}</Button> : null}
        </article>;
      })}</div>}
    </CardContent></Card>
  </div>;
}
