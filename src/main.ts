import '@fontsource-variable/instrument-sans';
import './style.css';
import rows from './data/sp500.json';
import { drawLineChart, drawLossBars } from './charts';
import { compactMoney, exactMoney, money, monthText, percent, probability, yearsText } from './format';
import { annualReturn, contributed, lossProbability, monthlyReturns, outcomes, percentile, realCase, simulate, yearlyPeriods, type MonthRow } from './model';

const SCENARIOS = [
  { name: 'Muy favorable', tag: 'top 5 % de suerte', q: 0.95, className: 's-best', detail: 'Solo 5 de cada 100 simulaciones acabaron mejor que esto.' },
  { name: 'Favorable', tag: 'top 30 % de suerte', q: 0.7, className: 's-good', detail: '30 de cada 100 simulaciones acabaron mejor que esto.' },
  { name: 'Normal', tag: '50 % de suerte', q: 0.5, className: 's-normal', detail: 'La mitad de las simulaciones acabó mejor y la otra mitad, peor.' },
  { name: 'Poco favorable', tag: 'bottom 30 % de suerte', q: 0.3, className: 's-poor', detail: '30 de cada 100 simulaciones acabaron peor que esto.' },
  { name: 'Muy poco favorable', tag: 'bottom 5 % de suerte', q: 0.05, className: 's-worst', detail: 'No es el peor caso posible: 5 de cada 100 simulaciones acabaron peor que esto.' },
];
const LOSS_YEARS = [1, 3, 5, 10, 15, 20, 30];
const REAL_CASE = { amount: 10_000, start: '2000-08', end: '2015-08' };

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const inputs = { initial: $<HTMLInputElement>('initial'), monthly: $<HTMLInputElement>('monthly'), years: $<HTMLInputElement>('years') };

const history = rows as MonthRow[];
const returns = monthlyReturns(history);
const simulation = simulate(returns);
let selected = 2;

function readAmount(input: HTMLInputElement): number {
  return Math.min(Number(input.max), Math.max(0, Number(input.value) || 0));
}

function render(): void {
  const plan = { initial: readAmount(inputs.initial), monthly: readAmount(inputs.monthly) };
  const years = Number(inputs.years.value);
  $('years-label').textContent = yearsText(years);
  $('scenarios-title').textContent = `Cuánto tendrías en total después de ${yearsText(years)}`;

  const byYear = Array.from({ length: years + 1 }, (_, year) => {
    const sorted = outcomes(simulation, plan, year);
    return SCENARIOS.map(({ q }) => percentile(sorted, q));
  });
  const paid = byYear.map((_, year) => contributed(plan, year));

  renderScenarios(byYear, paid, years);
  renderLoss(plan, years);
}

function renderScenarios(byYear: number[][], paid: number[], years: number): void {
  const step = years <= 6 ? 1 : years <= 15 ? 3 : 10;
  const xLabels = byYear.flatMap((_, i) => (i % step === 0 ? [{ index: i, text: i === 0 ? 'Hoy' : i + step > years ? yearsText(i) : String(i) }] : []));

  drawLineChart($('scenario-chart'), {
    lines: [
      ...SCENARIOS.map(({ name, className }, s) => ({
        name,
        className: `${className}${s === selected ? ' selected' : ''}`,
        values: byYear.map((values) => values[s]),
        endLabel: true,
      })),
      { name: 'Lo que pones', className: 's-paid', values: paid },
    ],
    xLabels,
    title: (i) => (i === 0 ? 'Hoy' : `A los ${yearsText(i)}`),
    formatValue: money,
    ariaLabel: `Evolución de los cinco escenarios durante ${yearsText(years)}. Los datos están en la tabla.`,
  });

  const final = byYear[years];
  $('scenario-list').innerHTML = `${SCENARIOS.map(
    ({ name, tag, className }, s) => `<button type="button" data-scenario="${s}" aria-pressed="${s === selected}">
      <i class="key ${className}"></i><span>${name} <small>${tag}</small></span><b>${money(final[s])}</b></button>`,
  ).join('')}<p class="paid"><i class="key s-paid"></i><span>Lo que pones</span><b>${exactMoney(paid[years])}</b></p>`;
  $('scenario-detail').textContent = SCENARIOS[selected].detail;

  $('scenario-table').innerHTML = `<table>
    <thead><tr><th>Año</th><th>Lo que pones</th>${SCENARIOS.map(({ name }) => `<th>${name}</th>`).join('')}</tr></thead>
    <tbody>${byYear.map((values, year) => `<tr><th>${year}</th><td>${exactMoney(paid[year])}</td>${values.map((v) => `<td>${money(v)}</td>`).join('')}</tr>`).join('')}</tbody>
  </table>`;
}

function renderLoss(plan: { initial: number; monthly: number }, years: number): void {
  const hasMoney = plan.initial + plan.monthly > 0;
  $('loss-chart').hidden = !hasMoney;
  $('loss-summary').textContent = hasMoney
    ? `Si esperas ${yearsText(years)}, la probabilidad es ${probability(lossProbability(simulation, plan, years)).replace(/^<?/, (sign) => (sign ? 'de menos del ' : 'del '))}. Cuanto antes necesites el dinero, más riesgo corres.`
    : 'Escribe una cantidad para ver el resultado.';
  if (hasMoney) drawLossBars($('loss-chart'), LOSS_YEARS.map((y) => ({ years: y, share: lossProbability(simulation, plan, y) })));
}

function renderRealCase(): void {
  const { amount, start, end } = REAL_CASE;
  const result = realCase(history, amount, start, end);
  const drop = Math.round(-result.worstDrop * 100);
  const recovery = result.recoveredMonth ? `No dejó atrás las pérdidas definitivamente hasta ${monthText(result.recoveredMonth)}.` : 'No llegó a recuperarse.';
  $('real-summary').textContent =
    `En ${monthText(result.worstMonth)} perdía un ${drop} % y le quedaban ${money(amount * (1 + result.worstDrop))}. ${recovery} ` +
    `A los 15 años tenía ${money(result.values[result.values.length - 1])}. Quien vendió en plena caída se quedó con la pérdida.`;
  drawLineChart($('real-chart'), {
    lines: [
      { name: 'Valor', className: 's-normal selected', values: result.values },
      { name: 'Lo que puso', className: 's-paid', values: result.values.map(() => amount) },
    ],
    xLabels: result.months.flatMap((month, index) => (month.endsWith('-01') && Number(month.slice(0, 4)) % 3 === 0 ? [{ index, text: month.slice(0, 4) }] : [])),
    title: (i) => monthText(result.months[i]),
    formatValue: money,
    ariaLabel: `Valor mes a mes de ${compactMoney(amount)} invertidos en ${monthText(start)}.`,
  });
}

const inHundred = (years: number) => Math.round(lossProbability(simulation, { initial: 1, monthly: 0 }, years) * 100);
$('headline').textContent = `A 1 año, el S&P 500 pierde ${inHundred(1)} de cada 100 veces. A\u00a015\u00a0años, alrededor de\u00a0${inHundred(15)}.`;
$('average-return').textContent = `${percent(annualReturn(returns), 1)} al año`;
const periods = yearlyPeriods(history);
const worst = periods[0];
const best = periods[periods.length - 1];
$('average-warning').textContent =
  `Es una media, no lo que ganas cada año. En sus peores 12 meses (de ${monthText(worst.start)} a ${monthText(worst.end)}) ` +
  `perdió un ${percent(-worst.change)}, y en los mejores (de ${monthText(best.start)} a ${monthText(best.end)}) ganó un ${percent(best.change)}.`;
$('method').textContent =
  `Son 10.000 simulaciones que mezclan bloques de 24 meses reales, de ${monthText(history[0][0])} a ${monthText(history[history.length - 1][0])}. ` +
  'El índice tiene 500 empresas desde 1957, así que la crisis de 1929 queda fuera.';

$('controls').addEventListener('input', render);
$('controls').addEventListener('submit', (event) => event.preventDefault());
$('scenario-list').addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLElement>('[data-scenario]');
  if (!button) return;
  selected = Number(button.dataset.scenario);
  render();
  document.querySelector<HTMLElement>(`[data-scenario="${selected}"]`)?.focus();
});
$('real-toggle').addEventListener('click', () => {
  const panel = $('real-case');
  panel.hidden = !panel.hidden;
  $('real-toggle').setAttribute('aria-expanded', String(!panel.hidden));
  $('real-toggle').textContent = panel.hidden ? 'Ver qué le pasó' : 'Ocultar';
  if (!panel.hidden) renderRealCase();
});

let width = 0;
new ResizeObserver(([entry]) => {
  if (entry.contentRect.width === width) return;
  width = entry.contentRect.width;
  render();
  if (!$('real-case').hidden) renderRealCase();
}).observe($('scenario-chart'));
