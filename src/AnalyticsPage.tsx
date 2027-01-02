import { useCallback, useEffect, useState } from 'react';
import { createAnalyticsHubApi, type AnalyticsModuleInfo, type AnalyticsReport } from '@manacommunityapp/api-sdk';
import {
  AnalyticsHubIndexView,
  AnalyticsReportPageView,
  isoLocalDate,
  lastAnalyticsDays,
} from '@manacommunityapp/ui-kit';
import { api } from './lib/api';
import { resolveOperationsAnalyticsLink } from './lib/analyticsLinks';

const analyticsApi = createAnalyticsHubApi(api);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const OPS_MODULE_KEYS = new Set([
  'security',
  'guards',
  'emergency',
  'parking',
  'helpdesk',
  'facilities',
  'bookings',
  'utilities',
  'fresh-food',
  'mobility',
  'summary',
]);

function parseAnalyticsLocation(locationHref: string): {
  moduleKey?: string;
  pageKey?: string;
  from: string;
  to: string;
  query: string;
} {
  const url = new URL(locationHref, 'http://localhost');
  const segments = url.pathname.replace(/^\/+|\/+$/g, '').split('/');
  const moduleKey = segments[0] === 'analytics' && segments[1] ? decodeURIComponent(segments[1]) : undefined;
  const pageKey = segments[0] === 'analytics' && segments[2] ? decodeURIComponent(segments[2]) : undefined;
  const defaults = lastAnalyticsDays(30);
  const from = ISO_DATE.test(url.searchParams.get('from') ?? '') ? url.searchParams.get('from')! : defaults.from;
  const to = ISO_DATE.test(url.searchParams.get('to') ?? '') ? url.searchParams.get('to')! : defaults.to;
  return { moduleKey, pageKey, from, to, query: url.search };
}

export default function OperationsAnalyticsPage({
  locationHref,
  onNavigate,
}: {
  locationHref: string;
  onNavigate: (href: string, replace?: boolean) => void;
}) {
  const { moduleKey, pageKey, from, to, query } = parseAnalyticsLocation(locationHref);

  const [modules, setModules] = useState<AnalyticsModuleInfo[] | null>(null);
  const [modulesLoading, setModulesLoading] = useState(true);
  const [modulesError, setModulesError] = useState('');

  const [report, setReport] = useState<AnalyticsReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState('');

  const loadModules = useCallback(async () => {
    setModulesLoading(true);
    setModulesError('');
    try {
      const list = await analyticsApi.getModules();
      const communityModules = list.filter((item) => item.scope === 'COMMUNITY');
      const opsModules = communityModules.filter((item) => OPS_MODULE_KEYS.has(item.key));
      setModules(opsModules.length > 0 ? opsModules : communityModules);
    } catch (cause) {
      setModulesError(cause instanceof Error ? cause.message : 'The list of analytics could not be loaded.');
    } finally {
      setModulesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadModules();
  }, [loadModules]);

  const activeModule = moduleKey ? modules?.find((candidate) => candidate.key === moduleKey) : undefined;
  const activePage = pageKey ? activeModule?.pages.find((candidate) => candidate.key === pageKey) : undefined;

  useEffect(() => {
    if (activeModule && !activePage && activeModule.pages.length > 0) {
      onNavigate(`/analytics/${encodeURIComponent(activeModule.key)}/${encodeURIComponent(activeModule.pages[0].key)}${query}`, true);
    }
  }, [activeModule, activePage, onNavigate, query]);

  const loadReport = useCallback(async () => {
    if (!activeModule || !activePage || from > to) return;
    setReportLoading(true);
    setReportError('');
    try {
      setReport(await analyticsApi.getReport(activeModule.key, activePage.key, { from, to }));
    } catch (cause) {
      setReportError(cause instanceof Error ? cause.message : 'These figures could not be loaded.');
    } finally {
      setReportLoading(false);
    }
  }, [activeModule, activePage, from, to]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  if (!moduleKey) {
    return (
      <AnalyticsHubIndexView
        title="Operations analytics"
        description="Gate, guard, emergency, parking, and operations figures for this community"
        modules={modules}
        loading={modulesLoading}
        error={modulesError}
        onRetry={() => void loadModules()}
        onOpenModule={(key) => onNavigate(`/analytics/${encodeURIComponent(key)}`)}
        onOpenPage={(key, nextPage) => onNavigate(`/analytics/${encodeURIComponent(key)}/${encodeURIComponent(nextPage)}${query}`)}
      />
    );
  }

  if (modulesLoading) {
    return (
      <AnalyticsHubIndexView
        title="Operations analytics"
        modules={null}
        loading
        onOpenModule={(key) => onNavigate(`/analytics/${encodeURIComponent(key)}`)}
      />
    );
  }

  if (modulesError) {
    return (
      <AnalyticsHubIndexView
        title="Operations analytics"
        modules={null}
        error={modulesError}
        onRetry={() => void loadModules()}
        onOpenModule={(key) => onNavigate(`/analytics/${encodeURIComponent(key)}`)}
      />
    );
  }

  if (!activeModule) {
    return (
      <AnalyticsHubIndexView
        title="Operations analytics"
        modules={[]}
        emptyMessage="These analytics are not available for your role in this community."
        onOpenModule={(key) => onNavigate(`/analytics/${encodeURIComponent(key)}`)}
      />
    );
  }

  if (!activePage) {
    return (
      <AnalyticsHubIndexView
        title="Operations analytics"
        modules={null}
        loading
        onOpenModule={(key) => onNavigate(`/analytics/${encodeURIComponent(key)}`)}
      />
    );
  }

  return (
    <AnalyticsReportPageView
      module={activeModule}
      page={activePage}
      modules={modules}
      from={from}
      to={to}
      maxDate={isoLocalDate(new Date())}
      report={report}
      loading={reportLoading && !report}
      fetching={reportLoading}
      error={reportError}
      onBack={() => onNavigate('/analytics')}
      onSelectModule={(nextModule) => onNavigate(`/analytics/${encodeURIComponent(nextModule)}${query}`)}
      onSelectPage={(nextPage) => {
        onNavigate(`/analytics/${encodeURIComponent(activeModule.key)}/${encodeURIComponent(nextPage)}${query}`);
      }}
      onChangePeriod={(period) => {
        const search = new URLSearchParams(period).toString();
        onNavigate(`/analytics/${encodeURIComponent(activeModule.key)}/${encodeURIComponent(activePage.key)}?${search}`, true);
      }}
      onRefresh={() => void loadReport()}
      resolveLink={resolveOperationsAnalyticsLink}
      onNavigateLink={(href) => onNavigate(href)}
    />
  );
}
