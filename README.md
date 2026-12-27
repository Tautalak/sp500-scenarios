# sp500-scenarios

Interactive page that shows beginners how the risk of investing in the S&P 500 (through VOO) changes with time. The interface is in Spanish.

- Five scenarios: percentiles 95, 70, 50, 30 and 5 of the simulated results.
- Probability of ending with less money than was put in, after 1 to 30 years.
- A real case: a single payment made in August 2000.

## Method

10,000 paths, each made of random blocks of 24 consecutive real months since March 1957, when the index reached 500 companies. The seed is fixed, so everybody sees the same figures. Returns are in nominal US dollars, with dividends reinvested and the 0.03% VOO fee, before taxes and broker costs.

Limits:

- The history holds only two full, non-overlapping 30-year periods, so long horizons are rough estimates.
- Prices are monthly averages, which smooths the sharpest falls.
- US history is one of the best among stock markets and does not guarantee the future.

Data: [datasets/s-and-p-500](https://github.com/datasets/s-and-p-500), from Robert Shiller. Months without a published dividend are left out.

## Development

```sh
npm install
npm run dev
npm test
npm run build
npm run update-data   # refresh src/data/sp500.json
```
