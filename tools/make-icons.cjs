// Uygulama simgelerini (PNG) üretir: node tools/make-icons.cjs
const { chromium } = require("playwright");
const path = require("path");
const OUT = path.join(__dirname, "../app/assets/icons");
const svg = (size, pad) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="#FFC23D"/>
  <circle cx="50" cy="50" r="${46 - pad}" fill="#FFE08A"/>
  <g transform="translate(${50 - (36 - pad) } ${50 - (38 - pad)}) scale(${(72 - pad * 2) / 100})">
    <path d="M22 108c0-18 12-26 28-26s28 8 28 26z" fill="#3D8BFF"/><path d="M40 84l10 9 10-9" fill="#fff"/>
    <circle cx="50" cy="52" r="30" fill="#F6C9A0"/><circle cx="20" cy="54" r="6" fill="#F0B88C"/><circle cx="80" cy="54" r="6" fill="#F0B88C"/>
    <path d="M20 46c0-22 14-30 30-30s32 8 30 30c-6-10-16-14-24-14-4 6-14 10-22 8-6 0-10 2-14 6z" fill="#4A2C1D"/>
    <circle cx="39" cy="54" r="4.5" fill="#2B1A12"/><circle cx="61" cy="54" r="4.5" fill="#2B1A12"/>
    <circle cx="32" cy="64" r="5" fill="#FF9E9E" opacity=".55"/><circle cx="68" cy="64" r="5" fill="#FF9E9E" opacity=".55"/>
    <path d="M38 66q12 18 24 0z" fill="#7A2E1D"/>
  </g></svg>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  for (const [name, size, pad] of [["icon-192.png", 192, 4], ["icon-512.png", 512, 8], ["apple-touch-icon.png", 180, 4]]) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<html><body style="margin:0">${svg(size, pad)}</body></html>`);
    await p.screenshot({ path: path.join(OUT, name), clip: { x: 0, y: 0, width: size, height: size } });
  }
  await b.close(); console.log("icons ok");
})();
