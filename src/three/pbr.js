/* =====================================================================
   pbr.js — scanned-PBR asset pipeline for the Room Planner
   ---------------------------------------------------------------------
   Drop real, scanned PBR texture sets into /public/textures/<category>/
   and an HDRI into /public/hdri/, declare them in PBR_MANIFEST / HDRI_PATH
   below, and the planner upgrades from its built-in procedural materials
   to full scanned-asset rendering — automatically, with a clean fallback
   when a set is absent (no 404s, no console errors).

   CATEGORIES → folders:
     walls    → /public/textures/walls
     floors   → /public/textures/floors      (wood, stone, porcelain floors)
     wood     → /public/textures/wood         (panelling, fluted feature wall)
     fabrics  → /public/textures/fabrics      (upholstery, curtains)
     leather  → /public/textures/leather
     marble   → /public/textures/marble
     metals   → /public/textures/metals

   MAP CHANNELS (declare any subset — missing ones just aren't used):
     albedo / basecolor   → sRGB colour
     normal               → tangent-space normal (OpenGL +Y)
     roughness            → linear
     ao                   → linear (applied where geometry has a 2nd UV set;
                            screen-space N8AO covers everything else)
     metalness            → linear
     height / displacement→ linear (subtle parallax; keep displacementScale low)

   Recommended free CC0 sources: ambientCG, Poly Haven (textures + HDRIs).
   Use 2K for real-time; 4K for hero surfaces (walls, floor). Mips + max
   anisotropy + correct colour space are applied for you below.
   ===================================================================== */
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';

/* ── 1. DECLARE YOUR SCANNED SETS HERE ──────────────────────────────
   Each entry: { maps: { <channel>: '<filename>' }, repeat:[x,y], displacementScale? }
   `dir` defaults to `/textures/<category>`. Leave null → procedural fallback.

   Example (after dropping files into /public/textures/floors/):
     floors: {
       repeat: [4, 4],
       maps: {
         albedo:    'oak_albedo_4k.jpg',
         normal:    'oak_normal_4k.jpg',
         roughness: 'oak_roughness_4k.jpg',
         ao:        'oak_ao_4k.jpg',
       },
     },
*/
export const PBR_MANIFEST = {
  walls: null,
  floors: null,
  wood: null,
  fabrics: null,
  leather: null,
  marble: null,
  metals: null,
};

/* ── 2. HDRI ENVIRONMENT ────────────────────────────────────────────
   Point at an equirectangular .hdr in /public/hdri (e.g. '/hdri/interior_2k.hdr')
   for real image-based lighting + reflections. null → built-in studio rig. */
export const HDRI_PATH = null;

/* ── internals ──────────────────────────────────────────────────── */
const DATA_CHANNELS = new Set(['normal', 'roughness', 'ao', 'metalness', 'height', 'displacement']);
const _loader = new THREE.TextureLoader();
const _cache = new Map(); // url -> Promise<THREE.Texture|null>

function loadTexture(url) {
  if (_cache.has(url)) return _cache.get(url);
  const promise = new Promise((resolve) => {
    _loader.load(
      url,
      (tex) => resolve(tex),
      undefined,
      () => { console.warn(`[PBR] texture not found, falling back to procedural: ${url}`); resolve(null); },
    );
  });
  _cache.set(url, promise);
  return promise;
}

/**
 * Load and fully calibrate a scanned PBR set for one category.
 * Returns a maps object ({ albedo, normal, roughness, ao, metalness, displacement })
 * with each texture cloned per-consumer (independent tiling), correct colour
 * space, trilinear mips and max anisotropy — or null when no set is declared.
 */
export function usePBRMaps(category, { repeat = [1, 1] } = {}) {
  const gl = useThree((s) => s.gl);
  const entry = PBR_MANIFEST[category];
  const [maps, setMaps] = useState(null);
  const rx = (entry && entry.repeat ? entry.repeat[0] : repeat[0]);
  const ry = (entry && entry.repeat ? entry.repeat[1] : repeat[1]);

  useEffect(() => {
    let alive = true;
    if (!entry || !entry.maps) { setMaps(null); return undefined; }
    const dir = entry.dir || `/textures/${category}`;
    const names = entry.maps;
    const channels = Object.keys(names);
    const maxAniso = gl.capabilities.getMaxAnisotropy();

    Promise.all(channels.map((ch) => loadTexture(`${dir}/${names[ch]}`).then((t) => [ch, t])))
      .then((pairs) => {
        if (!alive) return;
        const out = {};
        for (const [ch, src] of pairs) {
          if (!src) continue;
          const t = src.clone();             // share image data, independent tiling
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.repeat.set(rx, ry);
          t.anisotropy = maxAniso;           // crisp grazing-angle detail
          t.minFilter = THREE.LinearMipmapLinearFilter;
          t.magFilter = THREE.LinearFilter;
          t.generateMipmaps = true;
          t.colorSpace = DATA_CHANNELS.has(ch) ? THREE.NoColorSpace : THREE.SRGBColorSpace;
          t.needsUpdate = true;
          // normalise channel aliases
          const key = ch === 'basecolor' ? 'albedo' : ch;
          out[key] = t;
        }
        setMaps(Object.keys(out).length ? out : null);
      });
    return () => { alive = false; };
  }, [category, entry, gl, rx, ry]);

  return maps;
}

/**
 * Build a calibrated material from a scanned set, or null for procedural
 * fallback. `type` 'physical' enables clearcoat (lacquered wood, polished
 * stone); 'standard' for matte paint/fabric.
 */
export function usePBRMaterial(category, {
  repeat = [1, 1],
  type = 'standard',
  envMapIntensity = 1,
  clearcoat = 0,
  clearcoatRoughness = 0.4,
  roughness,
  metalness,
  normalScale = 1,
  displacementScale = 0.015,
  side = THREE.FrontSide,
} = {}) {
  const maps = usePBRMaps(category, { repeat });
  return useMemo(() => {
    if (!maps) return null;
    const Mat = type === 'physical' ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
    const m = new Mat({ side });
    if (maps.albedo) m.map = maps.albedo;
    if (maps.normal) { m.normalMap = maps.normal; m.normalScale = new THREE.Vector2(normalScale, normalScale); }
    if (maps.roughness) { m.roughnessMap = maps.roughness; m.roughness = 1; } else if (roughness != null) m.roughness = roughness;
    if (maps.metalness) { m.metalnessMap = maps.metalness; m.metalness = 1; } else if (metalness != null) m.metalness = metalness;
    if (maps.ao) m.aoMap = maps.ao;
    if (maps.displacement) { m.displacementMap = maps.displacement; m.displacementScale = displacementScale; m.displacementBias = -displacementScale / 2; }
    m.envMapIntensity = envMapIntensity;
    if (type === 'physical') { m.clearcoat = clearcoat; m.clearcoatRoughness = clearcoatRoughness; }
    m.needsUpdate = true;
    return m;
  }, [maps, type, envMapIntensity, clearcoat, clearcoatRoughness, roughness, metalness, normalScale, displacementScale, side]);
}
