/* =====================================================================
   MeasurementsPanel.jsx
   ---------------------------------------------------------------------
   A small slab of numbers above the 3D viewport: room dimensions,
   total area, ceiling height, furniture count, and an approximate
   "used space" percentage based on summed item footprints.

   The percentage is a rough overlap-ignoring estimate. It's a guide,
   not a measurement — that's enough for users planning a room.
   ===================================================================== */

import { useMemo } from 'react';
import { useT } from '../../i18n/LanguageContext';
import { resolveName } from '../../data/catalog';

export default function MeasurementsPanel({ room, items, products, selectedItem }) {
  const { t, lang } = useT();

  // Sum each item's footprint in m². Approximate; doesn't subtract overlaps.
  const usedM2 = useMemo(() => {
    return items.reduce((acc, item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return acc;
      const { width, depth } = product.dimensions;
      return acc + (width * depth);
    }, 0);
  }, [items, products]);

  const usedPct = Math.min(100, Math.round((usedM2 / room.areaM2) * 100));

  const selectedProduct = selectedItem
    ? products.find((p) => p.id === selectedItem.productId)
    : null;

  // Clearance from the selected piece to the nearest wall (rotation-aware AABB).
  const wallGap = useMemo(() => {
    if (!selectedItem || !selectedProduct) return null;
    const [x, , z] = selectedItem.position;
    const r = selectedItem.rotation || 0;
    const c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r));
    const hw = (c * selectedProduct.dimensions.width + s * selectedProduct.dimensions.depth) / 2;
    const hd = (s * selectedProduct.dimensions.width + c * selectedProduct.dimensions.depth) / 2;
    const W = room.width, D = room.depth;
    const gaps = [W / 2 - x - hw, x + W / 2 - hw, D / 2 - z - hd, z + D / 2 - hd];
    return Math.max(0, Math.min(...gaps));
  }, [selectedItem, selectedProduct, room]);

  return (
    <div className="bg-bone border border-stone/20 px-6 py-4 flex flex-wrap items-center gap-x-8 gap-y-3 text-sm">
      <Stat lbl={t('planner.stats.width')} val={`${room.width.toFixed(1)} m`} />
      <Stat lbl={t('planner.stats.depth')} val={`${room.depth.toFixed(1)} m`} />
      <Stat lbl={t('planner.stats.area')}  val={`${room.areaM2.toFixed(1)} m² · ${room.areaSqFt} ft²`} />
      <Stat lbl={t('planner.stats.height')} val={`${room.height.toFixed(1)} m`} />
      <span className="hidden md:inline w-px h-6 bg-stone/30" />
      <Stat lbl={t('planner.stats.count')}  val={items.length} />
      <Stat
        lbl={t('planner.stats.used')}
        val={(
          <span className="inline-flex items-center gap-2">
            <span>{usedPct}%</span>
            <span className="inline-block w-16 h-1 bg-stone/20 relative overflow-hidden rounded-full">
              <span
                className="absolute inset-y-0 left-0 transition-[width] duration-300"
                style={{
                  width: `${usedPct}%`,
                  background: usedPct < 70 ? '#a89b8c' : usedPct < 90 ? '#b89968' : '#a6202d',
                }}
              />
            </span>
          </span>
        )}
      />
      {selectedProduct && (
        <>
          <span className="hidden md:inline w-px h-6 bg-stone/30" />
          <Stat
            lbl={t('planner.stats.selected')}
            val={`${resolveName(selectedProduct, t, lang)} · ${(selectedProduct.dimensions.width).toFixed(2)} × ${(selectedProduct.dimensions.depth).toFixed(2)} m`}
          />
          {wallGap != null && (
            <Stat lbl={t('planner.stats.wallgap') || 'Wall gap'} val={`${wallGap.toFixed(2)} m`} />
          )}
        </>
      )}
    </div>
  );
}

function Stat({ lbl, val }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="meta-label text-stone-deep/70 text-[0.62rem]">{lbl}</span>
      <span className="text-ink font-medium text-[0.85rem]">{val}</span>
    </div>
  );
}
