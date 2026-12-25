import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { createEcosystemApi } from '@manacommunityapp/api-sdk';
import type { AnprGateSummary } from '@manacommunityapp/types';
import { Button, Card, CardContent, Input, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';

const eco = createEcosystemApi(api);

export default function OperationsSecurityExtensionsPage() {
  const [turnstileStatus, setTurnstileStatus] = useState('ONLINE');
  const [anpr, setAnpr] = useState<AnprGateSummary>({});
  const [childPending, setChildPending] = useState(0);
  const [sosType, setSosType] = useState('MEDICAL');
  const [sosLocation, setSosLocation] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ts, an, ch] = await Promise.all([
        eco.getTurnstileStatus().catch(() => ({ status: 'ONLINE' })),
        eco.getAnprSummary().catch(() => ({})),
        eco.getChildExitDashboard().catch(() => ({ pendingCount: 0 })),
      ]);
      setTurnstileStatus(ts?.status || 'ONLINE');
      setAnpr(an || {});
      setChildPending(Number(ch?.pendingCount ?? 0));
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

  return (
    <div className="space-y-5">
      <PageHeader
        title="Turnstiles, ANPR & Safety Dispatch"
        description="Biometric turnstile verification, automatic license plate recognition, child exit approvals, and SOS dispatch."
        actions={<Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>Refresh</Button>}
      />
      {notice ? <NotificationBanner variant="success">{notice}</NotificationBanner> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Turnstile Status" value={turnstileStatus} />
        <StatCard label="ANPR Events Today" value={String(anpr.totalEventsToday ?? 0)} />
        <StatCard label="ANPR Pending Alerts" value={String(anpr.pendingAlerts ?? 0)} />
        <StatCard label="Child Exit Pending" value={String(childPending)} />
      </div>

      {loading ? <Spinner label="Loading gate telemetry" /> : (
        <Card><CardContent className="space-y-3 p-5">
          <h2 className="font-semibold">Emergency SOS Dispatch</h2>
          <form className="grid gap-3 sm:grid-cols-3" onSubmit={raiseSos}>
            <select className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={sosType} onChange={(e) => setSosType(e.target.value)}>
              <option value="MEDICAL">Medical Emergency</option>
              <option value="FIRE">Fire Alert</option>
              <option value="SECURITY">Security Breach</option>
            </select>
            <Input placeholder="Incident location" value={sosLocation} onChange={(e) => setSosLocation(e.target.value)} />
            <Button type="submit" size="sm" disabled={busy}>Trigger SOS</Button>
          </form>
        </CardContent></Card>
      )}
    </div>
  );
}
