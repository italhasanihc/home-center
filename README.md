# Home Center — MVP

A premium digital showroom for **Home Center · Al Hasani** — a luxury interactive furniture house operating in Iraq since 1999.

Built with **React + Vite + Tailwind + Framer Motion + React Three Fiber**. Bilingual (English + Arabic with RTL). Mobile-responsive.

---

## ✨ What's inside

| Section | What it is |
|---|---|
| **Hero** | Cinematic opener with a `Since 1999` eyebrow, two-line display title, dual CTAs (Explore Rooms / Start 3D Experience), atmospheric blurred orbs |
| **The Atelier** | A live React Three Fiber 3D scene of the *Sentinel Chair*. Drag to rotate, scroll to zoom. Six finish swatches × six material types. Editorial product card beside it |
| **Room Inspirations** | Asymmetric grid of five rooms (Living, Bedroom, Dining, Office, Outdoor). Each card has a sliding crimson rule, lifting title, rotating arrow on hover |
| **AI Room Studio** | Working UI prototype — upload (with real preview), room type, six aesthetic directions, Compose Vision with a 4-step loading sequence, before/after card with draggable divider, prototype badges throughout |
| **Room Planner** | A real IKEA-style room planner. 21 filterable empty-room templates (9 filter groups, 7 shape variants) with real metric/imperial measurements, a 3D workspace with a category-tabbed product library (12 furniture pieces), an item properties panel (move, rotate, recolour, delete), a measurements bar, Save Design (localStorage), and Request Consultation (modal form) |
| **Footer** | Brand lockup, Houses / Atelier / Visit columns, legacy line, copyright |
| **Navbar** | Brand mark (chevron + wordmark in Italiana display serif), 5 anchor links, EN · عربي toggle |

---

## 🚀 Running in VS Code

### 1. Prerequisites

Install **Node.js 18 or newer** if you don't have it: <https://nodejs.org>

Check from a terminal:
```bash
node --version    # should show v18.x or higher
npm --version
```

### 2. Open the project

In VS Code: **File → Open Folder…** → select the `home-center-mvp` folder.

Recommended VS Code extensions (suggested, not required):
- **Tailwind CSS IntelliSense** (`bradlc.vscode-tailwindcss`)
- **ES7+ React/Redux/React-Native snippets** (`dsznajder.es7-react-js-snippets`)

### 3. Install dependencies

Open the integrated terminal: **Terminal → New Terminal** (or `` Ctrl+` `` / `` Cmd+` ``).

```bash
npm install
```

This pulls down React, Three.js, R3F, drei, Framer Motion, Tailwind, Vite, etc. Takes about a minute.

### 4. Start the dev server

```bash
npm run dev
```

You'll see:
```
  VITE v5.x.x  ready in 412 ms

  ➜  Local:   http://localhost:5173/
  ➜  press h to show help
```

It opens the browser automatically. Edits to any file hot-reload instantly.

### 5. Build for production

```bash
npm run build
npm run preview   # serves the production build locally to test it
```

The output goes to `dist/` — upload that folder anywhere static (Vercel, Netlify, S3, your own server).

---

## 📁 Project structure

```
home-center-mvp/
├── index.html                       ← Vite entry, loads Google Fonts
├── package.json
├── vite.config.js
├── tailwind.config.js               ← brand palette as design tokens
├── postcss.config.js
├── public/
│   └── models/                      ← drop .glb furniture models here
└── src/
    ├── main.jsx                     ← React mount point
    ├── App.jsx                      ← composes provider + sections
    ├── index.css                    ← Tailwind directives + global utilities
    ├── i18n/
    │   ├── translations.js          ← all bilingual content (EN + AR)
    │   └── LanguageContext.jsx      ← provider + useT() hook
    ├── data/
    │   ├── rooms.js                 ← 21 empty-room templates (filterable, shape-tagged)
    │   └── products.json            ← 12 furniture products
    ├── state/
    │   └── usePlanner.js            ← planner state hook (reducer + localStorage)
    ├── components/
    │   ├── Chevron.jsx              ← the brand logo mark (inline SVG)
    │   ├── Navbar.jsx                ← top nav with language switcher
    │   ├── ChairScene.jsx           ← the Atelier 3D scene
    │   └── planner/                  ← Room Planner pieces
    │       ├── PlannerScene.jsx       ← 3D room + placed furniture
    │       ├── FurniturePrimitives.jsx← all furniture primitive shapes
    │       ├── RoomThumbnail.jsx     ← CSS-rendered mini room
    │       ├── ProductLibrary.jsx    ← category-tabbed product sidebar
    │       ├── PropertiesPanel.jsx   ← move / rotate / colour / delete
    │       ├── MeasurementsPanel.jsx ← room stats + used-space bar
    │       └── ConsultationModal.jsx ← booking form modal
    └── sections/
        ├── Hero.jsx
        ├── Atelier.jsx              ← 3D viewer + product card
        ├── Rooms.jsx                ← five room inspiration cards
        ├── AIStudio.jsx             ← upload + style picker (prototype)
        ├── Planner.jsx              ← Room Planner orchestrator
        └── Footer.jsx
```

---

## 🎨 Brand palette

All colors are exposed as Tailwind classes (`bg-bone`, `text-crimson`, etc.) defined in `tailwind.config.js`. Edit there, never hard-code hex values inline.

| Token | Hex | Use |
|---|---|---|
| `ink` | `#14110e` | The warm "black" (no pure black anywhere) |
| `bone` | `#f4ede3` | The everyday warm ground |
| `paper` | `#faf7f1` | The lightest ivory — Studio + Rooms sections |
| `stone` | `#a89b8c` | The wordmark color — soft brand voice |
| `stone-deep` | `#8b7e6e` | Used on light backgrounds for emphasis |
| `gold` / `gold-deep` | `#b89968` / `#8f7548` | Muted brand gold accents |
| `walnut` / `charcoal` | `#4a3a2a` / `#2a241e` | Material finish tokens |
| `crimson` | `#a6202d` | **The brand seal.** Used like Hermès orange — section numbers, hover sweeps, the chair cushion, never as decoration |

Section rhythm: dark (Hero, Atelier, Footer) alternates with light (Rooms, Studio).

---

## 🌐 Bilingual (EN + AR)

Toggle in the navbar between **EN** and **عربي**. The toggle:

1. Updates `<html lang>` and `<html dir>` — CSS RTL flips activate automatically
2. Swaps every `t('key')` call through the dictionary
3. Persists the choice to `localStorage`

### Adding/editing text

**Always** edit `src/i18n/translations.js` — never hard-code strings in components.

Add both English and Arabic for every new key:

```js
'my.new.string': 'Compose with intention',    // in en {}
'my.new.string': 'ألِّف بقصد',                 // in ar {}
```

Then use it: `const { t } = useT(); <h2>{t('my.new.string')}</h2>`

Arabic typography:
- **Noto Kufi Arabic** for display headings (modern editorial Kufi)
- **IBM Plex Sans Arabic** for body
- Italic doesn't exist in Arabic — `<em>` maps to `font-weight: 600` automatically

---

## 🪑 The Room Planner

Open the *Room Planner* section (5th in the navbar) to enter the planner. The flow is four steps:

1. **Choose an empty room** — 21 templates with real measurements, filterable by room type and size, with seven shape variants (rectangular, square, wide, long, L-shape, open-plan, compact) (width × depth in metres, area in m² + ft², ceiling height).
2. **Add furniture** — the left sidebar shows the catalogue by category (sofa, chair, table, bed, cabinet, lighting, decor). Click *Add* to drop a piece at the room's centre.
3. **Arrange** — click any item in the 3D scene to select it. The right panel offers:
   * a 4-way move pad (0.25 m increments, clamped to room walls)
   * ±45° rotation
   * colour swatches (when the product offers them)
   * a delete button
4. **Save or consult** — top-right of the workspace. *Save Design* writes to `localStorage` (toast appears). *Request Consultation* opens a modal form.

### Adding a new room template

Edit `src/data/rooms.js` — append an entry:

```js
{
  id: 'my-room',
  nameKey: 'planner.room.myroom.name',
  descKey: 'planner.room.myroom.desc',
  mood: 'neutral',           // existing moods: neutral, open, bright, cozy, warm, peaceful, oasis, sunny
  width: 4.0, depth: 5.0,    // metres — drives 3D scale
  height: 2.7,
  areaM2: 20.0, areaSqFt: 215,
}
```

Then add `planner.room.myroom.name` and `planner.room.myroom.desc` to both EN and AR blocks in `src/i18n/translations.js`.

To add a brand-new mood (a colour palette no existing template uses), extend `MOOD_PALETTE` in `src/components/planner/RoomThumbnail.jsx` and `MOOD_WALL`/`MOOD_FLOOR` in `src/components/planner/PlannerScene.jsx`.

### Adding a new furniture product

Edit `src/data/products.json` — append an entry:

```json
{
  "id": "my-piece",
  "nameKey": "planner.product.my-piece.name",
  "category": "chair",
  "primitive": "chair",
  "dimensions": { "width": 0.7, "depth": 0.7, "height": 0.9 },
  "material": "Oak · Linen",
  "price": "from $1,800",
  "modelPath": "/models/my-piece.glb",
  "colors": [{ "id": "taupe", "hex": "#a89b8c" }]
}
```

Then add `planner.product.my-piece.name` to both EN and AR translations.

The `primitive` field maps to a 3D shape: `sofa`, `chair`, `table`, `bed`, `cabinet`, `lighting`, `decor-vase`, or `decor-rug`. To add a brand-new shape, add a builder function in `src/components/planner/FurniturePrimitives.jsx` and a key in the `BUILDERS` lookup.

### Adding GLB models

The primitives are placeholders. When you have real `.glb` files:

1. Drop them into `public/models/` matching each product's `modelPath`.
2. Open `src/components/planner/FurniturePrimitives.jsx`, uncomment the `useGLTF` import and the `GltfPiece` block at the bottom, then add a branch at the top of `FurniturePiece` to use `GltfPiece` when the file is available.

The properties panel, dimensions readout, and movement clamping all continue to work as long as the GLB respects each product's declared dimensions.

### Replacing CSS thumbnails with real images

The room picker uses CSS-rendered miniatures in `RoomThumbnail.jsx`. To swap in photography, replace the entire `return` body with an `<img />` tag:

```jsx
return (
  <img
    src={`/images/rooms/${mood}.jpg`}
    alt=""
    className="absolute inset-0 w-full h-full object-cover"
  />
);
```

Drop room photographs into `public/images/rooms/`. The card layout around the thumbnail stays the same.

### How localStorage saving works

The planner state hook (`src/state/usePlanner.js`) auto-persists every state change to `localStorage` under the key `hc.planner.v1`. The shape on disk matches the shape in state — no transformations.

* **Read on load** — `readInitial()` runs once when the hook mounts and rehydrates state.
* **Write on change** — a `useEffect` in the hook writes after every state update (the first write is skipped, since that's the initial-state-from-disk render).
* **Explicit save** — `actions.save()` stamps `lastSavedAt` so the UI can show a toast / "saved at" badge. It doesn't trigger a write — the auto-write does that.

### Connecting to a backend later

The hook is structured so you replace **only two functions** when the API arrives:

1. `readInitial()` in `usePlanner.js` — currently reads `localStorage`. Change it to fetch the saved design from your API on mount.
2. `save()` (the bound action) — currently just stamps the timestamp. Change it to `POST` the state to your endpoint.

The shape sent over the wire is `{ currentRoomId, items, selectedItemId, lastSavedAt }` — no transformation needed. The `items` array contains everything needed to reconstruct the design: `{ uid, productId, position, rotation, colorId }` per item.

The `ConsultationModal.jsx` form has a `handleSubmit` function with a commented-out fetch example showing where to wire the consultation endpoint.



The Sentinel Chair is currently built from parametric primitives (no asset needed). When you have a real `.glb` model:

1. Drop the file into `public/models/sentinel-chair.glb`

2. In `src/components/ChairScene.jsx`, replace the `<SentinelChair />` component with:

```jsx
import { useGLTF } from '@react-three/drei';

function GltfChair({ finishHex }) {
  const { scene } = useGLTF('/models/sentinel-chair.glb');
  // Optionally walk the scene graph and update materials based on finishHex
  return <primitive object={scene} />;
}
```

3. Preload it for snappier opens: `useGLTF.preload('/models/sentinel-chair.glb')`

The whole material/finish swatch UI continues to work as long as your GLB has a single body mesh whose material you mutate.

---

## 🔧 Customization quick reference

| Want to change… | Edit this file |
|---|---|
| Colors / palette | `tailwind.config.js` (only place) |
| Any text or copy | `src/i18n/translations.js` |
| Hero headline | `hero.title.l1` and `hero.title.l2` in `translations.js` |
| Adding a new inspiration room (the homepage cards) | `ROOMS` array in `src/sections/Rooms.jsx` + new keys in `translations.js` |
| Adding a new planner room template | `src/data/rooms.js` + new keys in `translations.js` |
| Adding a new furniture product | `src/data/products.json` + new keys in `translations.js` |
| Furniture finishes (Atelier) | `FINISHES` array in `src/sections/Atelier.jsx` |
| 3D lighting (Atelier) | `<directionalLight>` + `<pointLight>` in `src/components/ChairScene.jsx` |
| 3D lighting (Planner) | `<directionalLight>` + `<pointLight>` in `src/components/planner/PlannerScene.jsx` |
| Furniture primitive shapes | `src/components/planner/FurniturePrimitives.jsx` |
| Planner state shape / persistence | `src/state/usePlanner.js` |
| Section order or rhythm | `src/App.jsx` |

---

## 📦 Production notes

- Bundle size: ~350 KB gzipped (React + Three.js are the bulk). For a luxury 3D showroom this is fine — comparable sites (RH, B&B Italia) are 3–5× larger.
- Three.js renders at `dpr=[1,2]` — sharp on retina, capped to keep mobile GPUs happy.
- `OrbitControls` from drei is used as a managed component — no manual disposal needed.
- The AI Studio's `handleCompose` is a stub. Wire it to your API endpoint when ready — only that one function changes.

---

## License

© Al Hasani Group. All rights reserved.
