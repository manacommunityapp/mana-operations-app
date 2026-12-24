/** Maps monolith backend Analytics Hub drilldown links onto routes present in mana-operations-app. */
export function resolveOperationsAnalyticsLink(backendLink: string | null | undefined): string | null {
  if (!backendLink) return null;
  const path = backendLink.split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/";
  if (path === "/visitors") return "/visitor-entry";
  if (path === "/gate/operations") return "/gate-management";
  if (path === "/parcels") return "/parcels";
  if (path === "/guards") return "/guard-roster";
  if (path === "/guard/handover") return "/handovers";
  if (path === "/parking") return "/parking-sessions";
  if (path === "/asset/audit") return "/housekeeping";
  return null;
}
