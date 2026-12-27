const number = (options: Intl.NumberFormatOptions) =>
  new Intl.NumberFormat('es-ES', { useGrouping: 'always', ...options } as Intl.NumberFormatOptions);

const integer = number({ maximumFractionDigits: 0 });
const decimal = number({ maximumFractionDigits: 1 });
const threeDigits = number({ maximumSignificantDigits: 3 });

/** Rounded to three significant digits: more would suggest false precision. */
export const money = (value: number) => `${threeDigits.format(value)} $`;
export const exactMoney = (value: number) => `${integer.format(value)} $`;

export function compactMoney(value: number): string {
  if (value >= 1e6) return `${threeDigits.format(value / 1e6)} M$`;
  if (value >= 1e4) return `${threeDigits.format(value / 1e3)} mil $`;
  return exactMoney(value);
}

export const percent = (share: number, digits = 0) => `${number({ maximumFractionDigits: digits }).format(share * 100)} %`;

/** Never shows a flat 0 %: no simulated loss does not mean no risk. */
export function probability(share: number): string {
  if (share < 0.001) return '<0,1 %';
  return `${(share < 0.1 ? decimal : integer).format(share * 100)} %`;
}

export const yearsText = (years: number) => (years === 1 ? '1 año' : `${years} años`);

export function monthText(month: string): string {
  const [year, index] = month.split('-').map(Number);
  const name = new Date(Date.UTC(year, index - 1)).toLocaleDateString('es-ES', { month: 'long', timeZone: 'UTC' });
  return `${name} de ${year}`;
}
