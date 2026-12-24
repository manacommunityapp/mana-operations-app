import { useEffect, useState } from 'react';
import { createWorkforceApi } from '@manacommunityapp/api-sdk';
import { WorkforceSummaryView } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';

const wf = createWorkforceApi(api);

export default function WorkforcePage() {
  const [state, setState] = useState<Awaited<ReturnType<typeof wf.getOrgSnapshot>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    wf.getOrgSnapshot()
      .then(setState)
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not load operations workforce.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <WorkforceSummaryView
      title="Staff & Workforce Tasks"
      description="Operational staff directory, attendance status, and shift/task assignments."
      organizationName={state?.org?.organizationName}
      totalEmployees={state?.dashboard?.totalEmployees}
      activeEmployees={state?.dashboard?.activeEmployees}
      presentToday={state?.dashboard?.presentToday}
      pendingLeaves={state?.dashboard?.pendingLeaveRequests}
      employees={state?.employees ?? []}
      assignments={state?.assignments ?? []}
      loading={loading}
      error={error}
    />
  );
}
