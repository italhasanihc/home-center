/* =====================================================================
   ProductLibrary.jsx
   ---------------------------------------------------------------------
   The catalogue browser in the showroom (left rail). It reads the full
   Home Center catalogue and lets the user:
     • search across the whole catalogue (name / material / colour / type)
     • narrow by ROOM (Living, Bedroom, Dining, Office, Outdoor)
     • narrow by SUBCATEGORY within a room (Sofa Sets, Coffee Tables …)
     • see each product as a real photograph (with a tasteful branded
       preview as a never-broken fallback while photos are being added)
     • Add a product to the scene, or Replace the currently selected piece

   The room itself starts furnished. This rail edits the curated scene
   instead of asking the user to build it from nothing. The data + helpers
   come from catalog.js so the browsing structure stays in one place.
   ===================================================================== */

import { useMemo, useState, memo } from 'react';
import { useT } from '../../i18n/LanguageContext';
import {
  buildNav, matchesQuery, resolveName, formatDims, ROOM_LABEL_AR,
} from '../../data/catalog';

const ALL = '__ALL__';

/* A premium "studio plate" backdrop for the product silhouette — a soft
   warm-lit sweep, a grounded contact shadow, fine grain and a discreet
   monogram. It turns a photo-pending card into something that reads as a
   curated catalogue shot rather than a flat colour block. */
function StudioPlate({ primitive, colorHex }) {
  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* warm studio sweep */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(120% 100% at 50% 8%, #fbf7f0 0%, #f1e7d8 52%, #e6d8c4 100%)',
        }}
      />
      {/* soft top key-light bloom */}
      <div
        className="absolute inset-0"
        style={{ background: 'radial-gradient(60% 45% at 50% 0%, rgba(255,255,255,0.55), transparent 70%)' }}
      />
      {/* grounded elliptical contact shadow */}
      <div
        className="absolute left-1/2 -translate-x-1/2 bottom-[10%] w-[66%] h-[12%] rounded-[50%]"
        style={{ background: 'radial-gradient(50% 50% at 50% 50%, rgba(40,28,18,0.28), transparent 72%)', filter: 'blur(2px)' }}
      />
      {/* the silhouette */}
      <div className="absolute inset-0">
        <MiniPreview primitive={primitive} colorHex={colorHex} />
      </div>
      {/* fine grain */}
      <div
        className="absolute inset-0 opacity-[0.06] mix-blend-multiply pointer-events-none"
        style={{ backgroundImage: 'radial-gradient(#000 0.5px, transparent 0.5px)', backgroundSize: '3px 3px' }}
      />
      {/* discreet monogram */}
      <span className="absolute bottom-2 right-2.5 font-display text-[0.7rem] tracking-wide text-ink/25 select-none">HC</span>
    </div>
  );
}

/* Tiny CSS preview per primitive — readable at thumbnail size, on brand.
   Used only as a fallback when a product photo is missing or fails to
   load, so no card is ever blank. */
function MiniPreview({ primitive, colorHex }) {
  const c = colorHex || '#a89b8c';
  switch (primitive) {
    case 'sofa':
      return (
        <div className="w-full h-full flex items-end justify-center pb-1">
          <div className="w-[78%] h-[55%] rounded-sm relative" style={{ background: c }}>
            <div className="absolute top-0 left-1 right-1 h-[35%] rounded-sm" style={{ background: c, filter: 'brightness(1.1)' }} />
          </div>
        </div>
      );
    case 'chair':
      return (
        <div className="w-full h-full flex items-end justify-center pb-1">
          <div className="relative w-[55%] h-[75%]">
            <div className="absolute bottom-0 inset-x-0 h-[40%] rounded-sm" style={{ background: c }} />
            <div className="absolute top-0 inset-x-1 h-[55%] rounded-sm" style={{ background: c, filter: 'brightness(0.95)' }} />
            <div className="absolute bottom-[20%] inset-x-1 h-[5%]" style={{ background: '#a6202d' }} />
          </div>
        </div>
      );
    case 'table':
      return (
        <div className="w-full h-full flex items-center justify-center">
          <div className="relative w-[82%] h-[45%]">
            <div className="absolute top-[40%] inset-x-0 h-[10%]" style={{ background: c }} />
            <div className="absolute top-[50%] left-[10%] w-[6%] h-[50%]" style={{ background: c, filter: 'brightness(0.8)' }} />
            <div className="absolute top-[50%] right-[10%] w-[6%] h-[50%]" style={{ background: c, filter: 'brightness(0.8)' }} />
          </div>
        </div>
      );
    case 'bed':
      return (
        <div className="w-full h-full flex items-end justify-center pb-1">
          <div className="w-[85%] h-[60%] rounded-sm relative" style={{ background: c }}>
            <div className="absolute top-0 inset-x-0 h-[28%] rounded-sm" style={{ background: '#f4ede3' }} />
          </div>
        </div>
      );
    case 'cabinet':
      return (
        <div className="w-full h-full flex items-end justify-center pb-1">
          <div className="w-[55%] h-[88%] rounded-sm relative" style={{ background: c }}>
            <div className="absolute top-1/3 left-2 right-2 h-px bg-ink/30" />
            <div className="absolute top-2/3 left-2 right-2 h-px bg-ink/30" />
          </div>
        </div>
      );
    case 'lighting':
      return (
        <div className="w-full h-full flex items-end justify-center pb-1">
          <div className="relative w-[35%] h-[90%]">
            <div className="absolute top-0 inset-x-0 h-[28%] rounded-t" style={{ background: c }} />
            <div className="absolute top-[28%] left-[45%] w-[10%] h-[55%]" style={{ background: '#2a241e' }} />
            <div className="absolute bottom-0 inset-x-[15%] h-[7%] rounded" style={{ background: '#2a241e' }} />
          </div>
        </div>
      );
    case 'table-lamp':
      return (
        <div className="w-full h-full flex items-end justify-center pb-1">
          <div className="relative w-[42%] h-[70%]">
            <div className="absolute top-0 inset-x-[12%] h-[34%] rounded-t" style={{ background: c, filter: 'brightness(1.05)' }} />
            <div className="absolute top-[34%] left-[44%] w-[12%] h-[40%]" style={{ background: '#2a241e' }} />
            <div className="absolute bottom-0 inset-x-[22%] h-[10%] rounded" style={{ background: '#b89968' }} />
          </div>
        </div>
      );
    case 'decor-vase':
      return (
        <div className="w-full h-full flex items-end justify-center pb-1">
          <div className="w-[30%] h-[70%] rounded-b-full" style={{ background: c }} />
        </div>
      );
    case 'decor-rug':
    case 'rug':
      return (
        <div className="w-full h-full flex items-center justify-center">
          <div className="w-[85%] h-[55%] rounded-sm" style={{ background: c, filter: 'brightness(0.9)' }} />
        </div>
      );
    case 'plant':
      return (
        <div className="w-full h-full flex items-end justify-center pb-1">
          <div className="relative w-[55%] h-[90%]">
            <div className="absolute top-0 inset-x-[10%] h-[62%] rounded-full" style={{ background: '#5c7a44' }} />
            <div className="absolute top-[8%] left-[2%] w-[45%] h-[42%] rounded-full" style={{ background: '#46603a' }} />
            <div className="absolute bottom-0 inset-x-[28%] h-[34%] rounded-b-md" style={{ background: c }} />
          </div>
        </div>
      );
    case 'art':
      return (
        <div className="w-full h-full flex items-center justify-center">
          <div className="h-[80%] aspect-[3/4] p-[6%]" style={{ background: '#b89968' }}>
            <div className="w-full h-full" style={{ background: c }} />
          </div>
        </div>
      );
    case 'mirror':
      return (
        <div className="w-full h-full flex items-center justify-center">
          <div className="h-[82%] aspect-[2/5] p-[8%] rounded-sm" style={{ background: c || '#b89968' }}>
            <div className="w-full h-full rounded-sm" style={{ background: 'linear-gradient(135deg,#eef2f3,#cdd6d8)' }} />
          </div>
        </div>
      );
    case 'ottoman':
      return (
        <div className="w-full h-full flex items-end justify-center pb-2">
          <div className="w-[70%] h-[40%] rounded-md" style={{ background: c }} />
        </div>
      );
    case 'umbrella':
      return (
        <div className="w-full h-full flex items-end justify-center pb-1">
          <div className="relative w-[80%] h-[90%]">
            <div className="absolute top-0 left-0 right-0 h-0 mx-auto"
              style={{ borderLeft: '40px solid transparent', borderRight: '40px solid transparent', borderBottom: `34px solid ${c}`, transform: 'translateY(2px)' }} />
            <div className="absolute top-[30%] left-[48%] w-[4%] h-[68%]" style={{ background: '#6b5a44' }} />
          </div>
        </div>
      );
    case 'swing':
      return (
        <div className="w-full h-full flex items-center justify-center">
          <div className="relative w-[80%] h-[80%]">
            <div className="absolute top-[10%] inset-x-[6%] h-[6%] rounded" style={{ background: '#3a2c20' }} />
            <div className="absolute top-[10%] left-[10%] w-[5%] h-[80%]" style={{ background: '#3a2c20', transform: 'rotate(12deg)' }} />
            <div className="absolute top-[10%] right-[10%] w-[5%] h-[80%]" style={{ background: '#3a2c20', transform: 'rotate(-12deg)' }} />
            <div className="absolute top-[52%] inset-x-[26%] h-[16%] rounded-sm" style={{ background: c }} />
          </div>
        </div>
      );
    default:
      // tasteful soft block — never blank
      return (
        <div className="w-full h-full flex items-center justify-center">
          <div className="w-[64%] h-[58%] rounded-md" style={{ background: c, filter: 'brightness(0.96)' }} />
        </div>
      );
  }
}

export default function ProductLibrary({ products, selectedItem, selectedProduct, onAdd }) {
  const { t, lang } = useT();
  const [query, setQuery] = useState('');
  const nav = useMemo(() => buildNav(products), [products]);

  const [activeRoom, setActiveRoom] = useState(() => nav[0]?.room || ALL);
  const [activeSub, setActiveSub] = useState(ALL);

  const roomNode = useMemo(
    () => nav.find((n) => n.room === activeRoom) || null,
    [nav, activeRoom]
  );

  // Filter: search (global, within scope) AND room AND subcategory.
  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (query && !matchesQuery(p, query, t, lang)) return false;
      if (activeRoom !== ALL && p.room !== activeRoom) return false;
      if (activeSub !== ALL && p.subcategory !== activeSub) return false;
      return true;
    });
  }, [products, query, activeRoom, activeSub, t, lang]);

  const roomLabel = (room) =>
    lang === 'ar' ? (ROOM_LABEL_AR[room] || room) : room;

  function pickRoom(room) {
    setActiveRoom(room);
    setActiveSub(ALL);
  }

  return (
    <aside className="bg-bone border border-stone/20 flex flex-col h-[640px] overflow-hidden">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-stone/20">
        <div className="meta-label text-stone-deep mb-1.5">
          <span className="font-display text-base text-crimson normal-case tracking-normal mr-2">ii.</span>
          {t('planner.library.title')}
        </div>
        <p className="text-xs text-stone-deep/80 leading-relaxed">
          {selectedItem && selectedProduct
            ? `${t('planner.library.selected')} ${resolveName(selectedProduct, t, lang)}`
            : t('planner.library.intro')}
        </p>
      </div>

      {/* Search */}
      <div className="px-3 pt-3">
        <div className="relative">
          <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-deep/50" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('planner.library.search')}
            className="w-full bg-paper border border-stone/25 ps-8 pe-7 py-2 text-xs text-ink placeholder:text-stone-deep/50
              focus:outline-none focus:border-ink transition-colors"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-deep/50 hover:text-ink text-sm leading-none"
            >
              ×
            </button>
          )}
        </div>
      </div>

      {/* Room selector */}
      <div className="px-3 pt-3 flex flex-wrap gap-1.5">
        {[ALL, ...nav.map((n) => n.room)].map((room) => {
          const isActive = activeRoom === room;
          const label = room === ALL ? t('planner.library.allRooms') : roomLabel(room);
          return (
            <button
              key={room}
              onClick={() => pickRoom(room)}
              className={`text-[0.62rem] tracking-[0.13em] uppercase px-2.5 py-1.5 border transition-all duration-200 active:scale-95
                focus:outline-none focus-visible:ring-1 focus-visible:ring-crimson
                ${isActive
                  ? 'border-ink bg-ink text-bone'
                  : 'border-stone/25 text-stone-deep hover:border-ink hover:bg-paper'}`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Subcategory chips (single scrollable row) — only within a room */}
      {roomNode && (
        <div className="px-3 pt-2.5 -mb-0.5">
          <div className="flex gap-1.5 overflow-x-auto pb-1.5 hc-scrollx">
            <Chip
              active={activeSub === ALL}
              label={t('planner.library.all')}
              count={roomNode.total}
              onClick={() => setActiveSub(ALL)}
            />
            {roomNode.subcategories.map((s) => (
              <Chip
                key={s.name}
                active={activeSub === s.name}
                label={s.name}
                count={s.count}
                onClick={() => setActiveSub(s.name)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Results count */}
      <div className="px-4 py-2 border-b border-stone/20">
        <span className="text-[0.62rem] tracking-[0.18em] uppercase text-stone-deep/70">
          {filtered.length} {t('planner.library.results')}
        </span>
      </div>

      {/* Product list */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2">
        {filtered.length === 0 ? (
          <p className="text-xs text-stone-deep/60 italic text-center py-8">
            {query ? t('planner.library.noResults') : t('planner.library.empty')}
          </p>
        ) : (
          filtered.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onAdd={onAdd}
              t={t}
              lang={lang}
              replacing={Boolean(selectedItem)}
            />
          ))
        )}
      </div>
    </aside>
  );
}

const Chip = memo(function Chip({ active, label, count, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`shrink-0 whitespace-nowrap text-[0.62rem] tracking-[0.06em] px-2.5 py-1 border rounded-full transition-all duration-200 active:scale-95
        focus:outline-none focus-visible:ring-1 focus-visible:ring-crimson
        ${active
          ? 'border-crimson/70 bg-crimson/10 text-crimson'
          : 'border-stone/25 text-stone-deep hover:border-ink hover:bg-paper'}`}
    >
      {label}
      <span className={`ms-1.5 ${active ? 'text-crimson/70' : 'text-stone-deep/45'}`}>{count}</span>
    </button>
  );
});

const ProductCard = memo(function ProductCard({ product, onAdd, t, lang, replacing }) {
  const firstColor = (product.colors && product.colors[0]) || { id: 'default', hex: '#a89b8c' };
  // Real Home Center product photography. Falls back to the CSS preview
  // if the asset is missing or fails to load — layout is unchanged either way.
  const [imgOk, setImgOk] = useState(Boolean(product.image));
  const name = resolveName(product, t, lang);
  const dimText = formatDims(product.dimensions, t('planner.unit.cm'));

  return (
    <article className="bg-paper border border-stone/15 hover:border-stone-deep/40 transition-colors group overflow-hidden">
      {/* Large product photography — real Home Center imagery, CSS fallback.
          Images are lazy-loaded + async-decoded so off-screen cards don't
          block the main thread while the planner is interactive. */}
      <div className="relative w-full aspect-[4/3] bg-bone-warm overflow-hidden">
        {imgOk ? (
          <img
            src={product.image}
            alt={name}
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => setImgOk(false)}
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
          />
        ) : (
          <StudioPlate primitive={product.primitive} colorHex={firstColor.hex} />
        )}
        {product.subcategory && (
          <span className="absolute top-2 left-2 text-[0.55rem] tracking-[0.12em] uppercase bg-paper/85 text-stone-deep px-1.5 py-0.5 backdrop-blur-sm">
            {product.subcategory}
          </span>
        )}
      </div>
      {/* Body */}
      <div className="p-3">
        <h4 className="text-sm font-medium text-ink leading-tight mb-1 truncate" title={name}>
          {name}
        </h4>
        <p className="text-[0.7rem] text-stone-deep/85 mb-1 truncate" title={product.material}>
          {product.material}
        </p>
        <p className="text-[0.65rem] tracking-wide text-stone-deep/70">
          {dimText}
        </p>
        <div className="mt-3 flex items-center justify-between gap-3 pt-2 border-t border-stone/15">
          <span className="text-[0.7rem] font-display tracking-wide text-stone-deep">
            {product.price}
          </span>
          <button
            onClick={() => onAdd(product, firstColor.id)}
            className="text-[0.65rem] tracking-[0.2em] uppercase px-3 py-1.5 border border-ink text-ink hover:bg-ink hover:text-bone transition-all duration-300 active:scale-[0.96] focus:outline-none focus-visible:ring-1 focus-visible:ring-crimson"
          >
            {replacing ? t('planner.library.replace') : `+ ${t('planner.library.add')}`}
          </button>
        </div>
      </div>
    </article>
  );
});
