import { useCallback, useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  NotificationBanner,
  PageHeader,
  Select,
  Spinner,
  StatCard,
} from '@manacommunityapp/ui-kit';
import { api } from './lib/api';

type AnyRec = Record<string, unknown>;

function asList(value: unknown): AnyRec[] {
  if (Array.isArray(value)) return value as AnyRec[];
  if (value && typeof value === 'object') {
    const obj = value as { data?: unknown; content?: unknown };
    if (Array.isArray(obj.data)) return obj.data as AnyRec[];
    if (Array.isArray(obj.content)) return obj.content as AnyRec[];
  }
  return [];
}

function textOf(row: AnyRec, ...keys: string[]): string {
  for (const key of keys) {
    const v = row[key];
    if (v !== undefined && v !== null && String(v).trim() !== '') return String(v);
  }
  return '—';
}

export default function MoveRequestsDeskPage({ canDecide }: { canDecide: boolean }) {
  const [statusFilter, setStatusFilter] = useState('');
  const [requests, setRequests] = useState<AnyRec[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [checklist, setChecklist] = useState<AnyRec[]>([]);
  const [reviewNotes, setReviewNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const url = statusFilter ? `/move-requests?status=${encodeURIComponent(statusFilter)}` : '/move-requests';
      const data = asList(await api.get<unknown>(url));
      setRequests(data);
      if (data.length > 0) {
        const firstId = typeof data[0].id === 'number' ? data[0].id : null;
        setSelectedId((prev) => (prev && data.some((r) => r.id === prev) ? prev : firstId));
      } else {
        setSelectedId(null);
      }
    } catch (err) {
      setNotice({ variant: 'error', text: err instanceof Error ? err.message : 'Failed to load move requests.' });
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    if (!selectedId) {
      setChecklist([]);
      return;
    }
    let active = true;
    api
      .get<unknown>(`/move-requests/${selectedId}/checklist`)
      .then((res) => { if (active) setChecklist(asList(res)); })
      .catch(() => { if (active) setChecklist([]); });
    return () => { active = false; };
  }, [selectedId]);

  async function runAction(successText: string, fn: () => Promise<unknown>) {
    setBusy(true);
    setNotice(null);
    try {
      await fn();
      setNotice({ variant: 'success', text: successText });
      await loadRequests();
    } catch (err) {
      setNotice({ variant: 'error', text: err instanceof Error ? err.message : 'Action failed.' });
    } finally {
      setBusy(false);
    }
  }

  const selected = requests.find((r) => r.id === selectedId) ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Move-In / Move-Out Desk"
        description="Review resident shifting applications, verify gate checklists, approve or reject moves, and issue society NOCs."
      />

      {notice && (
        <NotificationBanner variant={notice.variant} onDismiss={() => setNotice(null)}>
          {notice.text}
        </NotificationBanner>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Shown" value={requests.length} />
        <StatCard label="Pending Review" value={requests.filter((r) => r.status === 'REQUESTED').length} />
        <StatCard label="Approved" value={requests.filter((r) => r.status === 'APPROVED').length} />
        <StatCard label="NOCs Issued" value={requests.filter((r) => Boolean(r.nocIssued)).length} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-48">
          <option value="">All statuses</option>
          <option value="REQUESTED">Requested</option>
          <option value="APPROVED">Approved</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="COMPLETED">Completed</option>
          <option value="REJECTED">Rejected</option>
        </Select>
        <Button size="sm" variant="outline" onClick={() => void loadRequests()} disabled={loading}>Refresh</Button>
      </div>

      {loading ? (
        <div className="grid min-h-40 place-items-center"><Spinner label="Loading move requests" /></div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Applications ({requests.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {requests.length === 0 ? (
                <EmptyState title="No move requests found" description="Submitted resident move-in and move-out requests appear here." />
              ) : (
                requests.map((r, idx) => {
                  const rid = typeof r.id === 'number' ? r.id : null;
                  const active = rid !== null && rid === selectedId;
                  return (
                    <div
                      key={String(r.id ?? idx)}
                      className={`cursor-pointer rounded-lg border p-3 text-sm ${active ? 'border-emerald-700 bg-emerald-50/40' : ''}`}
                      onClick={() => { if (rid) setSelectedId(rid); }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong>{textOf(r, 'moveType')} · Flat {textOf(r, 'flatNumber')}</strong>
                        <div className="flex gap-1.5">
                          <Badge variant={r.status === 'APPROVED' ? 'success' : 'default'}>{textOf(r, 'status')}</Badge>
                          {r.nocIssued ? <Badge variant="success">NOC</Badge> : null}
                        </div>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Date: {textOf(r, 'plannedDate')} {r.plannedTime ? `at ${textOf(r, 'plannedTime')}` : ''} · Vehicle: {textOf(r, 'vehicleNumber')}
                      </p>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Review & Checklist {selected ? `· Flat ${textOf(selected, 'flatNumber')}` : ''}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {!selected || !selectedId ? (
                <EmptyState title="Select a request" description="Click any move request on the left to inspect its checklist and take action." />
              ) : (
                <>
                  <div className="space-y-1 text-sm">
                    <p><strong>Movers:</strong> {textOf(selected, 'moversCompany')}</p>
                    <p><strong>Contact:</strong> {textOf(selected, 'contactNumber')}</p>
                    <p><strong>Review Notes:</strong> {textOf(selected, 'reviewNotes')}</p>
                  </div>

                  {canDecide && (
                    <div className="space-y-2 border-t pt-3">
                      <Input placeholder="Review notes (optional)" value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} />
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          disabled={busy || selected.status === 'APPROVED'}
                          onClick={() => void runAction('Move request approved.', () => api.put(`/move-requests/${selectedId}/approve`, { notes: reviewNotes.trim() }))}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy || selected.status === 'REJECTED'}
                          onClick={() => void runAction('Move request rejected.', () => api.put(`/move-requests/${selectedId}/reject`, { notes: reviewNotes.trim() }))}
                        >
                          Reject
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy || Boolean(selected.nocIssued)}
                          onClick={() => void runAction('NOC issued.', () => api.post(`/move-requests/${selectedId}/noc`, {}))}
                        >
                          {selected.nocIssued ? 'NOC Already Issued' : 'Issue NOC'}
                        </Button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2 border-t pt-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Checklist ({checklist.length})</p>
                    {checklist.length === 0 ? (
                      <p className="text-xs text-slate-500">No checklist items attached.</p>
                    ) : (
                      checklist.map((item, idx) => (
                        <div key={String(item.id ?? idx)} className="flex items-center justify-between rounded border p-2 text-xs">
                          <span>{textOf(item, 'itemName', 'title', 'label', 'notes')}</span>
                          <Badge variant={item.completed ? 'success' : 'default'}>{item.completed ? 'Done' : 'Pending'}</Badge>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
