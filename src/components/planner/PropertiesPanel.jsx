/* =====================================================================
   PropertiesPanel.jsx
   ---------------------------------------------------------------------
   The right sidebar in the planner. Two states:
     • Nothing selected → friendly empty state pointing at the library
     • Item selected → controls for that item:
         · 4-way nudge pad (left/right/forward/back, 0.25 m steps)
         · two rotation buttons (±45°)
         · colour swatches (if the product has multiple)
         · delete button
         · live position + rotation readout

   Movement is clamped to the room bounds (with a small margin) so
   items can't be pushed through walls.
   ===================================================================== */

import { useEffect, useState } from 'react';
import { useT } from '../../i18n/LanguageContext';
import { resolveName } from '../../data/catalog';

/* Studio photography block — main shot plus angle thumbnails when the
   product ships a multi-angle gallery (the Home Center library). */
function ProductGallery({ product }) {
  const shots = product.gallery?.length ? product.gallery : product.image ? [product.image] : [];
  const [idx, setIdx] = useState(0);
  useEffect(() => setIdx(0), [product.id]);
  if (!shots.length) return null;
  return (
    <div className="px-5 pt-4">
      <div className="overflow-hidden rounded-xl border border-stone/15 bg-white">
        <img src={shots[Math.min(idx, shots.length - 1)]} alt="" className="aspect-[4/3] w-full object-cover" />
      </div>
      {shots.length > 1 && (
        <div className="mt-2 grid grid-cols-4 gap-2">
          {shots.map((s, i) => (
            <button
              key={s}
              onClick={() => setIdx(i)}
              className={`overflow-hidden rounded-lg border bg-white transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson ${
                i === idx ? 'border-crimson' : 'border-stone/15 opacity-75 hover:opacity-100'
              }`}
            >
              <img src={s} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const NUDGE = 0.25;             // metres per arrow click
const ROTATE_STEP = Math.PI / 4; // 45 degrees

export default function PropertiesPanel({
  room, item, product, onMove, onRotate, onColor, onDelete, onDuplicate,
}) {
  const { t, lang } = useT();

  if (!item || !product) {
    return (
      <aside className="bg-bone h-full min-h-0 flex flex-col items-center justify-center text-center px-6 gap-4">
        <div className="w-12 h-12 rounded-full border border-stone/30 flex items-center justify-center text-stone-deep">
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </div>
        <div className="meta-label text-stone-deep">{t('planner.props.empty.lbl')}</div>
        <p className="text-sm text-stone-deep/75 leading-relaxed max-w-[220px]">
          {t('planner.props.empty.text')}
        </p>
      </aside>
    );
  }

  // Compute clamping bounds — keep items at least 30 cm inside walls.
  const halfW = room.width / 2 - 0.3;
  const halfD = room.depth / 2 - 0.3;

  function clampedMove(dx, dz) {
    const [x, y, z] = item.position;
    const nx = Math.max(-halfW, Math.min(halfW, x + dx));
    const nz = Math.max(-halfD, Math.min(halfD, z + dz));
    onMove(item.uid, nx - x, nz - z);
  }

  const rotDeg = Math.round((item.rotation * 180 / Math.PI) % 360);
  const currentColor = product.colors.find((c) => c.id === item.colorId) || product.colors[0];

  return (
    <aside className="bg-bone h-full min-h-0 flex flex-col overflow-hidden">
      <header className="px-5 py-4 border-b border-stone/20">
        <div className="meta-label text-stone-deep mb-1">
          <span className="font-display text-base text-crimson normal-case tracking-normal mr-2">iii.</span>
          {t('planner.props.title')}
        </div>
        <h4 className="text-base font-medium text-ink leading-tight">{resolveName(product, t, lang)}</h4>
        <p className="text-xs text-stone-deep/85">{product.material}</p>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto pb-5 space-y-6">
        <ProductGallery product={product} />
        <div className="px-5 space-y-6">
        {/* ─── Move pad ─── */}
        <div>
          <div className="meta-label mb-3 text-stone-deep/80">{t('planner.props.move')}</div>
          <div className="grid grid-cols-3 gap-1.5 w-[160px] mx-auto">
            <div />
            <NudgeBtn onClick={() => clampedMove(0, -NUDGE)} label="↑" />
            <div />
            <NudgeBtn onClick={() => clampedMove(-NUDGE, 0)} label="←" />
            <div className="flex items-center justify-center text-[0.62rem] tracking-meta uppercase text-stone-deep/70">
              {NUDGE}m
            </div>
            <NudgeBtn onClick={() => clampedMove(NUDGE, 0)} label="→" />
            <div />
            <NudgeBtn onClick={() => clampedMove(0, NUDGE)} label="↓" />
            <div />
          </div>
          <p className="text-[0.65rem] tracking-wide text-stone-deep/70 text-center mt-3 font-mono">
            x: {item.position[0].toFixed(2)}m · z: {item.position[2].toFixed(2)}m
          </p>
        </div>

        {/* ─── Rotate ─── */}
        <div>
          <div className="meta-label mb-3 text-stone-deep/80">{t('planner.props.rotate')}</div>
          <div className="flex gap-2">
            <NudgeBtn onClick={() => onRotate(item.uid, -ROTATE_STEP)} label="↺" wide />
            <div className="flex-1 flex items-center justify-center text-xs font-mono text-stone-deep">
              {rotDeg}°
            </div>
            <NudgeBtn onClick={() => onRotate(item.uid, ROTATE_STEP)} label="↻" wide />
          </div>
        </div>

        {/* ─── Color ─── */}
        {product.colors.length > 1 && (
          <div>
            <div className="flex items-baseline justify-between mb-3">
              <div className="meta-label text-stone-deep/80">{t('planner.props.color')}</div>
              <div className="text-xs italic text-stone-deep">{currentColor.id}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              {product.colors.map((c) => {
                const active = item.colorId === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => onColor(item.uid, c.id)}
                    title={c.id}
                    aria-pressed={active}
                    className="relative w-8 h-8 rounded-full transition-transform duration-200 hover:scale-110 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson focus-visible:ring-offset-2 focus-visible:ring-offset-bone"
                    style={{ background: c.hex }}
                  >
                    <span className={`absolute -inset-1 rounded-full border border-crimson transition-opacity duration-200 ${active ? 'opacity-100' : 'opacity-0'}`} />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ─── Dimensions readout ─── */}
        <div className="pt-2 border-t border-stone/20">
          <div className="meta-label mb-2 text-stone-deep/80">{t('planner.props.dims')}</div>
          <dl className="space-y-1 text-xs font-mono text-stone-deep">
            <DimRow lbl={t('planner.dim.w')} val={product.dimensions.width} />
            <DimRow lbl={t('planner.dim.d')} val={product.dimensions.depth} />
            <DimRow lbl={t('planner.dim.h')} val={product.dimensions.height} />
          </dl>
        </div>
        </div>
      </div>

      {/* Duplicate + Delete */}
      <div className="m-5 mt-3 shrink-0 grid grid-cols-2 gap-2.5">
        {onDuplicate && (
          <button
            onClick={() => onDuplicate(item.uid)}
            className="px-3 py-3 border border-stone-deep/50 text-stone-deep text-[0.68rem] tracking-[0.22em] uppercase hover:border-ink hover:text-ink hover:bg-bone-warm transition-all duration-300 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
          >
            ⧉ {t('planner.props.duplicate') || 'Duplicate'}
          </button>
        )}
        <button
          onClick={() => onDelete(item.uid)}
          className={`px-3 py-3 border border-crimson/40 text-crimson text-[0.68rem] tracking-[0.22em] uppercase hover:bg-crimson hover:text-bone transition-all duration-300 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson ${onDuplicate ? '' : 'col-span-2'}`}
        >
          × {t('planner.props.delete')}
        </button>
      </div>
    </aside>
  );
}

function NudgeBtn({ onClick, label, wide }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center justify-center bg-paper border border-stone/30 text-ink hover:border-ink hover:bg-bone-warm transition-all duration-200 active:scale-90 focus:outline-none focus-visible:ring-1 focus-visible:ring-crimson
        ${wide ? 'flex-1 py-2.5 text-lg' : 'aspect-square text-lg'}`}
    >
      {label}
    </button>
  );
}

function DimRow({ lbl, val }) {
  return (
    <div className="flex justify-between">
      <dt className="text-stone-deep/70">{lbl}</dt>
      <dd>{val.toFixed(2)} m</dd>
    </div>
  );
}
