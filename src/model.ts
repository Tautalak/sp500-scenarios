/** [month "YYYY-MM", index price, annualised dividend] */
export type MonthRow = [string, number, number];

export const ANNUAL_FEE = 0.0003; // VOO expense ratio
export const MAX_YEARS = 30;
const PATHS = 10_000;
const BLOCK_MONTHS = 24;
const SEED = 500;

/** Monthly total returns: price change plus reinvested dividends, minus the fund fee. */
export function monthlyReturns(rows: MonthRow[]): number[] {
  return rows.slice(1).map(([, price, dividend], i) => {
    return (price + dividend / 12) / rows[i][1] - 1 - ANNUAL_FEE / 12;
  });
}

/** Average yearly return, compounded. */
export function annualReturn(returns: number[]): number {
  return returns.reduce((total, r) => total * (1 + r), 1) ** (12 / returns.length) - 1;
}

export interface Period {
  start: string;
  end: string;
  change: number;
}

/** Every period of 12 consecutive months, sorted from worst to best. */
export function yearlyPeriods(rows: MonthRow[]): Period[] {
  const returns = monthlyReturns(rows);
  return Array.from({ length: returns.length - 11 }, (_, i) => ({
    start: rows[i][0],
    end: rows[i + 12][0],
    change: returns.slice(i, i + 12).reduce((total, r) => total * (1 + r), 1) - 1,
  })).sort((a, b) => a.change - b.change);
}

/** Small seeded generator (mulberry32), so every visitor sees the same figures. */
export function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Value at each year end, per path, of $1 invested once (`lump`) and of $1 added
 * every month (`monthly`). Any plan is a weighted sum of both, so the simulation
 * runs only once however much the user moves the controls.
 */
export interface Simulation {
  lump: Float64Array[];
  monthly: Float64Array[];
}

export function simulate(
  returns: number[],
  { paths = PATHS, years = MAX_YEARS, blockMonths = BLOCK_MONTHS, seed = SEED } = {},
): Simulation {
  const random = createRandom(seed);
  const yearly = () => Array.from({ length: years + 1 }, () => new Float64Array(paths));
  const lump = yearly();
  const monthly = yearly();

  for (let path = 0; path < paths; path++) {
    let lumpValue = 1;
    let monthlyValue = 0;
    let source = 0;
    lump[0][path] = 1;
    for (let month = 0; month < years * 12; month++) {
      // Blocks of consecutive months keep crashes and recoveries together.
      if (month % blockMonths === 0) source = Math.floor(random() * returns.length);
      const growth = 1 + returns[(source + (month % blockMonths)) % returns.length];
      lumpValue *= growth;
      monthlyValue = (monthlyValue + 1) * growth;
      if ((month + 1) % 12 === 0) {
        lump[(month + 1) / 12][path] = lumpValue;
        monthly[(month + 1) / 12][path] = monthlyValue;
      }
    }
  }
  return { lump, monthly };
}

export interface Plan {
  initial: number;
  monthly: number;
}

export const contributed = (plan: Plan, year: number) => plan.initial + plan.monthly * 12 * year;

/** Final values of every path after `year` years, sorted from worst to best. */
export function outcomes(sim: Simulation, plan: Plan, year: number): Float64Array {
  return sim.lump[year]
    .map((value, path) => value * plan.initial + sim.monthly[year][path] * plan.monthly)
    .sort();
}

/** `q` between 0 and 1, on values sorted in ascending order. */
export function percentile(sorted: ArrayLike<number>, q: number): number {
  const position = q * (sorted.length - 1);
  const low = Math.floor(position);
  const high = Math.ceil(position);
  return sorted[low] + (sorted[high] - sorted[low]) * (position - low);
}

/** Share of paths that end with less money than was put in. */
export function lossProbability(sim: Simulation, plan: Plan, year: number): number {
  const paid = contributed(plan, year);
  const values = outcomes(sim, plan, year);
  return values.filter((value) => value < paid).length / values.length;
}

export interface RealCase {
  months: string[];
  values: number[];
  worstDrop: number;
  worstMonth: string;
  /** First month from which the investor never lost money again. */
  recoveredMonth: string | null;
}

/** What actually happened to a single payment made in `start`. */
export function realCase(rows: MonthRow[], amount: number, start: string, end: string): RealCase {
  const from = rows.findIndex(([month]) => month === start);
  const to = rows.findIndex(([month]) => month === end);
  if (from < 0 || to <= from) throw new Error(`Invalid range ${start} to ${end}`);

  const returns = monthlyReturns(rows).slice(from, to);
  const values = [amount];
  for (const r of returns) values.push(values[values.length - 1] * (1 + r));
  const months = rows.slice(from, to + 1).map(([month]) => month);

  const worst = values.indexOf(Math.min(...values));
  const lastBelow = values.findLastIndex((value) => value < amount);
  return {
    months,
    values,
    worstDrop: values[worst] / amount - 1,
    worstMonth: months[worst],
    recoveredMonth: months[lastBelow + 1] ?? null,
  };
}
