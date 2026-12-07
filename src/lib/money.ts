/**
 * Exact-precision money arithmetic using Decimal.js.
 *
 * Banks and financial institutions never use floating-point for money.
 * JavaScript's IEEE-754 doubles silently lose precision:
 *   0.1 + 0.2 === 0.30000000000000004
 *   1000000 * 1.015 === 1015000.0000000002
 *
 * Every monetary calculation in this codebase must go through this module.
 * Store amounts as Postgres NUMERIC (already done) and parse them here.
 */

import Decimal from "decimal.js";

// Configure once globally: 20 significant digits, ROUND_HALF_EVEN (banker's rounding)
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_EVEN, toExpPos: 20, toExpNeg: -20 });

export type MoneyLike = string | number | Decimal;

/** Parse any money-like value into a Decimal. Throws on NaN/Infinity. */
export function toDecimal(val: MoneyLike): Decimal {
  const d = new Decimal(val);
  if (!d.isFinite()) throw new RangeError(`Invalid monetary value: ${val}`);
  return d;
}

export function add(a: MoneyLike, b: MoneyLike): Decimal {
  return toDecimal(a).plus(toDecimal(b));
}

export function sub(a: MoneyLike, b: MoneyLike): Decimal {
  return toDecimal(a).minus(toDecimal(b));
}

export function mul(a: MoneyLike, b: MoneyLike): Decimal {
  return toDecimal(a).times(toDecimal(b));
}

export function div(a: MoneyLike, b: MoneyLike): Decimal {
  const divisor = toDecimal(b);
  if (divisor.isZero()) throw new RangeError("Division by zero");
  return toDecimal(a).div(divisor);
}

/** Round to `dp` decimal places using ROUND_HALF_EVEN (banker's rounding). */
export function round(val: MoneyLike, dp = 6): Decimal {
  return toDecimal(val).toDecimalPlaces(dp, Decimal.ROUND_HALF_EVEN);
}

/** Convert to plain JS number for JSON serialisation / DB writes.
 *  Only call this at the boundary (inserting to DB, sending in response). */
export function toNumber(val: MoneyLike): number {
  return toDecimal(val).toNumber();
}

/** Format for display: fixed decimal places, no trailing noise. */
export function fmt(val: MoneyLike, dp = 6): string {
  return toDecimal(val).toFixed(dp);
}

/** Percentage: return `rate`% of `amount`, rounded to `dp` places. */
export function pct(amount: MoneyLike, ratePct: MoneyLike, dp = 6): Decimal {
  return round(mul(toDecimal(amount), toDecimal(ratePct)).div(100), dp);
}

/** Compute fee and net amount for a withdrawal.
 *  @returns { fee, net } both as Decimal */
export function calcWithdrawalNet(
  amount: MoneyLike,
  flatFee: MoneyLike,
): { fee: Decimal; net: Decimal } {
  const a = toDecimal(amount);
  const f = toDecimal(flatFee);
  const net = sub(a, f);
  if (net.lte(0)) throw new RangeError("Fee exceeds withdrawal amount");
  return { fee: f, net };
}

/** Compute staking daily earnings: principal × APR% / 365, rounded to 6dp. */
export function calcDailyEarnings(principal: MoneyLike, aprPct: MoneyLike): Decimal {
  return round(mul(toDecimal(principal), toDecimal(aprPct)).div(100).div(365), 6);
}
