import assert from 'node:assert/strict';
import test from 'node:test';
import { pilot, platformEstimate, preview, quoteOneTable, sundayOrderWindow } from './first-data-pilot.mjs';

const [ueno, kuramae] = pilot.venues;
const typical = { seat: 'concept', menuIds: ['standard-drink'], capYen: 1000 };

test('charges the concept fee once per table, not once per person', () => {
  assert.deepEqual(
    [2, 4].map(adults => { const q = quoteOneTable(ueno, { ...typical, adults }); return [q.perAdultYen, q.result]; }),
    [[1200, 'over-budget'], [950, 'within-budget']],
  );
  assert.equal(quoteOneTable(ueno, { ...typical, adults: 1, seat: 'standard' }).perAdultYen, 700);
});

test('keeps food and drink cutoffs separate and unknown cutoffs unknown', () => {
  assert.equal(sundayOrderWindow(ueno, 'food', '18:00'), 'past-last-order');
  assert.equal(sundayOrderWindow(ueno, 'drink', '18:29'), 'within-order-window');
  assert.equal(sundayOrderWindow(ueno, 'drink', '18:30'), 'past-last-order');
  assert.equal(sundayOrderWindow(ueno, 'drink', '19:00'), 'closed');
  assert.equal(sundayOrderWindow(kuramae, 'food', '18:10'), 'unknown');
  assert.throws(() => sundayOrderWindow(ueno, 'food', '25:00'), RangeError);
});

test('uses known subtotal only if cover or minimum order is unknown', () => {
  assert.deepEqual(preview().kuramae, { subtotalYen: 1750, tableFeeYen: null, perAdultYen: null, result: 'unknown' });
  assert.throws(() => quoteOneTable(ueno, { ...typical, adults: 0 }), TypeError);
});

test('keeps the inbound and onward waits independent', () => {
  assert.deepEqual(pilot.railSamples.map(platformEstimate), [
    { waitMinutes: 4, typicalRideMinutes: 5, estimatedMinutes: 9 },
    { waitMinutes: 1, typicalRideMinutes: 5, estimatedMinutes: 6 },
  ]);
  assert.throws(() => platformEstimate({ ...pilot.railSamples[0], readyAtPlatform: '18:00' }), RangeError);
});
