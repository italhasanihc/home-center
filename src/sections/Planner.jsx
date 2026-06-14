/* =====================================================================
   Planner.jsx
   ---------------------------------------------------------------------
   Section 05 — Interactive showroom scenes. Two views, switched on the value of
   state.currentRoomId:

     1. Picker (currentRoomId === null): filterable grid of furnished
        Home Center showroom scenes
     2. Workspace: a complete furnished 3D scene with swap, remove,
        recolour, inspect, and consultation controls

   This is a "section" living inside the long-scroll page, not a route.
   The Navbar entry simply anchors here.
   ===================================================================== */

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useT } from '../i18n/LanguageContext';
import { ROOM_TEMPLATES, FILTER_GROUPS, SHAPE_LABEL_KEY, findRoom, filterRooms } from '../data/rooms';
import { resolveName } from '../data/catalog';
import productsRaw from '../data/products.json';
import { usePlanner } from '../state/usePlanner';

import RoomThumbnail      from '../components/planner/RoomThumbnail';
import PlannerScene       from '../components/planner/PlannerScene';
import ProductLibrary     from '../components/planner/ProductLibrary';
import PropertiesPanel    from '../components/planner/PropertiesPanel';
import ConsultationModal  from '../components/planner/ConsultationModal';
import MALTA_IMAGES       from '../data/maltaImages';

// Bring products in as a frozen array — JSON parse is automatic from Vite.
const PRODUCTS = productsRaw;

// Custom rooms carry literal name/desc; templates carry i18n keys.
const roomName = (room, t) => (room?.nameKey ? t(room.nameKey) : (room?.name || ''));
const roomDesc = (room, t) => (room?.descKey ? t(room.descKey) : (room?.desc || ''));

export default function Planner() {
  const { t } = useT();
  const { state, actions } = usePlanner();
  const { currentRoomId, items, selectedItemId } = state;

  // Modal state — kept here rather than in usePlanner since it's pure UI
  const [consultOpen, setConsultOpen] = useState(false);
  const [saveToast, setSaveToast] = useState(null);

  const room = currentRoomId
    ? (state.customRoom && state.customRoom.id === currentRoomId ? state.customRoom : findRoom(currentRoomId))
    : null;
  const selectedItem = items.find((i) => i.uid === selectedItemId) || null;
  const selectedProduct = selectedItem
    ? PRODUCTS.find((p) => p.id === selectedItem.productId)
    : null;

  // Toast auto-dismiss
  useEffect(() => {
    if (!saveToast) return;
    const t = setTimeout(() => setSaveToast(null), 2400);
    return () => clearTimeout(t);
  }, [saveToast]);

  // Handlers ──────────────────────────────────────────────────
  function handleAddProduct(product, colorId) {
    if (selectedItemId) {
      actions.replaceItem(selectedItemId, product.id, colorId);
      return;
    }
    actions.addItem(product.id, colorId, [0, 0, 0]);
  }

  function handleSave() {
    actions.save();
    setSaveToast(t('planner.toast.saved'));
  }

  function designSummary() {
    if (!room) return '';
    return `${roomName(room, t)} · ${items.length} ${t('planner.consult.pieces')}`;
  }

  return (
    <section id="planner" className="relative bg-bone py-36 px-6 lg:px-10 text-ink">
      {/* A quiet top hairline to mark the section change from the teaser above */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[140px] h-px bg-crimson" />

      <div className="max-w-[1840px] mx-auto">
        {/* Section head */}
        <div className="grid md:grid-cols-2 gap-20 items-end mb-16">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
          >
            {/* Primary-experience badge — signals this is the headline section */}
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 mb-6 bg-paper border border-crimson/30">
              <span className="w-1.5 h-1.5 rounded-full bg-crimson" />
              <span className="text-[0.62rem] tracking-[0.32em] uppercase text-crimson font-medium">
                {t('planner.primary')}
              </span>
            </div>

            <div className="flex items-center gap-3.5 mb-7 meta-label">
              <span className="meta-number">05</span>
              <span>{t('planner.eyebrow')}</span>
            </div>
            <h2 className="display-title text-[clamp(2.4rem,5.2vw,4.8rem)]">
              {t('planner.title.l1')} <br />
              <span className="italic text-stone-deep">{t('planner.title.l2')}</span>
            </h2>
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
            className="text-base leading-[1.7] text-stone-deep max-w-[460px]"
          >
            {t('planner.intro')}
          </motion.p>
        </div>

        {/* View switcher: picker vs workspace */}
        <AnimatePresence mode="wait">
          {!room ? (
            <motion.div
              key="picker"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            >
              <RoomPicker onPick={actions.selectRoom} onCreateCustom={actions.createCustomRoom} />
            </motion.div>
          ) : (
            <motion.div
              key="workspace"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              style={{ transform: 'none' }}
            >
              <Workspace
                room={room}
                items={items}
                products={PRODUCTS}
                selectedItem={selectedItem}
                selectedProduct={selectedProduct}
                onAddProduct={handleAddProduct}
                onSelectItem={actions.selectItem}
                onMove={(uid, dx, dz) => actions.moveItem(uid, dx, dz, { x: room.width / 2, z: room.depth / 2 })}
                onRotate={actions.rotateItem}
                onColor={actions.setItemColor}
                onDelete={actions.deleteItem}
                onDuplicate={actions.duplicateItem}
                onChangeRoom={actions.clearRoom}
                onSave={handleSave}
                onConsultation={() => setConsultOpen(true)}
                onAddOpening={actions.addOpening}
                onUpdateOpening={actions.updateOpening}
                onRemoveOpening={actions.removeOpening}
                onSetMaterial={actions.setRoomMaterial}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Save toast — small floating confirmation */}
      <AnimatePresence>
        {saveToast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.35 }}
            className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[90] bg-ink text-bone px-6 py-3.5 shadow-2xl flex items-center gap-3"
          >
            <span className="text-crimson font-display text-lg">▲</span>
            <span className="text-[0.72rem] tracking-[0.3em] uppercase">{saveToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <ConsultationModal
        open={consultOpen}
        onClose={() => setConsultOpen(false)}
        designSummary={designSummary()}
      />
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────
   ROOM PICKER — filterable grid of complete showroom scenes.
   ───────────────────────────────────────────────────────────────── */
function RoomPicker({ onPick, onCreateCustom }) {
  const { t } = useT();
  const [filter, setFilter] = useState('all');

  // Recompute the visible rooms when the filter changes.
  const visibleRooms = useMemo(() => filterRooms(filter), [filter]);

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <span className="font-display text-lg text-crimson normal-case tracking-normal">i.</span>
        <span className="meta-label text-stone-deep">Design your space</span>
      </div>

      {/* PRIMARY — build a room to your own dimensions */}
      <CustomRoomBuilder onCreate={onCreateCustom} />

      {/* SECONDARY — ready-made templates */}
      <div className="flex items-baseline gap-3 mt-16 mb-2">
        <span className="font-display text-lg text-stone-deep normal-case tracking-normal">ii.</span>
        <span className="meta-label text-stone-deep">Or explore a ready-made room</span>
      </div>
      <p className="text-xs text-stone-deep/60 italic mb-6 ml-8">Optional, fully-furnished showrooms for inspiration — your custom room above is created empty.</p>

      {/* Filter strip — horizontal scroll on small screens */}
      <div className="flex flex-wrap items-center gap-2 mb-8 pb-5 border-b border-stone/15">
        {FILTER_GROUPS.map((group) => {
          const isActive = filter === group.id;
          // The "all" pill shows a total count; others show their filtered count.
          const rawCount = group.id === 'all'
            ? ROOM_TEMPLATES.length
            : filterRooms(group.id).length;
          // we only show one card per available photo
          const count = Math.min(rawCount, MALTA_IMAGES.length);
          return (
            <button
              key={group.id}
              onClick={() => setFilter(group.id)}
              className={`group inline-flex items-center gap-2 px-4 py-2 text-[0.68rem] tracking-[0.18em] uppercase border transition-all duration-300 active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson focus-visible:ring-offset-2 focus-visible:ring-offset-bone
                ${isActive
                  ? 'bg-ink text-bone border-ink'
                  : 'bg-paper text-stone-deep border-stone/30 hover:border-ink hover:text-ink'}`}
            >
              <span>{t(group.labelKey)}</span>
              <span className={`text-[0.6rem] font-mono ${isActive ? 'text-stone-soft' : 'text-stone-deep/60'}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Grid — animates when the filter changes */}
      <AnimatePresence mode="wait">
        <motion.div
          key={filter}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-7"
        >
          {visibleRooms.length === 0 ? (
            <div className="col-span-full text-center py-16 text-stone-deep/70 italic font-serif">
              {t('planner.picker.noResults')}
            </div>
          ) : (
            visibleRooms.slice(0, MALTA_IMAGES.length).map((room, i) => (
              <motion.button
                key={room.id}
                onClick={() => onPick(room.id)}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.55,
                  ease: [0.16, 1, 0.3, 1],
                  delay: Math.min(i * 0.035, 0.4), // cap delay so 21 cards don't take forever
                }}
                  className="group relative bg-paper border border-stone/20 hover:border-stone-deep/40 text-left overflow-hidden transition-all duration-400 active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson focus-visible:ring-offset-2 focus-visible:ring-offset-bone hover:-translate-y-2 hover:shadow-lg"
                  style={{
                    boxShadow: '0 2px 8px rgba(10, 8, 6, 0.05), 0 1px 3px rgba(10, 8, 6, 0.03)',
                  }}
              >
                {/* Thumbnail — now shape-aware */}
                  <div className="relative aspect-[5/4] bg-bone-warm overflow-hidden">
                    <RoomThumbnail
                      mood={room.mood}
                      shape={room.shape}
                      image={MALTA_IMAGES[i]}
                      roomId={room.id}
                    />
                  {/* Shape badge — top-left over the thumbnail */}
                  <div className="absolute top-2.5 left-2.5 px-2.5 py-1 bg-paper/85 backdrop-blur-sm text-[0.55rem] tracking-[0.25em] uppercase text-ink/80 border border-stone/20">
                    {t(SHAPE_LABEL_KEY[room.shape] || 'planner.shape.rectangular')}
                  </div>
                  {/* Subtle hover overlay */}
                  <div className="absolute inset-0 bg-ink/0 group-hover:bg-ink/10 transition-colors duration-300" />
                </div>

                {/* Body */}
                <div className="px-7 py-6">
                  <h3 className="font-display text-xl mb-2 leading-tight">{t(room.nameKey)}</h3>
                  <p className="text-sm italic text-stone-deep mb-5 font-serif">{t(room.descKey)}</p>

                  <div className="grid grid-cols-2 gap-6 pb-5 mb-5 border-b border-stone/10">
                    <div>
                      <div className="text-[0.8rem] uppercase tracking-[0.15em] text-stone-deep/60 mb-1.5 font-medium">{t('planner.stats.area')}</div>
                      <div className="text-lg font-semibold text-ink mb-0.5">{room.areaSqFt}</div>
                      <div className="text-xs text-stone-deep/60 font-mono">ft² · {room.areaM2.toFixed(1)} m²</div>
                    </div>

                    <div>
                      <div className="text-[0.8rem] uppercase tracking-[0.15em] text-stone-deep/60 mb-1.5 font-medium">{t('planner.stats.dims')}</div>
                      <div className="text-lg font-semibold text-ink mb-0.5">{room.width.toFixed(1)} × {room.depth.toFixed(1)}</div>
                      <div className="text-xs text-stone-deep/60 font-mono">metres</div>
                    </div>
                  </div>

                  <div className="text-[0.7rem] tracking-[0.35em] uppercase text-ink font-medium flex items-center gap-2 group-hover:text-crimson transition-colors duration-300">
                    <span>{t('planner.picker.cta')}</span>
                    <motion.span
                      className="inline-block"
                      animate={{ x: 0 }}
                      whileHover={{ x: 3 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 10 }}
                    >
                      →
                    </motion.span>
                  </div>
                </div>
              </motion.button>
            ))
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────
   WORKSPACE — the actual planner UI.
   ───────────────────────────────────────────────────────────────── */
/* ── Furniture & Decor catalog (its own column, like the design comp) ──
   Type tabs across the whole catalogue (covers all 286 SKUs), a search box,
   a grid of product cards (real photo where it exists, tinted fallback
   otherwise) and a View-all action. Adds the selected piece to the room. */
const CAT_TABS = [
  { id: 'sofas', label: 'Sofas', icon: 'M3 11V8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3M3 11a2 2 0 0 0-2 2v3h22v-3a2 2 0 0 0-2-2M3 11h18M5 18v2M19 18v2', match: (p) => p.category === 'sofa' || p.category === 'chair' },
  { id: 'tables', label: 'Tables', icon: 'M3 7h18M5 7v13M19 7v13M3 7l2-3h14l2 3', match: (p) => p.category === 'table' || p.category === 'cabinet' },
  { id: 'beds', label: 'Beds', icon: 'M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 14h18M7 10V7h10v3M2 18h20M4 18v2M20 18v2', match: (p) => p.category === 'bed' },
  { id: 'lighting', label: 'Lighting', icon: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.6.6 1 1.4 1 2.5h6c0-1.1.4-1.9 1-2.5A6 6 0 0 0 12 3Z', match: (p) => p.category === 'lighting' },
  { id: 'plants', label: 'Plants', icon: 'M12 22V11M12 11c0-3.3-2.7-6-6-6 0 3.3 2.7 6 6 6Zm0-1c0-2.8 2.2-5 5-5 0 2.8-2.2 5-5 5Z', match: (p) => p.subcategory === 'Plants & Accessories' },
  { id: 'rugs', label: 'Rugs', icon: 'M3 6h18v12H3zM6 6v12M18 6v12M3 9h18M3 15h18', match: (p) => /rug/i.test(p.subcategory || '') },
  { id: 'accessories', label: 'Accessories', icon: 'M12 3l2.2 5.3L20 9l-4.5 3.9L17 19l-5-3-5 3 1.5-6.1L4 9l5.8-.7z', match: (p) => p.category === 'decor' && p.subcategory !== 'Plants & Accessories' && !/rug/i.test(p.subcategory || '') },
];

function CatalogCard({ p, onAdd, replacing }) {
  const [imgOk, setImgOk] = useState(Boolean(p.image));
  const c0 = (p.colors && p.colors[0]) || { id: 'default', hex: '#a89b8c' };
  return (
    <article className="bg-bone border border-stone/15 rounded-xl overflow-hidden group flex flex-col">
      <div className="relative aspect-[4/3] bg-bone-warm overflow-hidden">
        {imgOk ? (
          <img src={p.image} alt={p.name} loading="lazy" decoding="async" draggable={false} onError={() => setImgOk(false)} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.05]" />
        ) : (
          <div className="w-full h-full" style={{ background: `radial-gradient(120% 120% at 30% 20%, ${c0.hex}, #e7ddcd)` }} />
        )}
      </div>
      <div className="p-2.5 flex flex-col flex-1">
        <h4 className="text-[0.78rem] font-medium text-ink leading-tight truncate" title={p.name}>{p.name}</h4>
        <p className="text-[0.6rem] text-stone-deep/65 truncate">{p.subcategory}</p>
        <button
          onClick={() => onAdd(p, c0.id)}
          className="mt-2 w-full py-1.5 rounded-lg border border-ink/80 text-[0.58rem] tracking-[0.16em] uppercase text-ink hover:bg-ink hover:text-bone transition-colors active:scale-[0.97]"
        >
          {replacing ? 'Replace' : '+ Add'}
        </button>
      </div>
    </article>
  );
}

function CatalogPanel({ products, onAdd, selectedProduct }) {
  const [active, setActive] = useState('sofas');
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  const list = useMemo(() => products.filter((p) => {
    if (query) {
      return (p.name || '').toLowerCase().includes(query)
        || (p.subcategory || '').toLowerCase().includes(query)
        || (p.material || '').toLowerCase().includes(query);
    }
    const tab = CAT_TABS.find((c) => c.id === active);
    return tab ? tab.match(p) : true;
  }), [products, active, query]);
  const heading = query ? 'Results' : (CAT_TABS.find((c) => c.id === active)?.label || 'All');

  return (
    <aside className="bg-paper overflow-hidden flex flex-col h-full min-h-0">
      <div className="px-4 pt-4 pb-3 border-b border-stone/15">
        <div className="meta-label text-stone-deep/80 mb-3">Furniture &amp; Decor</div>
        <div className="relative">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-deep/55" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search furniture, decor, lighting…"
            className="w-full rounded-xl bg-bone border border-stone/30 pl-9 pr-3 py-2.5 text-sm text-ink placeholder:text-stone-deep/45 focus:outline-none focus:border-ink transition-colors"
          />
        </div>
        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
          {CAT_TABS.map((c) => {
            const on = active === c.id && !query;
            return (
              <button
                key={c.id}
                onClick={() => { setActive(c.id); setQ(''); }}
                aria-pressed={on}
                title={c.label}
                className={`flex shrink-0 flex-col items-center gap-1 rounded-xl px-2.5 py-2 min-w-[58px] text-[0.54rem] tracking-[0.1em] uppercase transition-colors ${on ? 'bg-ink text-bone' : 'text-stone-deep hover:bg-bone/70'}`}
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={c.icon} /></svg>
                {c.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between px-4 py-2.5">
        <span className="text-[0.7rem] tracking-[0.22em] uppercase text-ink">
          {heading} <span className="text-stone-deep/45">({list.length})</span>
        </span>
        {query && (
          <button onClick={() => setQ('')} className="text-[0.6rem] tracking-[0.18em] uppercase text-stone-deep hover:text-ink transition-colors">Clear</button>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-4">
        <div className="grid grid-cols-2 gap-3">
          {list.slice(0, 60).map((p) => (
            <CatalogCard key={p.id} p={p} onAdd={onAdd} replacing={Boolean(selectedProduct)} />
          ))}
        </div>
        {list.length === 0 && <p className="text-xs text-stone-deep/60 italic py-8 text-center">No items match your search.</p>}
        {list.length > 60 && <p className="text-[0.62rem] text-stone-deep/55 text-center pt-3">Showing 60 of {list.length} — refine with search.</p>}
      </div>

      <div className="border-t border-stone/15 p-3">
        <button
          onClick={() => setQ('')}
          className="w-full py-2.5 rounded-xl bg-bone border border-stone/30 text-[0.62rem] tracking-[0.22em] uppercase text-ink hover:bg-ink hover:text-bone transition-colors active:scale-[0.98]"
        >
          View all items
        </button>
      </div>
    </aside>
  );
}

/* The horizontal stats strip from the comp: room shape, dimensions, area,
   ceiling, piece count, an approximate floor-usage %, and the selection. */
function PlannerStats({ room, items, products, selectedProduct }) {
  if (!room) return null;
  const shapeLabel = { rectangle: 'Rectangle Room', square: 'Square Room', 'l-shape': 'L-Shape Room', 'open-plan': 'Open-Plan Room' }[room.shape] || 'Custom Room';
  const area = room.width * room.depth;
  const footprint = (items || []).reduce((s, it) => {
    const pr = products.find((p) => p.id === it.productId);
    const d = pr && pr.dimensions;
    return s + (d ? d.width * d.depth : 0);
  }, 0);
  const usedPct = area ? Math.min(100, Math.round((footprint / area) * 100)) : 0;
  const cells = [
    ['Room', shapeLabel],
    ['Width', `${room.width.toFixed(1)} m`],
    ['Depth', `${room.depth.toFixed(1)} m`],
    ['Area', `${area.toFixed(1)} m²`],
    ['Ceiling', `${room.height.toFixed(2)} m`],
    ['Pieces', String((items || []).length)],
    ['Used space', `${usedPct}%`],
    ['Selected', selectedProduct ? selectedProduct.name : '—'],
  ];
  return (
    <div className="hidden md:flex flex-wrap items-center gap-x-9 gap-y-3 rounded-2xl bg-paper border border-stone/25 px-6 py-4">
      {cells.map(([label, value]) => (
        <div key={label} className="flex flex-col">
          <span className="meta-label text-stone-deep/55 text-[0.56rem]">{label}</span>
          <span className="text-sm text-ink font-medium tabular-nums truncate max-w-[160px]">{value}</span>
        </div>
      ))}
    </div>
  );
}

function Workspace({
  room, items, products, selectedItem, selectedProduct,
  onAddProduct, onSelectItem, onMove, onRotate, onColor, onDelete,
  onChangeRoom, onSave, onConsultation, onDuplicate,
  onAddOpening, onUpdateOpening, onRemoveOpening, onSetMaterial,
}) {
  const { t, lang } = useT();
  const [leftOpen, setLeftOpen] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches);
  const [rightOpen, setRightOpen] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches);
  const [rightTab, setRightTab] = useState('catalog'); // 'catalog' | 'props'

  // Selecting a piece in the scene pulls Properties forward automatically.
  useEffect(() => {
    if (selectedItem?.uid) setRightTab('props');
  }, [selectedItem?.uid]);

  // The workspace is a true fullscreen app surface: lock page scroll
  // behind it while it's mounted, restore on unmount.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  // Escape clears the current selection — standard design-tool behaviour.
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onSelectItem(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSelectItem]);

  /* Bottom-bar numbers ------------------------------------------------ */
  const usedPct = useMemo(() => {
    const usedM2 = items.reduce((acc, item) => {
      const p = products.find((x) => x.id === item.productId);
      return p ? acc + p.dimensions.width * p.dimensions.depth : acc;
    }, 0);
    return Math.min(100, Math.round((usedM2 / room.areaM2) * 100));
  }, [items, products, room.areaM2]);

  // Clearance from the selected piece to the nearest wall (rotation-aware AABB).
  const wallGap = useMemo(() => {
    if (!selectedItem || !selectedProduct) return null;
    const [x, , z] = selectedItem.position;
    const r = selectedItem.rotation || 0;
    const c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r));
    const hw = (c * selectedProduct.dimensions.width + s * selectedProduct.dimensions.depth) / 2;
    const hd = (s * selectedProduct.dimensions.width + c * selectedProduct.dimensions.depth) / 2;
    const gaps = [room.width / 2 - x - hw, x + room.width / 2 - hw, room.depth / 2 - z - hd, z + room.depth / 2 - hd];
    return Math.max(0, Math.min(...gaps));
  }, [selectedItem, selectedProduct, room]);

  return (
    <div className="fixed inset-0 z-[70] bg-bone text-ink flex flex-col" dir={lang === 'ar' ? 'rtl' : 'ltr'}>

      {/* ── Top bar ─────────────────────────────────────────────── */}
      <header className="h-14 shrink-0 border-b border-stone/20 bg-paper/95 backdrop-blur-sm flex items-center gap-4 px-4">
        <button
          onClick={onChangeRoom}
          className="text-stone-deep hover:text-crimson transition-colors text-[0.68rem] tracking-[0.3em] uppercase active:scale-95 focus:outline-none focus-visible:text-crimson whitespace-nowrap"
        >
          ← {t('planner.workspace.back')}
        </button>
        <span className="w-px h-6 bg-stone/25" />
        <div className="flex items-baseline gap-3 min-w-0">
          <span className="font-display text-base truncate">{roomName(room, t)}</span>
          <span className="hidden lg:inline text-xs italic text-stone-deep truncate">{roomDesc(room, t)}</span>
        </div>

        <div className="ms-auto flex items-center gap-2">
          <button
            onClick={onSave}
            className="px-4 py-2 border border-stone-deep text-stone-deep text-[0.66rem] tracking-[0.28em] uppercase hover:border-ink hover:text-ink hover:bg-paper transition-all duration-300 active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson whitespace-nowrap"
          >
            ⌂ {t('planner.workspace.save')}
          </button>
          <button
            onClick={onConsultation}
            className="relative overflow-hidden group px-4 py-2 bg-ink text-bone text-[0.66rem] tracking-[0.28em] uppercase transition-all duration-300 active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson whitespace-nowrap"
          >
            <span className="absolute inset-0 bg-crimson translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]" />
            <span className="relative z-10">▲ {t('planner.workspace.consult')}</span>
          </button>
        </div>
      </header>

      {/* ── Main: left rail · viewport · right rail ─────────────── */}
      <div className="relative flex flex-1 min-h-0">

        {/* Left rail — Room & Structure */}
        {leftOpen && (
          <aside className="w-[296px] shrink-0 bg-paper border-e border-stone/20 flex flex-col min-h-0 max-md:absolute max-md:inset-y-0 max-md:start-0 max-md:z-30 max-md:shadow-2xl">
            <div className="px-4 pt-4 pb-3 border-b border-stone/15 shrink-0 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 rounded-lg bg-ink text-bone px-3 py-2 text-[0.62rem] tracking-[0.2em] uppercase">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21V8l9-5 9 5v13M3 21h18M9 21v-6h6v6M3 12h18" /></svg>
                {room.custom ? 'Room & Structure' : 'This Showroom'}
              </span>
              <button
                onClick={() => setLeftOpen(false)}
                title="Collapse panel"
                className="w-7 h-7 grid place-items-center rounded-md text-stone-deep hover:text-ink hover:bg-bone transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="rtl:rotate-180"><path d="m15 18-6-6 6-6" /></svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto min-h-0">
              {!room.custom ? (
                <ShowroomInventory
                  items={items}
                  products={products}
                  selectedItem={selectedItem}
                  onSelectItem={onSelectItem}
                />
              ) : (
              <RoomEditor
                room={room}
                onAddOpening={onAddOpening}
                onUpdateOpening={onUpdateOpening}
                onRemoveOpening={onRemoveOpening}
                onSetMaterial={onSetMaterial}
                onReset={onChangeRoom}
              />
              )}
            </div>
          </aside>
        )}

        {/* Center — the 3D viewport, edge to edge */}
        <div className="relative flex-1 min-w-0 bg-bone-warm overflow-hidden">
          <PlannerScene
            room={room}
            items={items}
            products={products}
            selectedItemId={selectedItem?.uid || null}
            onSelectItem={onSelectItem}
            showGrid={false}
          />

          {/* Interactive hint badge */}
          <div className="absolute bottom-4 start-4 z-10 flex items-center gap-3 px-4 py-2 bg-ink/55 border border-bone/15 backdrop-blur-md rounded-full pointer-events-none">
            <span className="relative flex h-1.5 w-1.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-bone opacity-70" />
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-bone" />
            </span>
            <span className="text-[0.62rem] tracking-meta uppercase text-bone/90">
              {t('planner.workspace.hint')}
            </span>
          </div>

          {/* Reopen buttons when a rail is collapsed */}
          {!leftOpen && (
            <button
              onClick={() => setLeftOpen(true)}
              title="Room & Structure"
              className="absolute top-4 start-4 z-10 flex items-center gap-2 px-3 py-2 bg-paper/90 backdrop-blur-sm border border-stone/25 rounded-lg text-[0.62rem] tracking-[0.2em] uppercase text-stone-deep hover:text-ink hover:border-ink transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21V8l9-5 9 5v13M3 21h18M9 21v-6h6v6M3 12h18" /></svg>
              Room
            </button>
          )}
          {!rightOpen && (
            <button
              onClick={() => setRightOpen(true)}
              title="Catalogue & Properties"
              className="absolute top-4 end-4 z-10 flex items-center gap-2 px-3 py-2 bg-paper/90 backdrop-blur-sm border border-stone/25 rounded-lg text-[0.62rem] tracking-[0.2em] uppercase text-stone-deep hover:text-ink hover:border-ink transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
              Catalogue
            </button>
          )}
        </div>

        {/* Right rail — tabbed Catalogue / Properties */}
        {rightOpen && (
          <aside className="w-[352px] shrink-0 bg-paper border-s border-stone/20 flex flex-col min-h-0 max-lg:absolute max-lg:inset-y-0 max-lg:end-0 max-lg:z-30 max-lg:shadow-2xl max-lg:max-w-[88vw]">
            <div className="shrink-0 border-b border-stone/15 flex items-stretch">
              <RailTab
                active={rightTab === 'catalog'}
                onClick={() => setRightTab('catalog')}
                label="Catalogue"
                icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>}
              />
              <RailTab
                active={rightTab === 'props'}
                onClick={() => setRightTab('props')}
                label={t('planner.props.title') || 'Properties'}
                dot={!!selectedItem}
                icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>}
              />
              <button
                onClick={() => setRightOpen(false)}
                title="Collapse panel"
                className="w-10 grid place-items-center text-stone-deep hover:text-ink hover:bg-bone transition-colors border-s border-stone/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="rtl:rotate-180"><path d="m9 18 6-6-6-6" /></svg>
              </button>
            </div>
            <div className="flex-1 min-h-0 flex flex-col">
              {rightTab === 'catalog' ? (
                <CatalogPanel products={products} onAdd={onAddProduct} selectedProduct={selectedProduct} />
              ) : (
                <PropertiesPanel
                  room={room}
                  item={selectedItem}
                  product={selectedProduct}
                  onMove={onMove}
                  onRotate={onRotate}
                  onColor={onColor}
                  onDelete={onDelete}
                  onDuplicate={onDuplicate}
                />
              )}
            </div>
          </aside>
        )}
      </div>

      {/* ── Bottom status bar ───────────────────────────────────── */}
      <footer className="h-11 shrink-0 border-t border-stone/20 bg-paper/95 backdrop-blur-sm flex items-center gap-x-6 px-4 overflow-x-auto whitespace-nowrap text-[0.78rem]">
        <BarStat lbl={t('planner.stats.width')} val={`${room.width.toFixed(1)} m`} />
        <BarStat lbl={t('planner.stats.depth')} val={`${room.depth.toFixed(1)} m`} />
        <BarStat lbl={t('planner.stats.area')} val={`${room.areaM2.toFixed(1)} m²`} />
        <BarStat lbl={t('planner.stats.height')} val={`${room.height.toFixed(1)} m`} />
        <span className="w-px h-5 bg-stone/25 shrink-0" />
        <BarStat lbl={t('planner.stats.count')} val={items.length} />
        <span className="inline-flex items-center gap-2 shrink-0">
          <span className="meta-label text-stone-deep/70 text-[0.6rem]">{t('planner.stats.used')}</span>
          <span className="text-ink font-medium">{usedPct}%</span>
          <span className="inline-block w-14 h-1 bg-stone/20 relative overflow-hidden rounded-full">
            <span
              className="absolute inset-y-0 start-0 transition-[width] duration-300"
              style={{
                width: `${usedPct}%`,
                background: usedPct < 70 ? '#a89b8c' : usedPct < 90 ? '#b89968' : '#a6202d',
              }}
            />
          </span>
        </span>
        {selectedProduct && (
          <>
            <span className="w-px h-5 bg-stone/25 shrink-0" />
            <BarStat
              lbl={t('planner.stats.selected')}
              val={`${resolveName(selectedProduct, t, lang)} · ${selectedProduct.dimensions.width.toFixed(2)} × ${selectedProduct.dimensions.depth.toFixed(2)} m`}
            />
            {wallGap != null && (
              <BarStat lbl={t('planner.stats.wallgap') || 'Wall gap'} val={`${wallGap.toFixed(2)} m`} />
            )}
          </>
        )}

        {/* Step indicator */}
        <span className="ms-auto inline-flex items-center gap-4 text-[0.62rem] tracking-[0.24em] uppercase text-stone-deep shrink-0 ps-6">
          <StepDot done lbl={t('planner.step1')} />
          <StepDot done={items.length > 0} lbl={t('planner.step2')} />
          <StepDot done={items.length > 0 && !!selectedItem} lbl={t('planner.step3')} />
          <StepDot lbl={t('planner.step4')} />
        </span>
      </footer>
    </div>
  );
}

/* Inventory of the curated showroom scene: every placed piece, with its
   studio photo, selectable directly from the rail. Replaces the dead
   "editable on custom rooms" notice that wasted the whole left rail on
   template rooms. */
function ShowroomInventory({ items, products, selectedItem, onSelectItem }) {
  const { t, lang } = useT();
  const rows = items.map((it) => ({ it, p: products.find((x) => x.id === it.productId) })).filter((r) => r.p);
  return (
    <div className="px-3 py-3">
      <p className="px-1 pb-3 text-[0.6rem] uppercase tracking-[0.24em] text-stone-deep/70">
        {rows.length} curated pieces — tap to inspect
      </p>
      <div className="space-y-1.5">
        {rows.map(({ it, p }) => {
          const active = selectedItem?.uid === it.uid;
          return (
            <button
              key={it.uid}
              onClick={() => onSelectItem(active ? null : it.uid)}
              className={`group flex w-full items-center gap-3 rounded-xl border p-2 text-start transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson ${
                active ? 'border-crimson bg-bone shadow-sm' : 'border-stone/15 bg-bone/40 hover:border-stone/40 hover:bg-bone'
              }`}
            >
              <span className="grid h-12 w-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-white">
                {p.image ? (
                  <img src={p.image} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                ) : (
                  <span className="font-display text-base text-stone-deep/50">{resolveName(p, t, lang).charAt(0)}</span>
                )}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[0.8rem] text-ink">{resolveName(p, t, lang)}</span>
                <span className="block text-[0.62rem] uppercase tracking-[0.14em] text-stone-deep/70">
                  {p.dimensions.width.toFixed(2)} × {p.dimensions.depth.toFixed(2)} m
                </span>
              </span>
              {active && <span className="ms-auto me-1 h-1.5 w-1.5 shrink-0 rounded-full bg-crimson" />}
            </button>
          );
        })}
      </div>
      <p className="px-1 pt-4 text-[0.68rem] italic leading-relaxed text-stone-deep/60">
        Finishes, windows &amp; doors are editable on custom rooms — start one from the Custom Room builder.
      </p>
    </div>
  );
}

function RailTab({ active, onClick, label, icon, dot }) {
  return (
    <button
      onClick={onClick}
      className={`relative flex-1 inline-flex items-center justify-center gap-2 py-3 text-[0.64rem] tracking-[0.22em] uppercase transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson ${
        active ? 'text-ink bg-bone' : 'text-stone-deep hover:text-ink'
      }`}
    >
      {icon}
      <span>{label}</span>
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-crimson" />}
      <span className={`absolute bottom-0 inset-x-3 h-[2px] transition-colors ${active ? 'bg-crimson' : 'bg-transparent'}`} />
    </button>
  );
}

function BarStat({ lbl, val }) {
  return (
    <span className="inline-flex items-baseline gap-2 shrink-0">
      <span className="meta-label text-stone-deep/70 text-[0.6rem]">{lbl}</span>
      <span className="text-ink font-medium">{val}</span>
    </span>
  );
}

function StepDot({ done, lbl }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`w-2 h-2 rounded-full ${done ? 'bg-crimson' : 'bg-stone/30'}`} />
      <span className={done ? 'text-ink' : ''}>{lbl}</span>
    </span>
  );
}

/* ─────────────────────────────────────────────────────────────────
   CUSTOM ROOM BUILDER — the primary way in. Pick a shape, set the
   dimensions, add doors/windows, and generate an EMPTY room shell
   (walls/floor/ceiling/openings only). The customer furnishes it
   manually from the catalogue.
   ───────────────────────────────────────────────────────────────── */
const ROOM_SHAPES = [
  { id: 'rectangle', label: 'Rectangle' },
  { id: 'square', label: 'Square' },
  { id: 'l-shape', label: 'L-Shape' },
  { id: 'open-plan', label: 'Open Plan' },
  { id: 'corner', label: 'Corner Room' },
];
const WALLS = [{ id: 'back', label: 'Back' }, { id: 'left', label: 'Left' }, { id: 'right', label: 'Right' }];
const FT = 0.3048;
// which walls physically exist (and so can take an opening) per shape
const availableWalls = (shape) => {
  if (shape === 'rectangle' || shape === 'square') return ['back', 'left', 'right'];
  if (shape === 'open-plan') return ['back'];
  return ['back', 'left']; // corner, l-shape
};

// Finish palettes (mirror the 3D material maps)
const WALL_OPTS = [['ivory', '#f2ecdd', 'Ivory'], ['cream', '#f5efe2', 'Cream'], ['beige', '#e7dbc5', 'Beige'], ['taupe', '#d7c6ac', 'Taupe'], ['white', '#f6f4ef', 'White'], ['soft-grey', '#dad8d1', 'Soft Grey']];
const FLOOR_OPTS = [['light-oak', '#d6bd96', 'Light Oak'], ['oak', '#b98a52', 'Oak'], ['chevron', '#a87f4d', 'Chevron'], ['walnut', '#6e4a2f', 'Walnut'], ['porcelain', '#dad6cf', 'Porcelain'], ['stone', '#bdb6aa', 'Stone'], ['marble', '#e9e6df', 'Marble']];
const CEIL_OPTS = [['white', '#f6f4ef', 'White'], ['ivory', '#f2ecdd', 'Ivory']];
const WIN_FRAME_OPTS = [['white', '#eceae3', 'White'], ['black', '#1d1b18', 'Black'], ['walnut', '#4a3a2a', 'Walnut'], ['oak', '#b58c54', 'Oak'], ['dark-bronze', '#41372c', 'Dark Bronze']];
const DOOR_COLOR_OPTS = [['white', '#ece9e1', 'White'], ['black', '#1d1b18', 'Black'], ['oak', '#c2a06a', 'Oak'], ['walnut', '#4a3a2a', 'Walnut'], ['dark-wood', '#33291d', 'Dark Wood']];
const DOOR_STYLES = [['single', 'Single'], ['double', 'Double'], ['sliding', 'Sliding'], ['glass', 'Glass']];
const WIN_MATERIALS = [['matte', 'Matte'], ['aluminium', 'Aluminium'], ['wood', 'Wood']];

function Swatch({ hex, active, onClick, title }) {
  return (
    <button
      type="button" title={title} onClick={onClick}
      className={`w-8 h-8 rounded-full border-2 transition-all duration-200 active:scale-90 ${active ? 'border-ink scale-110 shadow' : 'border-stone/30 hover:border-stone-deep'}`}
      style={{ background: hex }}
    />
  );
}

const newOpeningId2 = () => 'o' + Math.random().toString(36).slice(2, 8);
// One-click architectural starter templates — each is an empty, furnish-ready
// shell (shape + real-world dimensions + finishes + openings with depth).
const ARCH_TEMPLATES = [
  {
    id: 'living', name: 'Modern Living Room', shape: 'rectangle', width: 5.6, depth: 4.6, height: 2.85,
    wallColor: 'ivory', floorMaterial: 'light-oak', ceilingColor: 'white',
    openings: [
      { kind: 'window', wall: 'back', pos: 0.36, width: 2.2, height: 1.5, sill: 0.5, frameColor: 'black', frameMaterial: 'aluminium' },
      { kind: 'window', wall: 'left', pos: 0.6, width: 1.4, height: 1.4, sill: 0.9, frameColor: 'black', frameMaterial: 'aluminium' },
      { kind: 'door', wall: 'right', pos: 0.8, width: 1.0, height: 2.1, style: 'single', color: 'oak' },
    ],
  },
  {
    id: 'bedroom', name: 'Luxury Bedroom', shape: 'rectangle', width: 4.6, depth: 4.2, height: 2.7,
    wallColor: 'cream', floorMaterial: 'oak', ceilingColor: 'white',
    openings: [
      { kind: 'window', wall: 'back', pos: 0.5, width: 1.9, height: 1.4, sill: 0.7, frameColor: 'white', frameMaterial: 'matte' },
      { kind: 'door', wall: 'left', pos: 0.2, width: 0.95, height: 2.05, style: 'single', color: 'walnut' },
    ],
  },
  {
    id: 'dining', name: 'Dining Room', shape: 'rectangle', width: 5.0, depth: 4.0, height: 2.95,
    wallColor: 'white', floorMaterial: 'marble', ceilingColor: 'white',
    openings: [
      { kind: 'window', wall: 'back', pos: 0.3, width: 1.6, height: 1.7, sill: 0.4, frameColor: 'dark-bronze', frameMaterial: 'aluminium' },
      { kind: 'window', wall: 'back', pos: 0.72, width: 1.6, height: 1.7, sill: 0.4, frameColor: 'dark-bronze', frameMaterial: 'aluminium' },
    ],
  },
  {
    id: 'open', name: 'Open-Plan Loft', shape: 'open-plan', width: 7.2, depth: 5.2, height: 3.1,
    wallColor: 'ivory', floorMaterial: 'light-oak', ceilingColor: 'white',
    openings: [
      { kind: 'window', wall: 'back', pos: 0.5, width: 3.0, height: 1.9, sill: 0.4, frameColor: 'black', frameMaterial: 'aluminium' },
    ],
  },
  {
    id: 'lshape', name: 'L-Shape Living', shape: 'l-shape', width: 6.2, depth: 5.0, height: 2.9,
    wallColor: 'taupe', floorMaterial: 'walnut', ceilingColor: 'ivory',
    openings: [
      { kind: 'window', wall: 'back', pos: 0.4, width: 2.0, height: 1.5, sill: 0.6, frameColor: 'walnut', frameMaterial: 'wood' },
      { kind: 'door', wall: 'left', pos: 0.3, width: 1.0, height: 2.1, style: 'sliding', color: 'oak' },
    ],
  },
  {
    id: 'studio', name: 'Compact Studio', shape: 'square', width: 4.0, depth: 4.0, height: 2.7,
    wallColor: 'soft-grey', floorMaterial: 'light-oak', ceilingColor: 'white',
    openings: [
      { kind: 'window', wall: 'back', pos: 0.5, width: 1.5, height: 1.3, sill: 0.9, frameColor: 'white', frameMaterial: 'matte' },
      { kind: 'door', wall: 'left', pos: 0.25, width: 0.9, height: 2.05, style: 'single', color: 'white' },
    ],
  },
];

function CustomRoomBuilder({ onCreate }) {
  const [unit, setUnit] = useState('m');
  const [shape, setShape] = useState('rectangle');
  const [width, setWidth] = useState('5.0');
  const [depth, setDepth] = useState('4.2');
  const [height, setHeight] = useState('2.7');
  const [wallColor, setWallColor] = useState('ivory');
  const [floorMaterial, setFloorMaterial] = useState('oak');
  const [ceilingColor, setCeilingColor] = useState('white');
  // openings are part of room creation (step 3); refined live in the planner after
  const [openings, setOpenings] = useState([
    { id: 'w0', kind: 'window', wall: 'back', pos: 0.5, width: 1.6, height: 1.3, sill: 0.9, frameColor: 'white', frameMaterial: 'matte' },
  ]);
  const newId = () => 'o' + Math.random().toString(36).slice(2, 8);
  const addWindow = () => setOpenings((p) => [...p, { id: newId(), kind: 'window', wall: availableWalls(shape)[0] || 'back', pos: 0.5, width: 1.6, height: 1.3, sill: 0.9, frameColor: 'white', frameMaterial: 'matte' }]);
  const addDoor = () => setOpenings((p) => [...p, { id: newId(), kind: 'door', wall: availableWalls(shape)[0] || 'back', pos: 0.3, width: 0.95, height: 2.05, style: 'single', color: 'oak' }]);
  const updOpening = (id, patch) => setOpenings((p) => p.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  const rmOpening = (id) => setOpenings((p) => p.filter((o) => o.id !== id));
  const pickShape = (s) => {
    setShape(s);
    const avail = availableWalls(s);
    setOpenings((p) => p.map((o) => (avail.includes(o.wall) ? o : { ...o, wall: avail[0] || 'back' })));
  };

  // Apply a one-click architectural starter template.
  const applyTemplate = (tpl) => {
    setUnit('m');
    setShape(tpl.shape);
    setWidth(String(tpl.width));
    setDepth(String(tpl.depth));
    setHeight(String(tpl.height));
    setWallColor(tpl.wallColor);
    setFloorMaterial(tpl.floorMaterial);
    setCeilingColor(tpl.ceilingColor);
    const avail = availableWalls(tpl.shape);
    setOpenings(tpl.openings
      .filter((o) => avail.includes(o.wall))
      .map((o) => ({ id: newOpeningId2(), ...o })));
  };

  const isSquare = shape === 'square';
  const toM = (v) => (unit === 'ft' ? v * FT : v);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const fmt = (m) => (unit === 'ft' ? `${(m / FT).toFixed(1)} ft` : `${m.toFixed(1)} m`);

  const wM = clamp(toM(parseFloat(width) || 0), 2.4, 15);
  const dM = isSquare ? wM : clamp(toM(parseFloat(depth) || 0), 2.4, 15);
  const areaM2 = (shape === 'l-shape' ? 0.75 : 1) * wM * dM;
  const areaSqFt = Math.round(areaM2 * 10.7639);

  function create() {
    const hM = clamp(toM(parseFloat(height) || 0), 2.2, 4.5);
    const shapeLabel = ROOM_SHAPES.find((s) => s.id === shape)?.label || 'Room';
    onCreate({
      id: 'custom',
      custom: true,
      name: `${shapeLabel} Room`,
      desc: `${shapeLabel} · ${fmt(wM)} × ${fmt(dM)} · ${fmt(hM)} ceiling`,
      shape,
      type: 'custom',
      mood: 'bright',
      width: wM,
      depth: dM,
      height: hM,
      areaM2,
      areaSqFt,
      wallColor,
      floorMaterial,
      ceilingColor,
      // doors & windows defined during creation; refined live in the planner.
      // NO furniture — the room is created empty and the customer places everything.
      openings,
    });
  }

  const numCls = 'w-full bg-bone border border-stone/30 px-3 py-2.5 text-base text-ink focus:outline-none focus:border-ink transition-colors disabled:opacity-50';
  const pill = (active) =>
    `px-3.5 py-2 text-[0.66rem] tracking-[0.16em] uppercase border transition-all duration-200 active:scale-95 ${
      active ? 'bg-ink text-bone border-ink' : 'bg-paper text-stone-deep border-stone/30 hover:border-ink'
    }`;
  const step = (n, label) => (
    <div className="flex items-center gap-2.5 mb-3">
      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-ink text-bone text-[0.6rem] font-mono">{n}</span>
      <span className="meta-label text-stone-deep/80">{label}</span>
    </div>
  );

  return (
    <div className="relative bg-paper border border-stone/25 p-7 md:p-9" style={{ boxShadow: '0 2px 14px rgba(10,8,6,0.05)' }}>
      <div className="flex items-start justify-between gap-4 flex-wrap mb-8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 mb-3 bg-bone border border-crimson/30">
            <span className="w-1.5 h-1.5 rounded-full bg-crimson" />
            <span className="text-[0.6rem] tracking-[0.3em] uppercase text-crimson font-medium">Custom Room</span>
          </div>
          <h3 className="font-display text-2xl leading-tight">Create your room</h3>
          <p className="text-sm text-stone-deep/85 mt-1">Shape, size, then doors &amp; windows. The room is created <span className="text-ink">empty</span> — you place every piece of furniture yourself.</p>
        </div>
        <div className="inline-flex border border-stone/30 overflow-hidden text-[0.62rem] tracking-[0.2em] uppercase">
          {['m', 'ft'].map((u) => (
            <button key={u} onClick={() => setUnit(u)} className={`px-4 py-2 transition-colors ${unit === u ? 'bg-ink text-bone' : 'bg-paper text-stone-deep hover:text-ink'}`}>
              {u === 'm' ? 'Meters' : 'Feet'}
            </button>
          ))}
        </div>
      </div>

      {/* 0 — starter templates */}
      <div className="mb-8">
        {step('✦', 'Start from a template')}
        <div className="flex flex-wrap gap-2">
          {ARCH_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => applyTemplate(tpl)}
              className="px-3.5 py-2 text-[0.66rem] tracking-[0.12em] uppercase border bg-paper text-stone-deep border-stone/30 hover:border-ink hover:text-ink transition-all duration-200 active:scale-95"
            >
              {tpl.name}
            </button>
          ))}
        </div>
        <p className="text-xs text-stone-deep/55 italic mt-2">Sets shape, size, finishes &amp; openings — then tweak anything below.</p>
      </div>

      {/* 1 — shape */}
      <div className="mb-8">
        {step(1, 'Room shape')}
        <div className="flex flex-wrap gap-2">
          {ROOM_SHAPES.map((rs) => (
            <button key={rs.id} onClick={() => pickShape(rs.id)} className={pill(shape === rs.id)}>{rs.label}</button>
          ))}
        </div>
      </div>

      {/* 2 — dimensions */}
      <div className="mb-8">
        {step(2, 'Dimensions')}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block">
            <span className="meta-label text-stone-deep/70 mb-2 block">Width ({unit})</span>
            <input type="number" inputMode="decimal" min="2" max="15" step="0.1" value={width} onChange={(e) => setWidth(e.target.value)} className={numCls} />
          </label>
          <label className="block">
            <span className="meta-label text-stone-deep/70 mb-2 block">Depth ({unit}){isSquare && ' · = width'}</span>
            <input type="number" inputMode="decimal" min="2" max="15" step="0.1" value={isSquare ? width : depth} onChange={(e) => setDepth(e.target.value)} disabled={isSquare} className={numCls} />
          </label>
          <label className="block">
            <span className="meta-label text-stone-deep/70 mb-2 block">Ceiling height ({unit})</span>
            <input type="number" inputMode="decimal" min="2" max="6" step="0.1" value={height} onChange={(e) => setHeight(e.target.value)} className={numCls} />
          </label>
        </div>
      </div>

      {/* 3 — openings */}
      <div className="mb-8">
        {step(3, 'Add openings')}
        <div className="flex flex-wrap gap-2 mb-4 items-center">
          <button type="button" onClick={addWindow} className={pill(false)}>+ Window</button>
          <button type="button" onClick={addDoor} className={pill(false)}>+ Door</button>
          <span className="text-xs text-stone-deep/55 italic">drag &amp; restyle later inside the planner</span>
        </div>
        {openings.length === 0 && <p className="text-xs text-stone-deep/60 italic mb-1">No doors or windows — the room will have solid walls.</p>}
        <div className="space-y-2.5">
          {openings.map((o) => {
            const wallOpts = WALLS.filter((w) => availableWalls(shape).includes(w.id));
            return (
              <div key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-bone border border-stone/25 px-3.5 py-2.5">
                <span className="text-[0.64rem] tracking-[0.18em] uppercase text-ink font-medium w-16">{o.kind === 'window' ? 'Window' : 'Door'}</span>
                <select value={o.wall} onChange={(e) => updOpening(o.id, { wall: e.target.value })} className="bg-paper border border-stone/30 px-2 py-1 text-xs focus:outline-none focus:border-ink">
                  {wallOpts.map((w) => <option key={w.id} value={w.id}>{w.label} wall</option>)}
                </select>
                <label className="flex items-center gap-2 text-[0.6rem] uppercase tracking-[0.1em] text-stone-deep/70">
                  Pos
                  <input type="range" min="0" max="1" step="0.01" value={o.pos} onChange={(e) => updOpening(o.id, { pos: parseFloat(e.target.value) })} className="accent-crimson w-24 cursor-pointer" />
                </label>
                <label className="flex items-center gap-2 text-[0.6rem] uppercase tracking-[0.1em] text-stone-deep/70">
                  Width
                  <input type="range" min="0.6" max="3.5" step="0.05" value={o.width} onChange={(e) => updOpening(o.id, { width: parseFloat(e.target.value) })} className="accent-crimson w-20 cursor-pointer" />
                </label>
                {o.kind === 'door' && (
                  <select value={o.style} onChange={(e) => updOpening(o.id, { style: e.target.value })} className="bg-paper border border-stone/30 px-2 py-1 text-xs focus:outline-none focus:border-ink">
                    {DOOR_STYLES.map(([id, lab]) => <option key={id} value={id}>{lab}</option>)}
                  </select>
                )}
                <button type="button" onClick={() => rmOpening(o.id)} className="ml-auto text-stone-deep hover:text-crimson text-xl leading-none active:scale-90" title="Remove">×</button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4 — finishes */}
      <div className="mb-8">
        {step(4, 'Finishes')}
        <div className="space-y-4">
          <div className="flex items-center gap-4 flex-wrap">
            <span className="meta-label text-stone-deep/60 w-16">Walls</span>
            <div className="flex gap-2.5">{WALL_OPTS.map(([id, hex, label]) => <Swatch key={id} hex={hex} title={label} active={wallColor === id} onClick={() => setWallColor(id)} />)}</div>
          </div>
          <div className="flex items-center gap-4 flex-wrap">
            <span className="meta-label text-stone-deep/60 w-16">Floor</span>
            <div className="flex gap-2.5">{FLOOR_OPTS.map(([id, hex, label]) => <Swatch key={id} hex={hex} title={label} active={floorMaterial === id} onClick={() => setFloorMaterial(id)} />)}</div>
          </div>
          <div className="flex items-center gap-4 flex-wrap">
            <span className="meta-label text-stone-deep/60 w-16">Ceiling</span>
            <div className="flex gap-2.5">{CEIL_OPTS.map(([id, hex, label]) => <Swatch key={id} hex={hex} title={label} active={ceilingColor === id} onClick={() => setCeilingColor(id)} />)}</div>
          </div>
        </div>
      </div>

      {/* 4 — create */}
      <div className="flex items-center justify-between gap-5 flex-wrap pt-5 border-t border-stone/15">
        <div className="text-sm text-stone-deep">
          <span className="font-semibold text-ink">{fmt(wM)} × {fmt(dM)}</span>
          <span className="mx-2 text-stone/40">·</span>
          <span className="font-mono text-xs">{areaM2.toFixed(1)} m² · {areaSqFt} ft²</span>
        </div>
        <button
          onClick={create}
          className="relative overflow-hidden group px-7 py-3 bg-ink text-bone text-[0.72rem] tracking-[0.3em] uppercase transition-all duration-300 active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
        >
          <span className="absolute inset-0 bg-crimson translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]" />
          <span className="relative z-10">Create Room →</span>
        </button>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────
   ROOM EDITOR — live finishes + add / position / resize windows and
   doors with per-opening options. Every change updates the 3D room
   instantly (no refresh).
   ───────────────────────────────────────────────────────────────── */
function Range({ label, value, min, max, step, onChange, suffix }) {
  const v = typeof value === 'number' ? value : 0;
  return (
    <label className="block">
      <div className="flex justify-between text-[0.6rem] tracking-[0.1em] uppercase text-stone-deep/70 mb-1">
        <span>{label}</span><span className="font-mono text-ink">{v.toFixed(2)}{suffix || ''}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={v}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-crimson cursor-pointer"
      />
    </label>
  );
}

function Collapsible({ title, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-t border-stone/15">
      <button type="button" onClick={() => setOpen((o) => !o)} className="w-full flex items-center justify-between px-5 py-3.5 text-left hover:bg-bone/40 transition-colors">
        <span className="meta-label text-stone-deep/80">{title}</span>
        <svg className={`text-stone-deep/55 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && <div className="px-5 pb-5">{children}</div>}
    </div>
  );
}

function DimInput({ label, value, min, max, onCommit }) {
  const [v, setV] = useState(String(value));
  useEffect(() => { setV(String(value)); }, [value]);
  const commit = () => {
    let n = parseFloat(v);
    if (Number.isNaN(n)) { setV(String(value)); return; }
    n = Math.round(Math.min(max, Math.max(min, n)) * 100) / 100;
    onCommit(n); setV(String(n));
  };
  return (
    <label className="flex items-center justify-between gap-3">
      <span className="meta-label text-stone-deep/60">{label}</span>
      <span className="flex items-center gap-1.5">
        <input
          type="number" value={v} min={min} max={max} step={0.1}
          onChange={(e) => setV(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
          className="w-20 bg-bone border border-stone/30 rounded-lg px-2.5 py-1.5 text-sm text-ink text-right focus:outline-none focus:border-ink transition-colors"
        />
        <span className="text-xs text-stone-deep/50 w-3">m</span>
      </span>
    </label>
  );
}

function RoomEditor({ room, onAddOpening, onUpdateOpening, onRemoveOpening, onSetMaterial, onReset }) {
  if (!room?.custom) {
    return (
      <div className="p-6 text-sm text-stone-deep/80 leading-relaxed">
        Finishes, windows &amp; doors and dimensions can be edited on <span className="text-ink">custom rooms</span>. Start one from the Custom Room builder to edit it live here.
      </div>
    );
  }
  const walls = availableWalls(room.shape);
  const wallOpts = WALLS.filter((w) => walls.includes(w.id));
  const H = room.height;
  const openings = room.openings || [];
  const firstWall = walls[0] || 'back';

  const addWindow = () => onAddOpening({ kind: 'window', wall: firstWall, pos: 0.5, width: 1.6, height: 1.3, sill: 0.9, frameColor: 'white', frameMaterial: 'matte' });
  const addDoor = () => onAddOpening({ kind: 'door', wall: firstWall, pos: 0.3, width: 0.95, height: 2.05, style: 'single', color: 'oak' });

  const matRow = (label, opts, current, key) => (
    <div className="flex items-center gap-3 flex-wrap">
      <span className="meta-label text-stone-deep/60 w-16">{label}</span>
      <div className="flex gap-2">{opts.map(([id, hex, lab]) => <Swatch key={id} hex={hex} title={lab} active={current === id} onClick={() => onSetMaterial(key, id)} />)}</div>
    </div>
  );

  const selCls = 'bg-bone border border-stone/30 rounded-lg px-2 py-1.5 text-xs text-ink focus:outline-none focus:border-ink';

  return (
    <div className="pb-1">
      {/* Surfaces — always visible */}
      <div className="px-5 pt-5 pb-5 space-y-3">
        {matRow('Walls', WALL_OPTS, room.wallColor, 'wallColor')}
        {matRow('Floors', FLOOR_OPTS, room.floorMaterial, 'floorMaterial')}
        {matRow('Ceilings', CEIL_OPTS, room.ceilingColor, 'ceilingColor')}
        <div className="flex items-center gap-3 pt-1">
          <span className="meta-label text-stone-deep/60 w-16">Feature</span>
          <button
            onClick={() => onSetMaterial('featureWall', room.featureWall === false)}
            className={`px-3 py-1.5 text-[0.6rem] tracking-[0.16em] uppercase border rounded-lg transition-colors active:scale-95 ${room.featureWall === false ? 'border-stone/30 text-stone-deep hover:border-ink hover:text-ink' : 'bg-ink text-bone border-ink'}`}
            title="Fluted-oak feature wall on a blank wall"
          >
            {room.featureWall === false ? 'Feature wall off' : 'Fluted oak ✓'}
          </button>
        </div>
      </div>

      {/* Windows & Doors — collapsible */}
      <Collapsible title="Windows & Doors" defaultOpen>
        <div className="flex gap-2 mb-4">
          <button onClick={addWindow} className="flex-1 px-3 py-2 border border-stone/30 rounded-lg text-[0.62rem] tracking-[0.18em] uppercase text-stone-deep hover:border-ink hover:text-ink transition-colors active:scale-95">+ Window</button>
          <button onClick={addDoor} className="flex-1 px-3 py-2 border border-stone/30 rounded-lg text-[0.62rem] tracking-[0.18em] uppercase text-stone-deep hover:border-ink hover:text-ink transition-colors active:scale-95">+ Door</button>
        </div>

        {openings.length === 0 && <p className="text-xs text-stone-deep/60 italic">No openings yet — add a window or door above.</p>}

        <div className="space-y-4">
          {openings.map((o) => (
            <div key={o.id} className="border border-stone/20 rounded-xl bg-bone-warm/40 p-3.5">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[0.66rem] tracking-[0.2em] uppercase text-ink font-medium">{o.kind === 'window' ? 'Window' : 'Door'}</span>
                <button onClick={() => onRemoveOpening(o.id)} className="text-stone-deep hover:text-crimson text-xl leading-none active:scale-90" title="Remove">×</button>
              </div>

              <div className="flex items-center gap-2 mb-3">
                <span className="text-[0.6rem] tracking-[0.1em] uppercase text-stone-deep/60">Wall</span>
                <select value={o.wall} onChange={(e) => onUpdateOpening(o.id, { wall: e.target.value })} className={selCls}>
                  {wallOpts.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
                </select>
              </div>

              <div className="space-y-2.5">
                <Range label="Position" value={o.pos ?? 0.5} min={0} max={1} step={0.01} onChange={(v) => onUpdateOpening(o.id, { pos: v })} />
                <Range label="Width" value={o.width ?? 1.4} min={0.6} max={3.5} step={0.05} suffix="m" onChange={(v) => onUpdateOpening(o.id, { width: v })} />
                <Range label="Height" value={o.height ?? (o.kind === 'door' ? 2.05 : 1.3)} min={o.kind === 'door' ? 1.8 : 0.6} max={o.kind === 'door' ? Math.min(2.4, H - 0.1) : 2.2} step={0.05} suffix="m" onChange={(v) => onUpdateOpening(o.id, { height: v })} />
                {o.kind === 'window' && (
                  <Range label="Sill height" value={o.sill ?? 0.9} min={0} max={Math.max(0.1, H - (o.height ?? 1.3) - 0.1)} step={0.05} suffix="m" onChange={(v) => onUpdateOpening(o.id, { sill: v })} />
                )}
              </div>

              {o.kind === 'window' ? (
                <div className="mt-3 space-y-2.5">
                  <div className="flex items-start gap-2 flex-wrap">
                    <span className="text-[0.6rem] tracking-[0.1em] uppercase text-stone-deep/60 w-14 mt-1.5">Frame</span>
                    <div className="flex gap-1.5 flex-wrap">{WIN_FRAME_OPTS.map(([id, hex, lab]) => <Swatch key={id} hex={hex} title={lab} active={(o.frameColor || 'white') === id} onClick={() => onUpdateOpening(o.id, { frameColor: id })} />)}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[0.6rem] tracking-[0.1em] uppercase text-stone-deep/60 w-14">Material</span>
                    <select value={o.frameMaterial || 'matte'} onChange={(e) => onUpdateOpening(o.id, { frameMaterial: e.target.value })} className={selCls}>
                      {WIN_MATERIALS.map(([id, lab]) => <option key={id} value={id}>{lab}</option>)}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="mt-3 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[0.6rem] tracking-[0.1em] uppercase text-stone-deep/60 w-14">Style</span>
                    <select value={o.style || 'single'} onChange={(e) => onUpdateOpening(o.id, { style: e.target.value })} className={selCls}>
                      {DOOR_STYLES.map(([id, lab]) => <option key={id} value={id}>{lab}</option>)}
                    </select>
                  </div>
                  <div className="flex items-start gap-2 flex-wrap">
                    <span className="text-[0.6rem] tracking-[0.1em] uppercase text-stone-deep/60 w-14 mt-1.5">Colour</span>
                    <div className="flex gap-1.5 flex-wrap">{DOOR_COLOR_OPTS.map(([id, hex, lab]) => <Swatch key={id} hex={hex} title={lab} active={(o.color || 'oak') === id} onClick={() => onUpdateOpening(o.id, { color: id })} />)}</div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </Collapsible>

      {/* Room dimensions — collapsible, rebuilds the room live */}
      <Collapsible title="Room dimensions">
        <div className="space-y-3">
          <DimInput label="Width" value={room.width} min={2.4} max={14} onCommit={(n) => onSetMaterial('width', n)} />
          <DimInput label="Depth" value={room.depth} min={2.4} max={14} onCommit={(n) => onSetMaterial('depth', n)} />
          <DimInput label="Ceiling" value={room.height} min={2.3} max={4.2} onCommit={(n) => onSetMaterial('height', n)} />
          <p className="text-[0.62rem] text-stone-deep/50 leading-relaxed pt-1">Editing a dimension rebuilds the room live; openings scale with their walls.</p>
        </div>
      </Collapsible>

      {/* Reset */}
      <div className="border-t border-stone/15 p-5">
        <button onClick={onReset} className="w-full py-2.5 rounded-xl bg-bone border border-stone/30 text-[0.62rem] tracking-[0.22em] uppercase text-ink hover:bg-ink hover:text-bone transition-colors active:scale-[0.98]">
          Reset Room
        </button>
      </div>
    </div>
  );
}
