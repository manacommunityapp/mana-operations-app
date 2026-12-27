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
  if (path === "/fresh" || path === "/fresh-ops") return "/fresh-ops";
  if (path === "/deliveries") return "/deliveries";
  if (path === "/workforce" || path === "/staff") return "/workforce";
  if (path === "/security-hardware") return "/security-hardware";
  if (path === "/field-command") return "/field-command";
  if (path === "/terminals-crew") return "/terminals-crew";
  return null;
}
