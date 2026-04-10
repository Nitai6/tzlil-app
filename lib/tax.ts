/**
 * Israeli Tax Calculations — 2026 Rates
 * Supports both עוסק פטור and עוסק מורשה
 */

// ── Income Tax Brackets (monthly, 2026) ──────────────────────────────────────
const INCOME_TAX_BRACKETS = [
  { limit: 7_010,  rate: 0.10 },
  { limit: 10_060, rate: 0.14 },
  { limit: 16_150, rate: 0.20 },
  { limit: 22_440, rate: 0.31 },
  { limit: 46_690, rate: 0.35 },
  { limit: Infinity, rate: 0.47 },
] as const;

const SURTAX_THRESHOLD = 60_000; // monthly — 3% above this
const SURTAX_RATE = 0.03;
const CREDIT_POINT_VALUE = 243; // ₪ per credit point per month (2026)

// ── Bituah Leumi Brackets (monthly, 2026) ────────────────────────────────────
const BL_BRACKET_1_LIMIT = 8_261;   // 7.7% up to here
const BL_BRACKET_2_LIMIT = 51_910;  // 18% up to here (exempt above)
const BL_RATE_REDUCED = 0.077;
const BL_RATE_STANDARD = 0.18;

// ── VAT ──────────────────────────────────────────────────────────────────────
const VAT_RATE = 0.18; // 18% (2026)

export interface TaxResult {
  incomeTax: number;
  incomeTaxGross: number;
  taxCredit: number;
  surtax: number;
  taxableIncome: number;
  bituahLeumi: number;
  blTier1: number;
  blTier2: number;
  vatOwed: number;
  totalTaxProvision: number;
  currentBracket: string;
  currentBracketRate: number;
  blDeduction: number; // 52% of BL is a recognized business expense
}

export interface MonthlyTaxInput {
  monthlyNetProfit: number;      // ILS
  ytdNetProfit: number;          // ILS — for bracket tracking
  creditPoints?: number;         // default 2.25 (men) or 2.75 (women)
  isOsekMurshe?: boolean;
  localSalesPct?: number;        // for VAT: % of sales to Israeli customers
  monthlyRevenue?: number;       // ILS — needed for VAT
  monthlyExpenses?: number;      // ILS — needed for VAT input credit
}

/**
 * Calculate Bituah Leumi for a given monthly net profit
 */
export function calcBituahLeumi(monthlyProfit: number): {
  total: number; tier1: number; tier2: number;
} {
  const profit = Math.max(0, monthlyProfit);
  let tier1 = 0, tier2 = 0;

  if (profit <= BL_BRACKET_1_LIMIT) {
    tier1 = profit * BL_RATE_REDUCED;
  } else if (profit <= BL_BRACKET_2_LIMIT) {
    tier1 = BL_BRACKET_1_LIMIT * BL_RATE_REDUCED;
    tier2 = (profit - BL_BRACKET_1_LIMIT) * BL_RATE_STANDARD;
  } else {
    tier1 = BL_BRACKET_1_LIMIT * BL_RATE_REDUCED;
    tier2 = (BL_BRACKET_2_LIMIT - BL_BRACKET_1_LIMIT) * BL_RATE_STANDARD;
    // above BL_BRACKET_2_LIMIT is exempt
  }

  return { total: tier1 + tier2, tier1, tier2 };
}

/**
 * Get the marginal income tax bracket label for a monthly income
 */
export function getBracketLabel(monthlyProfit: number): { label: string; rate: number } {
  for (const bracket of INCOME_TAX_BRACKETS) {
    if (monthlyProfit <= bracket.limit) {
      return {
        label: `${(bracket.rate * 100).toFixed(0)}%`,
        rate: bracket.rate,
      };
    }
  }
  return { label: '47%', rate: 0.47 };
}

/**
 * Calculate income tax for a given monthly taxable income
 */
export function calcIncomeTax(
  monthlyProfit: number,
  blDeduction: number,
  creditPoints: number = 2.25
): { netTax: number; grossTax: number; credit: number; surtax: number; taxableIncome: number } {
  const taxableIncome = Math.max(0, monthlyProfit - blDeduction);
  let grossTax = 0;
  let prev = 0;

  for (const bracket of INCOME_TAX_BRACKETS) {
    if (taxableIncome <= prev) break;
    const inBracket = Math.min(taxableIncome, bracket.limit) - prev;
    if (inBracket > 0) grossTax += inBracket * bracket.rate;
    prev = bracket.limit;
  }

  const surtax = taxableIncome > SURTAX_THRESHOLD
    ? (taxableIncome - SURTAX_THRESHOLD) * SURTAX_RATE
    : 0;

  const credit = creditPoints * CREDIT_POINT_VALUE;
  const netTax = Math.max(0, grossTax + surtax - credit);

  return { netTax, grossTax, credit, surtax, taxableIncome };
}

/**
 * Full monthly tax calculation
 */
export function calculateMonthlyTax(input: MonthlyTaxInput): TaxResult {
  const {
    monthlyNetProfit,
    creditPoints = 2.25,
    isOsekMurshe = false,
    localSalesPct = 0,
    monthlyRevenue = 0,
    monthlyExpenses = 0,
  } = input;

  // Bituah Leumi
  const bl = calcBituahLeumi(monthlyNetProfit);
  const blDeduction = bl.total * 0.52; // 52% is a recognized expense

  // Income Tax
  const it = calcIncomeTax(monthlyNetProfit, blDeduction, creditPoints);

  // VAT (only for עוסק מורשה)
  let vatOwed = 0;
  if (isOsekMurshe && localSalesPct > 0) {
    const localRevenue = monthlyRevenue * localSalesPct;
    const outputVAT = localRevenue * VAT_RATE;
    const inputVAT = monthlyExpenses * localSalesPct * VAT_RATE;
    vatOwed = Math.max(0, outputVAT - inputVAT);
  }

  const bracket = getBracketLabel(monthlyNetProfit);

  return {
    incomeTax: it.netTax,
    incomeTaxGross: it.grossTax,
    taxCredit: it.credit,
    surtax: it.surtax,
    taxableIncome: it.taxableIncome,
    bituahLeumi: bl.total,
    blTier1: bl.tier1,
    blTier2: bl.tier2,
    blDeduction,
    vatOwed,
    totalTaxProvision: vatOwed + bl.total + it.netTax,
    currentBracket: bracket.label,
    currentBracketRate: bracket.rate,
  };
}

/**
 * Calculate how much to deposit this month (total owed minus already set aside)
 */
export function calcDepositAmounts(
  ytdNetProfit: number,
  totalMHSetAside: number,
  totalBLSetAside: number,
  creditPoints: number = 2.25
): { mhToDeposit: number; blToDeposit: number; totalToDeposit: number } {
  // Calculate total tax owed on YTD income
  let ytdTax = 0;
  let prev = 0;
  const monthsElapsed = new Date().getMonth() + 1;
  const avgMonthly = ytdNetProfit / Math.max(1, monthsElapsed);

  // Estimate annual obligation based on YTD average
  const bl = calcBituahLeumi(avgMonthly);
  const blDeduction = bl.total * 0.52;
  const it = calcIncomeTax(avgMonthly, blDeduction, creditPoints);

  // Total owed for months elapsed
  const totalMHOwed = it.netTax * monthsElapsed;
  const totalBLOwed = bl.total * monthsElapsed;

  const mhToDeposit = Math.max(0, totalMHOwed - totalMHSetAside);
  const blToDeposit = Math.max(0, totalBLOwed - totalBLSetAside);

  return {
    mhToDeposit,
    blToDeposit,
    totalToDeposit: mhToDeposit + blToDeposit,
  };
}

/**
 * Format ILS amount for display
 */
export function formatILS(amount: number): string {
  return `₪${Math.round(amount).toLocaleString('he-IL')}`;
}
