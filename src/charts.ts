import { compactMoney, probability } from './format';

export interface Line {
  name: string;
  className: string;
  values: number[];
  endLabel?: boolean;
}

interface LineChartOptions {
  lines: Line[];
  xLabels: { index: number; text: string }[];
  /** Tooltip heading for a point. */
  title: (index: number) => string;
  formatValue: (value: number) => string;
  ariaLabel: string;
}

function niceTicks(max: number, count = 4): number[] {
  const rough = max / count;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * magnitude).find((n) => n >= rough)!;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

/** Moves labels apart so that they never overlap. */
export function spreadLabels(positions: number[], gap: number, bottom: number): number[] {
  const order = positions.map((_, i) => i).sort((a, b) => positions[a] - positions[b]);
  const result = [...positions];
  order.forEach((item, i) => {
    if (i > 0) result[item] = Math.max(result[item], result[order[i - 1]] + gap);
  });
  let limit = bottom;
  for (const item of order.reverse()) {
    result[item] = Math.min(result[item], limit);
    limit = result[item] - gap;
  }
  return result;
}

export function drawLineChart(container: HTMLElement, options: LineChartOptions): void {
  const { lines, xLabels, title, formatValue, ariaLabel } = options;
  const width = container.clientWidth;
  if (width === 0) return;
  const height = width < 520 ? 300 : 380;
  const hasEndLabels = lines.some((line) => line.endLabel);
  const pad = { top: 14, right: hasEndLabels ? 70 : 16, bottom: 28, left: 64 };
  const last = lines[0].values.length - 1;
  const ticks = niceTicks(Math.max(1, ...lines.flatMap((line) => line.values)));
  const top = ticks[ticks.length - 1];
  const x = (i: number) => pad.left + (i / last) * (width - pad.left - pad.right);
  const y = (v: number) => height - pad.bottom - (v / top) * (height - pad.top - pad.bottom);

  const grid = ticks
    .map((t) => `<line class="grid" x1="${pad.left}" x2="${width - pad.right}" y1="${y(t)}" y2="${y(t)}"/>
      <text class="tick" x="${pad.left - 8}" y="${y(t) + 4}" text-anchor="end">${compactMoney(t)}</text>`)
    .join('');
  const xTicks = xLabels
    .map(({ index, text }) => `<text class="tick" x="${x(index)}" y="${height - 6}" text-anchor="middle">${text}</text>`)
    .join('');
  const paths = lines
    .map((line) => `<polyline class="line ${line.className}" points="${line.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}"/>`)
    .join('');

  const labelled = lines.filter((line) => line.endLabel);
  const labelY = spreadLabels(labelled.map((line) => y(line.values[last])), 15, height - pad.bottom);
  const endLabels = labelled
    .map((line, i) => `<text class="end-label" x="${x(last) + 8}" y="${labelY[i] + 4}">${compactMoney(line.values[last])}</text>`)
    .join('');

  container.innerHTML = `
    <svg width="${width}" height="${height}" role="img" aria-label="${ariaLabel}">
      ${grid}${xTicks}${paths}${endLabels}
      <line class="crosshair" y1="${pad.top}" y2="${height - pad.bottom}" visibility="hidden"/>
    </svg>
    <div class="tooltip" hidden></div>`;

  const svg = container.querySelector('svg')!;
  const crosshair = svg.querySelector('.crosshair')!;
  const tooltip = container.querySelector<HTMLElement>('.tooltip')!;

  const show = (event: PointerEvent) => {
    const pointer = event.clientX - svg.getBoundingClientRect().left;
    const ratio = (pointer - pad.left) / (width - pad.left - pad.right);
    const index = Math.round(Math.min(1, Math.max(0, ratio)) * last);
    crosshair.setAttribute('x1', String(x(index)));
    crosshair.setAttribute('x2', String(x(index)));
    crosshair.setAttribute('visibility', 'visible');
    tooltip.innerHTML = `<strong>${title(index)}</strong>${lines
      .map((line) => `<span><i class="key ${line.className}"></i>${line.name}<b>${formatValue(line.values[index])}</b></span>`)
      .join('')}`;
    tooltip.hidden = false;
    const room = width - tooltip.offsetWidth;
    const left = x(index) + 12 > room ? x(index) - tooltip.offsetWidth - 12 : x(index) + 12;
    tooltip.style.left = `${Math.max(0, Math.min(room, left))}px`;
  };
  const hide = () => {
    crosshair.setAttribute('visibility', 'hidden');
    tooltip.hidden = true;
  };
  svg.addEventListener('pointermove', show);
  svg.addEventListener('pointerdown', show);
  svg.addEventListener('pointerleave', hide);
}

export interface Bar {
  years: number;
  share: number;
}

export function drawLossBars(container: HTMLElement, bars: Bar[]): void {
  const max = Math.max(0.01, ...bars.map((bar) => bar.share));
  container.innerHTML = `<ol class="bars">${bars
    .map(({ years, share }) => `<li>
        <b>${probability(share)}</b>
        <span class="bar" style="height:${(share / max) * 180}px"></span>
        <span class="bar-label">${years}<span> ${years === 1 ? 'año' : 'años'}</span></span>
      </li>`)
    .join('')}</ol>`;
}
