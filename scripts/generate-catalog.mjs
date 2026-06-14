/* =====================================================================
   scripts/generate-catalog.mjs
   ---------------------------------------------------------------------
   Deterministic Home Center catalog generator.

   • Preserves the original signature products byte-for-byte (the room
     compositions in roomCompositions.js reference these ids), enriching
     them only with the new browsing fields (room / subcategory / name).
   • Generates 200+ additional products across the full Home Center
     taxonomy, every item carrying the fields the brief requires:
       name · nameAr · room · subcategory · category · primitive
       dimensions{width,depth,height} · material · color · colors[]
       price · image · source
   • Writes src/data/products.json and public/products/_manifest.json.

   Run:  node scripts/generate-catalog.mjs
   It is fully reproducible (seeded RNG) — re-running yields identical
   output, so it is safe to commit the generated products.json.
   ===================================================================== */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const PRODUCTS_JSON = join(ROOT, 'src', 'data', 'products.json');
const MANIFEST_JSON = join(ROOT, 'public', 'products', '_manifest.json');

/* ── seeded RNG (mulberry32) — reproducible output ─────────────── */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(0x4841_5343); // "HASC"
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const between = (lo, hi, step = 0.01) => {
  const v = lo + rnd() * (hi - lo);
  return Math.round(v / step) * step;
};
const round2 = (v) => Math.round(v * 100) / 100;
const slug = (s) =>
  s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');

/* ── brand swatch palette (warm luxury, logo-derived) ──────────── */
const SW = {
  ivory:     '#ece2d3',
  cream:     '#efe6d6',
  sand:      '#d8c9b4',
  greige:    '#c5b9ab',
  taupe:     '#a89b8c',
  stone:     '#8b7e6e',
  oak:       '#b8a07e',
  clay:      '#b07a5a',
  walnut:    '#5a4030',
  espresso:  '#3a2c20',
  charcoal:  '#2a241e',
  slate:     '#5d6166',
  midnight:  '#20242a',
  sage:      '#8a9482',
  forest:    '#3c4a3a',
  gold:      '#b89968',
};
const swatch = (id) => ({ id, hex: SW[id] });
const PALETTES = {
  upholstery: ['ivory', 'greige', 'taupe', 'stone', 'sage', 'charcoal', 'slate'],
  wood:       ['oak', 'walnut', 'espresso', 'charcoal', 'taupe'],
  stone:      ['ivory', 'taupe', 'walnut', 'charcoal'],
  metal:      ['gold', 'charcoal', 'slate', 'walnut'],
  textile:    ['ivory', 'sand', 'greige', 'taupe', 'clay', 'forest', 'charcoal'],
  ceramic:    ['ivory', 'sand', 'taupe', 'sage', 'gold'],
  outdoor:    ['greige', 'stone', 'sage', 'forest', 'charcoal'],
  glass:      ['ivory', 'gold', 'walnut', 'charcoal'],
};
const COLOR_LABEL = {
  ivory: 'Ivory', cream: 'Cream', sand: 'Sand', greige: 'Greige', taupe: 'Taupe',
  stone: 'Stone', oak: 'Natural Oak', clay: 'Clay', walnut: 'Walnut',
  espresso: 'Espresso', charcoal: 'Charcoal', slate: 'Slate', midnight: 'Midnight',
  sage: 'Sage', forest: 'Forest', gold: 'Brass',
};
function colorsFrom(paletteKey, n) {
  const pool = [...PALETTES[paletteKey]];
  const out = [];
  const count = Math.min(n, pool.length);
  for (let i = 0; i < count; i++) {
    const idx = Math.floor(rnd() * pool.length);
    out.push(pool.splice(idx, 1)[0]);
  }
  return out.map(swatch);
}

/* ── material pools by family ──────────────────────────────────── */
const MAT = {
  upholstery: [
    'Performance Linen · Kiln-Dried Hardwood', 'Belgian Bouclé · Solid Beech',
    'Italian Velvet · Walnut Base', 'Top-Grain Leather · Steel Frame',
    'Brushed Cotton Weave · Oak Frame', 'Chenille · Brass Feet',
  ],
  wood: [
    'Solid Walnut', 'White Oak · Matte Lacquer', 'Oak Veneer · Brass Pulls',
    'Walnut Veneer · Powder-Coated Steel', 'Ashwood · Woven Cane', 'Solid Oak · Open Grain',
  ],
  stonetop: ['Carrara Marble · Brass', 'Travertine · Solid Oak', 'Tempered Glass · Blackened Steel', 'Sintered Stone · Walnut'],
  lighting: ['Brushed Brass · Linen Shade', 'Blackened Steel · Opal Glass', 'Antique Brass · Pleated Shade', 'Alabaster · Brass'],
  rug: ['Hand-Knotted Wool', 'Wool · Viscose Blend', 'Flatweave Cotton', 'Hand-Tufted Wool · Silk'],
  mirror: ['Antiqued Glass · Oak Frame', 'Bevelled Glass · Brass Frame', 'Fluted Glass · Walnut'],
  art: ['Giclée Print · Walnut Frame', 'Canvas · Linen Mat', 'Hand-Finished Print · Brass Frame'],
  decor: ['Stoneware · Matte Glaze', 'Hand-Thrown Ceramic', 'Sealed Terracotta', 'Cast Stone'],
  plant: ['Faux Olive · Ceramic Pot', 'Preserved Fern · Stoneware', 'Faux Fiddle-Leaf · Cast Pot'],
  outdoor: ['Powder-Coated Aluminium · Olefin', 'Solid Teak · Rope Weave', 'All-Weather Wicker · Sunbrella', 'Galvanised Steel · Teak'],
};

/* ── collection base names (Mesopotamian / Levantine luxury) ───── */
const BASES = [
  'Tigris', 'Euphrates', 'Babylon', 'Nineveh', 'Uruk', 'Sumer', 'Assur', 'Mosul',
  'Basra', 'Najaf', 'Karbala', 'Samarra', 'Hatra', 'Ctesiphon', 'Zagros', 'Taurus',
  'Mansour', 'Rusafa', 'Karkh', 'Adhamiya', 'Kadhimiya', 'Sennar', 'Sabkha', 'Ahwar',
  'Shatt', 'Dijla', 'Anbar', 'Wasit', 'Maysan', 'Kirkuk', 'Erbil', 'Duhok', 'Halabja',
  'Amara', 'Kufa', 'Hilla', 'Ramadi', 'Tikrit', 'Baquba', 'Zubair', 'Faw', 'Rumaila',
  'Borsippa', 'Lagash', 'Nippur', 'Eridu', 'Kish', 'Larsa', 'Mari', 'Nuzi', 'Sippar',
  'Najran', 'Palmyra', 'Petra', 'Byblos', 'Tyre', 'Sidon', 'Ugarit', 'Ebla', 'Akkad',
  'Aram', 'Levant', 'Cyrus', 'Darius', 'Ishtar',
];

/* ── reserved ids (originals) so generation never collides ─────── */
const original = JSON.parse(readFileSync(PRODUCTS_JSON, 'utf8'));
const used = new Set(original.map((p) => p.id));

/* enrich the originals with the new browsing fields (id / category /
   primitive / dimensions / colors / image / modelPath untouched) */
const ORIGINAL_META = {
  'sentinel-sofa':        { room: 'Living Room', subcategory: 'Sofa Sets',      name: 'Sentinel Sofa',          nameAr: 'كنبة الحارس',           color: 'Ivory'  },
  'veranda-loveseat':     { room: 'Living Room', subcategory: 'Sofa Sets',      name: 'Veranda Loveseat',       nameAr: 'كنبة فيراندا الثنائية', color: 'Ivory'  },
  'atelier-chair':        { room: 'Living Room', subcategory: 'Accent Chairs',  name: 'Atelier Chair',          nameAr: 'كرسي المرسم',           color: 'Natural Oak' },
  'clidor-armchair':      { room: 'Living Room', subcategory: 'Accent Chairs',  name: 'Clidor Armchair',        nameAr: 'كرسي كليدور',           color: 'Taupe'  },
  'quietus-table':        { room: 'Living Room', subcategory: 'Coffee Tables',  name: 'Quietus Coffee Table',   nameAr: 'طاولة الهدوء',          color: 'Ivory'  },
  'mansour-dining-table': { room: 'Dining',      subcategory: 'Dining Tables',  name: 'Mansour Dining Table',   nameAr: 'طاولة المنصور للطعام',  color: 'Walnut' },
  'tigris-bed':           { room: 'Bedroom',     subcategory: 'King Beds',      name: 'Tigris Bed',             nameAr: 'سرير دجلة',             color: 'Ivory'  },
  'babylon-cabinet':      { room: 'Dining',      subcategory: 'Sideboards',     name: 'Babylon Sideboard',      nameAr: 'بوفيه بابل',            color: 'Walnut' },
  'manara-bookcase':      { room: 'Living Room', subcategory: 'Bookcases',      name: 'Manara Bookcase',        nameAr: 'مكتبة المنارة',         color: 'Natural Oak' },
  'vesper-lantern':       { room: 'Living Room', subcategory: 'Floor Lamps',    name: 'Vesper Floor Lantern',   nameAr: 'مصباح المغيب الأرضي',   color: 'Brass'  },
  'marsh-vase':           { room: 'Living Room', subcategory: 'Plants & Accessories', name: 'Marsh Vase',       nameAr: 'مزهرية الأهوار',        color: 'Ivory'  },
  'khan-rug':             { room: 'Living Room', subcategory: 'Rugs',           name: 'Khan Rug',               nameAr: 'سجادة الخان',           color: 'Ivory'  },
};
for (const p of original) {
  const m = ORIGINAL_META[p.id];
  if (!m) continue;
  p.room = m.room;
  p.subcategory = m.subcategory;
  p.name = m.name;          // literal fallback; nameKey still drives i18n
  p.nameAr = m.nameAr;
  p.color = m.color;
  p.source = 'Home Center Signature';
}

/* ── taxonomy: every subcategory the brief lists ───────────────── */
// fields: room, sub, type (EN suffix), ar (AR type word), prim, cat,
// pal (palette key), mat (material family), count, dims {w,d,h ranges},
// price [lo,hi]
const T = [
  // ── LIVING ROOM ──────────────────────────────────────────────
  R('Living Room', 'Sofa Sets', 'Sofa', 'كنبة', 'sofa', 'sofa', 'upholstery', 'upholstery', 12, dim([2.0, 2.6], [0.92, 1.02], [0.78, 0.9]), [2800, 6800]),
  R('Living Room', 'Corner Sofas', 'Sectional', 'ركنة', 'sofa', 'sofa', 'upholstery', 'upholstery', 8, dim([2.7, 3.4], [1.5, 1.9], [0.78, 0.9]), [4200, 9800]),
  R('Living Room', 'Recliners', 'Recliner', 'كرسي استرخاء', 'chair', 'chair', 'upholstery', 'upholstery', 8, dim([0.86, 1.0], [0.95, 1.1], [1.0, 1.12]), [1600, 4200]),
  R('Living Room', 'Accent Chairs', 'Accent Chair', 'كرسي', 'chair', 'chair', 'upholstery', 'upholstery', 12, dim([0.7, 0.9], [0.72, 0.88], [0.8, 0.96]), [900, 2800]),
  R('Living Room', 'Coffee Tables', 'Coffee Table', 'طاولة قهوة', 'table', 'table', 'stone', 'stonetop', 10, dim([1.0, 1.4], [0.6, 0.8], [0.38, 0.46]), [800, 3200]),
  R('Living Room', 'Side Tables', 'Side Table', 'طاولة جانبية', 'table', 'table', 'wood', 'wood', 8, dim([0.42, 0.6], [0.42, 0.6], [0.5, 0.62]), [380, 1200]),
  R('Living Room', 'Console Tables', 'Console', 'كونسول', 'table', 'table', 'wood', 'wood', 6, dim([1.1, 1.6], [0.34, 0.42], [0.78, 0.86]), [900, 2600]),
  R('Living Room', 'TV Units', 'Media Unit', 'وحدة تلفاز', 'cabinet', 'cabinet', 'wood', 'wood', 6, dim([1.6, 2.2], [0.42, 0.5], [0.5, 0.62]), [1100, 3400]),
  R('Living Room', 'Bookcases', 'Bookcase', 'مكتبة', 'cabinet', 'cabinet', 'wood', 'wood', 6, dim([0.9, 1.3], [0.34, 0.42], [1.9, 2.2]), [1400, 3600]),
  R('Living Room', 'Ottomans & Benches', 'Ottoman', 'بوف', 'ottoman', 'chair', 'upholstery', 'upholstery', 8, dim([0.6, 1.3], [0.5, 0.7], [0.4, 0.46]), [420, 1600]),
  R('Living Room', 'Rugs', 'Rug', 'سجادة', 'decor-rug', 'decor', 'textile', 'rug', 10, dim([2.0, 3.0], [1.4, 2.0], [0.02, 0.03]), [600, 3800]),
  R('Living Room', 'Floor Lamps', 'Floor Lamp', 'مصباح أرضي', 'lighting', 'lighting', 'metal', 'lighting', 6, dim([0.4, 0.5], [0.4, 0.5], [1.5, 1.8]), [600, 1800]),
  R('Living Room', 'Table Lamps', 'Table Lamp', 'مصباح طاولة', 'table-lamp', 'lighting', 'metal', 'lighting', 6, dim([0.3, 0.42], [0.3, 0.42], [0.5, 0.7]), [320, 980]),
  R('Living Room', 'Mirrors', 'Mirror', 'مرآة', 'mirror', 'decor', 'glass', 'mirror', 6, dim([0.7, 1.0], [0.04, 0.06], [1.4, 1.9]), [480, 1900]),
  R('Living Room', 'Wall Decor', 'Artwork', 'لوحة جدارية', 'art', 'decor', 'glass', 'art', 6, dim([0.8, 1.3], [0.04, 0.06], [0.9, 1.3]), [280, 1400]),
  R('Living Room', 'Plants & Accessories', null, null, null, 'decor', 'ceramic', 'decor', 8, dim([0.3, 0.5], [0.3, 0.5], [0.4, 1.4]), [180, 900]),

  // ── BEDROOM ──────────────────────────────────────────────────
  R('Bedroom', 'King Beds', 'King Bed', 'سرير مزدوج', 'bed', 'bed', 'upholstery', 'upholstery', 8, dim([1.95, 2.1], [2.15, 2.3], [1.0, 1.2]), [3200, 8200]),
  R('Bedroom', 'Queen Beds', 'Queen Bed', 'سرير مزدوج', 'bed', 'bed', 'upholstery', 'upholstery', 8, dim([1.65, 1.8], [2.1, 2.25], [1.0, 1.2]), [2800, 7200]),
  R('Bedroom', 'Nightstands', 'Nightstand', 'كومدينو', 'cabinet', 'cabinet', 'wood', 'wood', 6, dim([0.45, 0.6], [0.4, 0.48], [0.5, 0.62]), [420, 1400]),
  R('Bedroom', 'Dressers', 'Dresser', 'تسريحة', 'cabinet', 'cabinet', 'wood', 'wood', 6, dim([1.2, 1.7], [0.45, 0.52], [0.8, 0.95]), [1400, 3800]),
  R('Bedroom', 'Wardrobes', 'Wardrobe', 'خزانة ملابس', 'cabinet', 'cabinet', 'wood', 'wood', 6, dim([1.5, 2.2], [0.6, 0.68], [2.0, 2.3]), [2600, 6800]),
  R('Bedroom', 'Benches', 'Bench', 'مقعد', 'ottoman', 'chair', 'upholstery', 'upholstery', 4, dim([1.1, 1.5], [0.42, 0.5], [0.44, 0.5]), [620, 1800]),
  R('Bedroom', 'Mirrors', 'Floor Mirror', 'مرآة أرضية', 'mirror', 'decor', 'glass', 'mirror', 4, dim([0.7, 0.95], [0.04, 0.06], [1.6, 1.95]), [560, 2100]),
  R('Bedroom', 'Bedroom Rugs', 'Bedroom Rug', 'سجادة غرفة نوم', 'decor-rug', 'decor', 'textile', 'rug', 6, dim([2.4, 3.2], [1.6, 2.2], [0.02, 0.03]), [700, 3600]),
  R('Bedroom', 'Bedroom Lighting', 'Pendant', 'ثُريا', 'lighting', 'lighting', 'metal', 'lighting', 5, dim([0.4, 0.6], [0.4, 0.6], [1.4, 1.7]), [520, 1900]),

  // ── DINING ───────────────────────────────────────────────────
  R('Dining', 'Dining Tables', 'Dining Table', 'طاولة طعام', 'table', 'table', 'wood', 'wood', 8, dim([1.8, 2.6], [0.95, 1.1], [0.74, 0.78]), [1800, 6400]),
  R('Dining', 'Dining Chairs', 'Dining Chair', 'كرسي طعام', 'chair', 'chair', 'upholstery', 'upholstery', 10, dim([0.46, 0.56], [0.52, 0.62], [0.84, 0.96]), [320, 1100]),
  R('Dining', 'Dining Sets', 'Dining Set', 'طقم طعام', 'table', 'table', 'wood', 'wood', 4, dim([1.9, 2.4], [0.98, 1.08], [0.74, 0.78]), [3200, 9200]),
  R('Dining', 'Sideboards', 'Sideboard', 'بوفيه', 'cabinet', 'cabinet', 'wood', 'wood', 6, dim([1.6, 2.1], [0.45, 0.52], [0.8, 0.92]), [1600, 4200]),
  R('Dining', 'Bar Stools', 'Bar Stool', 'كرسي بار', 'chair', 'chair', 'upholstery', 'upholstery', 6, dim([0.4, 0.5], [0.42, 0.5], [1.0, 1.12]), [340, 980]),
  R('Dining', 'Dining Lighting', 'Chandelier', 'ثُريا طعام', 'lighting', 'lighting', 'metal', 'lighting', 5, dim([0.5, 0.8], [0.5, 0.8], [1.3, 1.6]), [780, 3200]),

  // ── OFFICE ───────────────────────────────────────────────────
  R('Office', 'Desks', 'Desk', 'مكتب', 'table', 'table', 'wood', 'wood', 6, dim([1.2, 1.8], [0.6, 0.8], [0.73, 0.78]), [900, 3200]),
  R('Office', 'Office Chairs', 'Office Chair', 'كرسي مكتب', 'chair', 'chair', 'upholstery', 'upholstery', 6, dim([0.6, 0.72], [0.6, 0.72], [0.95, 1.12]), [620, 2200]),
  R('Office', 'Shelving', 'Shelving Unit', 'رفوف', 'cabinet', 'cabinet', 'wood', 'wood', 5, dim([0.9, 1.4], [0.34, 0.42], [1.8, 2.2]), [1100, 3200]),
  R('Office', 'Storage Cabinets', 'Storage Cabinet', 'خزانة تخزين', 'cabinet', 'cabinet', 'wood', 'wood', 5, dim([0.8, 1.2], [0.42, 0.5], [1.1, 1.5]), [980, 2800]),
  R('Office', 'Office Lighting', 'Task Lamp', 'مصباح مكتب', 'table-lamp', 'lighting', 'metal', 'lighting', 4, dim([0.3, 0.4], [0.3, 0.42], [0.5, 0.66]), [280, 820]),

  // ── OUTDOOR ──────────────────────────────────────────────────
  R('Outdoor', 'Outdoor Sofa Sets', 'Outdoor Sofa', 'كنبة خارجية', 'sofa', 'sofa', 'outdoor', 'outdoor', 6, dim([2.0, 2.8], [0.9, 1.0], [0.74, 0.84]), [2400, 6800]),
  R('Outdoor', 'Outdoor Dining Sets', 'Outdoor Dining Set', 'طقم طعام خارجي', 'table', 'table', 'outdoor', 'outdoor', 5, dim([1.8, 2.4], [0.95, 1.1], [0.73, 0.78]), [2200, 6200]),
  R('Outdoor', 'Swings', 'Swing', 'أرجوحة', 'swing', 'chair', 'outdoor', 'outdoor', 4, dim([1.2, 1.6], [0.9, 1.2], [1.8, 2.0]), [1400, 4200]),
  R('Outdoor', 'Umbrellas', 'Parasol', 'مظلة', 'umbrella', 'decor', 'outdoor', 'outdoor', 4, dim([2.6, 3.4], [2.6, 3.4], [2.4, 2.8]), [680, 2400]),
  R('Outdoor', 'Outdoor Chairs', 'Outdoor Chair', 'كرسي خارجي', 'chair', 'chair', 'outdoor', 'outdoor', 6, dim([0.62, 0.78], [0.64, 0.8], [0.82, 0.96]), [420, 1600]),
  R('Outdoor', 'Outdoor Tables', 'Outdoor Table', 'طاولة خارجية', 'table', 'table', 'outdoor', 'outdoor', 5, dim([0.7, 1.4], [0.7, 1.0], [0.42, 0.76]), [520, 2200]),
];

function dim(w, d, h) { return { w, d, h }; }
function R(room, sub, type, ar, prim, cat, pal, mat, count, dims, price) {
  return { room, sub, type, ar, prim, cat, pal, mat, count, dims, price };
}

/* accessory sub (Plants & Accessories) alternates plant / vase */
const ACC_VARIANTS = [
  { type: 'Planter', ar: 'نبتة', prim: 'plant', mat: 'plant', h: [1.0, 1.5] },
  { type: 'Vase', ar: 'مزهرية', prim: 'decor-vase', mat: 'decor', h: [0.4, 0.7] },
  { type: 'Bowl', ar: 'وعاء', prim: 'decor-vase', mat: 'decor', h: [0.18, 0.3] },
];

const BRANDS = ['Home Center', 'In House', 'Veranda', 'Clidor'];
const SUBCODE = (s) => s.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase();

function priceStr([lo, hi]) {
  const v = Math.round(between(lo, hi, 50));
  return `from $${v.toLocaleString('en-US')}`;
}

const generated = [];
let baseCursor = 0;

for (const node of T) {
  const bases = rotateBases(node.count);
  for (let i = 0; i < node.count; i++) {
    let type = node.type, ar = node.ar, prim = node.prim, matFam = node.mat, hR = node.dims.h;
    if (node.sub === 'Plants & Accessories') {
      const v = ACC_VARIANTS[i % ACC_VARIANTS.length];
      type = v.type; ar = v.ar; prim = v.prim; matFam = v.mat; hR = v.h;
    }
    const base = bases[i];
    const name = `${base} ${type}`;
    let id = slug(name);
    let n = 2;
    while (used.has(id)) id = `${slug(name)}-${n++}`;
    used.add(id);

    const w = round2(between(node.dims.w[0], node.dims.w[1]));
    const d = round2(between(node.dims.d[0], node.dims.d[1]));
    const h = round2(between(hR[0], hR[1]));
    const cols = colorsFrom(node.pal, 2 + Math.floor(rnd() * 2));
    const brand = BRANDS[(baseCursor + i) % BRANDS.length];
    const ref = `HC-${SUBCODE(node.room)}-${SUBCODE(node.sub)}-${String(i + 1).padStart(3, '0')}`;

    generated.push({
      id,
      name,
      nameAr: `${ar} ${base}`,
      room: node.room,
      subcategory: node.sub,
      category: node.cat,
      primitive: prim,
      dimensions: { width: w, depth: d, height: h },
      material: pick(MAT[matFam]),
      color: COLOR_LABEL[cols[0].id],
      colors: cols,
      price: priceStr(node.price),
      image: `/products/${id}.jpg`,
      source: `${brand} · ${ref}`,
    });
  }
  baseCursor += node.count;
}

function rotateBases(count) {
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push(BASES[baseCursor + i] ? BASES[(baseCursor + i) % BASES.length] : BASES[(baseCursor + i) % BASES.length]);
  }
  return out;
}

/* ── assemble + write ──────────────────────────────────────────── */
const all = [...original, ...generated];

writeFileSync(PRODUCTS_JSON, JSON.stringify(all, null, 2) + '\n', 'utf8');

mkdirSync(join(ROOT, 'public', 'products'), { recursive: true });
const manifest = all.map((p) => ({
  id: p.id,
  file: `${p.id}.jpg`,
  name: p.name || p.id,
  room: p.room || '—',
  subcategory: p.subcategory || '—',
}));
writeFileSync(MANIFEST_JSON, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

/* ── report ────────────────────────────────────────────────────── */
const byRoom = {};
const byPrim = {};
for (const p of all) {
  byRoom[p.room || '—'] = (byRoom[p.room || '—'] || 0) + 1;
  byPrim[p.primitive] = (byPrim[p.primitive] || 0) + 1;
}
console.log(`✓ wrote ${all.length} products  (${original.length} originals + ${generated.length} generated)`);
console.log('  by room :', JSON.stringify(byRoom));
console.log('  by prim :', JSON.stringify(byPrim));
