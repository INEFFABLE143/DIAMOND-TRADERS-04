// Shared helpers for the shop, admin and orders pages.
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const UNITS = ['Box', 'Jar', 'Packet', 'Sheet', 'Bundle', 'Container', 'Piece', 'Dozen', 'Carton'];

const TYPES = ['Candy & Toffees', 'Chocolates', 'Jelly & Lollipops', 'Gum & Mints', 'Sour, Imli & Digestive', 'Candy Toy', 'Toys & Novelty Candy', 'Biscuits, Cakes & Wafers', 'Chips, Snacks & Noodles', 'Sweets', 'Cool Drinks & Juices', 'Tea Dust', 'Coffee', 'Health Drinks & Milk', 'Jam, Sauce & Spices', 'Soaps', 'Detergent & Cleaning', 'Oral Care & Shaving', 'Hair & Beauty', 'Baby & Personal Hygiene', 'Household, Pooja & Health', 'Batteries & Electricals', 'Stationery'];

// "Sold by": the value chosen in admin, otherwise a guess from the product name.
function unit(p) {
  if (!p) return '';
  if (p.u) return p.u;
  const found = [[/\bJAR\b/, 'Jar'], [/\bBOX\b/, 'Box'], [/\bPKT\b/, 'Packet'], [/\bSHEET\b/, 'Sheet'], [/\b(BND|BUNDLE)\b/, 'Bundle'], [/\bCON\b/, 'Container'], [/\b(LOOSE|PC)\b/, 'Piece']].find(([re]) => re.test(p.n || ''));
  return found ? found[1] : '';
}

// Product photo, or a coloured tile with the brand name if there is no photo.
const broken = new Set(); // photo files that failed to load
const hue = s => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 0);
const tile = (label, h) => `<div class="pic" style="--h:${h}">${esc(label)}</div>`;
const pic = p => p.img
  ? `<img class="pic" src="${esc(p.img)}" alt="" loading="lazy" data-label="${esc(p.b)}" data-h="${hue(p.t)}" onerror="broken.add(this.getAttribute('src'));this.outerHTML=tile(this.dataset.label,this.dataset.h)">`
  : tile(p.b, hue(p.t));
