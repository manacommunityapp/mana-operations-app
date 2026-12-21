import { useEffect, useState } from 'react';
import { Badge, Button, Card, CardContent, Input, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';

type Task = {
  id: number;
  locationName: string;
  locationType: string;
  towerName: string | null;
  status: string;
  priority: string;
  assignedStaffName: string | null;
  scheduledTime: string | null;
  checklistJson: string | null;
  escalationReason: string | null;
};

type Dashboard = {
  totalTasks: number;
  activeTasks: number;
  activeEscalations: number;
  completedToday: number;
  activeTasks2: Task[];
  escalations: Task[];
};

function readable(value: string) {
  return value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function readChecklist(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const result: unknown = JSON.parse(raw);
    return Array.isArray(result) ? result.filter((item): item is string => typeof item === 'string' && Boolean(item.trim())) : [];
  } catch {
    return [];
  }
}

export default function HousekeepingPage({ allowed }: { allowed: boolean }) {
  if (!allowed) return <Card><CardContent className="p-6"><PageHeader title="Housekeeping tasks" description="Your account needs an authorised community staff role for this register." /></CardContent></Card>;
  return <HousekeepingDashboard />;
}

function HousekeepingDashboard() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [filter, setFilter] = useState('');
  const [escalatedOnly, setEscalatedOnly] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      setData(await api.get<Dashboard>('/asset-audit/housekeeping/dashboard'));
    } catch (cause) {
      setData(null);
      setError(cause instanceof Error ? cause.message : 'Could not load housekeeping tasks.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void refresh(); }, []);

  const source = data ? escalatedOnly ? data.escalations : data.activeTasks2 : [];
  const query = filter.trim().toLowerCase();
  const tasks = source.filter((task) => [task.locationName, task.locationType, task.towerName, task.assignedStaffName, task.status, task.priority].some((value) => value?.toLowerCase().includes(query)));

  return <div className="space-y-5">
    <PageHeader title="Housekeeping tasks" description="Review active cleaning tasks, assignments and escalations for the current community." actions={<Button variant="outline" disabled={loading} onClick={() => void refresh()}>Refresh</Button>} />
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {loading ? <Spinner label="Loading housekeeping tasks" /> : data && <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total tasks" value={data.totalTasks} />
        <StatCard label="Active" value={data.activeTasks} />
        <StatCard label="Escalations" value={data.activeEscalations} />
        <StatCard label="Completed today" value={data.completedToday} />
      </div>
      <Card><CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-48 flex-1 space-y-1 text-sm">Search tasks<Input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Location, staff, status or priority" /></label>
          <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={escalatedOnly} onChange={(event) => setEscalatedOnly(event.target.checked)} />Escalations only</label>
        </div>
        <h2 className="font-semibold">{escalatedOnly ? 'Escalations' : 'Active tasks'} ({tasks.length})</h2>
        {tasks.length === 0 && <p className="text-sm text-slate-500">No matching tasks.</p>}
        {tasks.map((task) => {
          const checklist = readChecklist(task.checklistJson);
          return <article key={task.id} className="space-y-3 rounded-lg border border-slate-200 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">{task.locationName}</h3>
                <p className="text-sm text-slate-600">{[readable(task.locationType), task.towerName, task.scheduledTime?.slice(0, 5)].filter(Boolean).join(' · ')}</p>
                <p className="text-sm text-slate-600">Assigned to {task.assignedStaffName || 'Unassigned'}</p>
              </div>
              <div className="flex gap-2">
                <Badge variant={['CRITICAL', 'URGENT', 'HIGH'].includes(task.priority) ? 'warning' : 'default'}>{readable(task.priority)}</Badge>
                <Badge variant={task.status === 'ESCALATED' ? 'danger' : 'info'}>{readable(task.status)}</Badge>
              </div>
            </div>
            {task.escalationReason && <p className="text-sm text-amber-800">{task.escalationReason}</p>}
            {checklist.length > 0 && <details className="text-sm text-slate-700"><summary className="cursor-pointer font-medium">Checklist ({checklist.length})</summary><ul className="mt-2 list-disc space-y-1 pl-5">{checklist.map((item, index) => <li key={index}>{item}</li>)}</ul></details>}
          </article>;
        })}
      </CardContent></Card>
    </>}
  </div>;
}
