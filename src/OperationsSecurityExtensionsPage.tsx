import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { createAutomationApi, createEcosystemApi, createNodApi, NOD_PORTAL_PROFILES, type AutomationTrustCheckDecision, type SosEmergencyType } from '@manacommunityapp/api-sdk';
import type { AnprGateSummary } from '@manacommunityapp/types';
import { Badge, Button, Card, CardContent, Input, NodControlPanel, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';

const eco = createEcosystemApi(api);
const automationApi = createAutomationApi();
const nodApi = createNodApi({ portal: 'operations' });
const nodProfile = NOD_PORTAL_PROFILES.operations;

interface WatchlistEntry {
  id: number;
  name?: string;
  phone?: string;
  reason?: string;
  status?: string;
}

interface CardPerson {
  id: number;
  fullName?: string;
  name?: string;
  flatNo?: string | null;
}

interface AccessCardItem {
  id: number;
  cardNumber?: string;
  flatNo?: string;
  cardType?: string;
  status?: string;
}

const UNAVAILABLE = 'Unavailable';

const errorText = (cause: unknown) => (cause instanceof Error ? cause.message : 'Please try again.');

export default function OperationsSecurityExtensionsPage() {
  // null means the reading could not be loaded; it must never look like a healthy value.
  const [faceVerifier, setFaceVerifier] = useState<string | null>(null);
  const [anpr, setAnpr] = useState<AnprGateSummary | null>(null);
  const [childPending, setChildPending] = useState<number | null>(null);
  const [watchlist, setWatchlist] = useState<WatchlistEntry[] | null>(null);
  const [cards, setCards] = useState<AccessCardItem[] | null>(null);
  const [cardName, setCardName] = useState('');
  const [cardPeople, setCardPeople] = useState<CardPerson[]>([]);
  const [cardHolder, setCardHolder] = useState('');
  const [error, setError] = useState('');
  const [sosType, setSosType] = useState<SosEmergencyType>('MEDICAL');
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
    const [verifier, gates, exits, flagged, issued] = await Promise.all([
      eco.getTurnstileStatus().then((v) => (v.configured ? 'Configured' : 'Not configured')).catch(() => null),
      eco.getAnprSummary().catch(() => null),
      eco.getChildExitDashboard().then((d) => d.pendingRequests).catch(() => null),
      api.get<WatchlistEntry[]>('/security/watchlist').catch(() => null),
      api.get<AccessCardItem[]>('/access/cards').catch(() => null),
    ]);
    setFaceVerifier(verifier);
    setAnpr(gates);
    setChildPending(exits);
    setWatchlist(flagged);
    setCards(issued);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function raiseSos(event: FormEvent) {
    event.preventDefault();
    if (!sosLocation.trim()) return;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      await api.post('/emergency/sos/trigger', { emergencyType: sosType, locationDetails: sosLocation.trim() });
      setNotice(`Emergency SOS (${sosType}) raised for ${sosLocation.trim()}.`);
      setSosLocation('');
    } catch (cause) {
      setError(`SOS could not be confirmed. Alert the response team directly now. ${errorText(cause)}`);
    } finally {
      setBusy(false);
    }
  }

  async function addWatchlist(event: FormEvent) {
    event.preventDefault();
    if (!watchName.trim()) return;
    setBusy(true);
    setNotice('');
    setError('');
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
    } catch (cause) {
      setError(`Could not add the watchlist entry. ${errorText(cause)}`);
    } finally {
      setBusy(false);
    }
  }

  async function findCardHolder() {
    if (!cardName.trim()) return;
    setError('');
    try {
      const found = await api.get<CardPerson[]>(`/users/search?query=${encodeURIComponent(cardName.trim())}`);
      setCardPeople(Array.isArray(found) ? found : []);
      setCardHolder('');
      if (!Array.isArray(found) || found.length === 0) setError('Nobody in this community has that name.');
    } catch (cause) {
      setError(`Could not search for the resident. ${errorText(cause)}`);
    }
  }

  async function issueAccessCard(event: FormEvent) {
    event.preventDefault();
    if (!cardNo.trim() || !cardFlat.trim() || !cardHolder) return;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      await api.post('/access/cards', {
        userId: Number(cardHolder),
        cardNumber: cardNo.trim(),
        flatNo: cardFlat.trim(),
        cardType: 'RFID',
      });
      setCardNo('');
      setCardFlat('');
      setCardHolder('');
      setCardPeople([]);
      setCardName('');
      setNotice('RFID access card issued.');
      await load();
    } catch (cause) {
      setError(`Could not issue the access card. ${errorText(cause)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Turnstiles, ANPR & Safety Dispatch"
        description="Turnstile face verifier, ANPR telemetry, child exit approvals, security watchlist, RFID access cards, and SOS dispatch."
        actions={<Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>Refresh</Button>}
      />
      {error ? <NotificationBanner variant="error">{error}</NotificationBanner> : null}
      {notice ? <NotificationBanner variant="success">{notice}</NotificationBanner> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Turnstile Face Verifier" value={faceVerifier ?? UNAVAILABLE} />
        <StatCard label="ANPR Events Today" value={String(anpr?.totalEventsToday ?? UNAVAILABLE)} />
        <StatCard label="Watchlist Entries" value={String(watchlist?.length ?? UNAVAILABLE)} />
        <StatCard label="Child Exit Pending" value={String(childPending ?? UNAVAILABLE)} />
      </div>

      {loading ? <Spinner label="Loading gate telemetry" /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="lg:col-span-2"><CardContent className="space-y-3 p-5">
            <h2 className="font-semibold">Emergency SOS Dispatch</h2>
            <form className="grid gap-3 sm:grid-cols-3" onSubmit={raiseSos}>
              <select className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={sosType} onChange={(e) => setSosType(e.target.value as SosEmergencyType)}>
                <option value="MEDICAL">Medical Emergency</option>
                <option value="FIRE">Fire Alert</option>
                <option value="SECURITY_INTRUDER">Security Breach</option>
                <option value="GAS_LEAK">Gas Leak</option>
                <option value="LIFT_STUCK">Lift Stuck</option>
                <option value="THEFT">Theft</option>
                <option value="GENERAL_PANIC">Other Emergency</option>
              </select>
              <Input required placeholder="Incident location (required)" value={sosLocation} onChange={(e) => setSosLocation(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" disabled={busy || !sosLocation.trim()} onClick={() => void (async () => {
                  setBusy(true);
                  try {
                    const res = await automationApi.triggerWorkflow(
                      'safety-emergency-sos-and-incident-dispatcher',
                      { emergencyType: sosType, location: sosLocation.trim() },
                      (input) => ({ priority: 'CRITICAL', checklist: `Alert QRT & gate marshal at ${input.location} for ${input.emergencyType}.` }),
                    );
                    setAiDispatchNote(`${res.data.priority}: ${res.data.checklist}${res.status === 'success' ? '' : ' (Standard checklist: AI triage is unavailable.)'} No SOS has been sent yet.`);
                    setSosTrust(automationApi.evaluateTrustCheck({ actionKey: 'sos-dispatch', summary: `SOS ${sosType}`, broadcastsToCommunity: true }));
                  } finally { setBusy(false); }
                })()}>AI SOS Triage</Button>
                <Button type="submit" size="sm" disabled={busy}>Trigger SOS</Button>
              </div>
            </form>
            {aiDispatchNote ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 space-y-1">
                <div className="flex items-center gap-2 font-semibold"><span>Suggested Incident Plan</span>{sosTrust ? <Badge variant="warning">{sosTrust.riskLevel} RISK</Badge> : null}</div>
                <p>{aiDispatchNote}</p>
              </div>
            ) : null}
          </CardContent></Card>

          <Card><CardContent className="space-y-3 p-5">
            <h2 className="font-semibold">Security Watchlist ({watchlist?.length ?? UNAVAILABLE})</h2>
            <form className="grid gap-2 sm:grid-cols-3" onSubmit={addWatchlist}>
              <Input required placeholder="Subject name" value={watchName} onChange={(e) => setWatchName(e.target.value)} />
              <Input placeholder="Flag reason" value={watchReason} onChange={(e) => setWatchReason(e.target.value)} />
              <Button size="sm" type="submit" disabled={busy}>Flag subject</Button>
            </form>
            {watchlist?.map((w) => (
              <div key={w.id} className="flex items-center justify-between rounded border p-2.5 text-sm">
                <span><strong>{w.name}</strong> · {w.reason || 'Flagged'}</span>
                <Badge variant="warning">{w.status || 'ACTIVE'}</Badge>
              </div>
            ))}
          </CardContent></Card>

          <Card><CardContent className="space-y-3 p-5">
            <h2 className="font-semibold">RFID Access Cards ({cards?.length ?? UNAVAILABLE})</h2>
            <form className="grid gap-2 sm:grid-cols-3" onSubmit={issueAccessCard}>
              <Input placeholder="Resident's name" value={cardName} onChange={(e) => setCardName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void findCardHolder(); } }} />
              <Button size="sm" type="button" variant="outline" disabled={busy || !cardName.trim()} onClick={() => void findCardHolder()}>Find</Button>
              <select required aria-label="Card holder" className="rounded-lg border px-3 py-2 text-sm" value={cardHolder} onChange={(e) => {
                setCardHolder(e.target.value);
                const person = cardPeople.find((p) => String(p.id) === e.target.value);
                if (person?.flatNo) setCardFlat(person.flatNo);
              }}>
                <option value="">{cardPeople.length === 0 ? 'Find the resident first' : 'Choose the resident'}</option>
                {cardPeople.map((p) => <option key={p.id} value={String(p.id)}>{p.fullName || p.name}{p.flatNo ? ` (${p.flatNo})` : ''}</option>)}
              </select>
              <Input required placeholder="Card # (e.g. RFID-901)" value={cardNo} onChange={(e) => setCardNo(e.target.value)} />
              <Input required placeholder="Flat (e.g. A-204)" value={cardFlat} onChange={(e) => setCardFlat(e.target.value)} />
              <Button size="sm" type="submit" disabled={busy}>Issue card</Button>
            </form>
            {cards?.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded border p-2.5 text-sm">
                <span><strong>{c.cardNumber}</strong> · Flat {c.flatNo}</span>
                <Badge variant="success">{c.status || 'ACTIVE'}</Badge>
              </div>
            ))}
          </CardContent></Card>

          <NodControlPanel
            client={nodApi}
            appId={nodProfile.id}
            portalName={nodProfile.name}
            skillName={nodProfile.skill}
            defaultWorkflow={nodProfile.defaultWorkflows[0]}
            guardrails={nodProfile.guardrails}
          />
        </div>
      )}
    </div>
  );
}
