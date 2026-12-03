// Basit SVG sütun grafiği (ebeveyn raporları). Tek eksen, ince sütunlar, üstte 4px yuvarlak uç,
// yığılı dilimler arasında 2px boşluk, silik kılavuz çizgileri, her sütunda <title> ile ipucu.
import { esc } from "./dom.js";

/**
 * series: [{ name, color }], rows: [{ label, values: [n, ...], tip }]
 */
export function barChart({ series, rows, height = 180, labelEvery = 1, unit = "" }) {
  const W = 640, H = height, padL = 34, padB = 24, padT = 10, plotW = W - padL - 8, plotH = H - padB - padT;
  const totals = rows.map((r) => r.values.reduce((a, b) => a + b, 0));
  const rawMax = Math.max(1, ...totals);
  const step = niceStep(rawMax), max = Math.ceil(rawMax / step) * step;
  const band = plotW / rows.length, bw = Math.min(24, band * 0.6);
  const y = (v) => padT + plotH - (v / max) * plotH;
  const grid = [];
  for (let v = 0; v <= max; v += step) grid.push(`<line x1="${padL}" x2="${W - 8}" y1="${y(v)}" y2="${y(v)}" class="ch-grid"/><text x="${padL - 6}" y="${y(v) + 4}" class="ch-ax" text-anchor="end">${v}</text>`);
  const bars = rows.map((r, i) => {
    const x = padL + i * band + (band - bw) / 2;
    let base = 0; const segs = [];
    const nz = r.values.map((v, k) => [v, k]).filter(([v]) => v > 0);
    nz.forEach(([v, k], j) => {
      const top = j === nz.length - 1;
      const y0 = y(base), y1 = y(base + v);
      const gap = j > 0 ? 2 : 0; // 2px yüzey boşluğu
      const h = Math.max(0, y0 - y1 - gap);
      segs.push(top ? roundedTop(x, y1, bw, h, Math.min(4, h)) : `<rect x="${x}" y="${y1}" width="${bw}" height="${h}"`);
      segs[segs.length - 1] += ` fill="${series[k].color}"/>`;
      base += v;
    });
    const lab = i % labelEvery === 0 || i === rows.length - 1 ? `<text x="${x + bw / 2}" y="${H - 6}" class="ch-ax" text-anchor="middle">${esc(r.label)}</text>` : "";
    return `<g class="ch-col"><title>${esc(r.tip)}</title><rect x="${padL + i * band}" y="${padT}" width="${band}" height="${plotH}" fill="transparent"/>${segs.join("")}${lab}</g>`;
  }).join("");
  const legend = series.length > 1 ? `<div class="ch-legend">${series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join("")}</div>` : "";
  return `${legend}<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${esc(series.map((s) => s.name).join(", "))}${unit ? " (" + esc(unit) + ")" : ""}">
    ${grid.join("")}<line x1="${padL}" x2="${W - 8}" y1="${y(0)}" y2="${y(0)}" class="ch-base"/>${bars}</svg>`;
}
function roundedTop(x, yTop, w, h, r) {
  if (h <= 0) return `<rect x="${x}" y="${yTop}" width="${w}" height="0"`;
  return `<path d="M${x},${yTop + h} V${yTop + r} Q${x},${yTop} ${x + r},${yTop} H${x + w - r} Q${x + w},${yTop} ${x + w},${yTop + r} V${yTop + h} Z"`;
}
function niceStep(max) {
  const raw = max / 4, p = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / p;
  return Math.max(1, (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p);
}
