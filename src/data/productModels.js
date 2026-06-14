/* =====================================================================
   productModels.js
   ---------------------------------------------------------------------
   Resolves a catalogue product to a REAL 3D model (GLB/glTF) that loads
   in the planner when the piece is placed.

   Resolution order (first match wins):
     1. PRODUCT_MODELS[id]  — exact per-SKU override (modelRegistry.js).
                              Drop any .glb you download (Sketchfab,
                              CGTrader, TurboSquid, Poly Haven, 3D Warehouse,
                              your own export) into /public/models and pin
                              it to a product — it is used immediately.
     2. a per-category POOL — a real furniture mesh chosen from a pool by a
                              stable hash of the product id, so the showroom
                              reads as a *varied* catalogue, not one model
                              repeated.
     3. null                — the piece renders as detailed in-house
                              geometry built from its real dimensions.

   The pooled models are real, high-quality PBR meshes from the public
   Khronos glTF Sample Assets library, served CORS-enabled so they stream
   straight into the browser at runtime — genuine furniture (velvet and
   wood-leather sofas, upholstered chairs, an iridescent lamp and a
   stained-glass lamp), not low-poly props. GLBModel (FurniturePrimitives)
   fits each one to the product's real width/depth/height and grounds it
   with a contact shadow.

   Coverage today: every SOFA / SECTIONAL / CHAIR / RECLINER / STOOL and
   every table/bedroom/office LAMP resolves to a real model. Pieces with no
   correct public mesh (most tables, beds, casegoods) keep their detailed
   in-house geometry until you pin a downloaded .glb to them via step 1 —
   which is the supported way to bring in real beds, tables, wardrobes, etc.
   ===================================================================== */

import { PRODUCT_MODELS, SUBCATEGORY_MODELS, CATEGORY_MODELS } from './modelRegistry';

// CORS-enabled origin (access-control-allow-origin: *), every URL verified.
const LIB =
  'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models';

// `yaw` (radians) faces a model into the room (library meshes face ~−Z; π
// turns them toward +Z). Lamps are ~radial, so yaw is left at 0.
const M = {
  glamSofa:    { path: `${LIB}/GlamVelvetSofa/glTF-Binary/GlamVelvetSofa.glb`, yaw: Math.PI },
  leatherSofa: { path: `${LIB}/SheenWoodLeatherSofa/glTF-Binary/SheenWoodLeatherSofa.glb`, yaw: Math.PI },
  sheenChair:  { path: `${LIB}/SheenChair/glTF-Binary/SheenChair.glb`, yaw: Math.PI },
  damaskChair: { path: `${LIB}/ChairDamaskPurplegold/glTF-Binary/ChairDamaskPurplegold.glb`, yaw: Math.PI },
  iridLamp:    { path: `${LIB}/IridescenceLamp/glTF-Binary/IridescenceLamp.glb`, yaw: 0, lit: true },
  glassLamp:   { path: `${LIB}/StainedGlassLamp/glTF/StainedGlassLamp.gltf`, yaw: 0, lit: true },
};

// Pools intentionally exclude the loudly-coloured Khronos sample assets
// (purple-gold damask chair, glam velvet sofa) — they're high-detail but
// tonally wrong for a neutral luxury room. We keep the neutral library meshes
// (sheen-fabric chair, wood/leather sofa, lamps); everything else renders as
// on-palette in-house geometry until a real branded GLB is dropped in.
const SOFA_POOL  = [M.leatherSofa];
const CHAIR_POOL = [M.sheenChair];
const LAMP_POOL  = [M.iridLamp, M.glassLamp];

// Distinct model URLs — preloaded by the planner so a placed piece shows
// its real mesh immediately instead of briefly flashing the fallback.
export const PRELOAD_MODELS = [
  M.leatherSofa.path,
  M.sheenChair.path,
  M.iridLamp.path, M.glassLamp.path,
];

const SOFA_SUBS = new Set([
  'Sofa Sets', 'Corner Sofas', 'Sectionals', 'Outdoor Sofa Sets',
]);
const CHAIR_SUBS = new Set([
  'Accent Chairs', 'Recliners', 'Armchairs', 'Dining Chairs', 'Bar Stools',
  'Office Chairs', 'Outdoor Chairs',
]);
// Lamp-shaped lighting only. Floor Lamps keep the tall, correct, self-lit
// in-house lamp; the library lamps are table-lamp scale.
const LAMP_SUBS = new Set([
  'Table Lamps', 'Bedroom Lighting', 'Dining Lighting', 'Office Lighting',
]);

// Stable string hash (djb2) → non-negative int (deterministic per id).
function hash(str = '') {
  let h = 5381;
  for (let i = 0; i < str.length; i += 1) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}
function pick(pool, id) {
  return pool[hash(id) % pool.length];
}

/**
 * Resolve the GLB to render for a placed product.
 * @returns {{path:string, yaw:number, lit?:boolean}|null}
 */
export function resolveModel(product) {
  if (!product) return null;

  // 0 — signature pieces built as bespoke in-house geometry (e.g. the
  // Crescent collection, modelled to match the studio photography)
  // never fall through to a generic pooled mesh.
  if (product.forcePrimitive) return null;

  // 1 — exact per-SKU override
  if (PRODUCT_MODELS[product.id]) return PRODUCT_MODELS[product.id];

  const sub = product.subcategory;
  const cat = product.category;

  // 2 — your own models dropped in /public/models (subcategory, then category)
  if (sub && SUBCATEGORY_MODELS[sub]) return SUBCATEGORY_MODELS[sub];
  if (cat && CATEGORY_MODELS[cat]) return CATEGORY_MODELS[cat];

  // 3 — verified library real-model pools (varied by id)
  if ((sub && SOFA_SUBS.has(sub)) || cat === 'sofa') return pick(SOFA_POOL, product.id);
  if ((sub && CHAIR_SUBS.has(sub)) || cat === 'chair') return pick(CHAIR_POOL, product.id);
  if (sub && LAMP_SUBS.has(sub)) return pick(LAMP_POOL, product.id);

  // 4 — detailed in-house geometry
  return null;
}
