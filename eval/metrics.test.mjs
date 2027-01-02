import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  compareField,
  percentile,
  precisionAt,
  recallAt,
  sameText,
} from './metrics.mjs';

const row = (lostReportId, foundItemId, value) => ({ lostReportId, foundItemId, value });
const pairs = [
  { lostReportId: 'L-1', foundItemId: 'F-1' },
  { lostReportId: 'L-2', foundItemId: 'F-2' },
];

test('counts a true pair only when it is in the first k suggestions', () => {
  const rows = [
    row('L-1', 'F-7', 0.9),
    row('L-1', 'F-8', 0.8),
    row('L-1', 'F-9', 0.7),
    row('L-1', 'F-1', 0.6),
    row('L-2', 'F-2', 0.6),
  ];
  assert.equal(recallAt(rows, pairs, 3).value, 0.5);
  assert.equal(recallAt(rows, pairs, 4).value, 1);
});

test('does not count a true pair below the threshold, or one that is not a candidate', () => {
  assert.equal(recallAt([row('L-1', 'F-1', 0.4)], pairs, 3, 0.5).value, 0);
  assert.equal(recallAt([row('L-1', 'F-1', 0.5)], pairs, 3, 0.5).value, 0.5);
});

test('measures precision only over what passes the threshold', () => {
  const rows = [row('L-1', 'F-1', 0.8), row('L-1', 'F-9', 0.7), row('L-3', 'F-9', 0.2)];
  assert.equal(precisionAt(rows, pairs, 0.7).value, 0.5);
  assert.equal(precisionAt(rows, pairs, 0.9).value, null);
});

test('compares fields without accents, case or leading articles', () => {
  assert.ok(sameText('Óculos graduados', 'os meus óculos graduados'));
  assert.ok(sameText('B201', 'na B201'));
  assert.ok(!sameText('B20', 'B201'));
  assert.ok(!sameText('casaco', 'mochila'));
});

test('tells a missing field from an invented one', () => {
  assert.equal(compareField('B201', 'B201'), 'correct');
  assert.equal(compareField(undefined, 'B201'), 'missing');
  assert.equal(compareField('F206', 'B201'), 'wrong');
  assert.equal(compareField('F206', undefined), 'invented');
  assert.equal(compareField(undefined, ''), 'empty');
});

test('takes the nearest-rank percentile', () => {
  assert.equal(percentile([5, 1, 3, 2, 4], 95), 5);
  assert.equal(percentile([5, 1, 3, 2, 4], 50), 3);
  assert.equal(percentile([], 95), null);
});
