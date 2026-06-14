/* =====================================================================
   modelRegistry.js
   ---------------------------------------------------------------------
   Per-product 3D-model OVERRIDES, keyed by product id.

   This is the highest-priority hook in the model-resolution chain
   (see productModels.js → resolveModel):

       PRODUCT_MODELS[id]  ▸  SUBCATEGORY_MODEL  ▸  CATEGORY_MODEL  ▸  null

   Use it to pin one specific GLB to one specific SKU. Two common cases:

     1. Ship your OWN Home Center export. Drop the file in
        /public/models and register it here:
            'hatra-sectional': { path: '/models/hatra-sectional.glb', yaw: 0 }
        (`yaw`, in radians, rotates the model to face into the room.)

     2. Point a SKU at a different library model than its subcategory
        default. Anything you add here wins over the category-level
        defaults defined in productModels.js.

   It is intentionally EMPTY by default: every product already resolves
   to a sensible model (a real PBR GLB for seating, or the detailed
   in-house primitive built from the product's real dimensions for
   everything else), so nothing here is required — this map is purely
   for per-SKU fine-tuning.

   The loader (FurniturePiece → GLBModel) fits whatever model resolves to
   the product's real-world dimensions, enables shadows, and tunes
   materials for the room's lighting. If a model is missing or fails to
   load, the in-house primitive renders instead — so the planner never
   breaks and no product ever disappears.
   ===================================================================== */

export const PRODUCT_MODELS = {
  // Empty by default — add per-SKU overrides here, e.g.
  // 'tigris-bed': { path: '/models/tigris-bed.glb', yaw: 0 },
};

/* OPTION A — one real model for an entire SUBCATEGORY. Drop the .glb in
   /public/models and uncomment/add the matching line. Every product in
   that subcategory then renders it, refit to each SKU's dimensions.
   Subcategory names must match the catalogue exactly (see catalog.js). */
export const SUBCATEGORY_MODELS = {
  // 'Coffee Tables': { path: '/models/coffee-table.glb', yaw: 0 },
  // 'Dining Tables': { path: '/models/dining-table.glb', yaw: 0 },
  // 'King Beds':     { path: '/models/bed.glb', yaw: 0 },
  // 'Wardrobes':     { path: '/models/wardrobe.glb', yaw: 0 },
  // 'TV Units':      { path: '/models/tv-unit.glb', yaw: 0 },
};

/* Coarser fallback — one real model for a whole CATEGORY. Valid category
   keys: sofa · chair · table · bed · cabinet · lighting · decor. */
export const CATEGORY_MODELS = {
  // bed:   { path: '/models/bed.glb', yaw: 0 },
  // table: { path: '/models/table.glb', yaw: 0 },
};
