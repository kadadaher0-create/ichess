// mini graphique SVG (evaluation d'une partie, historique Elo)

export interface ChartOptions {
  height?: number;
  min?: number;
  max?: number;
  color?: string;
  baseline?: boolean;
  fill?: boolean;
  markers?: boolean;
}

export function lineChart(values: number[], opts: ChartOptions = {}): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const W = 600;
  const H = opts.height ?? 170;
  const pad = 12;
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('role', 'img');

  const data = values.length ? values : [0];
  let min = opts.min ?? Math.min(...data);
  let max = opts.max ?? Math.max(...data);
  if (opts.baseline) {
    const bound = Math.max(300, Math.abs(min), Math.abs(max));
    min = -bound;
    max = bound;
  }
  if (min === max) {
    min -= 10;
    max += 10;
  }
  const y = (v: number) => pad + ((max - v) / (max - min)) * (H - pad * 2);
  const x = (i: number) =>
    data.length === 1 ? W / 2 : pad + (i * (W - pad * 2)) / (data.length - 1);

  // grille
  for (let i = 0; i <= 4; i++) {
    const gy = pad + (i * (H - pad * 2)) / 4;
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', String(pad));
    line.setAttribute('x2', String(W - pad));
    line.setAttribute('y1', String(gy));
    line.setAttribute('y2', String(gy));
    line.setAttribute('stroke', 'rgba(255,255,255,0.06)');
    line.setAttribute('stroke-width', '1');
    svg.append(line);
  }

  if (opts.baseline) {
    const zero = document.createElementNS(ns, 'line');
    zero.setAttribute('x1', String(pad));
    zero.setAttribute('x2', String(W - pad));
    zero.setAttribute('y1', String(y(0)));
    zero.setAttribute('y2', String(y(0)));
    zero.setAttribute('stroke', 'rgba(224,179,76,0.45)');
    zero.setAttribute('stroke-dasharray', '4 4');
    svg.append(zero);
  }

  const color = opts.color ?? '#e0b34c';
  const points = data.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  if (opts.fill !== false) {
    const area = document.createElementNS(ns, 'polygon');
    area.setAttribute('points', `${pad},${H - pad} ${points} ${W - pad},${H - pad}`);
    area.setAttribute('fill', color);
    area.setAttribute('opacity', '0.12');
    svg.append(area);
  }
  const poly = document.createElementNS(ns, 'polyline');
  poly.setAttribute('points', points);
  poly.setAttribute('fill', 'none');
  poly.setAttribute('stroke', color);
  poly.setAttribute('stroke-width', '2.2');
  poly.setAttribute('stroke-linejoin', 'round');
  poly.setAttribute('stroke-linecap', 'round');
  svg.append(poly);

  if (opts.markers !== false && data.length <= 60) {
    data.forEach((v, i) => {
      const c = document.createElementNS(ns, 'circle');
      c.setAttribute('cx', String(x(i)));
      c.setAttribute('cy', String(y(v)));
      c.setAttribute('r', data.length > 30 ? '1.6' : '2.4');
      c.setAttribute('fill', color);
      svg.append(c);
    });
  }
  return svg;
}
