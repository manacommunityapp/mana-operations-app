import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { createAutomationApi, createEcosystemApi, type AutomationTrustCheckDecision } from '@manacommunityapp/api-sdk';
import type { AnprGateSummary } from '@manacommunityapp/types';
import { Badge, Button, Card, CardContent, Input, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';

const eco = createEcosystemApi(api);
const automationApi = createAutomationApi();

interface WatchlistEntry {
  id: number;
  name?: string;
  phone?: string;
  reason?: string;
  status?: string;
}

interface AccessCardItem {
  id: number;
  cardNumber?: string;
  flatNo?: string;
  cardType?: string;
  status?: string;
}

export default function OperationsSecurityExtensionsPage() {
  const [turnstileStatus, setTurnstileStatus] = useState('ONLINE');
  const [anpr, setAnpr] = useState<AnprGateSummary>({});
  const [childPending, setChildPending] = useState(0);
  const [watchlist, setWatchlist] = useState<WatchlistEntry[]>([]);
  const [cards, setCards] = useState<AccessCardItem[]>([]);
  const [sosType, setSosType] = useState('MEDICAL');
  const [sosLocation, setSosLocation] = useState('');
  const [watchName, setWatchName] = useState('');
  const [watchReason, setWatchReason] = useState('');
  const [cardNo, setCardNo] = useState('');
  const [cardFlat, setCardFlat] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [aiDispatchNote, setAiDispatchNote] = useState('');
  const [sosTrust, setSosTrust] = useState<AutomationTrustCheckDecision | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ts, an, ch, wl, cr] = await Promise.all([
        eco.getTurnstileStatus().catch(() => ({ status: 'ONLINE' })),
        eco.getAnprSummary().catch(() => ({})),
        eco.getChildExitDashboard().catch(() => ({ pendingCount: 0 })),
        api.get<WatchlistEntry[]>('/security/watchlist').catch(() => []),
        api.get<AccessCardItem[]>('/access/cards').catch(() => []),
      ]);
      setTurnstileStatus(ts?.status || 'ONLINE');
      setAnpr(an || {});
      setChildPending(Number(ch?.pendingCount ?? 0));
      setWatchlist(Array.isArray(wl) ? wl : []);
      setCards(Array.isArray(cr) ? cr : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function raiseSos(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await eco.triggerSos({ emergencyType: sosType, location: sosLocation.trim() || 'Main Gate' });
      setSosLocation('');
      setNotice(`Emergency SOS (${sosType}) dispatched to response desk.`);
    } finally {
      setBusy(false);
    }
  }

  async function addWatchlist(event: FormEvent) {
    event.preventDefault();
    if (!watchName.trim()) return;
    setBusy(true);
    try {
      await api.post('/security/watchlist', {
        name: watchName.trim(),
        reason: watchReason.trim() || 'Gate alert review',
        category: 'SECURITY',
      });
      setWatchName('');
      setWatchReason('');
      setNotice('Watchlist entry added.');
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function issueAccessCard(event: FormEvent) {
    event.preventDefault();
    if (!cardNo.trim() || !cardFlat.trim()) return;
    setBusy(true);
    try {
      await api.post('/access/cards', {
        cardNumber: cardNo.trim(),
        flatNo: cardFlat.trim(),
        cardType: 'RFID',
      });
      setCardNo('');
      setCardFlat('');
      setNotice('RFID access card issued.');
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Turnstiles, ANPR & Safety Dispatch"
        description="Biometric turnstile verification, ANPR telemetry, child exit approvals, security watchlist, RFID access cards, and SOS dispatch."
        actions={<Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>Refresh</Button>}
      />
      {notice ? <NotificationBanner variant="success">{notice}</NotificationBanner> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Turnstile Status" value={turnstileStatus} />
        <StatCard label="ANPR Events Today" value={String(anpr.totalEventsToday ?? 0)} />
        <StatCard label="Watchlist Alerts" value={String(watchlist.length)} />
        <StatCard label="Child Exit Pending" value={String(childPending)} />
      </div>

      {loading ? <Spinner label="Loading gate telemetry" /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="lg:col-span-2"><CardContent className="space-y-3 p-5">
            <h2 className="font-semibold">Emergency SOS Dispatch</h2>
            <form className="grid gap-3 sm:grid-cols-3" onSubmit={raiseSos}>
              <select className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={sosType} onChange={(e) => setSosType(e.target.value)}>
                <option value="MEDICAL">Medical Emergency</option>
                <option value="FIRE">Fire Alert</option>
                <option value="SECURITY">Security Breach</option>
              </select>
              <Input placeholder="Incident location" value={sosLocation} onChange={(e) => setSosLocation(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void (async () => {
                  setBusy(true);
                  try {
                    const res = await automationApi.triggerWorkflow(
                      'safety-emergency-sos-and-incident-dispatcher',
                      { emergencyType: sosType, location: sosLocation.trim() || 'Main Gate' },
                      (input) => ({ priority: 'CRITICAL', checklist: `Alert QRT & gate marshal at ${input.location} for ${input.emergencyType}.` }),
                    );
                    setAiDispatchNote(`${res.data.priority}: ${res.data.checklist}`);
                    setSosTrust(automationApi.evaluateTrustCheck({ actionKey: 'sos-dispatch', summary: `SOS ${sosType}`, broadcastsToCommunity: true }));
                  } finally { setBusy(false); }
                })()}>AI SOS Triage</Button>
                <Button type="submit" size="sm" disabled={busy}>Trigger SOS</Button>
              </div>
            </form>
            {aiDispatchNote ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 space-y-1">
                <div className="flex items-center gap-2 font-semibold"><span>AI Incident Plan</span>{sosTrust ? <Badge variant="warning">{sosTrust.riskLevel} RISK</Badge> : null}</div>
                <p>{aiDispatchNote}</p>
              </div>
            ) : null}
          </CardContent></Card>

          <Card><CardContent className="space-y-3 p-5">
            <h2 className="font-semibold">Security Watchlist ({watchlist.length})</h2>
            <form className="grid gap-2 sm:grid-cols-3" onSubmit={addWatchlist}>
              <Input required placeholder="Subject name" value={watchName} onChange={(e) => setWatchName(e.target.value)} />
              <Input placeholder="Flag reason" value={watchReason} onChange={(e) => setWatchReason(e.target.value)} />
              <Button size="sm" type="submit" disabled={busy}>Flag subject</Button>
            </form>
            {watchlist.map((w) => (
              <div key={w.id} className="flex items-center justify-between rounded border p-2.5 text-sm">
                <span><strong>{w.name}</strong> · {w.reason || 'Flagged'}</span>
                <Badge variant="warning">{w.status || 'ACTIVE'}</Badge>
              </div>
            ))}
          </CardContent></Card>

          <Card><CardContent className="space-y-3 p-5">
            <h2 className="font-semibold">RFID Access Cards ({cards.length})</h2>
            <form className="grid gap-2 sm:grid-cols-3" onSubmit={issueAccessCard}>
              <Input required placeholder="Card # (e.g. RFID-901)" value={cardNo} onChange={(e) => setCardNo(e.target.value)} />
              <Input required placeholder="Flat (e.g. A-204)" value={cardFlat} onChange={(e) => setCardFlat(e.target.value)} />
              <Button size="sm" type="submit" disabled={busy}>Issue card</Button>
            </form>
            {cards.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded border p-2.5 text-sm">
                <span><strong>{c.cardNumber}</strong> · Flat {c.flatNo}</span>
                <Badge variant="success">{c.status || 'ACTIVE'}</Badge>
              </div>
            ))}
          </CardContent></Card>
        </div>
      )}
    </div>
  );
}
