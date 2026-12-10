# zakat-fitra-khums

Small, dependency-free JavaScript functions for Islamic dues:

- **Zakat** on cash, gold, silver, investments and business stock, with the gold or silver nisab
- **Fitra** (Zakat al-Fitr / fitrana) for a household, by school
- **Fidya** for fasts that can't be kept
- **Kaffara** for a fast broken on purpose (feeding 60 poor people)
- **Khums** (Ja'fari), with the Sahm-e-Imam and Sahm-e-Sadat split

It supports the **Hanafi** and **Ja'fari** schools, plus **Shafi'i, Maliki and Hanbali** for fitra. It works in Node.js 18+ and in the browser, with no build step, and has TypeScript types.

**Try it live:** these functions use the same methods as the free calculators on Toolzario:
[Zakat calculator](https://toolzario.com/zakat-calculator/) ·
[Fitra calculator](https://toolzario.com/fitra-calculator/) ·
[Fidya & Kaffara calculator](https://toolzario.com/fidya-kaffara-calculator/) ·
[Khums calculator](https://toolzario.com/khums-calculator/) ·
[read the story on DEV](https://dev.to/toolzario/building-a-zakat-fitra-and-khums-calculator-library-in-plain-javascript-3p9k/)

> Rulings differ between scholars. This library gives the common method of each school, not a fatwa. For your own case, check with your scholar or marja'.

## Install

```bash
npm install zakat-fitra-khums
```

Or use it in the browser straight from GitHub, without npm:

```html
<script type="module">
  import { zakat } from 'https://cdn.jsdelivr.net/gh/toolzario/zakat-fitra-khums@main/src/index.js';
  console.log(zakat({ cash: 500000, silverPrice: 250 }));
</script>
```

You can also copy `src/index.js` into your project. It is one file.

## Zakat

```js
import { zakat } from 'zakat-fitra-khums';

const r = zakat({
  unit: 'tola',          // 'gram' (default) or 'tola'
  gold: 10, goldPrice: 250000,
  silver: 0, silverPrice: 3000,
  cash: 100000,
  investments: 0, stock: 0, receivables: 0,
  debts: 50000,
  nisabBasis: 'silver',  // 'silver' (default, lower threshold) or 'gold'
});
// { assets: 2600000, debts: 50000, net: 2550000, nisab: 157500, aboveNisab: true, zakat: 63750 }
```

- Default nisab: gold 7.5 tola (about 87.48 g), silver 52.5 tola (about 612.35 g), with 1 tola = 11.6638 g. They are exported as `NISAB` and `TOLA_GRAMS`.
- Many people use **85 g gold / 595 g silver** instead, and some scholars give other weights. Pass `nisabValue` to use a nisab in money (for example the figure your mosque or scholar's office publishes), or `nisabGrams` to use your own weight for the `nisabBasis` metal.
- **Prefer `nisabValue` when you have one.** A published nisab already includes the scholar's weight and that day's metal price. The grams path is only as current as the price you pass in.

```js
zakat({ nisabValue: 150000, cash: 400000 }); // no metal price needed
zakat({ nisabBasis: 'gold', nisabGrams: 85, goldPrice: 21000, cash: 2000000 });
```

- Wealth exactly at the nisab counts as reaching it. To absorb floating-point error (`61234.95 + 0.1` is `61235.049999999996` in JavaScript), an amount up to **0.0001 of a currency unit** below the nisab still counts (`NISAB_TOLERANCE`). That is ten times smaller than the smallest real currency unit (0.001, such as Kuwaiti fils), so an amount short by even 1 paisa or 1 fils stays below the nisab.

- Zakat is 2.5% of the net wealth if it reaches the nisab and has been held for one lunar year. The library can't check the year for you.
- If the price of the nisab metal is missing, `nisab` and `aboveNisab` are `null`, and `zakat` is 2.5% of the net wealth without the check.

## Fitra

```js
import { fitra, FITRA_FOODS } from 'zakat-fitra-khums';

fitra({ school: 'hanafi', people: 5, pricePerKg: 120 });
// { school: 'hanafi', food: 'wheat flour', people: 5, kgPerPerson: 2, totalKg: 10, perPerson: 240, total: 1200 }

fitra({ school: 'jafari', food: 'rice', people: 3, pricePerKg: 300 });
// 3 kg each → total 2700
```

| School | Amount per person |
|---|---|
| `hanafi` | wheat or flour about 2 kg (half a sa', rounded up); barley, dates or raisins about 4 kg (one sa') |
| `jafari` | about 3 kg (one sa') of a staple food |
| `other` (Shafi'i, Maliki, Hanbali) | about 2.5 kg (one sa') of the staple food |

Pass `kgPerPerson` to use your own amount. Without `pricePerKg`, only the kg are returned (`total: null`).

## Fidya and Kaffara

```js
import { fidya, kaffara } from 'zakat-fitra-khums';

fidya({ school: 'jafari', fasts: 30, pricePerKg: 200 });
// 0.75 kg (one mudd) per fast → totalKg 22.5, total 4500

kaffara({ school: 'jafari', kaffaras: 2, pricePerKg: 100 });
// 60 people × 0.75 kg each, twice → peopleFed 120, total 9000
```

- Hanafi fidya and kaffara use the amount of one fitra for each poor person. For kaffara, fasting 60 days in a row comes first; feeding is for someone who can't. One kaffara usually covers all fasts broken in the same Ramadan.
- Ja'fari uses one mudd (about 750 g) per poor person, and one kaffara for each day broken.
- In both, the broken or missed fast must still be made up where possible.

## Khums

```js
import { khums } from 'zakat-fitra-khums';

khums({ method: 'income', income: 1200000, otherGains: 50000, expenses: 900000, unusedPurchases: 20000 });
// { method: 'income', surplus: 370000, khums: 74000, sahmImam: 37000, sahmSadat: 37000, remaining: 296000 }

khums({ method: 'balance', cash: 500000, investments: 200000, receivables: 10000, alreadyTaxed: 300000, unpaidBills: 10000 });
// surplus 400000 → khums 80000
```

- `income`: income + otherGains − expenses + unusedPurchases
- `balance`: cash + investments + unusedPurchases + receivables − alreadyTaxed − unpaidBills
- Khums is 20% of a positive surplus, split equally into Sahm-e-Imam and Sahm-e-Sadat. If there is no surplus, khums is 0.

## Notes

- Every amount is a plain number in your own currency. Nothing is rounded, so format the results yourself (for example with `Intl.NumberFormat`).
- Missing or empty amounts (`undefined`, `null`, `''`) count as 0. A **negative amount throws a `RangeError`**: for money, a sign error must not quietly turn "I owe 50,000" into "no debts". Text that isn't a number throws a `TypeError`, and an unknown school, food or method throws a `RangeError`.
- The library takes no dates. Zakat is due after one lunar year; for khums, use the figures for your own khums year (from your khums date), which the library can't work out for you.
- Run the tests with `npm test` (uses Node's built-in test runner).

## Changelog

- **2.0.1**: the nisab tolerance is now a stated absolute value, 0.0001 of a currency unit (`NISAB_TOLERANCE`), instead of a relative margin. README explains when to use `nisabValue`. Thanks again to the review on DEV.
- **2.0.0**: negative amounts now throw a `RangeError` instead of counting as 0 (breaking). New `nisabGrams` and `nisabValue` options for zakat. Wealth exactly at the nisab is no longer reported as below it because of floating-point error. Thanks to the feedback on DEV.
- **1.0.0**: first release.

## Guides

To read how these dues work, see the Toolzario guides:
[Zakat on gold per tola](https://toolzario.com/blog/zakat-on-gold-how-to-calculate/) ·
[How much is fitra](https://toolzario.com/blog/how-much-is-fitra/) ·
[Fidya and kaffara explained](https://toolzario.com/blog/fidya-and-kaffara-explained/) ·
[How to calculate khums](https://toolzario.com/blog/how-to-calculate-khums/)

## License

MIT © NaveedCodes, [toolzario.com](https://toolzario.com)
