// Downloads the Shiller S&P 500 series and stores the months the app needs.
import { writeFile } from 'node:fs/promises';

const SOURCE = 'https://raw.githubusercontent.com/datasets/s-and-p-500/main/data/data.csv';
const START = '1957-03'; // the index has had 500 companies since March 1957

const response = await fetch(SOURCE);
if (!response.ok) throw new Error(`Download failed: ${response.status}`);

const months = (await response.text())
  .trim()
  .split('\n')
  .slice(1)
  .map((line) => line.split(','))
  .map(([date, price, dividend]) => [date.slice(0, 7), Number(price), Number(dividend)])
  // The latest months have no dividend yet, so their total return is unknown.
  .filter(([month, price, dividend]) => month >= START && price > 0 && dividend > 0);

months.forEach(([month], i) => {
  if (i === 0) return;
  const [y, m] = months[i - 1][0].split('-').map(Number);
  const expected = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
  if (month !== expected) throw new Error(`Gap in data: expected ${expected}, got ${month}`);
});

const rows = months.map(([m, p, d]) => `  ["${m}", ${+p.toFixed(2)}, ${+d.toFixed(4)}]`);
await writeFile(new URL('../src/data/sp500.json', import.meta.url), `[\n${rows.join(',\n')}\n]\n`);
console.log(`${months.length} months, ${months[0][0]} to ${months.at(-1)[0]}`);
