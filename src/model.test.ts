import { describe, expect, it } from 'vitest';
import rows from './data/sp500.json';
import { spreadLabels } from './charts';
import { probability } from './format';
import { annualReturn, contributed, lossProbability, monthlyReturns, outcomes, percentile, realCase, simulate, yearlyPeriods, type MonthRow } from './model';

const history = rows as MonthRow[];
const returns = monthlyReturns(history);
const lumpSum = { initial: 10_000, monthly: 0 };

describe('monthlyReturns', () => {
  it('adds a twelfth of the dividend and subtracts the fee', () => {
    const [r] = monthlyReturns([['2020-01', 100, 0], ['2020-02', 101, 12]]);
    expect(r).toBeCloseTo(0.02 - 0.0003 / 12, 10);
  });

  it('gives a plausible long-term return', () => {
    const annual = annualReturn(returns);
    expect(annual).toBeGreaterThan(0.095);
    expect(annual).toBeLessThan(0.115);
  });
});

describe('simulate', () => {
  it('compounds one-off and monthly payments', () => {
    const sim = simulate([0.01], { paths: 1, years: 1 });
    const plan = { initial: 1000, monthly: 100 };
    let expected = 1000;
    for (let month = 0; month < 12; month++) expected = (expected + 100) * 1.01;
    expect(outcomes(sim, plan, 1)[0]).toBeCloseTo(expected, 6);
    expect(contributed(plan, 1)).toBe(2200);
  });

  it('is reproducible', () => {
    const options = { paths: 50, years: 5 };
    expect(simulate(returns, options)).toEqual(simulate(returns, options));
  });

  it('always loses when every month falls and never when every month rises', () => {
    expect(lossProbability(simulate([-0.01], { paths: 10, years: 2 }), lumpSum, 2)).toBe(1);
    expect(lossProbability(simulate([0.01], { paths: 10, years: 2 }), lumpSum, 2)).toBe(0);
  });

  it.each([1, 3, 5, 10, 15])('stays close to the real periods of %i years', (years) => {
    const months = years * 12;
    let losses = 0;
    const periods = returns.length - months + 1;
    for (let start = 0; start < periods; start++) {
      const growth = returns.slice(start, start + months).reduce((total, r) => total * (1 + r), 1);
      if (growth < 1) losses++;
    }
    expect(Math.abs(lossProbability(simulate(returns), lumpSum, years) - losses / periods)).toBeLessThan(0.02);
  });
});

it('sorts every 12-month period from worst to best', () => {
  const periods = yearlyPeriods(history);
  expect(periods).toHaveLength(returns.length - 11);
  expect(periods[0]).toMatchObject({ start: '2008-03', end: '2009-03' });
  expect(periods[0].change).toBeLessThan(periods[periods.length - 1].change);
});

it('interpolates percentiles', () => {
  expect(percentile([0, 10, 20], 0.5)).toBe(10);
  expect(percentile([0, 10], 0.25)).toBe(2.5);
});

it('finds the drop and the lasting recovery of a real case', () => {
  const data: MonthRow[] = [['2020-01', 100, 0], ['2020-02', 50, 0], ['2020-03', 110, 0], ['2020-04', 90, 0], ['2020-05', 120, 0]];
  const result = realCase(data, 1000, '2020-01', '2020-05');
  expect(result.worstMonth).toBe('2020-02');
  expect(result.worstDrop).toBeCloseTo(-0.5, 3);
  expect(result.recoveredMonth).toBe('2020-05');
});

it('never shows a zero probability', () => {
  expect(probability(0)).toBe('<0,1 %');
  expect(probability(0.219)).toBe('22 %');
});

it('keeps labels apart and inside the chart', () => {
  expect(spreadLabels([100, 98, 99], 10, 100)).toEqual([100, 80, 90]);
});
