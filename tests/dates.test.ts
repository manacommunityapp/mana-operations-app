import assert from 'node:assert/strict';
import { test } from 'node:test';
import { daysFromNow, localDate, localMonth } from '../src/lib/dates.ts';

process.env.TZ = 'Asia/Kolkata';

test('before 05:30 in India it is already the new day', () => {
  const early = new Date('2026-12-31T20:30:00Z'); // 02:00 on 1 January in India
  assert.equal(early.toISOString().slice(0, 10), '2026-12-31');
  assert.equal(localDate(early), '2027-01-01');
  assert.equal(localMonth(early), '2027-01');
});

test('days ahead are counted from the local date', () => {
  const early = new Date('2026-12-31T20:30:00Z');
  assert.equal(daysFromNow(0, early), '2027-01-01');
  assert.equal(daysFromNow(31, early), '2027-02-01');
});
