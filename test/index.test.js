import test from 'node:test';
import assert from 'node:assert/strict';
import { zakat, fitra, fidya, kaffara, khums, NISAB, TOLA_GRAMS, NISAB_TOLERANCE } from '../src/index.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≈ ${b}`);

test('nisab in grams', () => {
  close(NISAB.gold.grams, 87.4785);
  close(NISAB.silver.grams, 612.3495);
  close(TOLA_GRAMS * 7.5, NISAB.gold.grams);
});

test('zakat: 2.5% of net wealth above the silver nisab (tola)', () => {
  const r = zakat({ unit: 'tola', gold: 10, goldPrice: 250000, silverPrice: 3000, cash: 100000, debts: 50000 });
  assert.equal(r.assets, 2600000);
  assert.equal(r.net, 2550000);
  assert.equal(r.nisab, 52.5 * 3000);
  assert.equal(r.aboveNisab, true);
  assert.equal(r.zakat, 63750);
});

test('zakat: below the gold nisab is 0', () => {
  const r = zakat({ nisabBasis: 'gold', goldPrice: 100, cash: 5000 });
  close(r.nisab, NISAB.gold.grams * 100);
  assert.equal(r.aboveNisab, false);
  assert.equal(r.zakat, 0);
});

test('zakat: debts larger than assets give 0, and missing price skips the nisab check', () => {
  assert.equal(zakat({ cash: 100, debts: 500, silverPrice: 1 }).net, 0);
  const r = zakat({ cash: 1000 });
  assert.equal(r.nisab, null);
  assert.equal(r.aboveNisab, null);
  assert.equal(r.zakat, 25);
});

test('zakat: bad input', () => {
  assert.throws(() => zakat({ unit: 'kg' }), RangeError);
  assert.throws(() => zakat({ cash: 'abc' }), TypeError);
  assert.throws(() => zakat({ debts: -50000 }), RangeError);
  assert.throws(() => khums({ expenses: -1 }), RangeError);
  assert.throws(() => fitra({ pricePerKg: -5 }), RangeError);
  assert.equal(zakat({ cash: '' }).assets, 0);
});

test('fitra by school', () => {
  const h = fitra({ people: 5, pricePerKg: 120 });
  assert.deepEqual(h, { school: 'hanafi', food: 'wheat flour', people: 5, kgPerPerson: 2, totalKg: 10, perPerson: 240, total: 1200 });
  const j = fitra({ school: 'jafari', food: 'Rice', people: 3, pricePerKg: 300 });
  assert.equal(j.kgPerPerson, 3);
  assert.equal(j.total, 2700);
  const o = fitra({ school: 'other', people: 2 });
  assert.equal(o.totalKg, 5);
  assert.equal(o.total, null);
  assert.equal(fitra({ school: 'hanafi', food: 'dates' }).kgPerPerson, 4);
  assert.equal(fitra({ kgPerPerson: 2.25, pricePerKg: 100 }).perPerson, 225);
  assert.throws(() => fitra({ school: 'maliki' }), RangeError);
  assert.throws(() => fitra({ food: 'pizza' }), RangeError);
});

test('fidya', () => {
  const j = fidya({ school: 'jafari', fasts: 30, pricePerKg: 200 });
  close(j.totalKg, 22.5);
  close(j.total, 4500);
  assert.equal(fidya({}).fasts, 30);
  assert.equal(fidya({ fasts: 10 }).totalKg, 20);
});

test('kaffara feeds 60 people', () => {
  const j = kaffara({ school: 'jafari', kaffaras: 2, pricePerKg: 100 });
  assert.equal(j.peopleFed, 120);
  close(j.kgPerKaffara, 45);
  close(j.total, 9000);
  const h = kaffara({});
  assert.equal(h.totalKg, 120);
  assert.equal(h.total, null);
});

test('khums: income method', () => {
  const r = khums({ income: 1200000, otherGains: 50000, expenses: 900000, unusedPurchases: 20000 });
  assert.equal(r.surplus, 370000);
  assert.equal(r.khums, 74000);
  assert.equal(r.sahmImam, 37000);
  assert.equal(r.sahmSadat, 37000);
  assert.equal(r.remaining, 296000);
});

test('khums: balance method and no surplus', () => {
  const r = khums({ method: 'balance', cash: 500000, investments: 200000, receivables: 10000, alreadyTaxed: 300000, unpaidBills: 10000 });
  assert.equal(r.surplus, 400000);
  assert.equal(r.khums, 80000);
  const none = khums({ income: 100, expenses: 500 });
  assert.equal(none.surplus, -400);
  assert.equal(none.khums, 0);
  assert.throws(() => khums({ method: 'monthly' }), RangeError);
});

test('zakat: own nisab weight and nisab value', () => {
  const g = zakat({ nisabBasis: 'gold', nisabGrams: 85, goldPrice: 100, cash: 8500 });
  assert.equal(g.nisab, 8500);
  assert.equal(g.aboveNisab, true);
  const t = zakat({ unit: 'tola', nisabBasis: 'silver', nisabGrams: 595, silverPrice: TOLA_GRAMS * 10, cash: 1 });
  close(t.nisab, 5950);
  const v = zakat({ nisabValue: 150000, cash: 149999 });
  assert.equal(v.nisab, 150000);
  assert.equal(v.aboveNisab, false);
  assert.equal(v.zakat, 0);
});

test('zakat: the nisab tolerance is 0.0001 of a currency unit', () => {
  assert.equal(NISAB_TOLERANCE, 0.0001);
  // Short by 1 fils (3-decimal currencies) or 1 paisa: still below.
  assert.equal(zakat({ cash: 61234.999, nisabValue: 61235 }).aboveNisab, false);
  assert.equal(zakat({ cash: 61234.99, nisabValue: 61235 }).aboveNisab, false);
  assert.equal(zakat({ cash: 61235, nisabValue: 61235 }).aboveNisab, true);
});

test('zakat: exactly at the nisab counts as reaching it', () => {
  // 61234.95 + 0.1 is 61235.049999999996 in floating point.
  const sum = zakat({ cash: 61234.95, investments: 0.1, nisabValue: 61235.05 });
  assert.equal(sum.aboveNisab, true);
  close(sum.zakat, 61235.05 * 0.025);
  for (const price of [0.1, 7.3, 250, 333.33, 1234.567]) {
    const r = zakat({ silver: NISAB.silver.grams, silverPrice: price });
    assert.equal(r.aboveNisab, true, `silver price ${price}`);
    // (47.5 * 11.6638) / 11.6638 is 47.49999999999999 in floating point: must still count as reaching it.
    const t = zakat({ unit: 'tola', gold: 47.5, goldPrice: price, nisabBasis: 'gold', nisabGrams: 47.5 * TOLA_GRAMS });
    assert.equal(t.aboveNisab, true, `gold tola price ${price}`);
  }
});
