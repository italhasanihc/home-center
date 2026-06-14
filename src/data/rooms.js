/* =====================================================================
   rooms.js
   ---------------------------------------------------------------------
   Empty-room templates for the Room Planner — 21 entries spanning room
   types (living / bedroom / dining / office / outdoor / majlis),
   sizes (compact → large), and shapes (rectangular, square, wide,
   long, L-shape, open-plan, compact).

   Each entry:
     • id          — stable slug, used as React key + localStorage ref
     • nameKey     — i18n key for display name
     • descKey     — i18n key for the short italic descriptor under name
     • mood        — drives wall + floor palette (see PlannerScene)
     • category    — filter group ('living'|'bedroom'|'dining'|'office'
                     |'outdoor'|'majlis'|'compact'|'large')
                     A room can be in multiple filters at once via
                     `categories`; `category` is the primary group.
     • shape       — visual shape variant ('rectangular'|'square'
                     |'wide'|'long'|'l-shape'|'open-plan'|'compact')
     • width/depth — metres, drives 3D scale
     • height      — ceiling, metres
     • areaM2/areaSqFt — display values (we keep both so the picker
                         can show ft² alongside m²)

   To add a new template: append an entry. To add a new filter group
   beyond what's listed, also update FILTER_GROUPS at the bottom and
   add a `planner.filter.<key>` translation in both languages.

   To add a new shape variant: extend SHAPE_KEYS below AND add a
   matching rendering branch in RoomThumbnail.jsx (and optionally an
   L-shape carve in PlannerScene if the shape isn't a plain rectangle).
   ===================================================================== */

export const ROOM_TEMPLATES = [
  // ── 1–8 : the original eight, re-categorised + shape-tagged ───────
  {
    id: 'neutral-standard',
    nameKey: 'planner.room.neutral.name',
    descKey: 'planner.room.neutral.desc',
    mood: 'neutral',
    category: 'living',
    categories: ['living'],
    shape: 'rectangular',
    width: 4.5, depth: 5.1, height: 2.7,
    areaM2: 22.9, areaSqFt: 247,
  },
  {
    id: 'open-spacious',
    nameKey: 'planner.room.open.name',
    descKey: 'planner.room.open.desc',
    mood: 'open',
    category: 'living',
    categories: ['living', 'large'],
    shape: 'open-plan',
    width: 6.7, depth: 6.5, height: 3.0,
    areaM2: 43.9, areaSqFt: 473,
  },
  {
    id: 'bright-spacious',
    nameKey: 'planner.room.bright.name',
    descKey: 'planner.room.bright.desc',
    mood: 'bright',
    category: 'living',
    categories: ['living'],
    shape: 'rectangular',
    width: 5.0, depth: 5.2, height: 2.8,
    areaM2: 25.9, areaSqFt: 279,
  },
  {
    id: 'cozy-contemporary',
    nameKey: 'planner.room.cozy.name',
    descKey: 'planner.room.cozy.desc',
    mood: 'cozy',
    category: 'living',
    categories: ['living', 'compact'],
    shape: 'compact',
    width: 3.8, depth: 4.7, height: 2.6,
    areaM2: 17.9, areaSqFt: 193,
  },
  {
    id: 'warm-contemporary',
    nameKey: 'planner.room.warm.name',
    descKey: 'planner.room.warm.desc',
    mood: 'warm',
    category: 'living',
    categories: ['living', 'compact'],
    shape: 'compact',
    width: 3.6, depth: 4.4, height: 2.6,
    areaM2: 16.0, areaSqFt: 172,
  },
  {
    id: 'peaceful-hideaway',
    nameKey: 'planner.room.peaceful.name',
    descKey: 'planner.room.peaceful.desc',
    mood: 'peaceful',
    category: 'bedroom',
    categories: ['bedroom', 'compact'],
    shape: 'compact',
    width: 3.5, depth: 4.3, height: 2.6,
    areaM2: 15.2, areaSqFt: 164,
  },
  {
    id: 'refreshing-oasis',
    nameKey: 'planner.room.oasis.name',
    descKey: 'planner.room.oasis.desc',
    mood: 'oasis',
    category: 'living',
    categories: ['living'],
    shape: 'rectangular',
    width: 4.2, depth: 5.0, height: 2.7,
    areaM2: 21.0, areaSqFt: 226,
  },
  {
    id: 'sunny-natural',
    nameKey: 'planner.room.sunny.name',
    descKey: 'planner.room.sunny.desc',
    mood: 'sunny',
    category: 'living',
    categories: ['living'],
    shape: 'rectangular',
    width: 4.2, depth: 5.0, height: 2.7,
    areaM2: 21.0, areaSqFt: 226,
  },

  // ── 9–21 : new templates ───────────────────────────────────────
  {
    id: 'compact-studio',
    nameKey: 'planner.room.compactStudio.name',
    descKey: 'planner.room.compactStudio.desc',
    mood: 'neutral',
    category: 'living',
    categories: ['living', 'compact'],
    shape: 'compact',
    width: 3.2, depth: 3.8, height: 2.6,
    areaM2: 12.3, areaSqFt: 132,
  },
  {
    id: 'long-gallery',
    nameKey: 'planner.room.longGallery.name',
    descKey: 'planner.room.longGallery.desc',
    mood: 'bright',
    category: 'living',
    categories: ['living'],
    shape: 'long',
    width: 3.5, depth: 8.1, height: 2.8,
    areaM2: 28.3, areaSqFt: 305,
  },
  {
    id: 'square-lounge',
    nameKey: 'planner.room.squareLounge.name',
    descKey: 'planner.room.squareLounge.desc',
    mood: 'oasis',
    category: 'living',
    categories: ['living'],
    shape: 'square',
    width: 4.9, depth: 4.9, height: 2.8,
    areaM2: 23.8, areaSqFt: 256,
  },
  {
    id: 'family-living',
    nameKey: 'planner.room.familyLiving.name',
    descKey: 'planner.room.familyLiving.desc',
    mood: 'warm',
    category: 'living',
    categories: ['living', 'large'],
    shape: 'square',
    width: 6.0, depth: 6.0, height: 2.9,
    areaM2: 36.2, areaSqFt: 390,
  },
  {
    id: 'master-suite',
    nameKey: 'planner.room.masterSuite.name',
    descKey: 'planner.room.masterSuite.desc',
    mood: 'peaceful',
    category: 'bedroom',
    categories: ['bedroom', 'large'],
    shape: 'l-shape',
    width: 5.4, depth: 5.8, height: 2.8,
    areaM2: 31.6, areaSqFt: 340,
  },
  {
    id: 'dining-hall',
    nameKey: 'planner.room.diningHall.name',
    descKey: 'planner.room.diningHall.desc',
    mood: 'sunny',
    category: 'dining',
    categories: ['dining'],
    shape: 'wide',
    width: 5.5, depth: 4.8, height: 3.0,
    areaM2: 26.5, areaSqFt: 285,
  },
  {
    id: 'office-nook',
    nameKey: 'planner.room.officeNook.name',
    descKey: 'planner.room.officeNook.desc',
    mood: 'neutral',
    category: 'office',
    categories: ['office', 'compact'],
    shape: 'compact',
    width: 3.0, depth: 3.6, height: 2.6,
    areaM2: 11.0, areaSqFt: 118,
  },
  {
    id: 'outdoor-terrace',
    nameKey: 'planner.room.outdoorTerrace.name',
    descKey: 'planner.room.outdoorTerrace.desc',
    mood: 'oasis',
    category: 'outdoor',
    categories: ['outdoor', 'large'],
    shape: 'open-plan',
    width: 6.5, depth: 6.0, height: 3.2,
    areaM2: 39.0, areaSqFt: 420,
  },
  {
    id: 'minimal-bedroom',
    nameKey: 'planner.room.minimalBedroom.name',
    descKey: 'planner.room.minimalBedroom.desc',
    mood: 'bright',
    category: 'bedroom',
    categories: ['bedroom'],
    shape: 'rectangular',
    width: 3.7, depth: 4.5, height: 2.7,
    areaM2: 16.7, areaSqFt: 180,
  },
  {
    id: 'luxury-majlis',
    nameKey: 'planner.room.luxuryMajlis.name',
    descKey: 'planner.room.luxuryMajlis.desc',
    mood: 'warm',
    category: 'majlis',
    categories: ['majlis', 'large'],
    shape: 'square',
    width: 5.8, depth: 5.8, height: 3.2,
    areaM2: 33.4, areaSqFt: 360,
  },
  {
    id: 'modern-reception',
    nameKey: 'planner.room.modernReception.name',
    descKey: 'planner.room.modernReception.desc',
    mood: 'open',
    category: 'living',
    categories: ['living', 'majlis', 'large'],
    shape: 'open-plan',
    width: 7.0, depth: 6.8, height: 3.2,
    areaM2: 47.4, areaSqFt: 510,
  },
  {
    id: 'apartment-living',
    nameKey: 'planner.room.apartmentLiving.name',
    descKey: 'planner.room.apartmentLiving.desc',
    mood: 'cozy',
    category: 'living',
    categories: ['living', 'compact'],
    shape: 'rectangular',
    width: 4.0, depth: 4.8, height: 2.6,
    areaM2: 19.5, areaSqFt: 210,
  },
  {
    id: 'garden-pavilion',
    nameKey: 'planner.room.gardenPavilion.name',
    descKey: 'planner.room.gardenPavilion.desc',
    mood: 'sunny',
    category: 'outdoor',
    categories: ['outdoor'],
    shape: 'wide',
    width: 5.2, depth: 4.5, height: 3.0,
    areaM2: 23.4, areaSqFt: 252,
  },
];

/* ── Filter groups for the picker ───────────────────────────────
   Order matters — this is the order shown in the filter strip.
   Use the special id 'all' to show everything. */
export const FILTER_GROUPS = [
  { id: 'all',     labelKey: 'planner.filter.all' },
  { id: 'living',  labelKey: 'planner.filter.living' },
  { id: 'bedroom', labelKey: 'planner.filter.bedroom' },
  { id: 'dining',  labelKey: 'planner.filter.dining' },
  { id: 'office',  labelKey: 'planner.filter.office' },
  { id: 'outdoor', labelKey: 'planner.filter.outdoor' },
  { id: 'majlis',  labelKey: 'planner.filter.majlis' },
  { id: 'compact', labelKey: 'planner.filter.compact' },
  { id: 'large',   labelKey: 'planner.filter.large' },
];

/* Shape → translation key, used for the small "shape" badge on cards. */
export const SHAPE_LABEL_KEY = {
  rectangular: 'planner.shape.rectangular',
  square:      'planner.shape.square',
  wide:        'planner.shape.wide',
  long:        'planner.shape.long',
  'l-shape':   'planner.shape.lshape',
  'open-plan': 'planner.shape.openplan',
  compact:     'planner.shape.compact',
};

/* ── Helpers ─────────────────────────────────────────────────── */
export function findRoom(id) {
  return ROOM_TEMPLATES.find((r) => r.id === id) || null;
}

export function filterRooms(filterId) {
  if (filterId === 'all') return ROOM_TEMPLATES;
  return ROOM_TEMPLATES.filter((r) =>
    r.categories?.includes(filterId) || r.category === filterId
  );
}
