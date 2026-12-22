import assert from 'node:assert/strict';
import { test } from 'node:test';
import { acknowledgedItemIds, createHandoverApi, createHandoverPayload } from '../src/lib/handovers.ts';

const handover = { id: 17, shiftDate: '2026-12-22', shiftType: 'MORNING', status: 'PENDING', items: [
  { id: 1, description: 'Parcel at gate', category: 'UNCOLLECTED_PARCEL', priority: 'HIGH', resolvedBefore: false },
  { id: 2, description: 'Reader repaired', category: 'OFFLINE_HARDWARE', priority: 'LOW', resolvedBefore: true },
  { id: 3, description: 'Visitor still inside', category: 'OPEN_VISITOR', priority: 'MEDIUM', resolvedBefore: false },
] };

test('partial receipt cannot send an acknowledgment request', () => {
  let sent = false;
  const api = createHandoverApi({ post: () => { sent = true; } });
  assert.throws(() => api.acknowledge(handover, new Set([1])), /every unresolved item/);
  assert.equal(sent, false);
});

test('acknowledgment sends only unresolved IDs using the backend contract', async () => {
  const api = createHandoverApi({ post: async (path, payload) => {
    assert.equal(path, '/guard/handovers/17/acknowledge');
    assert.deepEqual(payload, { acknowledgedOpenItemIds: [1, 3] });
    return { ...handover, status: 'ACKNOWLEDGED' };
  } });
  assert.equal((await api.acknowledge(handover, new Set([1, 2, 3, 999]))).status, 'ACKNOWLEDGED');
});

test('invalid IDs and completed handovers cannot be acknowledged', () => {
  assert.throws(() => acknowledgedItemIds({ ...handover, status: 'ACKNOWLEDGED' }, new Set([1, 3])), /pending/);
  assert.throws(() => acknowledgedItemIds({ ...handover, items: [{ ...handover.items[0], id: null }] }, new Set([null])), /every unresolved item/);
  assert.throws(() => createHandoverApi({}).acknowledge({ ...handover, id: -1 }, new Set([1, 3])), /Invalid handover/);
});

test('empty or already resolved item lists do not need receipt IDs', () => {
  assert.deepEqual(acknowledgedItemIds({ ...handover, items: [] }, new Set()), []);
  assert.deepEqual(acknowledgedItemIds({ ...handover, items: [handover.items[1]] }, new Set()), []);
});

test('multi-item creation trims text and excludes local form keys', async () => {
  const items = handover.items.map((item) => ({ ...item, key: 'local-only', description: ` ${item.description} ` }));
  const payload = createHandoverPayload('NIGHT', '  Open items for next shift  ', items);
  assert.equal(payload.notes, 'Open items for next shift');
  assert.equal(payload.items.length, 3);
  assert.equal(payload.items[1].resolvedBefore, true);
  assert.equal(payload.items[0].description, 'Parcel at gate');
  assert.equal('key' in payload.items[0], false);
  assert.equal('id' in payload.items[0], false);
  await createHandoverApi({ post: async (path, body) => {
    assert.equal(path, '/guard/handovers');
    assert.deepEqual(body, payload);
  } }).create(payload);
});

test('invalid item descriptions and categories block submission', () => {
  assert.throws(() => createHandoverPayload('NIGHT', '', [{ ...handover.items[0], description: '  ' }]), /Describe each item/);
  assert.throws(() => createHandoverPayload('NIGHT', '', [{ ...handover.items[0], category: 'INVALID' }]), /category and priority/);
  assert.throws(() => createHandoverPayload('INVALID', '', []), /valid shift/);
});

test('list requests select today/history and forward the cancellation signal', async () => {
  const controller = new AbortController();
  const paths = [];
  const api = createHandoverApi({ get: async (path, options) => {
    paths.push(path);
    assert.equal(options.signal, controller.signal);
    return [];
  } });
  await api.list('today', { signal: controller.signal });
  await api.list('history', { signal: controller.signal });
  assert.deepEqual(paths, ['/guard/handovers/today', '/guard/handovers/history']);
});

test('API failures propagate instead of reporting a successful acknowledgment', async () => {
  const api = createHandoverApi({ post: async () => { throw new Error('Community access denied'); } });
  await assert.rejects(api.acknowledge(handover, new Set([1, 3])), /Community access denied/);
});
