import * as THREE from 'three';
import { useMemo } from 'react';

/* ===========================================================================
   PBR MATERIALS
   ---------------------------------------------------------------------------
   Physically Based Rendering describes a surface by how it interacts with
   light, not by a hand-picked colour. The two parameters that matter most:

   • roughness  — microscopic surface bumpiness. 0 = mirror, 1 = chalk. It
                  controls how TIGHT the specular highlight is. Almost every
                  real material is 0.3–1.0; values near 0 look fake.
   • metalness  — is the surface a raw metal (1) or a dielectric like wood,
                  plaster, plastic, stone (0)? Non-metals keep their albedo
                  colour and have small white specular; metals tint their
                  reflection and have no diffuse. For an interior shell this is
                  almost always 0.

   We generate albedo / normal / roughness maps procedurally on a <canvas> so
   the module is self-contained (no texture downloads). Swap in real scanned
   textures by assigning loaded maps to the same material slots.
   ======================================================================== */

function makeCanvasTexture(draw, { repeat = [1, 1], srgb = true, size = 1024 } = {}) {
  if (typeof document === 'undefined') return null; // SSR guard
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8; // sharp at grazing angles (crucial for floors)
  // Albedo is colour data → sRGB. Normal/roughness are DATA → linear (NoColorSpace).
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}

/* ---- matte plaster (walls + ceiling) ---------------------------------- */
// A faint, irregular height field. Plaster is NOT perfectly flat — a tiny bit
// of normal/bump relief catches grazing light and breaks up the "vinyl" look.
function plasterBump() {
  return makeCanvasTexture((x, s) => {
    x.fillStyle = '#808080'; x.fillRect(0, 0, s, s); // neutral height
    for (let i = 0; i < 26000; i += 1) {
      const v = 122 + Math.random() * 26;
      x.fillStyle = `rgba(${v},${v},${v},0.045)`;
      x.fillRect(Math.random() * s, Math.random() * s, 1.4, 1.4);
    }
    // a few broad, soft mottles for large-scale unevenness
    for (let i = 0; i < 40; i += 1) {
      const r = 60 + Math.random() * 160;
      const g = x.createRadialGradient(Math.random() * s, Math.random() * s, 0, Math.random() * s, Math.random() * s, r);
      g.addColorStop(0, 'rgba(140,140,140,0.05)');
      g.addColorStop(1, 'rgba(128,128,128,0)');
      x.fillStyle = g; x.fillRect(0, 0, s, s);
    }
  }, { repeat: [3, 3], srgb: false });
}

/**
 * usePlasterMaterial — matte wall/ceiling paint.
 * High roughness (0.95) → broad, dim specular like real emulsion paint.
 * Zero metalness. A subtle bump map adds micro-relief. envMapIntensity kept
 * low so walls read matte and don't mirror the environment.
 */
export function usePlasterMaterial(color = '#efe7d8') {
  const bump = useMemo(plasterBump, []);
  return useMemo(() => new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: 0.95,
    metalness: 0,
    bumpMap: bump,
    bumpScale: 0.012,
    envMapIntensity: 0.6,
  }), [color, bump]);
}

/* ---- polished wood floor ---------------------------------------------- */
function oakAlbedo(repeat) {
  return makeCanvasTexture((x, s) => {
    const base = new THREE.Color('#caa877');
    x.fillStyle = base.getStyle(); x.fillRect(0, 0, s, s);
    const plank = s / 6;
    for (let y = 0; y < s; y += plank) {
      const tone = 0.94 + Math.random() * 0.1;
      x.fillStyle = base.clone().multiplyScalar(tone).getStyle();
      x.fillRect(0, y, s, plank - 2);
      x.strokeStyle = 'rgba(120,92,58,0.22)'; x.lineWidth = 2; // seam
      x.beginPath(); x.moveTo(0, y); x.lineTo(s, y); x.stroke();
      // long grain streaks
      for (let i = 0; i < 14; i += 1) {
        const yy = y + Math.random() * plank;
        x.strokeStyle = `rgba(150,118,80,${0.05 + Math.random() * 0.07})`;
        x.lineWidth = 0.6 + Math.random() * 1.3;
        x.beginPath(); x.moveTo(0, yy);
        x.bezierCurveTo(s * 0.3, yy - 5, s * 0.7, yy + 7, s, yy + Math.sin(i) * 6);
        x.stroke();
      }
    }
  }, { repeat });
}

// Linear-space tangent normal map: plank-seam grooves + faint grain relief.
function oakNormal(repeat) {
  return makeCanvasTexture((x, s) => {
    x.fillStyle = 'rgb(128,128,255)'; x.fillRect(0, 0, s, s); // flat normal
    const plank = s / 6;
    for (let y = 0; y < s; y += plank) {
      const g = x.createLinearGradient(0, y - 5, 0, y + 5);
      g.addColorStop(0, 'rgb(128,128,255)');
      g.addColorStop(0.45, 'rgb(128,154,248)');  // groove wall tilts +Y
      g.addColorStop(0.5, 'rgb(128,128,255)');
      g.addColorStop(0.55, 'rgb(128,102,248)');  // groove wall tilts -Y
      g.addColorStop(1, 'rgb(128,128,255)');
      x.fillStyle = g; x.fillRect(0, y - 5, s, 10);
    }
  }, { repeat, srgb: false });
}

// Roughness map: wood is not uniform — grain is slightly glossier than the
// pores. Stored linear; brighter = rougher.
function oakRoughness(repeat) {
  return makeCanvasTexture((x, s) => {
    x.fillStyle = 'rgb(150,150,150)'; x.fillRect(0, 0, s, s);
    for (let i = 0; i < 1400; i += 1) {
      const v = 120 + Math.random() * 70;
      x.strokeStyle = `rgba(${v},${v},${v},0.12)`;
      x.lineWidth = 0.6 + Math.random() * 1.6;
      const yy = Math.random() * s;
      x.beginPath(); x.moveTo(0, yy);
      x.bezierCurveTo(s * 0.3, yy - 6, s * 0.7, yy + 8, s, yy + 4); x.stroke();
    }
  }, { repeat, srgb: false });
}

/**
 * usePolishedWoodMaterial — engineered oak with a satin lacquer.
 * MeshPhysicalMaterial because we want a CLEARCOAT: a thin, transparent,
 * smooth layer over the wood (the lacquer) that produces the crisp, bright
 * "polish" reflection independent of the rougher wood beneath it — exactly how
 * a real finished floor reflects a window. The roughnessMap varies the base
 * sheen so reflections aren't a uniform sheet.
 */
export function usePolishedWoodMaterial({ repeat = [4, 5], tint = '#d8bd95' } = {}) {
  const map = useMemo(() => oakAlbedo(repeat), [repeat[0], repeat[1]]);
  const normalMap = useMemo(() => oakNormal(repeat), [repeat[0], repeat[1]]);
  const roughnessMap = useMemo(() => oakRoughness(repeat), [repeat[0], repeat[1]]);
  return useMemo(() => new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(tint),
    map,
    normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap,
    roughness: 0.55,           // satin, not mirror
    metalness: 0,
    clearcoat: 0.6,            // the lacquer layer
    clearcoatRoughness: 0.18,  // its slight haze
    envMapIntensity: 1.1,      // floors read reflective; lift the IBL specular
  }), [map, normalMap, roughnessMap, tint]);
}

/**
 * useGlassMaterial — window glazing.
 * Very low roughness, near-zero opacity tint, high envMapIntensity so it shows
 * reflections while letting the daylight/background through (transparent).
 */
export function useGlassMaterial() {
  return useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#eaf2fb',
    roughness: 0.05,
    metalness: 0,
    transparent: true,
    opacity: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 2.2,
    side: THREE.DoubleSide,
  }), []);
}
