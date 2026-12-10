/**
 * zakat-fitra-khums
 * Small, dependency-free helpers for Islamic dues: Zakat, Fitra (Zakat al-Fitr),
 * Fidya and Kaffara for missed fasts, and Khums.
 *
 * All amounts are plain numbers in your own currency. Nothing is rounded:
 * format the results the way your app needs. Missing or empty amounts count as 0;
 * negative amounts throw a RangeError.
 *
 * These follow common methods of the schools named below. Rulings differ between
 * scholars: always check with your own scholar or marja'.
 *
 * Live calculators that use the same methods: https://toolzario.com/
 * License: MIT
 */

/** Grams in one tola (the South Asian unit used for gold and silver). */
export const TOLA_GRAMS = 11.6638;

/** Zakat rate: 2.5% (one fortieth). */
export const ZAKAT_RATE = 0.025;

/** Khums rate: 20% (one fifth). */
export const KHUMS_RATE = 0.2;

/** Nisab (minimum wealth before zakat is due), by metal, in tola and in grams. */
export const NISAB = Object.freeze({
  gold: Object.freeze({ tola: 7.5, grams: 7.5 * TOLA_GRAMS }), // about 87.48 g
  silver: Object.freeze({ tola: 52.5, grams: 52.5 * TOLA_GRAMS }), // about 612.35 g
});

/**
 * Fitra: food per person in kg, by school.
 * - hanafi: half a sa' of wheat or flour (about 2 kg, rounded up for caution) or one sa' of barley, dates or raisins (about 4 kg).
 * - jafari: one sa' (about 3 kg) of a staple food.
 * - other (Shafi'i, Maliki, Hanbali): one sa' (about 2.5 kg) of the staple food of the country.
 */
export const FITRA_FOODS = Object.freeze({
  hanafi: Object.freeze({ 'wheat flour': 2, wheat: 2, barley: 4, dates: 4, raisins: 4 }),
  jafari: Object.freeze({ wheat: 3, rice: 3, dates: 3, raisins: 3, barley: 3 }),
  other: Object.freeze({ rice: 2.5, wheat: 2.5, dates: 2.5, barley: 2.5 }),
});

/**
 * Fidya / kaffara: food per poor person in kg, by school.
 * - hanafi: the same as one fitra.
 * - jafari: one mudd (about 750 g).
 */
export const FIDYA_FOODS = Object.freeze({
  hanafi: Object.freeze({ 'wheat flour': 2, wheat: 2, barley: 4, dates: 4, raisins: 4 }),
  jafari: Object.freeze({ wheat: 0.75, rice: 0.75, flour: 0.75, dates: 0.75 }),
});

/** Number of poor people fed for one kaffara. */
export const KAFFARA_PEOPLE = 60;

// ---------- helpers ----------

/**
 * A non-negative number. Missing or empty input is 0.
 * A negative number throws: for money, "-50000 of debt" and "no debt" give very
 * different answers, so a sign error must not pass silently.
 */
function amount(value, name) {
  if (value === undefined || value === null || value === '') return 0;
  const n = Number(value);
  if (!Number.isFinite(n)) throw new TypeError(`${name} must be a number`);
  if (n < 0) throw new RangeError(`${name} must not be negative (got ${n})`);
  return n;
}

/**
 * How far below the nisab still counts as reaching it: 0.0001 of a currency unit.
 * That absorbs floating-point error (61234.95 + 0.1 = 61235.049999999996) but is
 * ten times smaller than the smallest real currency unit (0.001, e.g. Kuwaiti fils),
 * so an amount that is genuinely short, even by 1 paisa or 1 fils, stays below.
 */
export const NISAB_TOLERANCE = 0.0001;

function reaches(a, b) {
  return a >= b - NISAB_TOLERANCE;
}

/** A price: a positive number, or null when not given. */
function price(value, name) {
  const n = amount(value, name);
  return n > 0 ? n : null;
}

function wholeCount(value, name, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  return Math.floor(amount(value, name));
}

function pickSchool(table, school, name) {
  if (!Object.prototype.hasOwnProperty.call(table, school)) {
    throw new RangeError(`${name} must be one of: ${Object.keys(table).join(', ')}`);
  }
  return table[school];
}

/** Food amount per person: an explicit kg value wins; otherwise the named (or first) food of the school. */
function foodAmount(foods, food, kg, kgName) {
  const names = Object.keys(foods);
  const chosen = food === undefined ? names[0] : String(food).toLowerCase();
  if (kg !== undefined && kg !== null && kg !== '') return { food: chosen, kg: amount(kg, kgName) };
  if (!Object.prototype.hasOwnProperty.call(foods, chosen)) {
    throw new RangeError(`food must be one of: ${names.join(', ')} (or give ${kgName} yourself)`);
  }
  return { food: chosen, kg: foods[chosen] };
}

// ---------- zakat ----------

/**
 * Zakat on money, gold, silver, investments and business stock, at 2.5%.
 *
 * Gold and silver are valued with the prices you give, per gram or per tola (`unit`).
 * The nisab is checked against the metal in `nisabBasis` (silver by default, the lower
 * and more cautious threshold; many people today use gold).
 *
 * @param {object} input
 * @param {number} [input.gold] Gold owned, in `unit`.
 * @param {number} [input.goldPrice] Price of gold per `unit`.
 * @param {number} [input.silver] Silver owned, in `unit`.
 * @param {number} [input.silverPrice] Price of silver per `unit`.
 * @param {number} [input.cash] Cash at home and in bank accounts.
 * @param {number} [input.investments] Shares, savings and investments.
 * @param {number} [input.stock] Business stock for sale.
 * @param {number} [input.receivables] Money others owe you that is likely to be repaid.
 * @param {number} [input.debts] Debts and bills due now.
 * @param {'gram'|'tola'} [input.unit='gram']
 * @param {'silver'|'gold'} [input.nisabBasis='silver']
 * @param {number} [input.nisabGrams] Your own nisab weight in grams for the `nisabBasis` metal,
 *   e.g. 85 (gold) or 595 (silver). Default: 87.48 g gold / 612.35 g silver (7.5 / 52.5 tola).
 * @param {number} [input.nisabValue] Your own nisab in money (e.g. the figure your mosque or scholar
 *   publishes). Overrides the metal-based nisab, so no metal price is needed for the check.
 * @returns {{ assets: number, debts: number, net: number, nisab: number|null, aboveNisab: boolean|null, zakat: number }}
 *   `nisab` and `aboveNisab` are null when the price of the nisab metal is missing; `zakat`
 *   is then 2.5% of the net wealth without the nisab check.
 */
export function zakat(input = {}) {
  const unit = input.unit ?? 'gram';
  if (unit !== 'gram' && unit !== 'tola') throw new RangeError("unit must be 'gram' or 'tola'");
  const basis = input.nisabBasis ?? 'silver';
  if (basis !== 'silver' && basis !== 'gold') throw new RangeError("nisabBasis must be 'silver' or 'gold'");

  const goldPrice = price(input.goldPrice, 'goldPrice');
  const silverPrice = price(input.silverPrice, 'silverPrice');
  const assets =
    amount(input.gold, 'gold') * (goldPrice ?? 0) +
    amount(input.silver, 'silver') * (silverPrice ?? 0) +
    amount(input.cash, 'cash') +
    amount(input.investments, 'investments') +
    amount(input.stock, 'stock') +
    amount(input.receivables, 'receivables');
  const debts = amount(input.debts, 'debts');
  const net = Math.max(0, assets - debts);

  let nisab;
  const fixed = price(input.nisabValue, 'nisabValue');
  if (fixed !== null) {
    nisab = fixed;
  } else {
    const basisPrice = basis === 'gold' ? goldPrice : silverPrice;
    if (basisPrice === null) return { assets, debts, net, nisab: null, aboveNisab: null, zakat: net * ZAKAT_RATE };
    const grams = price(input.nisabGrams, 'nisabGrams') ?? NISAB[basis].grams;
    const qty = unit === 'tola' ? grams / TOLA_GRAMS : grams;
    nisab = qty * basisPrice;
  }
  const aboveNisab = net > 0 && reaches(net, nisab);
  return { assets, debts, net, nisab, aboveNisab, zakat: aboveNisab ? net * ZAKAT_RATE : 0 };
}

// ---------- fitra ----------

/**
 * Fitra (Zakat al-Fitr) for a household.
 *
 * @param {object} input
 * @param {number} [input.people=1] Number of people to pay for.
 * @param {'hanafi'|'jafari'|'other'} [input.school='hanafi'] `other` = Shafi'i, Maliki and Hanbali.
 * @param {string} [input.food] A food from `FITRA_FOODS[school]`, e.g. 'wheat'. Defaults to the school's first food.
 * @param {number} [input.kgPerPerson] Your own amount per person, instead of the table.
 * @param {number} [input.pricePerKg] Price of that food per kg. Without it only kg are returned.
 * @returns {{ school: string, food: string, people: number, kgPerPerson: number, totalKg: number, perPerson: number|null, total: number|null }}
 */
export function fitra(input = {}) {
  const school = input.school ?? 'hanafi';
  const foods = pickSchool(FITRA_FOODS, school, 'school');
  const { food, kg } = foodAmount(foods, input.food, input.kgPerPerson, 'kgPerPerson');
  const people = wholeCount(input.people, 'people', 1);
  const p = price(input.pricePerKg, 'pricePerKg');
  return {
    school, food, people,
    kgPerPerson: kg,
    totalKg: kg * people,
    perPerson: p === null ? null : kg * p,
    total: p === null ? null : kg * p * people,
  };
}

// ---------- fidya and kaffara ----------

/**
 * Fidya: food for each fast that someone cannot keep and cannot make up
 * (for example the very elderly or the chronically ill).
 *
 * @param {object} input
 * @param {number} [input.fasts=30] Number of fasts.
 * @param {'hanafi'|'jafari'} [input.school='hanafi']
 * @param {string} [input.food] A food from `FIDYA_FOODS[school]`.
 * @param {number} [input.kgPerFast] Your own amount per fast, instead of the table.
 * @param {number} [input.pricePerKg]
 * @returns {{ school: string, food: string, fasts: number, kgPerFast: number, totalKg: number, perFast: number|null, total: number|null }}
 */
export function fidya(input = {}) {
  const school = input.school ?? 'hanafi';
  const foods = pickSchool(FIDYA_FOODS, school, 'school');
  const { food, kg } = foodAmount(foods, input.food, input.kgPerFast, 'kgPerFast');
  const fasts = wholeCount(input.fasts, 'fasts', 30);
  const p = price(input.pricePerKg, 'pricePerKg');
  return {
    school, food, fasts,
    kgPerFast: kg,
    totalKg: kg * fasts,
    perFast: p === null ? null : kg * p,
    total: p === null ? null : kg * p * fasts,
  };
}

/**
 * Kaffara by feeding 60 poor people, for a fast broken on purpose.
 *
 * Hanafi: fasting 60 days in a row comes first; feeding is only for someone who cannot,
 * and one kaffara usually covers all fasts broken in the same Ramadan.
 * Ja'fari: one kaffara for each day broken; fasting two months or feeding 60 people.
 * In both, the broken fast must also be made up.
 *
 * @param {object} input
 * @param {number} [input.kaffaras=1] Number of kaffaras.
 * @param {'hanafi'|'jafari'} [input.school='hanafi']
 * @param {string} [input.food] A food from `FIDYA_FOODS[school]`.
 * @param {number} [input.kgPerPerson] Your own amount for each poor person, instead of the table.
 * @param {number} [input.pricePerKg]
 * @returns {{ school: string, food: string, kaffaras: number, peopleFed: number, kgPerPerson: number, kgPerKaffara: number, totalKg: number, perKaffara: number|null, total: number|null }}
 */
export function kaffara(input = {}) {
  const school = input.school ?? 'hanafi';
  const foods = pickSchool(FIDYA_FOODS, school, 'school');
  const { food, kg } = foodAmount(foods, input.food, input.kgPerPerson, 'kgPerPerson');
  const kaffaras = wholeCount(input.kaffaras, 'kaffaras', 1);
  const p = price(input.pricePerKg, 'pricePerKg');
  const perKaffaraKg = KAFFARA_PEOPLE * kg;
  return {
    school, food, kaffaras,
    peopleFed: KAFFARA_PEOPLE * kaffaras,
    kgPerPerson: kg,
    kgPerKaffara: perKaffaraKg,
    totalKg: perKaffaraKg * kaffaras,
    perKaffara: p === null ? null : perKaffaraKg * p,
    total: p === null ? null : perKaffaraKg * p * kaffaras,
  };
}

// ---------- khums ----------

/**
 * Khums (Ja'fari): one fifth of the year's surplus, split equally into
 * Sahm-e-Imam and Sahm-e-Sadat.
 *
 * Two ways to find the surplus:
 * - method 'income':  income + otherGains − expenses + unusedPurchases
 * - method 'balance': cash + investments + unusedPurchases + receivables − alreadyTaxed − unpaidBills
 *
 * @param {object} input
 * @param {'income'|'balance'} [input.method='income']
 * @param {number} [input.income] Income this year (salary, business profit, rent received).
 * @param {number} [input.otherGains] Gifts and prizes beyond normal.
 * @param {number} [input.expenses] Yearly living expenses.
 * @param {number} [input.unusedPurchases] Value of things bought this year and still unused.
 * @param {number} [input.cash] Cash and bank balances on your khums date.
 * @param {number} [input.investments] Savings, investments and gold bought from income.
 * @param {number} [input.receivables] Money owed to you from this year's earnings.
 * @param {number} [input.alreadyTaxed] Money on which khums was already paid.
 * @param {number} [input.unpaidBills] Bills and debts for this year's expenses, still unpaid.
 * @returns {{ method: string, surplus: number, khums: number, sahmImam: number, sahmSadat: number, remaining: number }}
 *   `surplus` can be negative; khums is then 0.
 */
export function khums(input = {}) {
  const method = input.method ?? 'income';
  let surplus;
  if (method === 'income') {
    surplus = amount(input.income, 'income') + amount(input.otherGains, 'otherGains')
      - amount(input.expenses, 'expenses') + amount(input.unusedPurchases, 'unusedPurchases');
  } else if (method === 'balance') {
    surplus = amount(input.cash, 'cash') + amount(input.investments, 'investments')
      + amount(input.unusedPurchases, 'unusedPurchases') + amount(input.receivables, 'receivables')
      - amount(input.alreadyTaxed, 'alreadyTaxed') - amount(input.unpaidBills, 'unpaidBills');
  } else {
    throw new RangeError("method must be 'income' or 'balance'");
  }
  if (surplus <= 0) return { method, surplus, khums: 0, sahmImam: 0, sahmSadat: 0, remaining: 0 };
  const k = surplus * KHUMS_RATE;
  return { method, surplus, khums: k, sahmImam: k / 2, sahmSadat: k / 2, remaining: surplus - k };
}
