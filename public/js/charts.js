/* Small chart kit built on d3 (scales, axes, shapes). Every chart re-draws when its container resizes
   and shows a hover tooltip. Marks follow one spec: thin bars with a rounded data end, 2px lines,
   surface-coloured rings on dots and 2px gaps between touching fills. */
import { COLORS, fmt, esc } from './util.js';

const d3 = window.d3;

/* ---------- tooltip ---------- */
const tipEl = () => document.getElementById('tooltip');
export function tipHTML(title, rows = [], note) {
  return `${title ? `<b>${esc(title)}</b>` : ''}${rows.map((r) => `<div class="tt-row"><span>${r.color ? `<i style="background:${r.color}"></i>` : ''}${esc(r.label)}</span><strong>${esc(r.value)}</strong></div>`).join('')}${note ? `<div class="tt-note">${esc(note)}</div>` : ''}`;
}
export const tip = {
  show(html, evt) { const t = tipEl(); t.innerHTML = html; t.classList.add('on'); this.move(evt); },
  move(evt) {
    const t = tipEl(); const pad = 14;
    const w = t.offsetWidth, hgt = t.offsetHeight;
    let x = evt.clientX + pad, y = evt.clientY + pad;
    if (x + w > window.innerWidth - 8) x = evt.clientX - w - pad;
    if (y + hgt > window.innerHeight - 8) y = evt.clientY - hgt - pad;
    t.style.left = `${Math.max(8, x)}px`; t.style.top = `${Math.max(8, y)}px`;
  },
  hide() { tipEl().classList.remove('on'); }
};

/* ---------- plumbing ---------- */
function mount(el, draw) {
  let lastW = 0;
  const render = () => {
    const w = Math.floor(el.clientWidth);
    if (!w) return;
    lastW = w;
    el.innerHTML = '';
    draw(w);
  };
  render();
  if (el.__ro) el.__ro.disconnect();
  const ro = new ResizeObserver(() => {
    if (!el.isConnected) { ro.disconnect(); return; }
    if (Math.abs(el.clientWidth - lastW) > 1) render();
  });
  ro.observe(el);
  el.__ro = ro;
}
const svgIn = (el, w, h, label) => d3.select(el).append('svg').attr('width', w).attr('height', h).attr('viewBox', `0 0 ${w} ${h}`).attr('role', 'img').attr('aria-label', label || 'Chart');
const truncate = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

function styleAxis(sel) {
  sel.selectAll('.domain').remove();
  sel.selectAll('line').remove();
  sel.selectAll('text').attr('fill', '#44586b');
}

/** Bar path with a rounded data end (r px) and a square baseline. dir: 'up' | 'down' | 'right' | 'left' */
function barPath(x, y, w, hgt, r, dir) {
  r = Math.max(0, Math.min(r, w / 2, hgt / 2));
  if (hgt <= 0 || w <= 0) return '';
  if (dir === 'up') return `M${x},${y + hgt}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + hgt}Z`;
  if (dir === 'down') return `M${x},${y}V${y + hgt - r}Q${x},${y + hgt} ${x + r},${y + hgt}H${x + w - r}Q${x + w},${y + hgt} ${x + w},${y + hgt - r}V${y}Z`;
  if (dir === 'left') return `M${x + w},${y}H${x + r}Q${x},${y} ${x},${y + r}V${y + hgt - r}Q${x},${y + hgt} ${x + r},${y + hgt}H${x + w}Z`;
  return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + hgt - r}Q${x + w},${y + hgt} ${x + w - r},${y + hgt}H${x}Z`;
}

/* ---------- line / area ---------- */
export function lineChart(el, o) {
  const { series, x, height = 280, yFormat = fmt.compact, valueFormat = fmt.int, area = false, ticks = 5, xTickEvery = 1, titleFor = (i) => x[i], noteFor, ariaLabel, yMin = 0, endDots = true, marginLeft = 48, yFloorAtZero = true } = o;
  mount(el, (W) => {
    const m = { t: 12, r: 16, b: 30, l: marginLeft };
    const iw = W - m.l - m.r, ih = height - m.t - m.b;
    const svg = svgIn(el, W, height, ariaLabel);
    const g = svg.append('g').attr('transform', `translate(${m.l},${m.t})`);
    const all = series.flatMap((s) => s.values.filter((v) => v !== null && v !== undefined));
    const lo = yMin === null ? d3.min(all) : Math.min(yMin, d3.min(all));
    const hi = d3.max(all);
    const y = d3.scaleLinear([yFloorAtZero && lo > 0 ? 0 : lo, hi * (hi > 0 ? 1.06 : 0.94)], [ih, 0]).nice(ticks);
    const xs = d3.scalePoint(d3.range(x.length), [0, iw]).padding(x.length > 14 ? 0.15 : 0.4);
    g.append('g').selectAll('line').data(y.ticks(ticks)).join('line').attr('class', 'grid-line').attr('x1', 0).attr('x2', iw).attr('y1', (d) => y(d)).attr('y2', (d) => y(d));
    g.append('g').selectAll('text').data(y.ticks(ticks)).join('text').attr('x', -8).attr('y', (d) => y(d) + 4).attr('text-anchor', 'end').text((d) => yFormat(d));
    g.append('g').selectAll('text').data(d3.range(x.length).filter((i) => i % xTickEvery === 0)).join('text').attr('x', (i) => xs(i)).attr('y', ih + 20).attr('text-anchor', 'middle').text((i) => x[i]);
    const line = d3.line().defined((d) => d[1] !== null && d[1] !== undefined).x((d) => xs(d[0])).y((d) => y(d[1])).curve(d3.curveMonotoneX);
    const areaGen = d3.area().defined((d) => d[1] !== null && d[1] !== undefined).x((d) => xs(d[0])).y0(y(Math.max(y.domain()[0], 0))).y1((d) => y(d[1])).curve(d3.curveMonotoneX);
    series.forEach((s) => {
      const pts = s.values.map((v, i) => [i, v]);
      if (area) g.append('path').attr('d', areaGen(pts)).attr('fill', s.color).attr('opacity', 0.1);
      g.append('path').attr('d', line(pts)).attr('fill', 'none').attr('stroke', s.color).attr('stroke-width', 2).attr('stroke-linecap', 'round').attr('stroke-linejoin', 'round').attr('stroke-dasharray', s.dashed ? '5 4' : null);
      if (endDots) {
        let last = pts.length - 1;
        while (last >= 0 && (pts[last][1] === null || pts[last][1] === undefined)) last--;
        if (last >= 0) g.append('circle').attr('cx', xs(last)).attr('cy', y(pts[last][1])).attr('r', 4.5).attr('fill', s.color).attr('stroke', '#fff').attr('stroke-width', 2);
      }
    });
    const xhair = g.append('line').attr('class', 'xhair').attr('y1', 0).attr('y2', ih).style('display', 'none');
    const dots = series.map((s) => g.append('circle').attr('r', 5).attr('fill', s.color).attr('stroke', '#fff').attr('stroke-width', 2).style('display', 'none').style('pointer-events', 'none'));
    const positions = d3.range(x.length).map((i) => xs(i));
    const hit = g.append('rect').attr('class', 'hit').attr('width', iw).attr('height', ih).style('touch-action', 'pan-y');
    const idxAt = (px) => d3.leastIndex(positions, (a, b) => Math.abs(a - px) - Math.abs(b - px));
    hit.on('pointermove', (evt) => {
      const [px] = d3.pointer(evt, g.node());
      const i = idxAt(px);
      xhair.style('display', null).attr('x1', positions[i]).attr('x2', positions[i]);
      const rows = [];
      series.forEach((s, k) => {
        const v = s.values[i];
        if (v === null || v === undefined) { dots[k].style('display', 'none'); return; }
        dots[k].style('display', null).attr('cx', positions[i]).attr('cy', y(v));
        rows.push({ color: s.color, label: s.label, value: (s.format || valueFormat)(v) });
      });
      tip.show(tipHTML(titleFor(i), rows, noteFor ? noteFor(i) : undefined), evt);
    }).on('pointerleave', () => { xhair.style('display', 'none'); dots.forEach((d) => d.style('display', 'none')); tip.hide(); });
  });
}

/* ---------- bars ---------- */
export function barChart(el, o) {
  const { data, horizontal = false, valueFormat = fmt.int, axisFormat = fmt.compact, maxBar = 26, showValues = true, tipFor, ariaLabel, ticks = 4, labelChars = 24, onClick, height: hFixed } = o;
  mount(el, (W) => {
    const hasNeg = data.some((d) => d.value < 0);
    const color = (d) => d.color || o.color || COLORS.teal;
    const defaultTip = (d) => tipHTML(d.label, [{ color: color(d), label: o.valueLabel || 'Value', value: valueFormat(d.value) }], d.note);
    const bind = (sel) => sel
      .on('pointermove', (evt, d) => tip.show((tipFor || defaultTip)(d), evt))
      .on('pointerleave', () => tip.hide())
      .on('click', (evt, d) => onClick && onClick(d))
      .style('cursor', onClick ? 'pointer' : null);
    if (horizontal) {
      const slot = 36;
      const height = hFixed || data.length * slot + 32;
      const maxLabel = d3.max(data, (d) => Math.min(d.label.length, labelChars)) || 6;
      const m = { t: 4, r: showValues ? 64 : 12, b: 26, l: Math.min(200, maxLabel * 6.6 + 14) };
      const iw = W - m.l - m.r, ih = height - m.t - m.b;
      const svg = svgIn(el, W, height, ariaLabel);
      const g = svg.append('g').attr('transform', `translate(${m.l},${m.t})`);
      const x = d3.scaleLinear([Math.min(0, d3.min(data, (d) => d.value)), d3.max(data, (d) => d.value) || 1], [0, iw]).nice(ticks);
      const yb = d3.scaleBand(data.map((d) => d.label), [0, ih]).padding(0.28);
      g.append('g').selectAll('line').data(x.ticks(ticks)).join('line').attr('class', 'grid-line').attr('x1', (d) => x(d)).attr('x2', (d) => x(d)).attr('y1', 0).attr('y2', ih);
      g.append('g').selectAll('text').data(x.ticks(ticks)).join('text').attr('x', (d) => x(d)).attr('y', ih + 18).attr('text-anchor', 'middle').text((d) => axisFormat(d));
      g.append('g').selectAll('text').data(data).join('text').attr('x', -10).attr('y', (d) => yb(d.label) + yb.bandwidth() / 2 + 4).attr('text-anchor', 'end').text((d) => truncate(d.label, labelChars)).append('title').text((d) => d.label);
      const bw = Math.min(maxBar, yb.bandwidth());
      const bars = g.append('g').selectAll('path').data(data).join('path').attr('class', 'bar').attr('fill', color)
        .attr('d', (d) => {
          const x0 = x(0), x1 = x(d.value);
          return barPath(Math.min(x0, x1), yb(d.label) + (yb.bandwidth() - bw) / 2, Math.abs(x1 - x0), bw, 4, d.value >= 0 ? 'right' : 'left');
        });
      bind(bars);
      if (showValues) g.append('g').selectAll('text').data(data).join('text').attr('x', (d) => Math.max(x(0), x(d.value)) + 8).attr('y', (d) => yb(d.label) + yb.bandwidth() / 2 + 4).attr('font-weight', 600).attr('fill', COLORS.ink).style('fill', COLORS.ink).text((d) => valueFormat(d.value));
      return;
    }
    const height = hFixed || 260;
    const m = { t: showValues ? 22 : 10, r: 10, b: 30, l: 46 };
    const iw = W - m.l - m.r, ih = height - m.t - m.b;
    const svg = svgIn(el, W, height, ariaLabel);
    const g = svg.append('g').attr('transform', `translate(${m.l},${m.t})`);
    const lo = Math.min(0, d3.min(data, (d) => d.value)), hi = Math.max(0, d3.max(data, (d) => d.value));
    const y = d3.scaleLinear([lo, hi || 1], [ih, 0]).nice(ticks);
    const xb = d3.scaleBand(data.map((d) => d.label), [0, iw]).padding(0.3);
    g.append('g').selectAll('line').data(y.ticks(ticks)).join('line').attr('class', 'grid-line').attr('x1', 0).attr('x2', iw).attr('y1', (d) => y(d)).attr('y2', (d) => y(d));
    g.append('g').selectAll('text').data(y.ticks(ticks)).join('text').attr('x', -8).attr('y', (d) => y(d) + 4).attr('text-anchor', 'end').text((d) => axisFormat(d));
    g.append('g').selectAll('text').data(data).join('text').attr('x', (d) => xb(d.label) + xb.bandwidth() / 2).attr('y', ih + 20).attr('text-anchor', 'middle').text((d) => truncate(d.label, 10));
    if (hasNeg) g.append('line').attr('class', 'domain-base').attr('x1', 0).attr('x2', iw).attr('y1', y(0)).attr('y2', y(0));
    const bw = Math.min(maxBar, xb.bandwidth());
    const bars = g.append('g').selectAll('path').data(data).join('path').attr('class', 'bar').attr('fill', color)
      .attr('d', (d) => {
        const yt = Math.min(y(0), y(d.value)), hh = Math.abs(y(d.value) - y(0));
        return barPath(xb(d.label) + (xb.bandwidth() - bw) / 2, yt, bw, Math.max(hh, d.value === 0 ? 0 : 2), 4, d.value >= 0 ? 'up' : 'down');
      });
    bind(bars);
    if (showValues && data.length <= 14) {
      g.append('g').selectAll('text').data(data).join('text').attr('x', (d) => xb(d.label) + xb.bandwidth() / 2).attr('y', (d) => (d.value >= 0 ? y(d.value) - 6 : y(d.value) + 14)).attr('text-anchor', 'middle').attr('font-weight', 600).style('fill', COLORS.ink).text((d) => valueFormat(d.value));
    }
  });
}

export function groupedBars(el, o) {
  const { categories, series, height = 260, valueFormat = fmt.int, axisFormat = fmt.compact, ticks = 4, ariaLabel, maxBar = 16, titleFor = (c) => c } = o;
  mount(el, (W) => {
    const m = { t: 10, r: 10, b: 30, l: 46 };
    const iw = W - m.l - m.r, ih = height - m.t - m.b;
    const svg = svgIn(el, W, height, ariaLabel);
    const g = svg.append('g').attr('transform', `translate(${m.l},${m.t})`);
    const vals = series.flatMap((s) => s.values.filter((v) => v !== null));
    const y = d3.scaleLinear([Math.min(0, d3.min(vals)), Math.max(0, d3.max(vals)) || 1], [ih, 0]).nice(ticks);
    const x0 = d3.scaleBand(categories, [0, iw]).padding(0.2);
    const x1 = d3.scaleBand(series.map((s) => s.label), [0, x0.bandwidth()]).padding(0.12);
    g.append('g').selectAll('line').data(y.ticks(ticks)).join('line').attr('class', 'grid-line').attr('x1', 0).attr('x2', iw).attr('y1', (d) => y(d)).attr('y2', (d) => y(d));
    g.append('g').selectAll('text').data(y.ticks(ticks)).join('text').attr('x', -8).attr('y', (d) => y(d) + 4).attr('text-anchor', 'end').text((d) => axisFormat(d));
    g.append('g').selectAll('text').data(categories).join('text').attr('x', (c) => x0(c) + x0.bandwidth() / 2).attr('y', ih + 20).attr('text-anchor', 'middle').text((c) => c);
    g.append('line').attr('class', 'domain-base').attr('x1', 0).attr('x2', iw).attr('y1', y(0)).attr('y2', y(0));
    categories.forEach((c, ci) => {
      const grp = g.append('g').attr('transform', `translate(${x0(c)},0)`);
      series.forEach((s) => {
        const v = s.values[ci];
        if (v === null || v === undefined) return;
        const bw = Math.min(maxBar, x1.bandwidth());
        grp.append('path').attr('class', 'bar').attr('fill', s.color)
          .attr('d', barPath(x1(s.label) + (x1.bandwidth() - bw) / 2, Math.min(y(0), y(v)), bw, Math.max(Math.abs(y(v) - y(0)), 2), 4, v >= 0 ? 'up' : 'down'));
      });
      g.append('rect').attr('class', 'hit').attr('x', x0(c)).attr('width', x0.bandwidth()).attr('y', 0).attr('height', ih)
        .on('pointermove', (evt) => tip.show(tipHTML(titleFor(c, ci), series.map((s) => ({ color: s.color, label: s.label, value: s.values[ci] === null ? '–' : valueFormat(s.values[ci]) }))), evt))
        .on('pointerleave', () => tip.hide());
    });
  });
}

/* ---------- donut ---------- */
export function donut(el, o) {
  const { data, size = 200, center, valueFormat = fmt.int, ariaLabel } = o;
  mount(el, (W) => {
    const s = Math.min(size, W);
    const svg = svgIn(el, W, s, ariaLabel).style('display', 'block');
    const g = svg.append('g').attr('transform', `translate(${W / 2},${s / 2})`);
    const r = s / 2 - 4;
    const pie = d3.pie().sort(null).value((d) => d.value).padAngle(0.025)(data);
    const arc = d3.arc().innerRadius(r * 0.64).outerRadius(r).cornerRadius(3);
    const total = d3.sum(data, (d) => d.value);
    g.selectAll('path').data(pie).join('path').attr('d', arc).attr('fill', (d) => d.data.color)
      .on('pointermove', (evt, d) => tip.show(tipHTML(d.data.label, [{ color: d.data.color, label: valueFormat(d.data.value), value: fmt.pct((d.data.value / total) * 100, 1) }]), evt))
      .on('pointerleave', () => tip.hide());
    if (center) {
      g.append('text').attr('text-anchor', 'middle').attr('y', -2).attr('font-family', 'Poppins, Inter, sans-serif').attr('font-weight', 600).attr('font-size', 22).style('fill', COLORS.ink).text(center.value);
      g.append('text').attr('text-anchor', 'middle').attr('y', 18).attr('font-size', 12).text(center.label);
    }
  });
}

/* ---------- heatmap ---------- */
export function heatmap(el, o) {
  const { rows, cols, matrix, valueFormat = fmt.int, normalize = 'global', ariaLabel } = o;
  mount(el, (W) => {
    const cellH = 28;
    const m = { t: 8, r: 6, b: 38, l: Math.min(190, d3.max(rows, (r) => Math.min(r.length, 24)) * 6.6 + 12) };
    const iw = W - m.l - m.r, height = rows.length * cellH + m.t + m.b;
    const svg = svgIn(el, W, height, ariaLabel);
    const g = svg.append('g').attr('transform', `translate(${m.l},${m.t})`);
    const x = d3.scaleBand(cols.map((c, i) => i), [0, iw]).padding(0.08);
    const y = d3.scaleBand(rows, [0, rows.length * cellH]).padding(0.1);
    const gmax = d3.max(matrix.flat()), gmin = d3.min(matrix.flat());
    const ramp = d3.interpolateRgb('#e6f4f2', '#06574f');
    const scaleFor = (ri) => {
      if (normalize === 'row') { const mx = d3.max(matrix[ri]), mn = d3.min(matrix[ri]); return (v) => (v - mn) / ((mx - mn) || 1); }
      return (v) => (v - gmin) / ((gmax - gmin) || 1);
    };
    rows.forEach((r, ri) => {
      const sc = scaleFor(ri);
      g.append('text').attr('x', -8).attr('y', y(r) + y.bandwidth() / 2 + 4).attr('text-anchor', 'end').text(truncate(r, 24));
      cols.forEach((c, ci) => {
        const v = matrix[ri][ci];
        const t = sc(v);
        g.append('rect').attr('x', x(ci)).attr('y', y(r)).attr('width', x.bandwidth()).attr('height', y.bandwidth()).attr('rx', 3)
          .attr('fill', ramp(0.06 + 0.94 * t)).style('cursor', 'default')
          .on('pointermove', (evt) => tip.show(tipHTML(`${r}`, [{ label: c.label, value: valueFormat(v) }]), evt))
          .on('pointerleave', () => tip.hide());
      });
    });
    cols.forEach((c, ci) => {
      if (ci % 2 === 0 || cols.length <= 12) g.append('text').attr('x', x(ci) + x.bandwidth() / 2).attr('y', rows.length * cellH + 16).attr('text-anchor', 'middle').attr('font-size', 11).text(c.short);
    });
    const yearStarts = cols.map((c, i) => ({ c, i })).filter(({ c, i }) => i === 0 || cols[i - 1].year !== c.year);
    yearStarts.forEach(({ c, i }) => g.append('text').attr('x', x(i)).attr('y', rows.length * cellH + 32).attr('font-size', 11).attr('font-weight', 600).text(c.year));
  });
}

/* ---------- scatter ---------- */
export function scatter(el, o) {
  const { points, height = 320, xFormat = fmt.compact, yFormat = (v) => `${v}%`, xTitle, yTitle, trend = true, ariaLabel, tipFor } = o;
  mount(el, (W) => {
    const m = { t: 10, r: 14, b: 44, l: 52 };
    const iw = W - m.l - m.r, ih = height - m.t - m.b;
    const svg = svgIn(el, W, height, ariaLabel);
    const g = svg.append('g').attr('transform', `translate(${m.l},${m.t})`);
    const x = d3.scaleLinear(d3.extent(points, (p) => p.x), [0, iw]).nice(5);
    const y = d3.scaleLinear(d3.extent(points, (p) => p.y), [ih, 0]).nice(5);
    g.append('g').selectAll('line').data(y.ticks(5)).join('line').attr('class', 'grid-line').attr('x1', 0).attr('x2', iw).attr('y1', (d) => y(d)).attr('y2', (d) => y(d));
    g.append('g').selectAll('text').data(y.ticks(5)).join('text').attr('x', -8).attr('y', (d) => y(d) + 4).attr('text-anchor', 'end').text((d) => yFormat(d));
    g.append('g').selectAll('text').data(x.ticks(6)).join('text').attr('x', (d) => x(d)).attr('y', ih + 18).attr('text-anchor', 'middle').text((d) => xFormat(d));
    if (xTitle) g.append('text').attr('x', iw / 2).attr('y', ih + 38).attr('text-anchor', 'middle').attr('font-size', 12).text(xTitle);
    if (yTitle) g.append('text').attr('transform', `translate(${-40},${ih / 2}) rotate(-90)`).attr('text-anchor', 'middle').attr('font-size', 12).text(yTitle);
    if (trend && points.length > 2) {
      const n = points.length, mx = d3.mean(points, (p) => p.x), my = d3.mean(points, (p) => p.y);
      const b = d3.sum(points, (p) => (p.x - mx) * (p.y - my)) / d3.sum(points, (p) => (p.x - mx) ** 2);
      const a = my - b * mx;
      const [x0, x1] = x.domain();
      g.append('line').attr('x1', x(x0)).attr('x2', x(x1)).attr('y1', y(a + b * x0)).attr('y2', y(a + b * x1)).attr('stroke', COLORS.ink).attr('stroke-width', 2).attr('stroke-dasharray', '6 4').attr('opacity', 0.55);
    }
    g.append('g').selectAll('circle').data(points).join('circle').attr('cx', (p) => x(p.x)).attr('cy', (p) => y(p.y)).attr('r', 5)
      .attr('fill', (p) => p.color || COLORS.teal).attr('fill-opacity', 0.72).attr('stroke', '#fff').attr('stroke-width', 1.5)
      .on('pointermove', (evt, p) => tip.show(tipFor ? tipFor(p) : tipHTML(p.label, [{ label: 'Visits', value: fmt.int(p.x) }, { label: 'Hotel occupancy', value: `${p.y}%` }]), evt))
      .on('pointerleave', () => tip.hide());
  });
}

/* ---------- sparkline ---------- */
export function sparkline(el, { values, color = COLORS.teal, height = 38, highlightLast = true }) {
  mount(el, (W) => {
    const svg = svgIn(el, W, height, 'Trend');
    const x = d3.scaleLinear([0, values.length - 1], [4, W - 6]);
    const y = d3.scaleLinear([d3.min(values), d3.max(values)], [height - 6, 6]);
    const line = d3.line().x((v, i) => x(i)).y((v) => y(v)).curve(d3.curveMonotoneX);
    svg.append('path').attr('d', d3.area().x((v, i) => x(i)).y0(height).y1((v) => y(v)).curve(d3.curveMonotoneX)(values)).attr('fill', color).attr('opacity', 0.1);
    svg.append('path').attr('d', line(values)).attr('fill', 'none').attr('stroke', color).attr('stroke-width', 2).attr('stroke-linecap', 'round');
    if (highlightLast) svg.append('circle').attr('cx', x(values.length - 1)).attr('cy', y(values[values.length - 1])).attr('r', 4).attr('fill', color).attr('stroke', '#fff').attr('stroke-width', 2);
  });
}
