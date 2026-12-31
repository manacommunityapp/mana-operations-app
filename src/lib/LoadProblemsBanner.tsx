import { OpsBanner, OpsButton } from '../components/OpsPrimitives';
import { joinNames, type LoadProblems } from './loadProblems';

export function LoadProblemsBanner({ problems, onRetry }: { problems: LoadProblems; onRetry(): void }) {
  return (
    <>
      {problems.refused.length ? (
        <OpsBanner tone="warning" title="Restricted Data">
          <p>
            Your account does not have permission to view {joinNames(problems.refused)}. Ask an administrator for access.
          </p>
        </OpsBanner>
      ) : null}
      {problems.broken.length ? (
        <OpsBanner
          tone="warning"
          title="Partial Data Unavailable"
          action={
            <OpsButton variant="secondary" className="min-h-[30px] border-warning/30 text-on-warning-container" onClick={onRetry}>
              Retry Sync
            </OpsButton>
          }
        >
          <p>Could not load {joinNames(problems.broken)}. Other dispatch feeds remain current.</p>
        </OpsBanner>
      ) : null}
    </>
  );
}
