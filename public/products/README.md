# Product photography — `public/products/`

This folder holds the **real product photographs** shown as catalogue
thumbnails in the showroom. Every product in the catalogue points at a
file in here by a fixed, predictable name:

```
/products/<product-id>.jpg
```

So the product whose `id` is `sentinel-sofa` shows `/products/sentinel-sofa.jpg`,
`hilla-table-lamp` shows `/products/hilla-table-lamp.jpg`, and so on.

You do **not** edit any code to add photos. Drop a correctly-named image
in this folder and it appears automatically.

---

## How to add your Home Center photos

1. Open **`_manifest.json`** in this folder. It lists all 286 products:

   ```json
   { "id": "sentinel-sofa", "file": "sentinel-sofa.jpg",
     "name": "Sentinel Sofa", "room": "Living Room", "subcategory": "Sofa Sets" }
   ```

   The `file` field is the exact filename the app looks for.

2. For each product, save its photo with that **exact filename** into this
   folder (`public/products/`). Filenames are case-sensitive.

3. Rebuild (`npm run build`) or just refresh `npm run dev` — the new photos
   show immediately. No code changes, no re-import.

### Tips for catalogue-grade thumbnails
- **Format:** `.jpg` (the manifest expects `.jpg`). If you must use PNG/WebP,
  rename to `.jpg` only if it is actually a JPEG, otherwise tell us and we'll
  switch the extension the catalogue looks for.
- **Aspect ratio:** the card image area is **4 : 3** (landscape). Shoot or crop
  to roughly 1200 × 900 px for crisp results on retina screens.
- **Background:** white-sweep product shots or warm styled-showroom shots both
  work — match the Home Center / West Elm / Crate & Barrel look (beige, cream,
  taupe, walnut, soft natural light, real shadows).
- **Weight:** keep each file under ~300 KB (export at ~80% quality) so the
  catalogue stays fast with hundreds of products.

---

## What shows before a photo is added

Until a product's `.jpg` exists, the card shows a **clean, on-brand placeholder**
(a tasteful tinted shape in the product's colour) — never a broken-image icon
and never a blank card. As soon as you drop the real photo in, it replaces the
placeholder automatically.

The 12 original signature pieces already ship with photography in this folder;
the rest are awaiting your Home Center product shots.

---

## Thumbnail vs. 3D model — they are separate

- **Catalogue thumbnail** = the real **photograph** in this folder.
- **Placed piece in the 3D planner** = a real **3D model**. Seating
  (sofas, accent/dining/office/outdoor chairs) loads a real PBR GLB; every
  other piece renders as detailed in-house 3D geometry built from the
  product's real width / depth / height.

To attach your own GLB to a specific product, see
`src/data/modelRegistry.js` (drop the `.glb` in `public/models/` and add one
line). That is independent of the photos here.
