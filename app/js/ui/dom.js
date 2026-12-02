export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export function go(hash) { if (location.hash !== "#" + hash) location.hash = hash; }
/** Ekran başlığı: geri, başlık, başlığı seslendir. RTL'de geri oku sağdadır. */
export function header({ title, back = "home", speak = true }) {
  return `<header class="topbar">
    <button class="icon-btn" data-back="${esc(back)}" aria-label="رجوع"><span class="i-back"></span></button>
    <h1 class="topbar-title">${esc(title)}</h1>
    ${speak ? `<button class="icon-btn" data-say-title aria-label="اسمع"><span class="i-speaker"></span></button>` : `<span class="icon-btn-spacer"></span>`}
  </header>`;
}
