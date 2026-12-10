export declare const TOLA_GRAMS: number;
export declare const ZAKAT_RATE: number;
export declare const KHUMS_RATE: number;
export declare const KAFFARA_PEOPLE: number;
/** Amounts this far below the nisab (0.0001 of a currency unit) still count as reaching it. */
export declare const NISAB_TOLERANCE: number;
export declare const NISAB: Readonly<{ gold: Readonly<{ tola: number; grams: number }>; silver: Readonly<{ tola: number; grams: number }> }>;
export declare const FITRA_FOODS: Readonly<Record<'hanafi' | 'jafari' | 'other', Readonly<Record<string, number>>>>;
export declare const FIDYA_FOODS: Readonly<Record<'hanafi' | 'jafari', Readonly<Record<string, number>>>>;

export interface ZakatInput {
  gold?: number; goldPrice?: number; silver?: number; silverPrice?: number;
  cash?: number; investments?: number; stock?: number; receivables?: number; debts?: number;
  unit?: 'gram' | 'tola'; nisabBasis?: 'silver' | 'gold';
  /** Own nisab weight in grams for the nisabBasis metal, e.g. 85 or 595. */
  nisabGrams?: number;
  /** Own nisab in money; overrides the metal-based nisab. */
  nisabValue?: number;
}
export interface ZakatResult { assets: number; debts: number; net: number; nisab: number | null; aboveNisab: boolean | null; zakat: number }
export declare function zakat(input?: ZakatInput): ZakatResult;

export interface FitraInput { people?: number; school?: 'hanafi' | 'jafari' | 'other'; food?: string; kgPerPerson?: number; pricePerKg?: number }
export interface FitraResult { school: string; food: string; people: number; kgPerPerson: number; totalKg: number; perPerson: number | null; total: number | null }
export declare function fitra(input?: FitraInput): FitraResult;

export interface FidyaInput { fasts?: number; school?: 'hanafi' | 'jafari'; food?: string; kgPerFast?: number; pricePerKg?: number }
export interface FidyaResult { school: string; food: string; fasts: number; kgPerFast: number; totalKg: number; perFast: number | null; total: number | null }
export declare function fidya(input?: FidyaInput): FidyaResult;

export interface KaffaraInput { kaffaras?: number; school?: 'hanafi' | 'jafari'; food?: string; kgPerPerson?: number; pricePerKg?: number }
export interface KaffaraResult { school: string; food: string; kaffaras: number; peopleFed: number; kgPerPerson: number; kgPerKaffara: number; totalKg: number; perKaffara: number | null; total: number | null }
export declare function kaffara(input?: KaffaraInput): KaffaraResult;

export interface KhumsInput {
  method?: 'income' | 'balance';
  income?: number; otherGains?: number; expenses?: number; unusedPurchases?: number;
  cash?: number; investments?: number; receivables?: number; alreadyTaxed?: number; unpaidBills?: number;
}
export interface KhumsResult { method: string; surplus: number; khums: number; sahmImam: number; sahmSadat: number; remaining: number }
export declare function khums(input?: KhumsInput): KhumsResult;
