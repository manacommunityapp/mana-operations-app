import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trackLoads } from '../src/lib/loadProblems.ts';

const failure = (status: number) => Promise.reject(Object.assign(new Error('x'), { status }));

test('a load that fails keeps its fallback and is remembered by name', async () => {
  const loads = trackLoads();
  const [jobs, orders, stats] = await Promise.all([
    loads.load('jobs', Promise.resolve([1, 2]), []),
    loads.load('orders', failure(500), []),
    loads.load('the summary', failure(403), null),
  ]);
  assert.deepEqual([jobs, orders, stats], [[1, 2], [], null]);
  const problems = loads.problems();
  assert.deepEqual(problems.broken, ['orders']);
  assert.deepEqual(problems.refused, ['the summary']);
  assert.equal(problems.failed.has('jobs'), false);
});

test('nothing is reported when everything loads', async () => {
  const loads = trackLoads();
  await loads.load('jobs', Promise.resolve([]), []);
  assert.equal(loads.problems().failed.size, 0);
});
