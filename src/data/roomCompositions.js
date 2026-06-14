/* =====================================================================
   roomCompositions.js
   ---------------------------------------------------------------------
   Pre-furnished room arrangements, COMPUTED from each room's real
   dimensions by a small layout engine — not hand-placed. The goal is an
   IKEA / interior-designer result, not a sandbox:

     • few, intentional pieces (4–7 per room)
     • furniture sits against walls and in corners, like a real home
     • nothing stacked, overlapping, or marooned in the centre
     • clear circulation: a low coffee table in front of seating, a
       walkway around it, generous breathing space

   Coordinates: room centred at [0,0,0]. x = left(−)/right(+),
   z = back(−)/front(+, the open camera side), y stays 0 (each piece sits
   on the floor). Rotation is radians about Y; a piece at rotation 0 faces
   +Z (into the room), so backing a sofa/bed against the −Z wall uses
   rotation 0.

   Output shape is unchanged (consumed by usePlanner → buildShowroomItems):
     { productId, colorId, position:[x,0,z], rotation:[0,θ,0] }
   ===================================================================== */

import { ROOM_TEMPLATES } from './rooms';
import PRODUCTS from './products.json';

const BY_ID = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));
const GAP = 0.16;            // clearance from a wall
const r2 = (n) => Math.round(n * 100) / 100;
const r3 = (n) => Math.round(n * 1000) / 1000;

function dimOf(id) {
  const d = BY_ID[id].dimensions;
  return { w: d.width, d: d.depth, h: d.height };
}
// Y-rotation so a piece's "front" (+Z at rotation 0) points from (x,z) → (tx,tz).
function faceY(x, z, tx, tz) {
  return Math.atan2(tx - x, tz - z);
}
function I(productId, colorId, x, z, rot = 0) {
  return { productId, colorId, position: [r2(x), 0, r2(z)], rotation: [0, r3(rot), 0] };
}

/* ── archetype layouts ─────────────────────────────────────────── */

function living(W, D, { outdoor = false } = {}) {
  const items = [];
  // The Crescent collection — the Home Center signature set — anchors
  // every living composition: curved sofa + matching lounge chairs.
  const sofaId = 'crescent-sofa';
  const sofa = dimOf(sofaId);
  const sofaZ = -D / 2 + sofa.d / 2 + GAP;                  // against back wall
  items.push(I(sofaId, outdoor ? 'ivory' : 'greige', 0, sofaZ, 0));

  // rug grounds the seating zone, tucked slightly under the sofa front
  const rug = dimOf('khan-rug');
  let rugZ = sofaZ + sofa.d / 2 + rug.d / 2 - 0.25;
  rugZ = Math.min(rugZ, D / 2 - rug.d / 2 - 0.2);
  items.push(I('khan-rug', 'taupe', 0, rugZ, 0));

  // low coffee table in front of the sofa, kept on the rug
  const ct = dimOf('quietus-table');
  let ctZ = sofaZ + sofa.d / 2 + 0.5 + ct.d / 2;            // ~0.5 m walkway
  ctZ = Math.min(ctZ, rugZ + rug.d / 2 - ct.d / 2 - 0.05);
  items.push(I('quietus-table', 'walnut', 0, ctZ, 0));

  // matching Crescent lounge chair, left-front, angled to the seat centre
  const ch = dimOf('crescent-chair');
  const chX = -(W / 2 - ch.w / 2 - GAP - 0.1);
  const chZ = Math.min(ctZ + 0.35, D / 2 - ch.d / 2 - GAP);
  items.push(I('crescent-chair', 'greige', chX, chZ, faceY(chX, chZ, 0, sofaZ + 0.3)));

  // second lounge chair mirrored on the right for roomier spaces
  if (W >= 4.6) {
    const caX = (W / 2 - ch.w / 2 - GAP - 0.1);
    const caZ = Math.min(ctZ + 0.35, D / 2 - ch.d / 2 - GAP);
    items.push(I('crescent-chair', 'greige', caX, caZ, faceY(caX, caZ, 0, sofaZ + 0.3)));
  }

  // brushed side table at the sofa's side, when the wall run allows
  const st = dimOf('sippar-side-table');
  const stX = sofa.w / 2 + st.w / 2 + 0.12;
  if (stX + st.w / 2 + GAP < W / 2) {
    items.push(I('sippar-side-table', 'walnut', stX, sofaZ + 0.05, 0));
  }

  // greenery softens the far corner
  const pl = dimOf('petra-planter');
  items.push(I('petra-planter', 'olive', -(W / 2 - pl.w / 2 - GAP), -D / 2 + pl.d / 2 + GAP, 0));

  // floor lamp in the back corner beside the sofa
  const lamp = dimOf('vesper-lantern');
  items.push(I('vesper-lantern', 'gold', W / 2 - lamp.w / 2 - GAP, -D / 2 + lamp.d / 2 + GAP, 0));

  return items;
}

function bedroom(W, D) {
  const items = [];
  const bed = dimOf('tigris-bed');
  const bedZ = -D / 2 + bed.d / 2 + GAP;                    // headboard to back wall
  items.push(I('tigris-bed', 'ivory', 0, bedZ, 0));

  // nightstands flank the bed head — placed whenever they reasonably fit
  const ns = dimOf('quietus-table');
  const wantX = bed.w / 2 + ns.w / 2 + 0.04;
  const maxX = W / 2 - ns.w / 2 - GAP;
  if (maxX >= wantX - 0.22) {
    const nx = Math.min(wantX, maxX);
    const nsZ = -D / 2 + ns.d / 2 + GAP;
    items.push(I('quietus-table', 'walnut', -nx, nsZ, 0));
    items.push(I('quietus-table', 'walnut', nx, nsZ, 0));
  }

  // rug emerging from under the foot of the bed
  const rug = dimOf('khan-rug');
  let rugZ = bedZ + 0.7;
  rugZ = Math.min(rugZ, D / 2 - rug.d / 2 - 0.15);
  items.push(I('khan-rug', 'taupe', 0, rugZ, 0));

  // reading lamp in the opposite front corner
  const lamp = dimOf('vesper-lantern');
  items.push(I('vesper-lantern', 'gold', -(W / 2 - lamp.w / 2 - GAP), D / 2 - lamp.d / 2 - GAP, 0));
  return items;
}

function dining(W, D) {
  const items = [];
  const t = dimOf('mansour-dining-table');
  items.push(I('mansour-dining-table', 'walnut', 0, 0, 0));         // table centred (correct for dining)
  const rug = dimOf('khan-rug');
  items.push(I('khan-rug', 'walnut', 0, 0, 0));                      // rug under the table

  // four chairs tucked along the long sides
  const ch = dimOf('clidor-armchair');
  const offZ = t.d / 2 + ch.d / 2 + 0.03;
  const cx = Math.max(0.4, t.w / 2 - ch.w / 2 - 0.18);
  [-cx, cx].forEach((x) => {
    items.push(I('clidor-armchair', 'taupe', x, -offZ, 0));          // back side faces +Z
    items.push(I('clidor-armchair', 'gold', x, offZ, Math.PI));      // front side faces −Z
  });

  return items;
}

function office(W, D) {
  const items = [];
  const desk = dimOf('quietus-table');
  const deskZ = -D / 2 + desk.d / 2 + GAP;                  // desk against back wall
  items.push(I('quietus-table', 'walnut', 0, deskZ, 0));

  const ch = dimOf('atelier-chair');
  const chZ = deskZ + desk.d / 2 + 0.05 + ch.d / 2;
  items.push(I('atelier-chair', 'charcoal', 0, chZ, Math.PI));       // seat faces the desk/wall

  const bc = dimOf('manara-bookcase');
  items.push(I('manara-bookcase', 'walnut', W / 2 - bc.d / 2 - GAP, -D / 2 + bc.w / 2 + GAP + 0.1, -Math.PI / 2));

  const rug = dimOf('khan-rug');
  items.push(I('khan-rug', 'taupe', 0, (deskZ + chZ) / 2, 0));
  return items;
}

function majlis(W, D) {
  const items = [];
  const sofa = dimOf('crescent-sofa');
  const sofaZ = -D / 2 + sofa.d / 2 + GAP;
  items.push(I('crescent-sofa', 'greige', 0, sofaZ, 0));              // back wall

  // Crescent lounge chairs flank the seating circle from the side walls
  const ch = dimOf('crescent-chair');
  const chZ = 0.35;
  items.push(I('crescent-chair', 'greige', -W / 2 + ch.d / 2 + GAP + 0.08, chZ, Math.PI / 2));
  items.push(I('crescent-chair', 'greige', W / 2 - ch.d / 2 - GAP - 0.08, chZ, -Math.PI / 2));

  const rug = dimOf('khan-rug');
  items.push(I('khan-rug', 'walnut', 0, 0.1, 0));
  const ct = dimOf('quietus-table');
  items.push(I('quietus-table', 'walnut', 0, 0.1, 0));               // shared centre table

  const lamp = dimOf('vesper-lantern');
  items.push(I('vesper-lantern', 'gold', W / 2 - lamp.w / 2 - GAP, -D / 2 + lamp.d / 2 + GAP, 0));
  return items;
}

/* ── room → archetype ──────────────────────────────────────────── */

const TYPE = {
  // living
  'neutral-standard': living, 'open-spacious': living, 'bright-spacious': living,
  'cozy-contemporary': living, 'warm-contemporary': living, 'refreshing-oasis': living,
  'sunny-natural': living, 'compact-studio': living, 'long-gallery': living,
  'square-lounge': living, 'family-living': living, 'apartment-living': living,
  // bedroom
  'peaceful-hideaway': bedroom, 'master-suite': bedroom, 'minimal-bedroom': bedroom,
  // dining / office
  'dining-hall': dining, 'office-nook': office,
  // outdoor (airy living)
  'outdoor-terrace': (W, D) => living(W, D, { outdoor: true }),
  'garden-pavilion': (W, D) => living(W, D, { outdoor: true }),
  // majlis / reception
  'luxury-majlis': majlis, 'modern-reception': majlis,
};

const NAME = {
  living: 'Living Composition', bedroom: 'Bedroom Composition',
  dining: 'Dining Composition', office: 'Study Composition',
  outdoor: 'Terrace Composition', majlis: 'Majlis Composition',
};

// archetype → builder, so custom rooms (and templates) compose by type
const TYPE_BUILDER = {
  living, bedroom, dining, office, majlis,
  outdoor: (W, D) => living(W, D, { outdoor: true }),
};

// Compose a starter scene for ANY room object (custom or template) from its
// type + real dimensions, then keep only pieces that fit inside the walls.
export function composeForRoom(room) {
  const type = room?.type || room?.category || 'living';
  const build = TYPE_BUILDER[type] || living;
  const W = room.width, D = room.depth;
  const items = build(W, D);
  // safety: drop anything whose centre falls outside the room footprint
  return items.filter((it) => {
    const [x, , z] = it.position;
    return Math.abs(x) <= W / 2 + 0.01 && Math.abs(z) <= D / 2 + 0.01;
  });
}

export const ROOM_COMPOSITIONS = (() => {
  const out = {};
  for (const room of ROOM_TEMPLATES) {
    const build = TYPE[room.id];
    if (!build) continue;
    const items = build(room.width, room.depth);
    out[room.id] = { name: `${room.id} — composed`, furnitureItems: items };
  }
  return out;
})();

export function getRoomComposition(roomId) {
  return ROOM_COMPOSITIONS[roomId] || null;
}
