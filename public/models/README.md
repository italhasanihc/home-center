# 3D models — `public/models/`

This is where **real furniture 3D models** live. The planner already loads
real PBR models for **every sofa, sectional, chair, recliner, stool, and
table/accent lamp** straight from a public CORS-enabled library, with full
catalogue variety. This folder is how you bring in real models for the
remaining categories (beds, tables, dressers, wardrobes, TV units, etc.)
or override any specific product with your own model.

You do not need a 3D background to do this — just download a `.glb` and drop
it here.

---

## Where to get models (free / CC, web-ready)

Use the **glTF / GLB** format (single-file `.glb` is easiest). Good sources:

- **Sketchfab** — filter by *Downloadable* + *glTF*; lots of CC-BY furniture.
- **Poly Haven** — CC0, high-quality PBR (`https://polyhaven.com/models`).
- **CGTrader / TurboSquid** — filter for free + glTF.
- **Khronos Sample Assets** — the library this app already uses.

Pick **realistic, PBR, properly-scaled** models (avoid low-poly/game props).
Real-world scale doesn't have to be exact — the planner refits every model
to the product's catalogue width / depth / height automatically.

---

## Option A — one model for a whole category (no code, fastest)

1. Save the file with a category name, e.g. `bed.glb`, `coffee-table.glb`.
2. Open `src/data/modelRegistry.js` and add it under the category block
   (a couple of example lines are already there to copy).

Every product in that category then renders your model, refit to each SKU's
dimensions.

## Option B — a specific model for one product (per-SKU)

1. Drop the file here, e.g. `tigris-bed.glb`.
2. In `src/data/modelRegistry.js`:

   ```js
   export const PRODUCT_MODELS = {
     'tigris-bed': { path: '/models/tigris-bed.glb', yaw: 0 },
   };
   ```

`yaw` (radians) rotates the model to face into the room — use `Math.PI` if a
piece faces the wrong way, or `Math.PI/2` to turn it 90°.

---

## How loading behaves

- The model is **refit** to the product's real dimensions and **grounded**
  with a contact shadow, so it sits naturally and never floats.
- Materials pick up the room's warm image-based lighting (reflections, AO).
- If a file is missing or fails to load, the planner falls back to the
  detailed in-house geometry for that piece — it never breaks.

`luxury-armchair.glb` (used by the landing showcase) already lives here as a
working example of a real model in the project.
