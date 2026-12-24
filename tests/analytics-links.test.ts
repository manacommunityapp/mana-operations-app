import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { resolveOperationsAnalyticsLink } from "../src/lib/analyticsLinks.ts";

describe("resolveOperationsAnalyticsLink", () => {
  it("maps extracted security, guard, parking, and housekeeping links to operations-app routes", () => {
    assert.equal(resolveOperationsAnalyticsLink("/visitors"), "/visitor-entry");
    assert.equal(resolveOperationsAnalyticsLink("/gate/operations"), "/gate-management");
    assert.equal(resolveOperationsAnalyticsLink("/parcels"), "/parcels");
    assert.equal(resolveOperationsAnalyticsLink("/guards"), "/guard-roster");
    assert.equal(resolveOperationsAnalyticsLink("/guard/handover"), "/handovers");
    assert.equal(resolveOperationsAnalyticsLink("/parking"), "/parking-sessions");
    assert.equal(resolveOperationsAnalyticsLink("/asset/audit"), "/housekeeping");
  });

  it("drops unextracted backend links so operations users do not hit dead routes", () => {
    assert.equal(resolveOperationsAnalyticsLink("/parking/anpr"), null);
    assert.equal(resolveOperationsAnalyticsLink("/emergency"), null);
    assert.equal(resolveOperationsAnalyticsLink("/helpdesk"), null);
    assert.equal(resolveOperationsAnalyticsLink(null), null);
  });
});
