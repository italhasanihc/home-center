import { Component, Suspense, useMemo, memo } from 'react';
import { RoundedBox, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { resolveModel, PRELOAD_MODELS } from '../../data/productModels';
import { useQuality } from './QualityContext';

// Warm the cache for the real furniture meshes so a placed piece shows its
// model immediately (no fallback flash). Safe to call repeatedly.
PRELOAD_MODELS.forEach((p) => {
  try { useGLTF.preload(p); } catch { /* ignore */ }
});

// Scale a geometry's radial/tubular segment count by the active quality
// preset, with a sensible floor so shapes never collapse.
function seg(base, detail, floor = 8) {
  return Math.max(floor, Math.round(base * detail));
}

/* =====================================================================
   FurniturePrimitives.jsx
   ---------------------------------------------------------------------
   Detailed, PBR-grade furniture built from React Three Fiber shapes.
   Real Home Center material photographs (served from /public/furniture)
   drive the fabric, wood and rug surfaces; canvas-authored maps add
   relief (bump) and the showroom environment map supplies reflections.

   Three pieces are "featured" — bed, sofa and bedside cabinet — and are
   modelled with layered geometry (tufting, piping, stitching, drawers,
   rounded edges, realistic bedding). Where a real GLB exists for a
   product it is loaded instead, with the primitive as a safe fallback.
   ===================================================================== */

const FURNITURE = '/furniture';

// ── Image-texture loader (cached, non-suspense so it can also be a
//    Suspense fallback safely). Textures update themselves on load. ──
const _texCache = new Map();
function imgTexture(file, { repeat = [1, 1], srgb = true, rot = 0 } = {}) {
  if (typeof document === 'undefined') return null;
  const url = `${FURNITURE}/${file}`;
  const key = `${url}|${repeat[0]}x${repeat[1]}|${srgb}|${rot}`;
  if (_texCache.has(key)) return _texCache.get(key);
  const t = new THREE.TextureLoader().load(url);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.center.set(0.5, 0.5);
  t.rotation = rot;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  _texCache.set(key, t);
  return t;
}

function makeCanvas(draw, repeat = [1, 1], srgb = true) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 512;
  draw(canvas.getContext('2d'), 512, 512);
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}

// Grayscale bump that mirrors a soft woven relief.
function fabricBump(repeat = [2, 2]) {
  return makeCanvas((ctx, w, h) => {
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      ctx.strokeStyle = y % 8 === 0 ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.42)';
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    for (let x = 0; x < w; x += 5) {
      ctx.strokeStyle = x % 10 === 0 ? 'rgba(255,255,255,0.42)' : 'rgba(0,0,0,0.36)';
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
  }, repeat, false);
}

function woodTexture(hex, repeat = [1, 1]) {
  return makeCanvas((ctx, w, h) => {
    const base = new THREE.Color(hex);
    ctx.fillStyle = base.getStyle(); ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 22) {
      const tone = 0.92 + ((y / 22) % 4) * 0.03;
      ctx.fillStyle = base.clone().multiplyScalar(tone).getStyle();
      ctx.fillRect(0, y, w, 21);
    }
    for (let i = 0; i < 120; i += 1) {
      const x = Math.random() * w; const y = Math.random() * h;
      ctx.strokeStyle = `rgba(24,14,8,${0.04 + Math.random() * 0.06})`;
      ctx.lineWidth = 0.6 + Math.random() * 0.8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 28 + Math.random() * 80, y + Math.sin(i) * 2); ctx.stroke();
    }
  }, repeat);
}

function marbleTexture(hex, repeat = [1, 1]) {
  return makeCanvas((ctx, w, h) => {
    const base = new THREE.Color(hex);
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, base.clone().multiplyScalar(1.04).getStyle());
    g.addColorStop(1, base.clone().multiplyScalar(0.93).getStyle());
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i += 1) {
      const y = Math.random() * h;
      ctx.strokeStyle = `rgba(60,46,33,${0.05 + Math.random() * 0.08})`;
      ctx.lineWidth = 0.6 + Math.random() * 1.6;
      ctx.beginPath(); ctx.moveTo(-10, y);
      let cx = 0; let cy = y;
      while (cx < w) {
        const nx = cx + 60 + Math.random() * 90; const ny = cy + (Math.random() - 0.5) * 70;
        ctx.quadraticCurveTo(cx + 30, cy + (Math.random() - 0.5) * 40, nx, ny); cx = nx; cy = ny;
      }
      ctx.stroke();
    }
    for (let i = 0; i < 1400; i += 1) {
      ctx.fillStyle = `rgba(40,30,20,${0.01 + Math.random() * 0.03})`;
      ctx.beginPath(); ctx.arc(Math.random() * w, Math.random() * h, 0.4 + Math.random() * 1.3, 0, Math.PI * 2); ctx.fill();
    }
  }, repeat);
}

function buildMat(hex, opts = {}) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hex),
    map: opts.map || null,
    bumpMap: opts.bumpMap || (opts.map && opts.useBump !== false ? opts.map : null),
    bumpScale: opts.bumpScale ?? (opts.map ? 0.03 : 0),
    roughness: opts.roughness ?? 0.72,
    metalness: opts.metalness ?? 0.04,
    clearcoat: opts.clearcoat ?? 0,
    clearcoatRoughness: opts.clearcoatRoughness ?? 0.7,
    sheen: opts.sheen ?? (opts.map ? 0.42 : 0),
    sheenRoughness: opts.sheenRoughness ?? 0.82,
    sheenColor: new THREE.Color(opts.sheenColor || '#ffffff'),
    ior: opts.ior ?? 1.5,
    transmission: opts.transmission ?? 0,
    thickness: opts.thickness ?? 0,
    envMapIntensity: opts.envMapIntensity ?? 1.0,
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color('#000000'),
    emissiveIntensity: opts.emissiveIntensity || 0,
    transparent: opts.transparent || false,
    opacity: opts.opacity ?? 1,
  });
}

function brassMat(hex = '#b89968', extra = {}) {
  return buildMat(hex, { roughness: 0.28, metalness: 0.92, clearcoat: 0.3, clearcoatRoughness: 0.35, envMapIntensity: 1.5, ...extra });
}
function darkWoodMat(hex = '#241a13') {
  return buildMat(hex, { map: woodTexture(hex, [2, 1]), roughness: 0.32, clearcoat: 0.55, clearcoatRoughness: 0.28, envMapIntensity: 1.1, bumpScale: 0.012 });
}

// Tint a (white-ish) photo texture toward the chosen swatch colour so the
// recolour control still works on photographed materials.
function tintedFabric(file, colorHex, repeat) {
  const map = imgTexture(file, { repeat });
  return buildMat(colorHex, {
    map,
    bumpMap: fabricBump(repeat),
    roughness: 0.95, bumpScale: 0.05, sheen: 0.6, sheenColor: '#fff2e2',
    envMapIntensity: 0.55,
  });
}

function SoftBox({ args, radius = 0.04, smoothness = 5, children, ...props }) {
  const q = useQuality();
  // Rounded-box subdivision is the dominant geometry cost across every piece.
  // Smooth Mode roughly halves it; the silhouette stays the same.
  const s = q.id === 'high' ? smoothness : Math.max(2, Math.round(smoothness * 0.5));
  return (<RoundedBox args={args} radius={radius} smoothness={s} {...props}>{children}</RoundedBox>);
}

function Pillow({ position, rotation = [0, 0, 0], scale = [0.42, 0.16, 0.32], color = '#f4ede3', file = 'linen.jpg' }) {
  const q = useQuality();
  const mat = useMemo(() => buildMat(color, {
    map: imgTexture(file, { repeat: [1.4, 1.2] }),
    bumpMap: fabricBump([1.4, 1.2]),
    roughness: 0.97, bumpScale: 0.045, sheen: 0.62, sheenColor: '#fff4e6', envMapIntensity: 0.5,
  }), [color, file]);
  const seam = useMemo(() => buildMat('#b8aa9c', { roughness: 0.98 }), []);
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <SoftBox args={[1, 1, 1]} radius={0.2} smoothness={10} material={mat} castShadow receiveShadow />
      {/* corner pinch + edge seam — omitted in Smooth Mode (tiny detail) */}
      {q.id === 'high' && (
        <>
          <mesh position={[0, 0, 0.5]} rotation={[Math.PI / 2, 0, 0]} material={seam}>
            <torusGeometry args={[0.46, 0.012, 8, 28]} />
          </mesh>
          <mesh position={[0, 0.46, 0]} material={seam}>
            <sphereGeometry args={[0.05, 12, 10]} />
          </mesh>
        </>
      )}
    </group>
  );
}

function Sofa({ dims, colorHex }) {
  const { width: W, depth: D, height: H } = dims;
  const body = useMemo(() => tintedFabric('linen.jpg', colorHex, [3, 2]), [colorHex]);
  const cushionMat = useMemo(() => tintedFabric('linen.jpg', colorHex, [2, 2]), [colorHex]);
  const frameWood = useMemo(() => darkWoodMat('#241912'), []);
  const leg = useMemo(() => brassMat('#1d1610', { roughness: 0.34, metalness: 0.4 }), []);
  const welt = useMemo(() => buildMat(colorHex, { roughness: 0.9, envMapIntensity: 0.5 }), [colorHex]);

  const baseH = H * 0.34, backH = H * 0.66, armH = H * 0.58;
  const seatN = Math.max(1, Math.round(W / 0.85));

  return (
    <group>
      <SoftBox args={[W, baseH, D]} radius={0.1} smoothness={9} material={body} position={[0, baseH / 2, 0]} castShadow receiveShadow />
      {/* individual seat cushions with piping */}
      {Array.from({ length: seatN }).map((_, i) => {
        const cw = (W - 0.28) / seatN; const cx = -W / 2 + 0.14 + cw * (i + 0.5);
        return (
          <group key={`seat-${i}`} position={[cx, baseH + 0.085, 0.04]}>
            <SoftBox args={[cw - 0.03, 0.17, D - 0.24]} radius={0.08} smoothness={9} material={cushionMat} castShadow receiveShadow />
            <mesh position={[0, -0.06, (D - 0.24) / 2]} rotation={[0, 0, Math.PI / 2]} material={welt}>
              <cylinderGeometry args={[0.013, 0.013, cw - 0.05, 12]} />
            </mesh>
          </group>
        );
      })}
      {/* back + back cushions */}
      <SoftBox args={[W, backH, 0.2]} radius={0.08} smoothness={8} material={body} position={[0, baseH + backH / 2, -D / 2 + 0.12]} castShadow receiveShadow />
      {Array.from({ length: seatN }).map((_, i) => {
        const cw = (W - 0.28) / seatN; const cx = -W / 2 + 0.14 + cw * (i + 0.5);
        return (
          <SoftBox key={`back-${i}`} args={[cw - 0.04, backH * 0.74, 0.16]} radius={0.09} smoothness={9} material={cushionMat}
            position={[cx, baseH + backH * 0.44, -D / 2 + 0.2]} rotation={[0.05, 0, 0]} castShadow receiveShadow />
        );
      })}
      {/* arms + dark-wood frame caps */}
      {[-W / 2 + 0.1, W / 2 - 0.1].map((x) => (
        <group key={x}>
          <SoftBox args={[0.2, armH, D - 0.1]} radius={0.08} smoothness={8} material={body} position={[x, baseH + armH / 2, 0]} castShadow receiveShadow />
          <SoftBox args={[0.17, 0.07, D - 0.04]} radius={0.03} smoothness={6} material={frameWood} position={[x, baseH + armH + 0.01, 0]} castShadow receiveShadow />
        </group>
      ))}
      <Pillow position={[-W * 0.27, H * 0.5, -D * 0.04]} rotation={[0.14, 0.12, -0.1]} scale={[0.4, 0.15, 0.34]} color="#f2e7d7" />
      <Pillow position={[W * 0.24, H * 0.5, -D * 0.02]} rotation={[0.14, -0.12, 0.1]} scale={[0.4, 0.15, 0.34]} color="#b8aa9c" />
      {/* tapered metal feet */}
      {[[-W / 2 + 0.16, D / 2 - 0.16], [W / 2 - 0.16, D / 2 - 0.16], [-W / 2 + 0.16, -D / 2 + 0.16], [W / 2 - 0.16, -D / 2 + 0.16]].map(([x, z], i) => (
        <mesh key={i} material={leg} position={[x, 0.08, z]} castShadow>
          <cylinderGeometry args={[0.03, 0.016, 0.16, 16]} />
        </mesh>
      ))}
    </group>
  );
}

function Chair({ dims, colorHex }) {
  const { width: W, depth: D, height: H } = dims;
  const body = useMemo(() => tintedFabric('linen.jpg', colorHex, [2, 2]), [colorHex]);
  const legMat = useMemo(() => brassMat('#1d1610', { roughness: 0.32, metalness: 0.42 }), []);
  const cushion = useMemo(() => buildMat('#a6202d', { map: imgTexture('linen.jpg', { repeat: [1.5, 1.5] }), bumpMap: fabricBump([1.5, 1.5]), roughness: 0.9, bumpScale: 0.04, sheen: 0.5, envMapIntensity: 0.5 }), []);
  const seatY = H * 0.43, seatT = 0.1;
  return (
    <group>
      {[[W / 2 - 0.06, D / 2 - 0.06], [-W / 2 + 0.06, D / 2 - 0.06], [W / 2 - 0.06, -D / 2 + 0.06], [-W / 2 + 0.06, -D / 2 + 0.06]].map(([x, z], i) => (
        <mesh key={i} material={legMat} position={[x, seatY / 2, z]} castShadow>
          <cylinderGeometry args={[0.024, 0.016, seatY, 16]} />
        </mesh>
      ))}
      <SoftBox args={[W, seatT, D]} radius={0.06} smoothness={8} material={body} position={[0, seatY + seatT / 2, 0]} castShadow receiveShadow />
      <SoftBox args={[W - 0.1, 0.08, D - 0.1]} radius={0.06} smoothness={8} material={cushion} position={[0, seatY + seatT + 0.045, 0.02]} castShadow receiveShadow />
      <SoftBox args={[W, H * 0.52, 0.08]} radius={0.05} smoothness={7} material={body} position={[0, H * 0.68, -D / 2 + 0.045]} castShadow receiveShadow />
      <Pillow position={[0, H * 0.54, -D * 0.14]} rotation={[0.08, 0, 0]} scale={[0.34, 0.12, 0.28]} color="#f0e4d4" />
    </group>
  );
}

function Table({ dims, colorHex }) {
  const { width: W, depth: D, height: H } = dims;
  const q = useQuality();
  const d = q.detailSegments;

  // Deterministic surface choice so a given size always looks the same:
  // marble-topped on metal legs, or solid walnut with an apron + sabots.
  const isStone = (Math.round(W * 100) + Math.round(D * 100)) % 2 === 0;
  const isLowCoffee = H < 0.5 && W > 0.8;

  const topT = Math.min(0.06, Math.max(0.03, H * 0.12));
  const top = useMemo(() => (isStone
    ? buildMat(colorHex, { map: marbleTexture(colorHex, [1.6, 1]), roughness: 0.16, clearcoat: 0.9, clearcoatRoughness: 0.1, envMapIntensity: 1.4 })
    : buildMat(colorHex, { map: woodTexture(colorHex, [1.5, 1]), roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.26, envMapIntensity: 1.15, bumpScale: 0.012 })
  ), [colorHex, isStone]);
  const wood = useMemo(() => darkWoodMat('#2c2018'), []);
  const brass = useMemo(() => brassMat('#b89968'), []);
  const metal = useMemo(() => brassMat('#3a342e', { roughness: 0.36, metalness: 0.85, envMapIntensity: 1.3 }), []);
  const ceramic = useMemo(() => buildMat('#efe4d3', { roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.4, envMapIntensity: 0.95 }), []);
  const bloom = useMemo(() => buildMat('#7d8a5a', { roughness: 0.7, envMapIntensity: 0.5 }), []);

  const legInset = Math.min(0.13, Math.min(W, D) * 0.18);
  const apronH = isStone ? 0 : Math.min(0.075, H * 0.16);
  const legTopY = H - topT;
  const legH = legTopY - apronH;
  const legR = isStone ? 0.022 : 0.032;
  const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];

  return (
    <group>
      {/* beveled top */}
      <SoftBox args={[W, topT, D]} radius={Math.min(0.014, topT * 0.32)} smoothness={6} material={top} position={[0, H - topT / 2, 0]} castShadow receiveShadow />
      {/* dark reveal under the top for separation/AO read */}
      <mesh position={[0, H - topT - 0.005, 0]} material={wood}>
        <boxGeometry args={[W * 0.985, 0.01, D * 0.985]} />
      </mesh>

      {/* walnut apron rails (solid-wood tables only) */}
      {apronH > 0 && (
        <group>
          {[-1, 1].map((sz) => (
            <SoftBox key={`ar-${sz}`} args={[W - legInset * 1.6, apronH, 0.045]} radius={0.01} smoothness={4} material={top}
              position={[0, legTopY - apronH / 2, sz * (D / 2 - legInset * 0.55)]} castShadow receiveShadow />
          ))}
          {[-1, 1].map((sx) => (
            <SoftBox key={`as-${sx}`} args={[0.045, apronH, D - legInset * 1.6]} radius={0.01} smoothness={4} material={top}
              position={[sx * (W / 2 - legInset * 0.55), legTopY - apronH / 2, 0]} castShadow receiveShadow />
          ))}
        </group>
      )}

      {/* tapered legs */}
      {corners.map(([sx, sz], i) => (
        <group key={i} position={[sx * (W / 2 - legInset), 0, sz * (D / 2 - legInset)]}>
          <mesh material={isStone ? metal : top} position={[0, apronH + legH / 2, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[legR * 0.72, legR, legH, seg(20, d, 12)]} />
          </mesh>
          {/* brass sabot / foot cap */}
          <mesh material={brass} position={[0, 0.02, 0]} castShadow>
            <cylinderGeometry args={[legR * 0.82, legR * 0.92, 0.04, seg(18, d, 12)]} />
          </mesh>
        </group>
      ))}

      {/* a quietly styled vignette on low coffee tables only — keeps dining
          and console tops clean */}
      {isLowCoffee && (
        <group>
          <mesh material={brass} position={[-W * 0.16, H + 0.05, D * 0.02]} castShadow>
            <cylinderGeometry args={[0.1, 0.13, 0.09, seg(28, d, 16)]} />
          </mesh>
          <mesh material={bloom} position={[-W * 0.16, H + 0.12, D * 0.02]} castShadow>
            <sphereGeometry args={[0.09, seg(18, d, 10), seg(14, d, 8)]} />
          </mesh>
          <SoftBox args={[0.32, 0.022, 0.2]} radius={0.016} smoothness={5} material={ceramic}
            position={[W * 0.18, H + 0.02, D * 0.1]} rotation={[0, 0.28, 0]} castShadow />
          {[0.04, 0.075].map((bh, k) => (
            <SoftBox key={k} args={[0.16, 0.022, 0.22]} radius={0.01} smoothness={4} material={k ? wood : top}
              position={[W * 0.2, H + 0.03 + bh, -D * 0.08]} rotation={[0, -0.2, 0]} castShadow />
          ))}
        </group>
      )}
    </group>
  );
}

/* ── FEATURED: BED — upholstered channel headboard, soft layered bedding ── */
function Bed({ dims, colorHex }) {
  const { width: W, depth: D, height: H } = dims;
  const frame = useMemo(() => buildMat(colorHex, { map: imgTexture('walnut.jpg', { repeat: [2, 1] }), roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 1.1, bumpScale: 0.012 }), [colorHex]);
  const hbFabric = useMemo(() => buildMat('#cdbfae', { map: imgTexture('headboard.jpg', { repeat: [3, 1] }), bumpMap: fabricBump([3, 2]), roughness: 0.92, bumpScale: 0.05, sheen: 0.55, sheenColor: '#fff2e2', envMapIntensity: 0.5 }), []);
  // Soft cream bedding (premium look, refs #5/#54): fitted sheet, a cream
  // duvet with a turned-down fold, and a taupe runner across the foot.
  const sheetMat = useMemo(() => buildMat('#efe6d8', { bumpMap: fabricBump([3, 4]), roughness: 0.98, bumpScale: 0.05, sheen: 0.6, sheenColor: '#fff6ea', envMapIntensity: 0.35 }), []);
  const duvetMat = useMemo(() => buildMat('#f3ebde', { bumpMap: fabricBump([4, 4]), roughness: 0.97, bumpScale: 0.055, sheen: 0.66, sheenColor: '#fff6ea', envMapIntensity: 0.35 }), []);
  const runnerMat = useMemo(() => buildMat('#9c8a7b', { bumpMap: fabricBump([5, 2]), roughness: 0.95, bumpScale: 0.055, sheen: 0.45, sheenColor: '#f0e6d8', envMapIntensity: 0.35 }), []);

  const baseH = H * 0.30, mattT = 0.2;
  const headH = H * 0.92;
  const channels = Math.max(6, Math.round(W / 0.26));
  const mattW = W - 0.08, mattD = D - 0.26;
  const bedTop = baseH + 0.05 + mattT;

  return (
    <group>
      {/* base + recessed plinth */}
      <SoftBox args={[W, baseH, D - 0.18]} radius={0.06} smoothness={8} material={frame} position={[0, baseH / 2 + 0.05, 0.09]} castShadow receiveShadow />
      <SoftBox args={[W - 0.2, 0.06, D - 0.34]} radius={0.03} smoothness={5} material={frame} position={[0, 0.03, 0.09]} castShadow receiveShadow />

      {/* mattress + fitted sheet */}
      <SoftBox args={[mattW, mattT, mattD]} radius={0.07} smoothness={10} material={sheetMat} position={[0, baseH + 0.05 + mattT / 2, 0.09]} castShadow receiveShadow />

      {/* duvet over the lower ~70%, draping slightly over the sides */}
      <SoftBox args={[mattW + 0.06, 0.12, mattD * 0.66]} radius={0.08} smoothness={10} material={duvetMat}
        position={[0, bedTop + 0.04, 0.09 + mattD * 0.15]} castShadow receiveShadow />
      {/* turned-down fold near the pillows */}
      <SoftBox args={[mattW + 0.04, 0.08, mattD * 0.16]} radius={0.06} smoothness={9} material={duvetMat}
        position={[0, bedTop + 0.07, 0.09 - mattD * 0.16]} rotation={[-0.22, 0, 0]} castShadow receiveShadow />
      {/* side drapes */}
      {[-1, 1].map((sgn) => (
        <SoftBox key={sgn} args={[0.07, 0.18, mattD * 0.64]} radius={0.035} smoothness={6} material={duvetMat}
          position={[sgn * (mattW / 2 + 0.02), bedTop - 0.05, 0.09 + mattD * 0.15]} castShadow receiveShadow />
      ))}
      {/* taupe runner / throw across the foot */}
      <SoftBox args={[mattW + 0.05, 0.07, mattD * 0.2]} radius={0.04} smoothness={8} material={runnerMat}
        position={[0, bedTop + 0.085, 0.09 + mattD * 0.36]} castShadow receiveShadow />
      <SoftBox args={[mattW + 0.05, 0.06, mattD * 0.12]} radius={0.035} smoothness={7} material={runnerMat}
        position={[0, bedTop + 0.12, 0.09 + mattD * 0.3]} rotation={[0.3, 0, 0]} castShadow receiveShadow />

      {/* tall upholstered headboard with vertical channel tufting */}
      <SoftBox args={[W + 0.06, headH, 0.16]} radius={0.06} smoothness={9} material={hbFabric} position={[0, headH / 2, -D / 2 + 0.08]} castShadow receiveShadow />
      {Array.from({ length: channels }).map((_, i) => {
        const cx = -W / 2 + W * (i + 0.5) / channels;
        return (
          <mesh key={`ch-${i}`} position={[cx, headH * 0.5, -D / 2 + 0.165]} material={hbFabric} castShadow>
            <capsuleGeometry args={[0.035, headH * 0.84, 6, 12]} />
          </mesh>
        );
      })}
      {/* walnut frame cap above headboard */}
      <SoftBox args={[W + 0.12, 0.06, 0.2]} radius={0.02} smoothness={5} material={frame} position={[0, headH + 0.01, -D / 2 + 0.08]} castShadow receiveShadow />

      {/* pillows: 2 euro (standing) + 2 sleeping + 1 lumbar */}
      <Pillow position={[-W * 0.24, headH * 0.4, -D / 2 + 0.36]} rotation={[0.18, 0.05, -0.04]} scale={[0.52, 0.52, 0.15]} color="#f4ece0" />
      <Pillow position={[W * 0.24, headH * 0.4, -D / 2 + 0.36]} rotation={[0.18, -0.05, 0.04]} scale={[0.52, 0.52, 0.15]} color="#f4ece0" />
      <Pillow position={[-W * 0.2, headH * 0.29, -D / 2 + 0.54]} rotation={[0.55, 0.06, -0.03]} scale={[0.5, 0.36, 0.14]} color="#eaddcb" />
      <Pillow position={[W * 0.2, headH * 0.29, -D / 2 + 0.54]} rotation={[0.55, -0.06, 0.03]} scale={[0.5, 0.36, 0.14]} color="#eaddcb" />
      <Pillow position={[0, headH * 0.25, -D / 2 + 0.66]} rotation={[0.66, 0, 0]} scale={[0.54, 0.2, 0.13]} color="#c2ad9d" />
    </group>
  );
}

/* ── FEATURED: CABINET / BEDSIDE — painted body, walnut top, drawers ── */
function Cabinet({ dims, colorHex }) {
  const { width: W, depth: D, height: H } = dims;
  const tall = H > 1.4;
  const body = useMemo(() => buildMat(colorHex, { map: woodTexture(colorHex, [1, 1]), roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.32, envMapIntensity: 1.0, bumpScale: 0.006 }), [colorHex]);
  const topWood = useMemo(() => buildMat('#5a4030', { map: imgTexture('walnut.jpg', { repeat: [1.5, 1] }), roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.26, envMapIntensity: 1.15, bumpScale: 0.01 }), []);
  const knob = useMemo(() => brassMat('#b89968', { roughness: 0.3, metalness: 0.9 }), []);
  const reveal = useMemo(() => new THREE.MeshBasicMaterial({ color: '#1c130c' }), []);
  const foot = useMemo(() => brassMat('#b89968'), []);

  const topT = 0.05;
  const bodyH = H - topT;

  return (
    <group>
      {/* carcass */}
      <SoftBox args={[W, bodyH, D]} radius={0.02} smoothness={5} material={body} position={[0, bodyH / 2 + 0.04, 0]} castShadow receiveShadow />
      {/* walnut top with slight overhang */}
      <SoftBox args={[W + 0.04, topT, D + 0.04]} radius={0.012} smoothness={5} material={topWood} position={[0, bodyH + topT / 2 + 0.04, 0]} castShadow receiveShadow />

      {tall ? (
        /* WARDROBE — two full-height doors with a centre reveal + long handles */
        [-1, 1].map((sgn) => {
          const dw = (W - 0.07) / 2;
          const cx = sgn * (dw / 2 + 0.012);
          return (
            <group key={sgn} position={[cx, bodyH / 2 + 0.06, D / 2 + 0.001]}>
              <mesh position={[0, 0, -0.006]} material={reveal}>
                <boxGeometry args={[dw - 0.015, bodyH - 0.12, 0.01]} />
              </mesh>
              <SoftBox args={[dw - 0.03, bodyH - 0.14, 0.03]} radius={0.012} smoothness={5} material={body} position={[0, 0, 0.018]} castShadow receiveShadow />
              {/* slim vertical handle near the centre gap */}
              <mesh material={knob} position={[-sgn * (dw / 2 - 0.05), 0, 0.05]} castShadow>
                <boxGeometry args={[0.022, bodyH * 0.4, 0.022]} />
              </mesh>
            </group>
          );
        })
      ) : (
        /* DRESSER / SIDEBOARD — drawer fronts with reveals + brass knobs */
        Array.from({ length: 2 }).map((_, i) => {
          const dh = (bodyH - 0.1) / 2;
          const cy = 0.09 + dh * (i + 0.5);
          return (
            <group key={`d-${i}`} position={[0, cy, D / 2 + 0.001]}>
              <mesh position={[0, 0, -0.006]} material={reveal}>
                <boxGeometry args={[W - 0.04, dh - 0.012, 0.01]} />
              </mesh>
              <SoftBox args={[W - 0.06, dh - 0.024, 0.03]} radius={0.012} smoothness={5} material={body} position={[0, 0, 0.018]} castShadow receiveShadow />
              {[[-W * 0.18], [W * 0.18]].map(([kx], k) => (
                <mesh key={k} material={knob} position={[kx, 0, 0.052]} castShadow>
                  <sphereGeometry args={[0.022, 18, 14]} />
                </mesh>
              ))}
            </group>
          );
        })
      )}

      {/* slim brass plinth feet */}
      {[[-W / 2 + 0.07, D / 2 - 0.07], [W / 2 - 0.07, D / 2 - 0.07], [-W / 2 + 0.07, -D / 2 + 0.07], [W / 2 - 0.07, -D / 2 + 0.07]].map(([x, z], i) => (
        <mesh key={i} material={foot} position={[x, 0.04, z]} castShadow>
          <cylinderGeometry args={[0.02, 0.026, 0.08, 16]} />
        </mesh>
      ))}
    </group>
  );
}

function FloorLamp({ dims, colorHex }) {
  const { height: H } = dims;
  const q = useQuality();
  const sh = q.smallObjectShadows;
  const d = q.detailSegments;
  const base = useMemo(() => brassMat('#a8895f', { roughness: 0.34, metalness: 0.85, envMapIntensity: 1.4 }), []);
  const shade = useMemo(() => buildMat(colorHex, { map: imgTexture('linen.jpg', { repeat: [2, 1] }), bumpMap: fabricBump([2, 1]), roughness: 0.86, bumpScale: 0.02, emissive: '#ffd9a0', emissiveIntensity: 0.42, envMapIntensity: 0.5 }), [colorHex]);
  return (
    <group>
      <mesh material={base} position={[0, 0.04, 0]} castShadow={sh}><cylinderGeometry args={[0.18, 0.22, 0.08, seg(32, d)]} /></mesh>
      <mesh material={base} position={[0, H * 0.5, 0]} castShadow={sh}><cylinderGeometry args={[0.018, 0.018, H * 0.85, seg(16, d)]} /></mesh>
      <mesh material={shade} position={[0, H - 0.18, 0]} castShadow={sh}><cylinderGeometry args={[0.28, 0.34, 0.34, seg(40, d, 16), 1, true]} /></mesh>
      <mesh position={[0, H - 0.18, 0]}><sphereGeometry args={[0.06, seg(16, d), seg(16, d)]} /><meshBasicMaterial color="#ffd9a0" /></mesh>
      <pointLight position={[0, H - 0.15, 0]} color="#ffd9a0" intensity={0.62} distance={3.2} decay={2} />
    </group>
  );
}

function DecorVase({ dims, colorHex }) {
  const { height: H } = dims;
  const q = useQuality();
  const sh = q.smallObjectShadows;
  const d = q.detailSegments;
  const mat = useMemo(() => buildMat(colorHex, { roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3, envMapIntensity: 1.0 }), [colorHex]);
  return (
    <group>
      <mesh material={mat} position={[0, H * 0.42, 0]} castShadow={sh}><sphereGeometry args={[0.14, seg(32, d, 14), seg(22, d, 10)]} /></mesh>
      <mesh material={mat} position={[0, H * 0.84, 0]} castShadow={sh}><cylinderGeometry args={[0.07, 0.1, H * 0.32, seg(28, d, 12)]} /></mesh>
    </group>
  );
}

function DecorRug({ dims, colorHex }) {
  const { width: W, depth: D } = dims;
  const mat = useMemo(() => buildMat(colorHex, { map: imgTexture('rug.jpg', { repeat: [2, 2] }), bumpMap: fabricBump([4, 3]), roughness: 0.99, bumpScale: 0.05, envMapIntensity: 0.3 }), [colorHex]);
  const border = useMemo(() => buildMat(colorHex, { map: imgTexture('rug.jpg', { repeat: [1, 1] }), roughness: 0.99, envMapIntensity: 0.25 }), [colorHex]);
  return (
    <group>
      <SoftBox args={[W, 0.026, D]} radius={0.02} smoothness={5} material={mat} position={[0, 0.013, 0]} receiveShadow />
      <SoftBox args={[W - 0.12, 0.028, D - 0.12]} radius={0.018} smoothness={5} material={border} position={[0, 0.016, 0]} receiveShadow />
    </group>
  );
}

/* ── Wall Decor / framed art — leans on the floor like a gallery piece ── */
function ArtPanel({ dims, colorHex }) {
  const { width: W, height: H } = dims;
  const T = 0.05;
  const q = useQuality();
  const sh = q.smallObjectShadows;
  const canvas = useMemo(() => buildMat(colorHex, { map: marbleTexture(colorHex, [1, 1.3]), roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.7 }), [colorHex]);
  const matte = useMemo(() => buildMat('#f3ece0', { roughness: 0.9, envMapIntensity: 0.3 }), []);
  const frame = useMemo(() => brassMat('#b89968', { roughness: 0.34, metalness: 0.8 }), []);
  // pivot the slight lean about the floor so the base stays grounded
  return (
    <group rotation={[0.06, 0, 0]}>
      <group position={[0, H / 2, 0]}>
        <SoftBox args={[W, H, T]} radius={0.015} smoothness={5} material={frame} castShadow={sh} receiveShadow />
        <mesh position={[0, 0, T / 2 + 0.002]} material={matte}><boxGeometry args={[W - 0.08, H - 0.08, 0.006]} /></mesh>
        <mesh position={[0, 0, T / 2 + 0.006]} material={canvas}><boxGeometry args={[W - 0.16, H - 0.16, 0.004]} /></mesh>
      </group>
    </group>
  );
}

/* ── Mirror — framed reflective panel, leaning ── */
function MirrorPanel({ dims, colorHex }) {
  const { width: W, height: H } = dims;
  const T = 0.05;
  const q = useQuality();
  const sh = q.smallObjectShadows;
  const glass = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#e9eef0'), roughness: 0.06, metalness: 0.9,
    envMapIntensity: 1.6, clearcoat: 1, clearcoatRoughness: 0.08,
  }), []);
  const frame = useMemo(() => brassMat(colorHex || '#b89968', { roughness: 0.3, metalness: 0.85 }), [colorHex]);
  return (
    <group rotation={[0.06, 0, 0]}>
      <group position={[0, H / 2, 0]}>
        <SoftBox args={[W, H, T]} radius={0.03} smoothness={6} material={frame} castShadow={sh} receiveShadow />
        <mesh position={[0, 0, T / 2 + 0.003]} material={glass}><boxGeometry args={[W - 0.1, H - 0.1, 0.006]} /></mesh>
      </group>
    </group>
  );
}

/* ── Ottoman / Bench — low upholstered box on feet (bench when wide) ── */
function Ottoman({ dims, colorHex }) {
  const { width: W, depth: D, height: H } = dims;
  const q = useQuality();
  const isBench = W > 1.0;
  const body = useMemo(() => tintedFabric('linen.jpg', colorHex, isBench ? [3, 1.5] : [1.8, 1.8]), [colorHex, isBench]);
  const tuft = useMemo(() => buildMat(colorHex, { roughness: 0.95, envMapIntensity: 0.4 }), [colorHex]);
  const leg = useMemo(() => brassMat('#1d1610', { roughness: 0.34, metalness: 0.45 }), []);
  const footH = Math.min(0.12, H * 0.34);
  const cushH = Math.max(0.08, H - footH);
  const topY = footH + cushH;
  const buttons = [];
  if (!isBench && q.id === 'high') {
    for (const bx of [-0.22, 0.22]) for (const bz of [-0.22, 0.22]) buttons.push([bx * W, bz * D]);
  }
  return (
    <group>
      <SoftBox args={[W, cushH, D]} radius={Math.min(0.1, cushH * 0.45)} smoothness={9} material={body} position={[0, footH + cushH / 2, 0]} castShadow receiveShadow />
      {buttons.map(([x, z], i) => (
        <mesh key={i} material={tuft} position={[x, topY - 0.012, z]}>
          <sphereGeometry args={[0.018, 12, 10]} />
        </mesh>
      ))}
      {[[-W / 2 + 0.09, D / 2 - 0.09], [W / 2 - 0.09, D / 2 - 0.09], [-W / 2 + 0.09, -D / 2 + 0.09], [W / 2 - 0.09, -D / 2 + 0.09]].map(([x, z], i) => (
        <mesh key={`f${i}`} material={leg} position={[x, footH / 2, z]} castShadow>
          <cylinderGeometry args={[0.024, 0.016, footH, 14]} />
        </mesh>
      ))}
    </group>
  );
}

/* ── Plant & Accessories — tapered pot + layered foliage ── */
function Plant({ dims, colorHex }) {
  const { width: W, depth: D, height: H } = dims;
  const q = useQuality();
  const sh = q.smallObjectShadows;
  const d = q.detailSegments;
  const potH = Math.min(H * 0.36, 0.45);
  const potR = Math.min(W, D) * 0.42;
  const pot = useMemo(() => buildMat(colorHex, { map: marbleTexture(colorHex, [1, 1]), roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4, envMapIntensity: 0.9 }), [colorHex]);
  const soil = useMemo(() => buildMat('#2c211a', { roughness: 1 }), []);
  const stem = useMemo(() => buildMat('#5b4a32', { roughness: 0.8 }), []);
  const leafA = useMemo(() => buildMat('#46603a', { roughness: 0.86, sheen: 0.3, sheenColor: '#cfe0b0', envMapIntensity: 0.5 }), []);
  const leafB = useMemo(() => buildMat('#5c7a44', { roughness: 0.84, sheen: 0.3, sheenColor: '#d8e8bc', envMapIntensity: 0.5 }), []);
  const canopyY = potH + (H - potH) * 0.55;
  const cR = Math.max(W, D) * 0.5;
  const blobs = [
    [0, canopyY, 0, cR],
    [-cR * 0.5, canopyY + cR * 0.2, cR * 0.2, cR * 0.7],
    [cR * 0.45, canopyY - cR * 0.1, -cR * 0.25, cR * 0.72],
    [cR * 0.1, canopyY + cR * 0.55, cR * 0.1, cR * 0.6],
    [-cR * 0.2, canopyY - cR * 0.35, cR * 0.3, cR * 0.62],
  ];
  return (
    <group>
      <mesh material={pot} position={[0, potH / 2, 0]} castShadow={sh} receiveShadow><cylinderGeometry args={[potR, potR * 0.78, potH, seg(28, d, 16)]} /></mesh>
      <mesh material={pot} position={[0, potH - 0.01, 0]} castShadow={sh}><cylinderGeometry args={[potR * 1.04, potR, 0.04, seg(28, d, 16)]} /></mesh>
      <mesh material={soil} position={[0, potH - 0.02, 0]}><cylinderGeometry args={[potR * 0.92, potR * 0.92, 0.03, seg(24, d, 12)]} /></mesh>
      <mesh material={stem} position={[0, potH + (canopyY - potH) * 0.4, 0]} castShadow={sh}><cylinderGeometry args={[0.025, 0.035, (canopyY - potH) * 0.9, 8]} /></mesh>
      {blobs.map(([x, y, z, r], i) => (
        <mesh key={i} material={i % 2 ? leafB : leafA} position={[x, y, z]} castShadow={sh}>
          <sphereGeometry args={[r, seg(20, d, 10), seg(16, d, 8)]} />
        </mesh>
      ))}
    </group>
  );
}

/* ── Table Lamp — turned body, brass neck, glowing linen shade ── */
function TableLamp({ dims, colorHex }) {
  const { width: W, depth: D, height: H } = dims;
  const q = useQuality();
  const sh = q.smallObjectShadows;
  const d = q.detailSegments;
  const baseR = Math.min(W, D) * 0.32;
  const base = useMemo(() => brassMat('#a8895f', { roughness: 0.34, metalness: 0.85, envMapIntensity: 1.4 }), []);
  const body = useMemo(() => buildMat(colorHex, { map: marbleTexture(colorHex, [1, 1]), roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.3, envMapIntensity: 1.0 }), [colorHex]);
  const shade = useMemo(() => buildMat('#efe2cc', { map: imgTexture('linen.jpg', { repeat: [2, 1] }), bumpMap: fabricBump([2, 1]), roughness: 0.88, bumpScale: 0.02, emissive: '#ffd9a0', emissiveIntensity: 0.5, envMapIntensity: 0.5 }), []);
  const shadeH = H * 0.36, shadeY = H - shadeH * 0.6;
  return (
    <group>
      <mesh material={base} position={[0, 0.02, 0]} castShadow={sh}><cylinderGeometry args={[baseR, baseR * 1.1, 0.04, seg(28, d, 16)]} /></mesh>
      <mesh material={body} position={[0, H * 0.3, 0]} castShadow={sh}><cylinderGeometry args={[baseR * 0.5, baseR * 0.62, H * 0.5, seg(24, d, 14)]} /></mesh>
      <mesh material={base} position={[0, H * 0.6, 0]} castShadow={sh}><cylinderGeometry args={[0.012, 0.012, H * 0.2, 10]} /></mesh>
      <mesh material={shade} position={[0, shadeY, 0]} castShadow={sh}><cylinderGeometry args={[baseR * 0.85, baseR * 1.15, shadeH, seg(36, d, 18), 1, true]} /></mesh>
      <mesh position={[0, shadeY, 0]}><sphereGeometry args={[0.04, seg(12, d, 8), seg(12, d, 8)]} /><meshBasicMaterial color="#ffd9a0" /></mesh>
      <pointLight position={[0, shadeY, 0]} color="#ffe0ad" intensity={0.4} distance={2.2} decay={2} />
    </group>
  );
}

/* ── Outdoor Umbrella — weighted base, pole, scalloped canopy ── */
function Umbrella({ dims, colorHex }) {
  const { width: W, depth: D, height: H } = dims;
  const q = useQuality();
  const sh = q.smallObjectShadows;
  const d = q.detailSegments;
  const canopyR = Math.max(W, D) * 0.5;
  const canopyH = H * 0.28;
  const poleH = H - canopyH;
  const fabric = useMemo(() => buildMat(colorHex, { map: imgTexture('linen.jpg', { repeat: [4, 2] }), bumpMap: fabricBump([4, 2]), roughness: 0.9, bumpScale: 0.02, sheen: 0.4, sheenColor: '#fff2e2', envMapIntensity: 0.5 }), [colorHex]);
  const pole = useMemo(() => brassMat('#6b5a44', { roughness: 0.4, metalness: 0.6 }), []);
  const baseMat = useMemo(() => buildMat('#2c2620', { roughness: 0.7, metalness: 0.3 }), []);
  const ribs = q.id === 'high' ? 8 : 6;
  return (
    <group>
      <mesh material={baseMat} position={[0, 0.03, 0]} castShadow={sh} receiveShadow><cylinderGeometry args={[Math.min(0.28, canopyR * 0.4), Math.min(0.32, canopyR * 0.45), 0.06, seg(24, d, 16)]} /></mesh>
      <mesh material={pole} position={[0, poleH / 2, 0]} castShadow={sh}><cylinderGeometry args={[0.03, 0.035, poleH, 14]} /></mesh>
      <mesh material={fabric} position={[0, poleH + canopyH / 2, 0]} castShadow={sh}><coneGeometry args={[canopyR, canopyH, seg(ribs * 2, d, ribs)]} /></mesh>
      {Array.from({ length: ribs }).map((_, i) => {
        const a = (i / ribs) * Math.PI * 2;
        return (
          <mesh key={i} material={pole} position={[Math.cos(a) * canopyR * 0.96, poleH + 0.02, Math.sin(a) * canopyR * 0.96]} castShadow={sh}>
            <sphereGeometry args={[0.02, 8, 6]} />
          </mesh>
        );
      })}
      <mesh material={pole} position={[0, poleH + canopyH + 0.04, 0]} castShadow={sh}><sphereGeometry args={[0.035, 12, 10]} /></mesh>
    </group>
  );
}

/* ── Outdoor Swing — A-frame, top bar, rope-hung cushioned bench ── */
function Swing({ dims, colorHex }) {
  const { width: W, depth: D, height: H } = dims;
  const frameMat = useMemo(() => darkWoodMat('#3a2c20'), []);
  const ropeMat = useMemo(() => buildMat('#7a6a52', { roughness: 0.9 }), []);
  const seatFab = useMemo(() => tintedFabric('linen.jpg', colorHex, [2, 2]), [colorHex]);
  const cushion = useMemo(() => buildMat(colorHex, { map: imgTexture('linen.jpg', { repeat: [1.6, 1.6] }), bumpMap: fabricBump([1.6, 1.6]), roughness: 0.92, bumpScale: 0.04, sheen: 0.45, envMapIntensity: 0.5 }), [colorHex]);
  const postR = 0.04;
  const barY = H - 0.05;
  const legLen = barY * 1.04;
  const tilt = Math.atan((D * 0.32) / barY);
  const seatY = H * 0.4;
  const seatW = W * 0.66, seatD = D * 0.56;
  const endX = W / 2 - 0.05;
  return (
    <group>
      {[-1, 1].map((sgn) => (
        <group key={sgn} position={[sgn * endX, 0, 0]}>
          <mesh material={frameMat} position={[0, barY / 2, D * 0.16]} rotation={[-tilt, 0, 0]} castShadow receiveShadow><cylinderGeometry args={[postR, postR * 1.12, legLen, 12]} /></mesh>
          <mesh material={frameMat} position={[0, barY / 2, -D * 0.16]} rotation={[tilt, 0, 0]} castShadow receiveShadow><cylinderGeometry args={[postR, postR * 1.12, legLen, 12]} /></mesh>
        </group>
      ))}
      <mesh material={frameMat} position={[0, barY, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[postR * 1.05, postR * 1.05, W * 0.96, 14]} /></mesh>
      {[-seatW / 2, seatW / 2].map((x) => (
        [-seatD / 2, seatD / 2].map((z, j) => (
          <mesh key={`${x}-${j}`} material={ropeMat} position={[x, (barY + seatY) / 2, z]} castShadow><cylinderGeometry args={[0.009, 0.009, barY - seatY, 8]} /></mesh>
        ))
      ))}
      <SoftBox args={[seatW, 0.07, seatD]} radius={0.03} smoothness={7} material={seatFab} position={[0, seatY, 0]} castShadow receiveShadow />
      <SoftBox args={[seatW, seatD * 0.66, 0.06]} radius={0.03} smoothness={6} material={seatFab} position={[0, seatY + seatD * 0.3, -seatD / 2 + 0.03]} castShadow receiveShadow />
      <SoftBox args={[seatW - 0.06, 0.07, seatD - 0.06]} radius={0.03} smoothness={7} material={cushion} position={[0, seatY + 0.06, 0.01]} castShadow receiveShadow />
      <Pillow position={[seatW * 0.24, seatY + 0.15, -seatD * 0.1]} rotation={[0.1, -0.2, 0.08]} scale={[0.3, 0.12, 0.24]} color="#f0e4d4" />
    </group>
  );
}

function SelectionRing({ dims }) {
  const { width: W, depth: D } = dims;
  const r = Math.max(W, D) * 0.65;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
      <ringGeometry args={[r, r + 0.028, 96]} />
      <meshBasicMaterial color="#a6202d" transparent opacity={0.5} side={THREE.DoubleSide} />
    </mesh>
  );
}

// Loads a real GLTF/GLB, fits it to product.dimensions and enables shadows.
// Uniform scale preserves the model's true proportions (IKEA-accurate); the
// fit favours the footprint (width/depth) so pieces sit naturally in the room.
function GLBModel({ path, dims, yaw = 0 }) {
  const q = useQuality();
  const { scene } = useGLTF(path);
  const fitted = useMemo(() => {
    const c = scene.clone(true);
    const box = new THREE.Box3().setFromObject(c);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    // Scale so the footprint matches the product's width & depth, but never
    // so tall it overshoots the given height — keeps real-world proportions.
    const scale = Math.min(
      dims.width / Math.max(size.x, 0.001),
      dims.depth / Math.max(size.z, 0.001),
      (dims.height * 1.15) / Math.max(size.y, 0.001),
    );
    c.scale.setScalar(scale);
    c.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    c.traverse((n) => {
      if (!n.isMesh) return;
      n.castShadow = true;        // furniture always shadows the floor
      n.receiveShadow = true;
      const mats = Array.isArray(n.material) ? n.material : [n.material];
      mats.forEach((m) => {
        if (!m) return;
        m.envMapIntensity = 1.3;             // pick up the warm IBL like real catalogue renders
        if (m.aoMap) m.aoMapIntensity = 1;   // honor baked ambient occlusion
        if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
        if (m.map) m.map.anisotropy = 8;
        if ('roughness' in m && m.roughness === 1 && !m.roughnessMap) m.roughness = 0.7;
        m.needsUpdate = true;
      });
    });
    return c;
  }, [scene, dims, q.smallObjectShadows]);
  return <group rotation={[0, yaw, 0]}><primitive object={fitted} /></group>;
}

// If a GLB fails to load (e.g. file missing), fall back to the primitive.
class ModelBoundary extends Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() {}
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

/* ── Crescent collection ─────────────────────────────────────────
   Parametric rebuild matched to the studio photography. The shell is a
   constant-radius tube SWEPT along a true elliptical path (no scaled
   torus — scaling a torus distorts the tube cross-section and streaks
   the UVs). All fabric geometry carries arc-length UVs so the bouclé
   weave is the same density everywhere: no stretching, no banding. */
function shade(hex, f) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, f < 1 ? -0.02 : 0, (f - 1) * 0.5);
  return `#${c.getHexString()}`;
}

const LINEN_MEAN = new THREE.Color(0.68, 0.61, 0.57).convertSRGBToLinear();
function photoFabric(colorHex, repeat) {
  const m = tintedFabric('linen.jpg', colorHex, repeat);
  m.color.r /= LINEN_MEAN.r;
  m.color.g /= LINEN_MEAN.g;
  m.color.b /= LINEN_MEAN.b;
  if (m.map) m.map.anisotropy = 8;
  if (m.bumpMap) m.bumpMap.anisotropy = 8;
  if ('sheenRoughness' in m) m.sheenRoughness = 0.5;
  return m;
}

const WEAVE = 0.3;  // metres per fabric tile — fine bouclé density

// Multiply a geometry's UVs so one texture tile spans `WEAVE` metres.
function scaleUV(geo, su, sv) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
  return geo;
}

// Elliptical arc (a × b) rising gently toward the back centre — the
// Crescent silhouette: low capped arms, taller wrapped back.
function crescentPath(a, b, yBase, lift, wrap, segments = 48) {
  const gap = Math.PI * 2 - wrap;
  const start = Math.PI / 2 + gap / 2;          // opening centred on +Z (front)
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const t = start + wrap * (i / segments);
    const w = (1 - Math.sin(t)) / 2;             // 0 at front, 1 at back centre
    pts.push(new THREE.Vector3(a * Math.cos(t), yBase + lift * Math.pow(w, 1.5), b * Math.sin(t)));
  }
  return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.08);
}

// Swept fabric tube with arc-length UVs + sphere caps on the arm ends.
function CrescentShell({ a, b, yBase, lift, wrap, r, mat }) {
  const { tube, capA, capB } = useMemo(() => {
    const path = crescentPath(a, b, yBase, lift, wrap);
    const len = path.getLength();
    const g = new THREE.TubeGeometry(path, 96, r, 24, false);
    scaleUV(g, len / WEAVE, (Math.PI * 2 * r) / WEAVE);
    const cap = new THREE.SphereGeometry(r, 24, 18);
    scaleUV(cap, (Math.PI * 2 * r) / WEAVE, (Math.PI * r) / WEAVE);
    return { tube: g, capA: { g: cap, p: path.getPoint(0) }, capB: { g: cap, p: path.getPoint(1) } };
  }, [a, b, yBase, lift, wrap, r]);
  return (
    <group>
      <mesh geometry={tube} material={mat} castShadow receiveShadow />
      <mesh geometry={capA.g} material={mat} position={capA.p} castShadow receiveShadow />
      <mesh geometry={capB.g} material={mat} position={capB.p} castShadow receiveShadow />
    </group>
  );
}

// Elliptical drum (plinth / seat base) with arc-length side UVs — no
// scaled-cylinder streaking. Optional top cap for the plinth.
function makeDrum(a, b, h, capped = false) {
  const seg = 64;
  const pos = [];
  const uv = [];
  const idx = [];
  // ring of points with accumulated arc length for u
  const ring = [];
  let acc = 0;
  let prev = null;
  for (let i = 0; i <= seg; i++) {
    const t = (i / seg) * Math.PI * 2;
    const p = [a * Math.cos(t), b * Math.sin(t)];
    if (prev) acc += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    ring.push({ p, u: acc });
    prev = p;
  }
  ring.forEach(({ p, u }) => {
    pos.push(p[0], 0, p[1], p[0], h, p[1]);
    uv.push(u / WEAVE, 0, u / WEAVE, h / WEAVE);
  });
  for (let i = 0; i < seg; i++) {
    const k = i * 2;
    idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);   // outward winding
  }
  const g = new THREE.BufferGeometry();
  if (capped) {
    const base = pos.length / 3;
    pos.push(0, h, 0);
    uv.push(0, 0);
    for (let i = 0; i <= seg; i++) {
      pos.push(ring[i].p[0], h, ring[i].p[1]);
      uv.push(ring[i].p[0] / WEAVE, ring[i].p[1] / WEAVE);
    }
    for (let i = 0; i < seg; i++) idx.push(base, base + 2 + i, base + 1 + i); // up-facing cap
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Soft grounding disc — multiplies a little ambient darkness into the
// floor right under the piece so it never reads as floating.
const CONTACT_TEX = (() => {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 8, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.42)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.2)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  return t;
})();
const CONTACT_MAT = new THREE.MeshBasicMaterial({ map: CONTACT_TEX, transparent: true, opacity: 0.34, depthWrite: false });

function CrescentBase({ dims, colorHex, wrap, pillows }) {
  const { width: W, depth: D, height: H } = dims;
  const fabric = useMemo(() => photoFabric(colorHex, [1, 1]), [colorHex]);
  const cushA = useMemo(() => photoFabric(shade(colorHex, 0.86), [2, 2]), [colorHex]);
  const cushB = useMemo(() => photoFabric(shade(colorHex, 1.16), [2, 2]), [colorHex]);
  const gold = useMemo(() => brassMat('#a8854f', { roughness: 0.32, metalness: 0.95 }), []);

  const a = W * 0.42, b = D * 0.42;                 // shell path semi-axes
  const plinthH = 0.06;
  const seatH = 0.24;
  const r = Math.min(0.165, D * 0.18, H * 0.24);    // shell tube radius
  const shellY = plinthH + seatH + r * 0.5;
  const lift = Math.max(0, H - (shellY + r) - 0.04);

  const geo = useMemo(() => ({
    plinth: makeDrum(a * 0.92, b * 0.9, plinthH, true),
    drum: makeDrum(a + r * 0.55, b + r * 0.55, seatH),
    pipe: (() => {
      const path = crescentPath(a * 0.93, b * 0.9, 0, 0, Math.PI * 2, 64);
      const g = new THREE.TubeGeometry(path, 72, 0.05, 12, true);
      scaleUV(g, path.getLength() / WEAVE, (Math.PI * 0.1) / WEAVE);
      return g;
    })(),
    top: (() => {
      const shape = new THREE.Shape();
      shape.absellipse(0, 0, a * 0.93, b * 0.9, 0, Math.PI * 2);
      const g = new THREE.ShapeGeometry(shape, 48);
      scaleUV(g, 1 / WEAVE, 1 / WEAVE);             // shape UVs are in metres
      return g;
    })(),
  }), [a, b, r]);

  return (
    <group>
      {/* grounding */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} material={CONTACT_MAT} renderOrder={2}>
        <planeGeometry args={[(a + r) * 2.35, (b + r) * 2.35]} />
      </mesh>
      {/* brushed-gold plinth */}
      <mesh geometry={geo.plinth} material={gold} castShadow receiveShadow />
      {/* upholstered seat base */}
      <mesh geometry={geo.drum} position={[0, plinthH, 0]} material={fabric} castShadow receiveShadow />
      {/* piped seat cushion: rounded rim + crowned top */}
      <mesh geometry={geo.pipe} position={[0, plinthH + seatH + 0.015, 0]} material={fabric} castShadow receiveShadow />
      <mesh geometry={geo.top} rotation={[-Math.PI / 2, 0, 0]} position={[0, plinthH + seatH + 0.062, 0]} material={fabric} receiveShadow />
      {/* swept shell: back + arms, capped ends */}
      <CrescentShell a={a} b={b} yBase={shellY} lift={lift} wrap={wrap} r={r} mat={fabric} />
      {/* scatter cushions */}
      {pillows.map(([px, pz, ry, alt], i) => (
        <SoftBox
          key={i}
          args={[0.44, 0.42, 0.14]}
          radius={0.07}
          smoothness={6}
          material={alt ? cushB : cushA}
          position={[px * W, plinthH + seatH + 0.26, pz * D]}
          rotation={[-0.3, ry, (i % 2 ? -1 : 1) * 0.04]}
          castShadow
          receiveShadow
        />
      ))}
    </group>
  );
}

function SofaCrescent({ dims, colorHex }) {
  return (
    <CrescentBase
      dims={dims}
      colorHex={colorHex}
      wrap={Math.PI * 1.18}
      pillows={[[-0.3, -0.25, 0.28, 0], [-0.12, -0.3, 0.1, 1], [0.12, -0.3, -0.1, 0], [0.3, -0.25, -0.28, 1]]}
    />
  );
}

function ChairCrescent({ dims, colorHex }) {
  return (
    <CrescentBase
      dims={dims}
      colorHex={colorHex}
      wrap={Math.PI * 1.42}
      pillows={[[0, -0.26, 0, 1]]}
    />
  );
}

const BUILDERS = {
  sofa: Sofa, chair: Chair, table: Table, bed: Bed, cabinet: Cabinet,
  lighting: FloorLamp, 'decor-vase': DecorVase, 'decor-rug': DecorRug,
  art: ArtPanel, mirror: MirrorPanel, ottoman: Ottoman, plant: Plant,
  'table-lamp': TableLamp, umbrella: Umbrella, swing: Swing,
  'sofa-crescent': SofaCrescent, 'chair-crescent': ChairCrescent,
};

function FurniturePiece({ product, colorHex, selected }) {
  const Builder = BUILDERS[product.primitive] || Cabinet;
  const fallback = <Builder dims={product.dimensions} colorHex={colorHex} />;
  const model = resolveModel(product);
  const H = product.dimensions?.height || 0.5;

  return (
    <group>
      {model ? (
        <ModelBoundary fallback={fallback}>
          <Suspense fallback={fallback}>
            <GLBModel path={model.path} dims={product.dimensions} yaw={model.yaw || 0} />
            {/* real lamp meshes don't emit — add a warm glow so they read as lit */}
            {model.lit && (
              <pointLight position={[0, H * 0.62, 0]} color="#ffdca6" intensity={0.7} distance={3.2} decay={2} />
            )}
          </Suspense>
        </ModelBoundary>
      ) : fallback}
      {selected && <SelectionRing dims={product.dimensions} />}
    </group>
  );
}

export default memo(FurniturePiece);
