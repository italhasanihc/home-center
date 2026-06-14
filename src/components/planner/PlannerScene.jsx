import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, ContactShadows, Grid, RoundedBox, Environment, Lightformer, MeshReflectorMaterial } from '@react-three/drei';
import { EffectComposer, N8AO, Bloom, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { Suspense, useEffect, useMemo, useRef, useState, memo } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { usePBRMaterial, usePBRMaps, HDRI_PATH } from '../../three/pbr';
import FurniturePiece from './FurniturePrimitives';
import { QualityContext, QUALITY_PRESETS, useQuality } from './QualityContext';

const MOOD_WALL = {
  neutral: '#eadfce',
  open: '#f0e5d5',
  bright: '#f3eadc',
  cozy: '#dac8b8',
  warm: '#e0cbb6',
  peaceful: '#e5d8c8',
  oasis: '#e8dccb',
  sunny: '#f0dfc2',
};

const MOOD_FLOOR = {
  neutral: '#9a7654',
  open: '#a5805d',
  bright: '#b3916b',
  cozy: '#806044',
  warm: '#8f6d4e',
  peaceful: '#9b7c5d',
  oasis: '#aa8b68',
  sunny: '#c1a172',
};

function makeCanvasTexture(draw, repeat = [1, 1], size = 1024, srgb = true) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  draw(ctx, canvas.width, canvas.height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.anisotropy = 16;            // razor-sharp at grazing floor angles
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}

function makeWoodTexture(baseHex, repeat) {
  return makeCanvasTexture((ctx, w, h) => {
    const base = new THREE.Color(baseHex);
    ctx.fillStyle = base.getStyle();
    ctx.fillRect(0, 0, w, h);

    for (let y = 0; y < h; y += 128) {
      const tone = 0.9 + ((y / 128) % 5) * 0.035;
      ctx.fillStyle = base.clone().multiplyScalar(tone).getStyle();
      ctx.fillRect(0, y, w, 126);
      ctx.strokeStyle = 'rgba(45,34,24,0.42)';
      ctx.lineWidth = 3;
      ctx.strokeRect(0, y, w, 126);
    }

    for (let i = 0; i < 90; i += 1) {
      const y = Math.random() * h;
      const x = Math.random() * w;
      ctx.strokeStyle = `rgba(255,241,214,${0.035 + Math.random() * 0.06})`;
      ctx.lineWidth = 1 + Math.random() * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + 160, y - 20, x + 360, y + 24, x + 760, y + Math.sin(i) * 30);
      ctx.stroke();
    }

    for (let i = 0; i < 180; i += 1) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      ctx.strokeStyle = `rgba(19,12,7,${0.025 + Math.random() * 0.07})`;
      ctx.lineWidth = 0.5 + Math.random();
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 18 + Math.random() * 70, y + Math.sin(i) * 2);
      ctx.stroke();
    }
  }, repeat);
}

function makePlasterTexture(baseHex, repeat) {
  return makeCanvasTexture((ctx, w, h) => {
    const base = new THREE.Color(baseHex);
    ctx.fillStyle = base.getStyle();
    ctx.fillRect(0, 0, w, h);

    // Soft, low-frequency unevenness — the gentle cloudiness of a hand-rolled
    // matte emulsion catching raking light. Balanced light/dark lifts keep the
    // mean colour on the chosen hue (no drift, no salt-and-pepper).
    for (let i = 0; i < 30; i += 1) {
      const cx = Math.random() * w, cy = Math.random() * h;
      const r = w * (0.16 + Math.random() * 0.42);
      const c = base.clone();
      c.offsetHSL(0, 0, (Math.random() - 0.5) * 0.05);   // ±5% lightness
      const R = (c.r * 255) | 0, G = (c.g * 255) | 0, B = (c.b * 255) | 0;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(${R},${G},${B},0.38)`);
      g.addColorStop(1, `rgba(${R},${G},${B},0)`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }

    // A whisper of fine tooth — monochrome, no colour shift, very subtle.
    const img = ctx.getImageData(0, 0, w, h); const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 6;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
    ctx.putImageData(img, 0, 0);
  }, repeat);
}

// Soft radial alpha so the contact shadow fades naturally at its edge.
let _shadowTex = null;
function shadowTexture() {
  if (_shadowTex || typeof document === 'undefined') return _shadowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.55)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  _shadowTex = new THREE.CanvasTexture(c);
  return _shadowTex;
}

function ContactPatch({ product }) {
  const W = product.dimensions.width;
  const D = product.dimensions.depth;
  const tex = useMemo(() => shadowTexture(), []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({
    color: '#0d0906',
    alphaMap: tex,
    transparent: true,
    opacity: product.primitive === 'decor-rug' ? 0.16 : 0.58,
    depthWrite: false,
  }), [product.primitive, tex]);

  return (
    <group>
      {/* tight, darker core */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} material={mat}>
        <planeGeometry args={[Math.max(W, D) * 1.7, Math.max(W, D) * 1.7]} />
      </mesh>
    </group>
  );
}

function SoftArchBox({ args, radius = 0.03, smoothness = 5, children, ...props }) {
  return (
    <RoundedBox args={args} radius={radius} smoothness={smoothness} {...props}>
      {children}
    </RoundedBox>
  );
}

const PlacedItem = memo(function PlacedItem({ item, product, isSelected, onClick }) {
  const color = product.colors.find((c) => c.id === item.colorId) || product.colors[0];

  return (
    <group
      position={item.position}
      rotation={[0, item.rotation, 0]}
      onClick={(e) => { e.stopPropagation(); onClick(item.uid); }}
      onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      <ContactPatch product={product} />
      <FurniturePiece product={product} colorHex={color.hex} selected={isSelected} />
    </group>
  );
});

function computeWideView(room) {
  // A ~35 mm interior-photography framing: longer than the old 28 mm so wall
  // lines stay parallel and the room reads architectural, not fish-eyed. The
  // camera stands a little back from a front corner at eye height and looks
  // diagonally across to the far corner — how interiors are actually shot.
  const W = room.width, D = room.depth, H = room.height;
  const fov = 40;
  const eye = Math.min(1.5, H - 0.55);

  const position = new THREE.Vector3(W * 0.46, eye, D * 0.5);
  const target = new THREE.Vector3(-W * 0.22, eye * 0.72, -D * 0.34);
  const fitDist = position.distanceTo(target);
  return { fov, position, target, fitDist };
}

// Camera pose for each view mode.
function poseFor(room, mode) {
  const W = room.width, D = room.depth, H = room.height;
  if (mode === 'walk') {
    // First-person: stand in the room and look across it at eye height.
    const eye = Math.min(1.62, H - 0.4);
    return { fov: 60, position: new THREE.Vector3(W * 0.04, eye, D * 0.2), target: new THREE.Vector3(0, eye * 0.95, -D * 0.5) };
  }
  if (mode === 'plan') {
    // Top-down floor-plan: straight down onto the centre.
    const span = Math.max(W, D);
    return { fov: 42, position: new THREE.Vector3(0, span * 1.55, 0.0001), target: new THREE.Vector3(0, 0, 0) };
  }
  return computeWideView(room); // orbit (default 3/4 interior)
}

// Orbit-control limits per mode. The ceiling culls itself when the camera
// rises above it, so orbit can travel from near-overhead down to eye level.
function controlCfg(mode) {
  if (mode === 'plan') return { enableRotate: false, minPolarAngle: 0, maxPolarAngle: 0.0001 };
  if (mode === 'walk') return { enableRotate: true, minPolarAngle: Math.PI / 4, maxPolarAngle: Math.PI / 1.55 };
  return { enableRotate: true, minPolarAngle: 0.18, maxPolarAngle: Math.PI / 1.94 };
}

/* Gallery accent rig for the selected piece: a warm key spot from
   upper-front and a cool rim wash from behind. PERMANENTLY mounted —
   mounting lights on selection changes the light count and forces a
   full shader recompile (a visible hitch). Instead the rig parks at
   intensity 0 and glides position + intensity when a hero is chosen. */
function HeroAccent({ pos, size = 1.2, shadowMapSize = 1024 }) {
  const key = useRef();
  const rim = useRef();
  const target = useMemo(() => new THREE.Object3D(), []);
  const goal = useRef({ t: new THREE.Vector3(0, 0.5, 0), k: new THREE.Vector3(0.6, 2.45, 2.4), r: new THREE.Vector3(-0.5, 2.5, -2.2), on: false });

  useEffect(() => {
    if (!pos) { goal.current.on = false; return; }
    const reach = Math.max(2.2, size * 2.4);
    goal.current.t.set(pos[0], Math.min(0.55, size * 0.4), pos[2]);
    goal.current.k.set(pos[0] + size * 0.5, 2.45, pos[2] + reach * 0.85);
    goal.current.r.set(pos[0] - size * 0.4, 2.5, pos[2] - reach * 0.7);
    goal.current.on = true;
  }, [pos && pos.join(','), size]);

  useFrame((_, delta) => {
    const g = goal.current;
    const k = 1 - Math.exp(-7 * Math.min(delta, 0.05));
    target.position.lerp(g.t, k);
    if (key.current) {
      key.current.position.lerp(g.k, k);
      key.current.intensity += ((g.on ? 2.4 : 0) - key.current.intensity) * k;
    }
    if (rim.current) {
      rim.current.position.lerp(g.r, k);
      rim.current.intensity += ((g.on ? 1.15 : 0) - rim.current.intensity) * k;
    }
  });

  return (
    <group>
      <primitive object={target} />
      <spotLight
        ref={key}
        target={target}
        intensity={0}
        color="#ffeede"
        angle={0.62}
        penumbra={1}
        decay={1.7}
        distance={14}
        castShadow
        shadow-mapSize-width={Math.min(shadowMapSize, 1024)}
        shadow-mapSize-height={Math.min(shadowMapSize, 1024)}
        shadow-bias={-0.0004}
        shadow-radius={4}
      />
      <spotLight
        ref={rim}
        target={target}
        intensity={0}
        color="#e8eefc"
        angle={0.7}
        penumbra={1}
        decay={1.8}
        distance={13}
      />
    </group>
  );
}

function CameraRig({ room, mode, resetSignal, onSelectItem, focusPos, focusSize = 1.2, zoomCmd, onZoom, fitDist = 6 }) {
  const { camera, controls } = useThree(({ camera, controls }) => ({ camera, controls }));
  const trans = useRef(null);   // active transition target {pos, tgt, fov?}
  const mounted = useRef(false);
  const lastPct = useRef(0);    // last reported zoom %, so we only update on change

  const apply = (pose, immediate) => {
    if (!pose || !camera) return;
    if (immediate) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
      camera.position.copy(pose.position);
      if (controls?.target) { controls.target.copy(pose.target); controls.update(); }
      trans.current = null;
    } else {
      // fov glides with the move so mode switches never snap
      trans.current = { pos: pose.position.clone(), tgt: pose.target.clone(), fov: pose.fov };
    }
  };

  // Initial framing is immediate; mode/room changes animate smoothly.
  useEffect(() => {
    apply(poseFor(room, mode), !mounted.current);
    mounted.current = true;
  }, [room?.id, mode, camera, controls]);

  // Fit / Reset → smoothly reframe the whole room (clears pan, ~100% zoom).
  useEffect(() => { if (resetSignal > 0) apply(poseFor(room, 'orbit')); }, [resetSignal]);

  // Commanded zoom (− / + / dropdown): dolly along the current view direction
  // to the distance that corresponds to the requested percentage, keeping the
  // look-at point fixed so it reads as a clean zoom rather than a camera jump.
  useEffect(() => {
    if (!zoomCmd || !zoomCmd.n || !camera || !controls) return;
    const pct = Math.max(50, Math.min(300, zoomCmd.pct));
    const targetDist = fitDist * (100 / pct);
    const dir = camera.position.clone().sub(controls.target);
    if (dir.lengthSq() < 1e-4) dir.set(0, 1, 1);
    dir.setLength(targetDist);
    trans.current = { pos: controls.target.clone().add(dir), tgt: controls.target.clone() };
  }, [zoomCmd && zoomCmd.n]);

  // Focus the selected piece: keep the current AZIMUTH (least disorienting)
  // but land at a fixed ~24° hero elevation — preserving the full direction
  // turns an elevated viewpoint into a top-down fabric macro. The eye is
  // then CLAMPED inside the walls: a 5 m hero distance can otherwise push
  // the camera through the plaster and the frame fills with wall.
  useEffect(() => {
    if (!focusPos || !camera || !controls || mode === 'plan') return;
    const tgt = new THREE.Vector3(focusPos[0], Math.min(0.62, focusSize * 0.45), focusPos[2]);
    const dirH = camera.position.clone().sub(controls.target);
    dirH.y = 0;
    if (dirH.lengthSq() < 1e-4) dirH.set(0.7, 0, 1);
    dirH.normalize();
    const dist = Math.min(Math.max(focusSize * 2.1, 1.6), 5.2);
    const elev = 0.42; // ≈24°
    const pos = tgt.clone()
      .add(dirH.multiplyScalar(dist * Math.cos(elev)))
      .add(new THREE.Vector3(0, Math.max(dist * Math.sin(elev), 0.9), 0));
    const mx = Math.max(0.4, room.width / 2 - 0.35);
    const mz = Math.max(0.4, room.depth / 2 - 0.35);
    pos.x = Math.max(-mx, Math.min(mx, pos.x));
    pos.z = Math.max(-mz, Math.min(mz, pos.z));
    // if the walls forced the eye close, rise a little so the piece still frames
    const hDist = Math.hypot(pos.x - tgt.x, pos.z - tgt.z);
    if (hDist < dist * 0.55) pos.y += (dist * 0.55 - hDist) * 0.6;
    // rule-of-thirds: nudge the look-at point sideways — always toward the
    // room centre so the leading space opens into the scene and the hero
    // piece never crops against a wall — and keep the 40° product lens.
    const perp = new THREE.Vector3(-dirH.z, 0, dirH.x);
    if (perp.x * -tgt.x + perp.z * -tgt.z < 0) perp.negate();
    tgt.add(perp.multiplyScalar(focusSize * 0.09));
    trans.current = { pos, tgt, fov: 40 };
  }, [focusPos && focusPos.join(','), focusSize]);

  useFrame((_, delta) => {
    const tr = trans.current;
    if (tr && controls) {
      // exponential smoothing on real delta → identical glide at any fps
      const k = 1 - Math.exp(-6.2 * Math.min(delta, 0.05));
      camera.position.lerp(tr.pos, k);
      controls.target.lerp(tr.tgt, k);
      if (tr.fov != null && Math.abs(camera.fov - tr.fov) > 0.01) {
        camera.fov += (tr.fov - camera.fov) * k;
        camera.updateProjectionMatrix();
      }
      controls.update();
      if (camera.position.distanceTo(tr.pos) < 0.015 && controls.target.distanceTo(tr.tgt) < 0.015) {
        camera.position.copy(tr.pos); controls.target.copy(tr.tgt);
        if (tr.fov != null) { camera.fov = tr.fov; camera.updateProjectionMatrix(); }
        controls.update();
        trans.current = null;
      }
    }
    // Report the live zoom level (100% == the room-fitting distance).
    if (onZoom && controls) {
      const d = camera.position.distanceTo(controls.target) || 1;
      const pct = Math.round((fitDist / d) * 100 / 5) * 5; // snap to 5% steps
      const shown = Math.max(25, Math.min(400, pct));
      if (shown !== lastPct.current) { lastPct.current = shown; onZoom(shown); }
    }
  });

  // Invisible floor catcher: single click clears selection, double click
  // focuses the camera on that point (smoothly recentres).
  const focus = (e) => {
    e.stopPropagation();
    if (!e.point || !controls) return;
    const offset = camera.position.clone().sub(controls.target).multiplyScalar(0.62);
    trans.current = { pos: new THREE.Vector3(e.point.x, Math.max(camera.position.y * 0.62, 1.2), e.point.z).add(offset.setY(0)), tgt: new THREE.Vector3(e.point.x, Math.min(1.0, room.height * 0.4), e.point.z) };
  };

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} onDoubleClick={focus} onClick={(e) => { e.stopPropagation(); onSelectItem(null); }}>
      <planeGeometry args={[room.width * 4, room.depth * 4]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

function SlatWall({ room }) {
  const W = room.width;
  const D = room.depth;
  const H = room.height;
  const slatCount = Math.max(12, Math.floor(W * 3.2));

  return (
    <group>
      {Array.from({ length: slatCount }).map((_, i) => {
        const x = -W / 2 + 0.22 + i * 0.105;
        return (
          <mesh key={i} position={[x, H * 0.53, -D / 2 + 0.07]} castShadow receiveShadow>
            <boxGeometry args={[0.03, H * 0.78, 0.065]} />
            <meshStandardMaterial color="#b8aa9c" roughness={0.86} />
          </mesh>
        );
      })}
    </group>
  );
}

function Curtains({ room }) {
  const W = room.width;
  const H = room.height;
  const D = room.depth;

  return (
    <group position={[W / 2 - 0.055, H * 0.52, -D * 0.1]} rotation={[0, -Math.PI / 2, 0]}>
      <mesh position={[0, H * 0.35, 0]}>
        <boxGeometry args={[2.25, 0.04, 0.04]} />
        <meshStandardMaterial color="#2a241e" roughness={0.45} metalness={0.35} />
      </mesh>
      {Array.from({ length: 17 }).map((_, i) => (
        <group
          key={i}
          position={[-1.1 + i * 0.14, 0, Math.sin(i * 1.35) * 0.045]}
          rotation={[0, 0, Math.sin(i * 0.8) * 0.015]}
        >
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[0.032, 0.04, H * 0.72, 18]} />
            <meshStandardMaterial color="#ded2c3" roughness={0.97} transparent opacity={0.86} />
          </mesh>
          <mesh position={[0.043, 0, 0.006]} castShadow receiveShadow>
            <cylinderGeometry args={[0.01, 0.012, H * 0.7, 12]} />
            <meshStandardMaterial color="#cbbcac" roughness={0.98} transparent opacity={0.62} />
          </mesh>
        </group>
      ))}
      <rectAreaLight position={[0, 0.2, -0.08]} width={2.25} height={H * 0.72} color="#f2d9b7" intensity={0.95} />
    </group>
  );
}

function WallArt({ room }) {
  const D = room.depth;
  const H = room.height;

  return (
    <group position={[0, H * 0.66, -D / 2 + 0.075]}>
      <mesh castShadow>
        <boxGeometry args={[1.65, 0.92, 0.045]} />
        <meshStandardMaterial color="#2a241e" roughness={0.62} />
      </mesh>
      <mesh position={[0, 0, 0.028]}>
        <boxGeometry args={[1.52, 0.78, 0.018]} />
        <meshStandardMaterial color="#d8cfc4" roughness={0.82} />
      </mesh>
      {Array.from({ length: 18 }).map((_, i) => (
        <mesh
          key={i}
          position={[-0.66 + i * 0.075, -0.1 + Math.sin(i * 1.4) * 0.13, 0.045]}
          rotation={[0, 0, -0.35 + Math.sin(i) * 0.4]}
        >
          <boxGeometry args={[0.015, 0.48 + Math.sin(i) * 0.08, 0.01]} />
          <meshStandardMaterial color="#6d5748" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

function MaltaFeatureWall({ room }) {
  const W = room.width;
  const D = room.depth;
  const H = room.height;
  const panelW = Math.min(W * 0.72, 4.15);
  const panelH = H * 0.72;

  return (
    <group>
      <SoftArchBox
        args={[panelW, panelH, 0.12]}
        radius={0.025}
        smoothness={5}
        position={[0, H * 0.56, -D / 2 + 0.045]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial color="#eadfce" roughness={0.84} clearcoat={0.045} clearcoatRoughness={0.78} />
      </SoftArchBox>

      <SoftArchBox
        args={[panelW + 0.18, 0.08, 0.16]}
        radius={0.018}
        smoothness={4}
        position={[0, H * 0.92, -D / 2 + 0.08]}
        castShadow
      >
        <meshPhysicalMaterial color="#d9cbb9" roughness={0.8} />
      </SoftArchBox>

      <SoftArchBox
        args={[panelW * 0.96, 0.055, 0.12]}
        radius={0.016}
        smoothness={4}
        position={[0, H * 0.21, -D / 2 + 0.095]}
        castShadow
      >
        <meshPhysicalMaterial color="#cab9a8" roughness={0.82} />
      </SoftArchBox>

      {[-panelW * 0.5 - 0.28, panelW * 0.5 + 0.28].map((x) => (
        <group key={x} position={[x, H * 0.58, -D / 2 + 0.105]}>
          {Array.from({ length: 12 }).map((_, i) => (
            <mesh key={i} position={[-0.3 + i * 0.055, 0, 0.03]} castShadow receiveShadow>
              <boxGeometry args={[0.018, panelH * 0.94, 0.05]} />
          <meshPhysicalMaterial color="#d2c6b9" roughness={0.86} />
            </mesh>
          ))}
        </group>
      ))}

      <mesh position={[0, H * 0.64, -D / 2 + 0.125]} castShadow>
        <boxGeometry args={[1.28, 0.76, 0.05]} />
        <meshPhysicalMaterial color="#2f2924" roughness={0.55} metalness={0.08} />
      </mesh>
      <mesh position={[0, H * 0.64, -D / 2 + 0.157]}>
        <planeGeometry args={[1.16, 0.64]} />
        <meshPhysicalMaterial color="#ded5c9" roughness={0.86} />
      </mesh>
      {Array.from({ length: 16 }).map((_, i) => (
        <mesh
          key={i}
          position={[-0.48 + i * 0.064, H * 0.61 + Math.sin(i * 1.2) * 0.085, -D / 2 + 0.19]}
          rotation={[0, 0, -0.35 + Math.sin(i * 0.8) * 0.42]}
        >
          <boxGeometry args={[0.012, 0.36 + Math.sin(i) * 0.055, 0.01]} />
          <meshPhysicalMaterial color={i % 3 === 0 ? '#806454' : '#5e4f45'} roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

function MaltaWardrobeAndMirror({ room }) {
  const W = room.width;
  const D = room.depth;
  const H = room.height;

  return (
    <group>
      <group position={[-W / 2 + 0.28, H * 0.43, -D / 2 + 0.72]}>
        <SoftArchBox args={[0.42, H * 0.78, 0.84]} radius={0.028} smoothness={5} castShadow receiveShadow>
          <meshPhysicalMaterial color="#b8aa9d" roughness={0.74} />
        </SoftArchBox>
      {[0.16, -0.16].map((x) => (
          <mesh key={x} position={[0.214, H * 0.04, x]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[0.24, H * 0.58]} />
            <meshPhysicalMaterial color="#b8aa9b" roughness={0.86} />
          </mesh>
        ))}
        <mesh position={[0.235, -H * 0.02, 0]} rotation={[0, Math.PI / 2, 0]}>
          <boxGeometry args={[0.018, 0.025, 0.38]} />
          <meshPhysicalMaterial color="#1c1713" roughness={0.32} metalness={0.65} />
        </mesh>
      </group>

      <group position={[W / 2 - 0.16, H * 0.47, -D * 0.18]} rotation={[0, -Math.PI / 2, 0]}>
        <SoftArchBox args={[0.92, H * 0.78, 0.055]} radius={0.035} smoothness={5} castShadow receiveShadow>
          <meshPhysicalMaterial color="#eee4d5" roughness={0.78} />
        </SoftArchBox>
        <mesh position={[0, 0, 0.035]}>
          <planeGeometry args={[0.72, H * 0.62]} />
        <meshPhysicalMaterial color="#c4beb5" roughness={0.28} metalness={0.12} envMapIntensity={0.75} />
        </mesh>
      </group>
    </group>
  );
}

function MaltaTableLamp({ position, scale = 1 }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.18, 0]} castShadow>
        <sphereGeometry args={[0.16, 32, 20]} />
        <meshPhysicalMaterial color="#9f8060" roughness={0.72} bumpScale={0.02} />
      </mesh>
      {Array.from({ length: 7 }).map((_, i) => (
        <mesh key={i} position={[0, 0.09 + i * 0.028, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.14 + Math.sin(i) * 0.008, 0.006, 8, 36]} />
          <meshStandardMaterial color="#6f5944" roughness={0.78} />
        </mesh>
      ))}
      <mesh position={[0, 0.52, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.28, 0.32, 48, 1, true]} />
        <meshPhysicalMaterial color="#ead8bd" roughness={0.92} transparent opacity={0.88} emissive="#e1a96d" emissiveIntensity={0.22} />
      </mesh>
      <pointLight position={[0, 0.52, 0]} color="#e3ad73" intensity={0.44} distance={2.55} decay={2} />
    </group>
  );
}

function MaltaDressing({ room }) {
  const W = room.width;
  const D = room.depth;

  return (
    <group>
      <MaltaFeatureWall room={room} />
      <MaltaWardrobeAndMirror room={room} />
      <MaltaTableLamp position={[-W * 0.29, 0.43, -D * 0.34]} scale={0.9} />
      <MaltaTableLamp position={[W * 0.31, 0.43, -D * 0.34]} scale={0.9} />

      <SoftArchBox args={[1.28, 0.34, 0.48]} radius={0.055} smoothness={8} position={[-W * 0.22, 0.17, D * 0.32]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#c6b8aa" roughness={0.88} />
      </SoftArchBox>
      <SoftArchBox args={[1.12, 0.09, 0.42]} radius={0.04} smoothness={6} position={[-W * 0.22, 0.38, D * 0.32]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#998c82" roughness={0.92} />
      </SoftArchBox>
      <mesh position={[-W * 0.5 + 0.16, 1.04, -D * 0.14]} castShadow>
        <cylinderGeometry args={[0.24, 0.31, 0.74, 32]} />
        <meshPhysicalMaterial color="#b5aa9e" roughness={0.82} />
      </mesh>
      <mesh position={[-W * 0.5 + 0.16, 1.57, -D * 0.14]} castShadow>
        <sphereGeometry args={[0.08, 20, 12]} />
        <meshStandardMaterial color="#6b6258" roughness={0.9} />
      </mesh>
    </group>
  );
}

function Sconces({ room }) {
  const W = room.width;
  const D = room.depth;
  const H = room.height;

  return (
    <>
      {[-W * 0.32, W * 0.32].map((x) => (
        <group key={x} position={[x, H * 0.54, -D / 2 + 0.09]}>
          <mesh>
            <cylinderGeometry args={[0.05, 0.05, 0.08, 20]} />
            <meshStandardMaterial color="#b89968" roughness={0.3} metalness={0.7} />
          </mesh>
          <mesh position={[0, -0.13, 0]}>
            <cylinderGeometry args={[0.13, 0.17, 0.2, 28, 1, true]} />
            <meshStandardMaterial color="#ead5b6" emissive="#e1a96d" emissiveIntensity={0.24} roughness={0.8} />
          </mesh>
          <pointLight position={[0, -0.08, 0.22]} color="#e3ad73" intensity={0.4} distance={2.55} decay={2} />
        </group>
      ))}
    </>
  );
}

function PottedPlant({ position = [0, 0, 0], scale = 1 }) {
  const pot = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#9a8f82', roughness: 0.7, clearcoat: 0.2, envMapIntensity: 1.0 }), []);
  const leaf = useMemo(() => new THREE.MeshStandardMaterial({ color: '#4f5e44', roughness: 0.78 }), []);
  const stem = useMemo(() => new THREE.MeshStandardMaterial({ color: '#6e6a4a', roughness: 0.8 }), []);
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.18, 0]} castShadow receiveShadow material={pot}>
        <cylinderGeometry args={[0.16, 0.12, 0.36, 28]} />
      </mesh>
      {Array.from({ length: 9 }).map((_, i) => {
        const a = (i / 9) * Math.PI * 2;
        const lean = 0.35 + (i % 3) * 0.12;
        return (
          <group key={i} position={[Math.cos(a) * 0.05, 0.36, Math.sin(a) * 0.05]} rotation={[Math.cos(a) * lean, a, Math.sin(a) * lean]}>
            <mesh position={[0, 0.28, 0]} material={stem} castShadow>
              <cylinderGeometry args={[0.006, 0.01, 0.56, 6]} />
            </mesh>
            <mesh position={[0, 0.56, 0]} rotation={[0, 0, 0.2]} material={leaf} castShadow>
              <sphereGeometry args={[0.13, 10, 8]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function BookStack({ position = [0, 0, 0], rotation = [0, 0, 0] }) {
  const tones = ['#8a6f5a', '#cdbfa8', '#6d5747', '#b9a88f'];
  return (
    <group position={position} rotation={rotation}>
      {tones.map((c, i) => (
        <SoftArchBox key={i} args={[0.26 - i * 0.012, 0.035, 0.19 - i * 0.008]} radius={0.004} smoothness={3}
          position={[(i % 2 ? 0.01 : -0.01), 0.018 + i * 0.037, (i % 2 ? 0.008 : -0.006)]} rotation={[0, (i % 2 ? 0.05 : -0.04), 0]} castShadow receiveShadow>
          <meshStandardMaterial color={c} roughness={0.85} />
        </SoftArchBox>
      ))}
    </group>
  );
}

function StyledTray({ position = [0, 0, 0] }) {
  const brass = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#b89968', roughness: 0.3, metalness: 0.85, envMapIntensity: 1.4 }), []);
  return (
    <group position={position}>
      <SoftArchBox args={[0.42, 0.02, 0.28]} radius={0.012} smoothness={4} castShadow receiveShadow>
        <meshPhysicalMaterial color="#2a241e" roughness={0.45} metalness={0.3} envMapIntensity={1.1} />
      </SoftArchBox>
      <mesh position={[-0.08, 0.07, 0]} material={brass} castShadow>
        <cylinderGeometry args={[0.045, 0.055, 0.11, 20]} />
      </mesh>
      <mesh position={[0.1, 0.05, 0.04]} castShadow>
        <sphereGeometry args={[0.05, 18, 14]} />
        <meshStandardMaterial color="#efe4d3" roughness={0.6} />
      </mesh>
    </group>
  );
}

function ShowroomDressing({ room }) {
  const W = room.width;
  const D = room.depth;
  const H = room.height;

  return (
    <group>
      <MaltaDressing room={room} />
      <SlatWall room={room} />
      <Curtains room={room} />
      <Sconces room={room} />
      <CeilingDetails room={room} />
      <AmbientOcclusionDressing room={room} />

      {/* a styled bench with a folded throw, a book stack and a tray */}
      <group position={[-W * 0.24, 0.24, D * 0.22]}>
        <SoftArchBox args={[1.35, 0.32, 0.42]} radius={0.045} smoothness={6} castShadow receiveShadow>
          <meshStandardMaterial color="#ddd2c3" roughness={0.72} />
        </SoftArchBox>
        <SoftArchBox args={[1.25, 0.11, 0.45]} radius={0.06} smoothness={7} position={[0, 0.21, 0]} castShadow>
          <meshStandardMaterial color="#a9a098" roughness={0.92} />
        </SoftArchBox>
        <SoftArchBox args={[0.52, 0.035, 0.68]} radius={0.025} smoothness={5} position={[0.35, 0.34, 0.08]} rotation={[0.1, 0, -0.18]} castShadow>
          <meshStandardMaterial color="#6d625b" roughness={0.97} />
        </SoftArchBox>
        <BookStack position={[-0.42, 0.27, 0.02]} rotation={[0, 0.3, 0]} />
        <StyledTray position={[-0.02, 0.27, 0.04]} />
      </group>

      {/* potted plants in the back corners for life + scale */}
      <PottedPlant position={[W * 0.42, 0, -D * 0.34]} scale={1.15} />
      <PottedPlant position={[-W * 0.44, 0, D * 0.34]} scale={0.95} />

      {[-0.5, 0.38, 1.05].map((x, i) => (
        <group key={x} position={[x, H - 0.55 - i * 0.08, -0.08]}>
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.52 + i * 0.1, 12]} />
            <meshStandardMaterial color="#2a241e" roughness={0.4} metalness={0.5} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.14 + i * 0.025, 24, 16]} />
            <meshStandardMaterial
              color="#fff1d6"
              emissive="#ffd9a0"
              emissiveIntensity={0.2}
              roughness={0.35}
              transparent
              opacity={0.88}
            />
          </mesh>
          <pointLight color="#e3ad73" intensity={0.14} distance={2.05} decay={2} />
        </group>
      ))}
    </group>
  );
}

function CeilingDetails({ room }) {
  const W = room.width;
  const D = room.depth;
  const H = room.height;

  return (
    <group>
      <SoftArchBox args={[W * 0.78, 0.08, D * 0.72]} radius={0.025} smoothness={4} position={[0, H - 0.035, 0]} receiveShadow>
        <meshStandardMaterial color="#bfb2a5" roughness={0.9} />
      </SoftArchBox>
      <SoftArchBox args={[W * 0.62, 0.055, D * 0.52]} radius={0.02} smoothness={4} position={[0, H - 0.075, 0]} receiveShadow>
        <meshStandardMaterial color="#e2d4c4" roughness={0.88} emissive="#d99b62" emissiveIntensity={0.018} />
      </SoftArchBox>
      {[
        [-W * 0.28, -D * 0.22],
        [W * 0.28, -D * 0.22],
        [-W * 0.28, D * 0.18],
        [W * 0.28, D * 0.18],
      ].map(([x, z]) => (
        <group key={`${x}-${z}`} position={[x, H - 0.09, z]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh>
            <cylinderGeometry args={[0.13, 0.13, 0.035, 40]} />
            <meshStandardMaterial color="#b89968" roughness={0.32} metalness={0.72} />
          </mesh>
          <mesh position={[0, 0, 0.023]}>
            <circleGeometry args={[0.095, 40]} />
            <meshStandardMaterial color="#efdbba" emissive="#e0a76b" emissiveIntensity={0.26} roughness={0.5} />
          </mesh>
          <spotLight position={[0, 0, 0.12]} rotation={[0, 0, 0]} angle={0.36} penumbra={0.92} intensity={0.17} distance={H * 0.95} color="#e0a76b" />
        </group>
      ))}
    </group>
  );
}

function AmbientOcclusionDressing({ room }) {
  const W = room.width;
  const D = room.depth;
  const H = room.height;
  const mat = useMemo(() => new THREE.MeshBasicMaterial({
    color: '#2d1f17',
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    side: THREE.DoubleSide,
  }), []);

  return (
    <group>
      {[
        [-W / 2 + 0.018, H * 0.38, -D / 2 + 0.25, 0, Math.PI / 2, 0],
        [W / 2 - 0.018, H * 0.38, -D / 2 + 0.25, 0, -Math.PI / 2, 0],
        [0, 0.03, -D / 2 + 0.14, -Math.PI / 2, 0, 0],
        [0, H * 0.5, -D / 2 + 0.018, 0, 0, 0],
      ].map(([x, y, z, rx, ry, rz], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[rx, ry, rz]} material={mat}>
          <planeGeometry args={[
            i === 2 ? W * 0.9 : i === 3 ? W * 0.92 : D * 0.52,
            i === 2 ? 0.36 : i === 3 ? H * 0.9 : H * 0.76,
          ]} />
        </mesh>
      ))}
    </group>
  );
}

function ShadowLayering({ room }) {
  const W = room.width;
  const D = room.depth;
  const H = room.height;
  const cornerMat = useMemo(() => new THREE.MeshBasicMaterial({
    color: '#2a1c14',
    transparent: true,
    opacity: 0.07,
    depthWrite: false,
    side: THREE.DoubleSide,
  }), []);
  const floorMat = useMemo(() => new THREE.MeshBasicMaterial({
    color: '#2b1d14',
    transparent: true,
    opacity: 0.055,
    depthWrite: false,
    side: THREE.DoubleSide,
  }), []);

  return (
    <group>
      {[
        [-W * 0.43, H * 0.52, -D / 2 + 0.024, 1.15, H * 0.78],
        [W * 0.43, H * 0.52, -D / 2 + 0.024, 1.15, H * 0.78],
      ].map(([x, y, z, sx, sy]) => (
        <mesh key={x} position={[x, y, z]} material={cornerMat}>
          <planeGeometry args={[sx, sy]} />
        </mesh>
      ))}
      {[
        [-W * 0.26, -D * 0.24, W * 0.24, D * 0.28, 0.04],
        [W * 0.24, -D * 0.18, W * 0.26, D * 0.25, 0.035],
        [0, D * 0.18, W * 0.5, D * 0.34, 0.045],
      ].map(([x, z, sx, sz, opacity], i) => (
        <mesh key={i} position={[x, 0.012 + i * 0.002, z]} rotation={[-Math.PI / 2, 0, Math.sin(i) * 0.12]}>
          <planeGeometry args={[sx, sz]} />
          <meshBasicMaterial color="#2a1b12" transparent opacity={opacity * 0.62} depthWrite={false} />
        </mesh>
      ))}
      <mesh position={[0, H * 0.96, -D * 0.02]} rotation={[Math.PI / 2, 0, 0]} material={floorMat}>
        <planeGeometry args={[W * 0.9, D * 0.78]} />
      </mesh>
    </group>
  );
}

function DustMotes({ room }) {
  const q = useQuality();
  const ref = useRef();
  const count = q.dustMotes ? 90 : 0;
  const points = useMemo(() => {
    const positions = new Float32Array(Math.max(count, 1) * 3);
    for (let i = 0; i < count; i += 1) {
      const a = Math.sin(i * 12.9898) * 43758.5453;
      const b = Math.sin(i * 78.233) * 23634.6345;
      const c = Math.sin(i * 37.719) * 9134.742;
      positions[i * 3] = room.width * 0.18 + ((a - Math.floor(a)) - 0.5) * room.width * 0.46;
      positions[i * 3 + 1] = room.height * 0.24 + (b - Math.floor(b)) * room.height * 0.58;
      positions[i * 3 + 2] = -room.depth * 0.34 + ((c - Math.floor(c)) - 0.5) * room.depth * 0.56;
    }
    return positions;
  }, [room.width, room.height, room.depth, count]);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.rotation.y = Math.sin(clock.elapsedTime * 0.08) * 0.025;
  });

  if (!q.dustMotes) return null;

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={points.length / 3} array={points} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial color="#f8dfbd" size={0.011} transparent opacity={0.11} depthWrite={false} sizeAttenuation />
    </points>
  );
}

function RoomShell({ room }) {
  const wallColor = MOOD_WALL[room.mood] || MOOD_WALL.neutral;
  const floorColor = MOOD_FLOOR[room.mood] || MOOD_FLOOR.neutral;
  const W = room.width;
  const D = room.depth;
  const H = room.height;

  const wallMap = useMemo(() => makePlasterTexture(wallColor, [2, 1.4]), [wallColor]);
  const floorMap = useMemo(() => makeWoodTexture(floorColor, [W * 0.7, D * 0.9]), [floorColor, W, D]);

  const wallMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: new THREE.Color(wallColor),
    map: wallMap,
    bumpMap: wallMap,
    bumpScale: 0.018,
    roughness: 0.9,
    side: THREE.DoubleSide,
  }), [wallColor, wallMap]);

  const floorMat = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(floorColor),
    map: floorMap,
    bumpMap: floorMap,
    bumpScale: 0.026,
    roughness: 0.34,
    metalness: 0.02,
    clearcoat: 0.36,
    clearcoatRoughness: 0.42,
    envMapIntensity: 1.02,
  }), [floorColor, floorMap]);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W, D, 20, 20]} />
        <primitive object={floorMat} attach="material" />
      </mesh>

      {Array.from({ length: Math.ceil(D / 0.32) }).map((_, i) => (
        <mesh key={`floor-joint-z-${i}`} position={[0, 0.006, -D / 2 + i * 0.32]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[W, 0.006]} />
          <meshBasicMaterial color="#2a1d14" transparent opacity={0.16} depthWrite={false} />
        </mesh>
      ))}
      {Array.from({ length: Math.ceil(W / 0.82) }).map((_, i) => (
        <mesh key={`floor-joint-x-${i}`} position={[-W / 2 + i * 0.82, 0.007, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.006, D]} />
          <meshBasicMaterial color="#f2d8b5" transparent opacity={0.055} depthWrite={false} />
        </mesh>
      ))}

      <mesh position={[0, H / 2, -D / 2]} receiveShadow>
        <planeGeometry args={[W, H]} />
        <primitive object={wallMat} attach="material" />
      </mesh>
      <mesh position={[-W / 2, H / 2, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[D, H]} />
        <primitive object={wallMat} attach="material" />
      </mesh>
      <mesh position={[W / 2, H / 2, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[D, H]} />
        <primitive object={wallMat} attach="material" />
      </mesh>

      <mesh position={[0, H + 0.002, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial color="#cec3b7" roughness={0.95} />
      </mesh>

      {[
        [0, H / 2, -D / 2 - 0.055, W + 0.16, H, 0.11],
        [-W / 2 - 0.055, H / 2, 0, 0.11, H, D + 0.12],
        [W / 2 + 0.055, H / 2, 0, 0.11, H, D + 0.12],
      ].map(([x, y, z, sx, sy, sz], i) => (
        <mesh key={`wall-thickness-${i}`} position={[x, y, z]} receiveShadow>
          <boxGeometry args={[sx, sy, sz]} />
          <meshStandardMaterial color="#b8aa9c" roughness={0.94} />
        </mesh>
      ))}

      {[
        [0, 0.08, -D / 2 + 0.025, W, 0.16, 0.05],
        [-W / 2 + 0.025, 0.08, 0, 0.05, 0.16, D],
        [W / 2 - 0.025, 0.08, 0, 0.05, 0.16, D],
      ].map(([x, y, z, sx, sy, sz], i) => (
        <SoftArchBox key={`base-${i}`} args={[sx, sy, sz]} radius={0.025} smoothness={5} position={[x, y, z]} castShadow receiveShadow>
          <meshStandardMaterial color="#c6b8a8" roughness={0.82} />
        </SoftArchBox>
      ))}

      {[
        [0, H - 0.1, -D / 2 + 0.05, W, 0.12, 0.1],
        [-W / 2 + 0.05, H - 0.1, 0, 0.1, 0.12, D],
        [W / 2 - 0.05, H - 0.1, 0, 0.1, 0.12, D],
      ].map(([x, y, z, sx, sy, sz], i) => (
        <SoftArchBox key={`cove-${i}`} args={[sx, sy, sz]} radius={0.025} smoothness={5} position={[x, y, z]} castShadow receiveShadow>
          <meshStandardMaterial color="#ddd0c0" emissive="#d99b62" emissiveIntensity={0.045} roughness={0.88} />
        </SoftArchBox>
      ))}

      <rectAreaLight position={[0, H - 0.16, -D / 2 + 0.22]} rotation={[Math.PI / 2, 0, 0]} width={W * 0.86} height={0.28} color="#e1ad76" intensity={0.5} />

      <mesh position={[W * 0.25, H * 0.55, -D / 2 + 0.025]}>
        <planeGeometry args={[1.8, H * 0.46]} />
        <meshStandardMaterial color="#efe2cc" emissive="#d99b62" emissiveIntensity={0.18} roughness={0.6} />
      </mesh>
      {[
        [1.88, 0.045, 0, H * 0.23],
        [1.88, 0.045, 0, -H * 0.23],
        [0.045, H * 0.46, -0.94, 0],
        [0.045, H * 0.46, 0.94, 0],
      ].map(([w, h, x, y], i) => (
        <mesh key={i} position={[W * 0.25 + x, H * 0.55 + y, -D / 2 + 0.04]}>
          <planeGeometry args={[w, h]} />
          <meshStandardMaterial color="#2a241e" roughness={0.7} />
        </mesh>
      ))}

      <ShowroomDressing room={room} />
    </group>
  );
}

/* =====================================================================
   Bright Scandinavian shell — ONE coherent style.
   Light oak floor, warm-white walls + ceiling, two daylight windows.
   No dark box, no feature walls, no baked decor.
   ===================================================================== */

// Engineered oak: distinct boards (each its own timber), coherent long grain
// with occasional cathedral/flame figure, fine pores running the board length,
// the odd knot, and a bevelled seam (dark groove + a thin lit edge). The point
// is DIRECTIONAL COHERENCE — real grain flows along the plank; it is never the
// random scribble that gives procedural floors away. Rendered at 2K so the
// grain stays crisp across the few tiles a floor needs.
function makeOakTexture(repeat, baseHex = '#caa877') {
  return makeCanvasTexture((ctx, w, h) => {
    const base = new THREE.Color(baseHex);
    ctx.fillStyle = base.clone().multiplyScalar(0.95).getStyle();
    ctx.fillRect(0, 0, w, h);

    const plankH = Math.round(h / 7);   // ~7 boards across the tile
    let row = 0;
    for (let y = 0; y < h; y += plankH) {
      const ph = Math.min(plankH, h - y);
      const cy = y + ph / 2;

      // each board is a distinct piece of timber → own value + faint hue drift
      const board = base.clone().multiplyScalar(0.86 + Math.random() * 0.26);
      board.offsetHSL((Math.random() - 0.5) * 0.012, (Math.random() - 0.5) * 0.05, 0);
      ctx.fillStyle = board.getStyle();
      ctx.fillRect(0, y, w, ph);
      const dark = board.clone().multiplyScalar(0.5);
      const rgba = (c, a) => `rgba(${(c.r * 255) | 0},${(c.g * 255) | 0},${(c.b * 255) | 0},${a})`;

      // soft tonal banding along the board (heart/sap variation)
      for (let b = 0; b < 5; b += 1) {
        const by = y + (b + 0.5) / 5 * ph;
        const g = ctx.createLinearGradient(0, by - ph * 0.12, 0, by + ph * 0.12);
        const tint = board.clone().lerp(dark, 0.12 + Math.random() * 0.1);
        g.addColorStop(0, rgba(board, 0));
        g.addColorStop(0.5, rgba(tint, 0.22));
        g.addColorStop(1, rgba(board, 0));
        ctx.fillStyle = g; ctx.fillRect(0, by - ph * 0.12, w, ph * 0.24);
      }

      // cathedral / flame figure: nested arcs bowing around an off-board pith
      const cathedral = (px) => {
        for (let i = 0; i < 17; i += 1) {
          const t = i / 17;
          const amp = ph * (0.1 + t * 0.55);
          const col = board.clone().lerp(dark, 0.28 + Math.random() * 0.4);
          ctx.strokeStyle = rgba(col, 0.14 * (0.5 + Math.random() * 0.7));
          ctx.lineWidth = 0.7 + Math.random() * 1.5;
          ctx.beginPath();
          ctx.moveTo(-12, cy + (Math.random() - 0.5) * ph * 0.12);
          ctx.bezierCurveTo(px - amp, cy - amp * 0.7, px, cy - amp * 1.25, px + amp * 0.55, cy - amp * 0.8);
          ctx.bezierCurveTo(px + amp * 1.5, cy - amp * 0.25, w * 0.78, cy + (Math.random() - 0.5) * ph * 0.14, w + 12, cy + (Math.random() - 0.5) * ph * 0.1);
          ctx.stroke();
        }
      };
      const peaks = 1 + (Math.random() < 0.5 ? 1 : 0);
      for (let c = 0; c < peaks; c += 1) cathedral(w * (0.18 + Math.random() * 0.62));

      // straight long pores — shared phase so they read parallel like real grain
      const phase = Math.random() * Math.PI * 2;
      for (let g = 0; g < 28; g += 1) {
        const yy = y + (g + 0.5) / 28 * ph;
        ctx.strokeStyle = rgba(board.clone().multiplyScalar(0.72), 0.035 + Math.random() * 0.07);
        ctx.lineWidth = 0.45 + Math.random() * 0.9;
        ctx.beginPath(); ctx.moveTo(0, yy);
        for (let xx = 0; xx <= w; xx += w / 10) ctx.lineTo(xx, yy + Math.sin(xx * 0.01 + phase + g) * 1.3);
        ctx.stroke();
      }

      // an occasional knot
      if (Math.random() < 0.16) {
        const kx = Math.random() * w, ky = y + ph * (0.3 + Math.random() * 0.4);
        for (let r = 9; r > 0; r -= 1) {
          ctx.strokeStyle = rgba(dark.clone().multiplyScalar(0.85 + r * 0.015), 0.07 * (r / 9));
          ctx.lineWidth = 1; ctx.beginPath();
          ctx.ellipse(kx, ky, r * 2.6, r * 1.4, 0.5, 0, Math.PI * 2); ctx.stroke();
        }
      }

      // bevelled seam: dark groove + thin lit edge just below
      ctx.strokeStyle = 'rgba(32,21,11,0.5)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(0, y + 0.6); ctx.lineTo(w, y + 0.6); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,247,228,0.16)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, y + 2.6); ctx.lineTo(w, y + 2.6); ctx.stroke();

      // staggered end-joints (running-bond layout)
      ctx.strokeStyle = 'rgba(32,21,11,0.36)'; ctx.lineWidth = 1.6;
      const off = (row % 2) * w * 0.21;
      for (let j = 1; j <= 2; j += 1) {
        const jx = ((j / 3) * w + off) % w;
        ctx.beginPath(); ctx.moveTo(jx, y + 1); ctx.lineTo(jx, y + ph - 1); ctx.stroke();
      }
      row += 1;
    }
  }, repeat, 2048);
}

// Large-format porcelain: big calm tiles, soft clouding, a crisp recessed
// grout line with a faint lit lip so the joint reads as real geometry.
function makeTileTexture(repeat, baseHex = '#d8d4cd') {
  return makeCanvasTexture((ctx, w, h) => {
    const base = new THREE.Color(baseHex);
    ctx.fillStyle = base.getStyle(); ctx.fillRect(0, 0, w, h);
    const tiles = 2;
    const size = w / tiles;
    const rgba = (c, a) => `rgba(${(c.r * 255) | 0},${(c.g * 255) | 0},${(c.b * 255) | 0},${a})`;
    for (let ty = 0; ty < tiles; ty += 1) {
      for (let tx = 0; tx < tiles; tx += 1) {
        const tone = base.clone().multiplyScalar(0.985 + Math.random() * 0.03);
        ctx.fillStyle = tone.getStyle();
        ctx.fillRect(tx * size, ty * size, size, size);
        // soft clouding inside the tile (low frequency, polished stone look)
        for (let v = 0; v < 5; v += 1) {
          const cx = tx * size + Math.random() * size, cy = ty * size + Math.random() * size;
          const r = size * (0.2 + Math.random() * 0.4);
          const cl = base.clone().multiplyScalar(0.95 + Math.random() * 0.08);
          const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
          g.addColorStop(0, rgba(cl, 0.16)); g.addColorStop(1, rgba(cl, 0));
          ctx.fillStyle = g; ctx.fillRect(tx * size, ty * size, size, size);
        }
      }
    }
    // recessed grout + lit lip
    for (let i = 0; i <= tiles; i += 1) {
      const p = i * size;
      ctx.strokeStyle = 'rgba(112,108,102,0.5)'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(p + 2, 0); ctx.lineTo(p + 2, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p + 2); ctx.lineTo(w, p + 2); ctx.stroke();
    }
  }, repeat, 2048);
}

// Calacatta-style marble: warm-white ground, soft cloud diffusion, and a few
// meandering grey veins that branch and taper — drawn with shadow blur so the
// veins bleed into the stone the way real marble does, plus the occasional
// fine gold hairline. Reads luxurious under a polished reflection.
function makeMarbleTexture(repeat, baseHex = '#f0ece4') {
  return makeCanvasTexture((ctx, w, h) => {
    const base = new THREE.Color(baseHex);
    ctx.fillStyle = base.getStyle(); ctx.fillRect(0, 0, w, h);

    // cloudy ground
    for (let i = 0; i < 22; i += 1) {
      const cx = Math.random() * w, cy = Math.random() * h, r = w * (0.1 + Math.random() * 0.32);
      const c = base.clone().multiplyScalar(0.95 + Math.random() * 0.06);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(${(c.r * 255) | 0},${(c.g * 255) | 0},${(c.b * 255) | 0},0.5)`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }

    // a meandering vein with momentum, spawning thinner branches
    const vein = (x0, y0, ang, width, life, grey) => {
      let x = x0, y = y0, a = ang;
      ctx.save();
      ctx.shadowColor = `rgba(${grey},${grey},${grey + 4},0.5)`;
      ctx.shadowBlur = width * 3.5;
      ctx.strokeStyle = `rgba(${grey},${grey},${grey + 6},0.5)`;
      ctx.lineWidth = width; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let s = 0; s < life; s += 1) {
        a += (Math.random() - 0.5) * 0.6;
        x += Math.cos(a) * 14; y += Math.sin(a) * 14;
        ctx.lineTo(x, y);
        if (Math.random() < 0.06 && width > 1.2) {
          ctx.stroke();
          vein(x, y, a + (Math.random() - 0.5) * 1.4, width * 0.5, life * 0.4, grey + 12);
          ctx.beginPath(); ctx.moveTo(x, y);
        }
      }
      ctx.stroke(); ctx.restore();
    };
    const veins = 3 + Math.floor(Math.random() * 2);
    for (let v = 0; v < veins; v += 1) {
      vein(Math.random() * w, Math.random() * h, Math.random() * Math.PI * 2, 2.4 + Math.random() * 2.2, 60 + Math.random() * 40, 150 + Math.floor(Math.random() * 20));
    }
    // rare warm hairline
    if (Math.random() < 0.7) {
      ctx.strokeStyle = 'rgba(184,153,104,0.4)'; ctx.lineWidth = 0.9; ctx.lineCap = 'round';
      let x = Math.random() * w, y = Math.random() * h, a = Math.random() * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let s = 0; s < 70; s += 1) { a += (Math.random() - 0.5) * 0.7; x += Math.cos(a) * 12; y += Math.sin(a) * 12; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  }, repeat, 2048);
}

// Wood roughness (linear): the figure sits slightly glossier than the open
// pores, and a soft low-frequency wash keeps the floor's reflection from
// being a single flat sheet. Brighter = rougher.
function makeOakRoughness(repeat) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const x = c.getContext('2d');
  x.fillStyle = 'rgb(150,150,150)'; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 18; i += 1) {
    const cx = Math.random() * 1024, cy = Math.random() * 1024, r = 200 + Math.random() * 320;
    const v = 130 + Math.floor(Math.random() * 50);
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(${v},${v},${v},0.4)`); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 1024, 1024);
  }
  for (let i = 0; i < 1100; i += 1) {
    const v = 120 + Math.random() * 80;
    x.strokeStyle = `rgba(${v},${v},${v},0.1)`; x.lineWidth = 0.5 + Math.random() * 1.4;
    const yy = Math.random() * 1024;
    x.beginPath(); x.moveTo(0, yy);
    x.bezierCurveTo(300, yy - 6, 700, yy + 8, 1024, yy + 4); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace;
  return t;
}

// Chevron parquet — the floor of a luxury showroom. Drawn directly in the
// floor footprint (mapped once, repeat [1,1]) so there are no tiling seams:
// columns of oak planks cut at a mitre and mirrored left/right of a centre
// line, every plank its own piece of timber. Reads unmistakably expensive.
function makeChevronTexture(W, D, baseHex = '#b98a52') {
  return makeCanvasTexture((ctx, w, h) => {
    const base = new THREE.Color(baseHex);
    ctx.fillStyle = base.clone().multiplyScalar(0.34).getStyle();   // dark joints
    ctx.fillRect(0, 0, w, h);

    // plank geometry scaled to the room (≈ 9 plank-columns across the width)
    const cols = 9;
    const pw = w / cols;            // plank width (px)
    const pl = pw * 3.4;            // plank length (px)
    const ang = Math.PI / 4;        // 45° chevron
    const rgba = (c, a) => `rgba(${(c.r * 255) | 0},${(c.g * 255) | 0},${(c.b * 255) | 0},${a})`;

    const plank = (cx, cy, a) => {
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(a);
      const board = base.clone().multiplyScalar(0.82 + Math.random() * 0.3);
      board.offsetHSL((Math.random() - 0.5) * 0.014, (Math.random() - 0.5) * 0.06, 0);
      ctx.fillStyle = board.getStyle();
      ctx.fillRect(-pl / 2, -pw / 2, pl, pw);
      const dark = board.clone().multiplyScalar(0.6);
      // long grain following the plank
      for (let g = 0; g < 11; g += 1) {
        const yy = -pw / 2 + (g + 0.5) / 11 * pw;
        ctx.strokeStyle = rgba(dark, 0.05 + Math.random() * 0.08);
        ctx.lineWidth = 0.5 + Math.random() * 0.9;
        ctx.beginPath(); ctx.moveTo(-pl / 2, yy);
        ctx.bezierCurveTo(-pl / 6, yy + (Math.random() - 0.5) * 2.2, pl / 6, yy + (Math.random() - 0.5) * 2.2, pl / 2, yy);
        ctx.stroke();
      }
      // bevel: dark edge + thin lit lip
      ctx.strokeStyle = 'rgba(28,18,10,0.55)'; ctx.lineWidth = 1.6;
      ctx.strokeRect(-pl / 2, -pw / 2, pl, pw);
      ctx.strokeStyle = 'rgba(255,247,228,0.12)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(-pl / 2, -pw / 2 + 1.2); ctx.lineTo(pl / 2, -pw / 2 + 1.2); ctx.stroke();
      ctx.restore();
    };

    // step along the mitre so consecutive planks in a column meet end-to-end
    const dx = Math.cos(ang) * pl, dy = Math.sin(ang) * pl;
    const mid = w / 2;
    let colIndex = 0;
    // left field: planks angled +45°, marching up-left to down-right
    for (let startX = -h; startX < mid + h; startX += pw / Math.cos(ang)) {
      let x = startX, y = 0;
      while (y < h + pl && x < mid + pl) {
        if (x > -pl && y > -pl) plank(x - dx / 2, y - dy / 2 + ((colIndex % 2) ? 0 : 0), ang);
        x += dx; y += dy;
      }
      colIndex += 1;
    }
    // right field mirrors the left across the centre line
    ctx.save();
    ctx.translate(w, 0); ctx.scale(-1, 1);
    colIndex = 0;
    for (let startX = -h; startX < mid + h; startX += pw / Math.cos(ang)) {
      let x = startX, y = 0;
      while (y < h + pl && x < mid + pl) {
        if (x > -pl && y > -pl) plank(x - dx / 2, y - dy / 2, ang);
        x += dx; y += dy;
      }
      colIndex += 1;
    }
    ctx.restore();

    // a soft sheen wash so the polish isn't a flat sheet
    for (let i = 0; i < 10; i += 1) {
      const cx = Math.random() * w, cy = Math.random() * h, r = w * (0.18 + Math.random() * 0.34);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, 'rgba(255,247,230,0.05)'); g.addColorStop(1, 'rgba(255,247,230,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
  }, [1, 1], 2048);
}


// Tangent-space NORMAL map for the oak floor: plank-seam grooves + subtle
// long grain. Encoded in linear space (not sRGB) so lighting reacts to the
// surface relief — this is what makes the wood read as real boards.
function makeOakNormal(repeat) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
  const x = c.getContext('2d');
  x.fillStyle = 'rgb(128,128,255)'; x.fillRect(0, 0, 1024, 1024);
  const plank = 168;
  for (let y = 0; y < 1024; y += plank) {
    const grad = x.createLinearGradient(0, y - 5, 0, y + 5);
    grad.addColorStop(0, 'rgb(128,128,255)');
    grad.addColorStop(0.45, 'rgb(128,152,248)');
    grad.addColorStop(0.5, 'rgb(128,128,255)');
    grad.addColorStop(0.55, 'rgb(128,104,248)');
    grad.addColorStop(1, 'rgb(128,128,255)');
    x.fillStyle = grad; x.fillRect(0, y - 5, 1024, 10);
  }
  for (let i = 0; i < 90; i += 1) {
    const y = Math.random() * 1024; const a = 0.1 + Math.random() * 0.12;
    x.strokeStyle = `rgba(${Math.random() < 0.5 ? 150 : 106},128,248,${a})`;
    x.lineWidth = 0.8 + Math.random() * 1.2;
    x.beginPath(); x.moveTo(Math.random() * 1024, y);
    x.bezierCurveTo(300, y - 6, 700, y + 8, 1024, y + Math.sin(i) * 8); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]); t.anisotropy = 8;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}


// A clean window built on a local XY plane, facing +Z, centred at origin.
function WindowUnit({ w, h, frameMat, sashMat, glassMat, skyMat, sillMat }) {
  const fb = 0.085, fd = 0.08;   // casing board width / proud depth
  return (
    <group>
      {/* bright exterior sky (opaque, always lit) just in front of the wall */}
      <mesh material={skyMat} position={[0, 0, 0.012]}><planeGeometry args={[w, h]} /></mesh>
      {/* reflective glazing set in front of the sky */}
      <mesh material={glassMat} position={[0, 0, 0.032]}><planeGeometry args={[w * 0.99, h * 0.99]} /></mesh>
      {/* sash muntins on the glass — two verticals + one horizontal (dark) */}
      {[-w * 0.18, w * 0.18].map((x, i) => (
        <mesh key={i} material={sashMat} position={[x, 0, 0.05]}><boxGeometry args={[0.026, h * 0.98, 0.032]} /></mesh>
      ))}
      <mesh material={sashMat} position={[0, 0, 0.05]}><boxGeometry args={[w * 0.98, 0.026, 0.032]} /></mesh>
      {/* outer casing / trim, proud of the wall — casts the frame shadow */}
      <mesh material={frameMat} position={[0, h / 2 + fb / 2, fd / 2]} castShadow receiveShadow><boxGeometry args={[w + fb * 2, fb, fd]} /></mesh>
      <mesh material={frameMat} position={[-w / 2 - fb / 2, 0, fd / 2]} castShadow receiveShadow><boxGeometry args={[fb, h, fd]} /></mesh>
      <mesh material={frameMat} position={[w / 2 + fb / 2, 0, fd / 2]} castShadow receiveShadow><boxGeometry args={[fb, h, fd]} /></mesh>
      {/* deeper sill */}
      <mesh material={sillMat} position={[0, -h / 2 - fb * 0.55, fd * 0.7]} castShadow receiveShadow><boxGeometry args={[w + fb * 2.6, fb * 1.2, fd * 1.9]} /></mesh>
    </group>
  );
}

function ScandiWindows({ room }) {
  const W = room.width, D = room.depth, H = room.height;
  const frameMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2e2a24', roughness: 0.5, metalness: 0.12 }), []);
  const sashMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#35302a', roughness: 0.5, metalness: 0.12 }), []);
  const sillMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3c372f', roughness: 0.55 }), []);
  const skyMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#eef3fb' }), []);
  const glassMat = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#dce8f5', roughness: 0.05, metalness: 0, envMapIntensity: 2.2,
    clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.5,
    emissive: '#cfe0f2', emissiveIntensity: 0.12,
  }), []);

  // walls that physically exist for this shape (so openings never float)
  const openPlanW = room.shape === 'open-plan';
  const twoWallW = room.shape === 'corner' || room.shape === 'l-shape';
  const fullWalls = openPlanW ? ['back'] : twoWallW ? ['back', 'left'] : ['back', 'left', 'right'];
  // templates (windows undefined) get a sensible default; custom rooms use
  // exactly what the customer chose — including none.
  const requested = room.windows ? room.windows : [{ wall: 'back' }, { wall: 'left' }];
  const windows = requested.filter((w) => fullWalls.includes(w.wall));
  const by = H * 0.5, ly = H * 0.5;
  const backW = Math.min(W * 0.5, 2.6), backH = Math.min(H * 0.6, 1.75);
  const sideW = Math.min(D * 0.46, 2.4), sideH = Math.min(H * 0.64, 1.9);

  const placements = {
    back:  { grp: [W * 0.02, by, -D / 2 + 0.02], rot: [0, 0, 0], w: backW, h: backH, light: [W * 0.02, by, -D / 2 + 0.16], lrot: [0, 0, 0] },
    left:  { grp: [-W / 2 + 0.02, ly, D * 0.04], rot: [0, Math.PI / 2, 0], w: sideW, h: sideH, light: [-W / 2 + 0.16, ly, D * 0.04], lrot: [0, Math.PI / 2, 0] },
    right: { grp: [W / 2 - 0.02, ly, D * 0.04], rot: [0, -Math.PI / 2, 0], w: sideW, h: sideH, light: [W / 2 - 0.16, ly, D * 0.04], lrot: [0, -Math.PI / 2, 0] },
  };

  return (
    <group>
      {windows.map((win, i) => {
        const p = placements[win.wall];
        if (!p) return null;
        return (
          <group key={`${win.wall}-${i}`}>
            <group position={p.grp} rotation={p.rot}>
              <WindowUnit w={p.w} h={p.h} frameMat={frameMat} sashMat={sashMat} glassMat={glassMat} skyMat={skyMat} sillMat={sillMat} />
            </group>
            {/* the window IS the primary light: a strong, cool daylight panel
                facing into the room (directional), plus a warm spill that
                falls off with distance toward the centre */}
            <rectAreaLight position={p.light} rotation={p.lrot} width={p.w * 1.2} height={p.h * 1.2} color="#eef3fc" intensity={2.2} />
            <pointLight position={p.light} color="#ffe7c6" intensity={0.85} distance={Math.hypot(W, D) * 1.15} decay={2} />
          </group>
        );
      })}
    </group>
  );
}

// A real door: warm slab with recessed panels, a dark proud casing (which
// casts a frame shadow), and a brass lever handle. Sits flush to its wall.
function DoorUnit({ frameMat, slabMat, panelMat, handleMat, w = 0.92, h = 2.06 }) {
  const fb = 0.09, fd = 0.08;
  return (
    <group>
      <mesh material={slabMat} position={[0, h / 2, 0.02]} castShadow receiveShadow><boxGeometry args={[w, h, 0.05]} /></mesh>
      {[[0, h * 0.31], [0, h * 0.69]].map(([px, py], i) => (
        <mesh key={i} material={panelMat} position={[px, py, 0.047]}><boxGeometry args={[w * 0.66, h * 0.28, 0.014]} /></mesh>
      ))}
      <mesh material={frameMat} position={[0, h + fb / 2, fd / 2]} castShadow receiveShadow><boxGeometry args={[w + fb * 2, fb, fd]} /></mesh>
      <mesh material={frameMat} position={[-w / 2 - fb / 2, h / 2, fd / 2]} castShadow receiveShadow><boxGeometry args={[fb, h + fb, fd]} /></mesh>
      <mesh material={frameMat} position={[w / 2 + fb / 2, h / 2, fd / 2]} castShadow receiveShadow><boxGeometry args={[fb, h + fb, fd]} /></mesh>
      {/* brass lever handle on the latch side */}
      <group position={[w / 2 - 0.1, h * 0.46, 0.055]}>
        <mesh material={handleMat}><boxGeometry args={[0.045, 0.12, 0.018]} /></mesh>
        <mesh material={handleMat} position={[-0.075, 0, 0.03]} castShadow><boxGeometry args={[0.13, 0.022, 0.022]} /></mesh>
      </group>
    </group>
  );
}

function Doors({ room }) {
  const W = room.width, D = room.depth;
  const openPlanW = room.shape === 'open-plan';
  const twoWallW = room.shape === 'corner' || room.shape === 'l-shape';
  const fullWalls = openPlanW ? ['back'] : twoWallW ? ['back', 'left'] : ['back', 'left', 'right'];
  const doors = (room.doors || []).filter((d) => fullWalls.includes(d.wall));
  const frameMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2e2a24', roughness: 0.5, metalness: 0.12 }), []);
  const slabMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#e7ddcc', roughness: 0.7 }), []);
  const panelMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#dccfbb', roughness: 0.78 }), []);
  const handleMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#b08d5b', roughness: 0.32, metalness: 0.85, envMapIntensity: 1.3 }), []);
  const place = {
    back:  { grp: [-W * 0.3, 0, -D / 2 + 0.02], rot: [0, 0, 0] },
    left:  { grp: [-W / 2 + 0.02, 0, D * 0.26], rot: [0, Math.PI / 2, 0] },
    right: { grp: [W / 2 - 0.02, 0, -D * 0.26], rot: [0, -Math.PI / 2, 0] },
  };
  return (
    <group>
      {doors.map((dr, i) => {
        const p = place[dr.wall];
        if (!p) return null;
        return (
          <group key={`${dr.wall}-${i}`} position={p.grp} rotation={p.rot}>
            <DoorUnit frameMat={frameMat} slabMat={slabMat} panelMat={panelMat} handleMat={handleMat} />
          </group>
        );
      })}
    </group>
  );
}

// Subtle ambient occlusion — soft darkening where floor meets the walls,
// built from two graduated low-opacity strips per wall (no harsh line).
function CornerAO({ room }) {
  const W = room.width, D = room.depth;
  const hasRight = room.shape === 'rectangle' || room.shape === 'square' || !room.shape;
  const inner = useMemo(() => new THREE.MeshBasicMaterial({ color: '#241c14', transparent: true, opacity: 0.16, depthWrite: false }), []);
  const outer = useMemo(() => new THREE.MeshBasicMaterial({ color: '#241c14', transparent: true, opacity: 0.07, depthWrite: false }), []);
  const bands = [[0.14, inner, 0.006], [0.42, outer, 0.005]];
  return (
    <group>
      {bands.map(([b, mat, y], k) => (
        <group key={k}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, -D / 2 + b / 2]} material={mat}><planeGeometry args={[W, b]} /></mesh>
          <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[-W / 2 + b / 2, y, 0]} material={mat}><planeGeometry args={[D, b]} /></mesh>
          {hasRight && (
            <mesh rotation={[-Math.PI / 2, 0, -Math.PI / 2]} position={[W / 2 - b / 2, y, 0]} material={mat}><planeGeometry args={[D, b]} /></mesh>
          )}
        </group>
      ))}
    </group>
  );
}

// Area-weighted centroid of a set of rectangles (used so wall normals can be
// oriented "outward" reliably for any footprint, including an L).
function areaCentroid(slabs) {
  let A = 0, cx = 0, cz = 0;
  for (const s of slabs) { const a = s.w * s.d; A += a; cx += a * s.x; cz += a * s.z; }
  return A ? [cx / A, cz / A] : [0, 0];
}

// An architectural floor plan: polygon vertices, the floor/ceiling slabs, the
// wall edges (role + whether a wall is built), centroid, and ceiling flag.
function buildPlan(shape, W, D) {
  if (shape === 'l-shape') {
    // A genuine L footprint: full-width back wing + a narrower wing running
    // forward on the left. The front-right quadrant is genuinely absent.
    const nx = W * 0.42;          // width of the missing front-right piece
    const nz = D * 0.45;          // depth of the missing front-right piece
    const legX = W / 2 - nx;      // inner reentrant-corner x
    const innerZ = D / 2 - nz;    // inner reentrant-corner z
    const verts = [
      [-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, innerZ],
      [legX, innerZ], [legX, D / 2], [-W / 2, D / 2],
    ];
    const walls = [
      { a: 0, b: 1, role: 'back', wall: true },
      { a: 1, b: 2, role: 'right', wall: true },
      { a: 2, b: 3, role: 'inner', wall: true },
      { a: 3, b: 4, role: 'inner', wall: true },
      { a: 4, b: 5, role: 'front', wall: true },
      { a: 5, b: 0, role: 'left', wall: true },
    ];
    const slabs = [
      { w: W, d: D - nz, x: 0, z: -D / 2 + (D - nz) / 2 },
      { w: W - nx, d: nz, x: -W / 2 + (W - nx) / 2, z: innerZ + nz / 2 },
    ];
    return { verts, walls, slabs, ceiling: true, centroid: areaCentroid(slabs) };
  }

  // rectangle-based footprints
  const verts = [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]];
  const slabs = [{ w: W, d: D, x: 0, z: 0 }];
  const open = shape === 'corner' || shape === 'open-plan'; // two-wall, open footprint
  const walls = [
    { a: 0, b: 1, role: 'back', wall: true },
    { a: 1, b: 2, role: 'right', wall: !open },
    { a: 2, b: 3, role: 'front', wall: !open },
    { a: 3, b: 0, role: 'left', wall: true },
  ];
  return { verts, walls, slabs, ceiling: shape !== 'open-plan', centroid: [0, 0] };
}

// A single architectural wall with REAL openings cut into it (window/door
// holes), so the wall has thickness, the reveal shows, and the transparent
// glass reveals the sky behind. Built in the wall's local frame:
//   local +X = along the wall, +Y = up (0..H), +Z = into the room.
/* ── Room finishes (live-editable palettes) ─────────────────────── */
const WALL_COLORS = { ivory: '#f2ecdd', cream: '#f5efe2', beige: '#e7dbc5', taupe: '#d7c6ac', white: '#f6f4ef', 'soft-grey': '#dad8d1' };
const CEIL_COLORS = { white: '#f6f4ef', ivory: '#f2ecdd' };
const FLOOR_MATS = {
  'light-oak': { color: '#d6bd96', kind: 'oak' },
  oak: { color: '#b98a52', kind: 'oak' },
  walnut: { color: '#6e4a2f', kind: 'walnut' },
  chevron: { color: '#b98a52', kind: 'chevron' },
  porcelain: { color: '#dad6cf', kind: 'porcelain' },
  stone: { color: '#bdb6aa', kind: 'stone' },
  marble: { color: '#e9e6df', kind: 'marble' },
};
const FRAME_COLORS = { white: '#eceae3', black: '#1d1b18', walnut: '#4a3a2a', oak: '#b58c54', 'dark-bronze': '#41372c' };
const DOOR_COLORS = { white: '#ece9e1', black: '#1d1b18', oak: '#c2a06a', walnut: '#4a3a2a', 'dark-wood': '#33291d' };

// Shared reflective, transparent glazing (sky shows through it).
/* Float glass. MeshPhysicalMaterial gives Schlick-Fresnel environment
   reflections out of the box — strong at grazing angles, faint head-on —
   which is the whole optical signature of real glazing. Faint green tint
   (iron content), IOR 1.52, near-zero roughness. Transparency via opacity
   keeps the (cheap) blended path instead of a transmission render pass. */
const SHARED_GLASS = new THREE.MeshPhysicalMaterial({ color: '#edf4f0', roughness: 0.035, metalness: 0, ior: 1.52, envMapIntensity: 1.15, transparent: true, opacity: 0.13, side: THREE.DoubleSide });

/* ── Aluminium window system materials (shared across all openings) ── */
const REVEAL_MAT = new THREE.MeshStandardMaterial({ color: '#efe7d8', roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
const GASKET_MAT = new THREE.MeshStandardMaterial({ color: '#1c1e21', roughness: 0.78, metalness: 0 });          // EPDM glazing gasket
const SPACER_MAT = new THREE.MeshStandardMaterial({ color: '#2b2e33', roughness: 0.5, metalness: 0.45 });        // warm-edge spacer bar
const SILL_STONE_MAT = new THREE.MeshPhysicalMaterial({ color: '#f0eae1', roughness: 0.3, metalness: 0, clearcoat: 0.28, clearcoatRoughness: 0.45 }); // honed stone
const HANDLE_MAT = new THREE.MeshStandardMaterial({ color: '#a8854f', metalness: 0.92, roughness: 0.26 });       // brushed bronze
const CURTAIN_MAT = new THREE.MeshStandardMaterial({ color: '#e8e0d1', roughness: 1, metalness: 0, side: THREE.DoubleSide });

/* Gathered drape panel: a plane with a sine-wave fold baked into its
   vertices once — reads as hung fabric without cloth simulation. */
function DrapePanel({ width = 0.52, height = 2.2, folds = 5, amp = 0.05 }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(width, height, 26, 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, Math.sin((x / width) * Math.PI * folds) * amp);
    }
    g.computeVertexNormals();
    return g;
  }, [width, height, folds, amp]);
  return <mesh geometry={geo} material={CURTAIN_MAT} castShadow receiveShadow />;
}

/* Exterior sky card seen through window glazing. A soft vertical gradient
   (zenith blue → warm horizon) capped below clipping so ACES rolls it off
   smoothly — windows read bright with visible content, never a blown
   white rectangle. Tone-mapped, unlit, shared across all openings. */
const SKY_TEX = (() => {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 64; c.height = 256;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, '#cfe0f2');
  g.addColorStop(0.45, '#e3ecf6');
  g.addColorStop(0.78, '#f4efe3');
  g.addColorStop(1.0, '#efe6d6');
  x.fillStyle = g; x.fillRect(0, 0, 64, 256);
  // faint atmospheric haze band at the horizon
  const h = x.createLinearGradient(0, 150, 0, 230);
  h.addColorStop(0, 'rgba(255,255,255,0)');
  h.addColorStop(0.55, 'rgba(255,250,240,0.35)');
  h.addColorStop(1, 'rgba(255,250,240,0)');
  x.fillStyle = h; x.fillRect(0, 150, 64, 80);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const SKY_MAT = new THREE.MeshBasicMaterial({ map: SKY_TEX, toneMapped: true });

// A near-black recess used for skirting shadow-gaps and reveals.
const SHADOW_GAP_MAT = new THREE.MeshStandardMaterial({ color: '#241f19', roughness: 0.92, metalness: 0 });

// Trim runs covering the wall length minus the given [start,end] spans.
function trimSegments(len, spans) {
  const out = []; let cursor = -len / 2;
  const s = [...spans].sort((a, b) => a[0] - b[0]);
  for (const [a, b] of s) { if (a > cursor + 0.001) out.push({ x: (cursor + a) / 2, w: a - cursor }); cursor = Math.max(cursor, b); }
  if (cursor < len / 2 - 0.001) out.push({ x: (cursor + len / 2) / 2, w: len / 2 - cursor });
  return out;
}

// One window or door fixture, in the wall's local frame (+Z = into room).
/* ─────────────────────────────────────────────────────────────────
   LUXURY ALUMINIUM WINDOW SYSTEM
   A premium residential window built the way the real thing is built:

     wall reveal (plaster, deep)              ← RI ≈ 45% of wall depth
       └ sealant shadow joint (dark ring)
          └ master frame  (55mm face / 75mm deep, eased edges)
             ├ fixed lite      — glass held by a slim 20mm glazing bead
             │                   (maximum glass = the luxury read)
             └ casement sash   — 45mm sash proud of the frame, bronze
                                 lever handle at mid-height
   Each lite is a sealed double-glazed unit: two panes 16mm apart with
   a dark warm-edge spacer at the perimeter and an EPDM gasket line on
   the room side. Frames and sashes cast real shadows, so low sun draws
   the frame pattern across the floor. Below: a honed-stone interior
   sill with a nosing shadow line, and an aluminium exterior cill.
   ───────────────────────────────────────────────────────────────── */

// Four-piece rectangular ring of box profiles (frame, sash, bead, spacer…).
function Ring({ w, h, face, depth, z, mat, cast = false, rounded = false, radius = 0.004 }) {
  const fw = Math.min(face, w / 2.5, h / 2.5);
  const pieces = [
    [0, h / 2 - fw / 2, w, fw],
    [0, -h / 2 + fw / 2, w, fw],
    [-w / 2 + fw / 2, 0, fw, h - 2 * fw],
    [w / 2 - fw / 2, 0, fw, h - 2 * fw],
  ];
  return (
    <group>
      {pieces.map(([px, py, pw, ph], i) => {
        if (pw <= 0 || ph <= 0) return null;
        const r = Math.min(radius, depth / 3, pw / 3, ph / 3);
        return rounded ? (
          <RoundedBox key={i} args={[pw, ph, depth]} radius={r} smoothness={2} position={[px, py, z]} material={mat} castShadow={cast} receiveShadow />
        ) : (
          <mesh key={i} position={[px, py, z]} material={mat} castShadow={cast} receiveShadow>
            <boxGeometry args={[pw, ph, depth]} />
          </mesh>
        );
      })}
    </group>
  );
}

// Slim bronze lever handle, closed position (lever down), on a rosette.
function WindowHandle({ x, z }) {
  return (
    <group position={[x, 0, z]}>
      <RoundedBox args={[0.03, 0.076, 0.012]} radius={0.006} smoothness={2} material={HANDLE_MAT} castShadow position={[0, 0, 0]} />
      <mesh material={HANDLE_MAT} position={[0, 0, 0.011]}><boxGeometry args={[0.014, 0.014, 0.012]} /></mesh>
      <RoundedBox args={[0.018, 0.112, 0.015]} radius={0.007} smoothness={2} material={HANDLE_MAT} castShadow position={[0, -0.052, 0.022]} />
    </group>
  );
}

function LuxuryWindow({ o, T, H }) {
  const w = o.half * 2;
  const gh = Math.max(0.24, o.top - o.sill);
  const cy = (o.sill + o.top) / 2;

  // Powder-coated satin for painted frames, anodised for aluminium.
  const frameMat = useMemo(() => new THREE.MeshPhysicalMaterial(
    o.metal
      ? { color: o.frameHex, metalness: 0.92, roughness: 0.34, envMapIntensity: 1.0 }
      : { color: o.frameHex, metalness: 0.12, roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.3 }
  ), [o.frameHex, o.metal]);

  /* Proportions — all derived from the opening and wall depth */
  const SG = 0.008;                                          // sealant joint
  const FW = Math.min(0.055, gh * 0.16, w * 0.16);           // frame face 55mm
  const RI = Math.min(0.12, Math.max(0.045, T * 0.45));      // interior reveal
  const FD = Math.max(0.05, Math.min(0.075, T - RI - 0.006)); // frame depth
  const zIn = T / 2 - RI;                                    // frame room face
  const zOut = zIn - FD;
  const zMid = zIn - FD / 2;
  const wF = w - 2 * SG, hF = gh - 2 * SG;                   // master frame
  const wI = wF - 2 * FW, hI = hF - 2 * FW;                  // daylight opening
  const tiny = wI < 0.18 || hI < 0.18;
  const twoPanel = !tiny && wI > 1.15;
  const MW = 0.07;                                           // central mullion
  const paneZ1 = zOut + 0.02, paneZ2 = paneZ1 + 0.016;       // sealed unit

  const panels = useMemo(() => {
    if (tiny) return [];
    if (!twoPanel) return [{ x: 0, pw: wI, sash: true }];
    const pw = (wI - MW) / 2;
    return [
      { x: -(MW / 2 + pw / 2), pw, sash: false },            // fixed lite
      { x: (MW / 2 + pw / 2), pw, sash: true },              // casement
    ];
  }, [tiny, twoPanel, wI]);

  return (
    <group>
      {/* exterior sky card — what you actually see through the glass */}
      <mesh position={[0, cy + gh * 0.18, -T / 2 - 0.05]} material={SKY_MAT}><planeGeometry args={[w * 1.45, gh * 1.9]} /></mesh>

      {/* deep plastered reveals catching the daylight */}
      <mesh position={[-w / 2 + 0.004, cy, 0]} rotation={[0, Math.PI / 2, 0]} material={REVEAL_MAT} receiveShadow><planeGeometry args={[T, gh]} /></mesh>
      <mesh position={[w / 2 - 0.004, cy, 0]} rotation={[0, -Math.PI / 2, 0]} material={REVEAL_MAT} receiveShadow><planeGeometry args={[T, gh]} /></mesh>
      <mesh position={[0, o.top - 0.004, 0]} rotation={[Math.PI / 2, 0, 0]} material={REVEAL_MAT} receiveShadow><planeGeometry args={[w, T]} /></mesh>

      <group position={[0, cy, 0]}>
        {/* sealant shadow joint between frame and reveal */}
        <Ring w={w - 0.001} h={gh - 0.001} face={SG + 0.008} depth={FD + 0.012} z={zMid} mat={SHADOW_GAP_MAT} />

        {tiny ? (
          <>
            <Ring w={wF} h={hF} face={Math.min(FW, 0.04)} depth={FD} z={zMid} mat={frameMat} cast rounded />
            <mesh position={[0, 0, paneZ2]} material={SHARED_GLASS}><planeGeometry args={[Math.max(0.06, wI), Math.max(0.06, hI)]} /></mesh>
          </>
        ) : (
          <>
            {/* master frame — eased aluminium profiles */}
            <Ring w={wF} h={hF} face={FW} depth={FD} z={zMid} mat={frameMat} cast rounded />

            {/* central mullion */}
            {twoPanel && (
              <RoundedBox args={[MW, hI + 0.002, FD]} radius={0.004} smoothness={2} position={[0, 0, zMid]} material={frameMat} castShadow receiveShadow />
            )}

            {panels.map((p, i) => {
              const open = { w: p.pw - 0.008, h: hI - 0.008 };
              let gw, ghp, frontZ;
              if (p.sash) {
                const SW = Math.min(0.045, p.pw * 0.2, hI * 0.2);
                const SD = 0.06;
                frontZ = zIn + 0.008;
                gw = open.w - 2 * SW; ghp = open.h - 2 * SW;
                return (
                  <group key={i} position={[p.x, 0, 0]}>
                    {/* casement sash, proud of the frame */}
                    <Ring w={open.w} h={open.h} face={SW} depth={SD} z={frontZ - SD / 2} mat={frameMat} cast rounded />
                    {/* sealed double-glazed unit */}
                    <mesh position={[0, 0, paneZ1]} material={SHARED_GLASS}><planeGeometry args={[gw, ghp]} /></mesh>
                    <mesh position={[0, 0, paneZ2]} material={SHARED_GLASS}><planeGeometry args={[gw, ghp]} /></mesh>
                    <Ring w={gw + 0.002} h={ghp + 0.002} face={0.012} depth={0.013} z={(paneZ1 + paneZ2) / 2} mat={SPACER_MAT} />
                    <Ring w={gw + 0.004} h={ghp + 0.004} face={0.009} depth={0.006} z={paneZ2 + 0.005} mat={GASKET_MAT} />
                    {/* bronze lever, lock side */}
                    <WindowHandle x={(twoPanel ? -1 : 1) * (open.w / 2 - SW - 0.035)} z={frontZ + 0.012} />
                  </group>
                );
              }
              /* fixed lite — slim glazing bead, maximum glass */
              const BW = 0.02;
              gw = open.w - 2 * BW; ghp = open.h - 2 * BW;
              return (
                <group key={i} position={[p.x, 0, 0]}>
                  <Ring w={open.w} h={open.h} face={BW} depth={0.028} z={zIn - 0.014} mat={frameMat} cast rounded radius={0.003} />
                  <mesh position={[0, 0, paneZ1]} material={SHARED_GLASS}><planeGeometry args={[gw, ghp]} /></mesh>
                  <mesh position={[0, 0, paneZ2]} material={SHARED_GLASS}><planeGeometry args={[gw, ghp]} /></mesh>
                  <Ring w={gw + 0.002} h={ghp + 0.002} face={0.012} depth={0.013} z={(paneZ1 + paneZ2) / 2} mat={SPACER_MAT} />
                  <Ring w={gw + 0.004} h={ghp + 0.004} face={0.009} depth={0.006} z={paneZ2 + 0.005} mat={GASKET_MAT} />
                </group>
              );
            })}
          </>
        )}
      </group>

      {/* honed-stone interior sill with nosing shadow line + slim apron */}
      <RoundedBox args={[w + 0.12, 0.022, RI + 0.05]} radius={0.005} smoothness={2} material={SILL_STONE_MAT} castShadow receiveShadow position={[0, o.sill - 0.007, T / 2 + 0.05 - (RI + 0.05) / 2]} />
      <mesh material={SHADOW_GAP_MAT} position={[0, o.sill - 0.0205, T / 2 + 0.044]}><boxGeometry args={[w + 0.12, 0.005, 0.01]} /></mesh>
      <mesh material={SILL_STONE_MAT} castShadow position={[0, o.sill - 0.046, T / 2 + 0.006]}><boxGeometry args={[w + 0.05, 0.04, 0.012]} /></mesh>

      {/* exterior aluminium cill, sloped to shed */}
      <mesh material={frameMat} castShadow receiveShadow position={[0, o.sill + 0.012, zOut - 0.035]} rotation={[0.09, 0, 0]}><boxGeometry args={[wF, 0.012, 0.075]} /></mesh>

      {/* ── Curtain dressing — bronze rod + gathered side drapes ── */}
      {!tiny && H && (() => {
        const rodY = Math.min(o.top + 0.22, H - 0.07);
        const rodLen = w + 0.52;
        const panelH = rodY - 0.045;
        const panelW = 0.54;
        const px = w / 2 + 0.1;
        const pz = T / 2 + 0.085;
        return (
          <group>
            <mesh material={HANDLE_MAT} position={[0, rodY, pz]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.013, 0.013, rodLen, 14]} />
            </mesh>
            {[-rodLen / 2, rodLen / 2].map((fx) => (
              <mesh key={fx} material={HANDLE_MAT} position={[fx, rodY, pz]} castShadow>
                <sphereGeometry args={[0.026, 14, 12]} />
              </mesh>
            ))}
            <group position={[-px, 0.02 + panelH / 2, pz]}><DrapePanel width={panelW} height={panelH} /></group>
            <group position={[px, 0.02 + panelH / 2, pz]}><DrapePanel width={panelW} height={panelH} /></group>
          </group>
        );
      })()}
    </group>
  );
}

function Opening({ o, H, T }) {
  const w = o.half * 2;
  const fb = 0.07, fd = 0.07;
  const frameMat = useMemo(() => new THREE.MeshStandardMaterial({ color: o.frameHex, roughness: o.metal ? 0.35 : 0.55, metalness: o.metal ? 0.7 : 0.15 }), [o.frameHex, o.metal]);
  const handleMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#b08d5b', roughness: 0.32, metalness: 0.85 }), []);
  const slabMat = useMemo(() => new THREE.MeshStandardMaterial({ color: o.doorHex || '#c2a06a', roughness: 0.62 }), [o.doorHex]);

  if (o.kind === 'window') return <LuxuryWindow o={o} T={T} H={H} />;

  const hd = o.top, slabZ = T / 2 - 0.025;
  const casing = (
    <group>
      <mesh position={[0, hd + fb / 2, T / 2 + fd / 2]} material={frameMat} castShadow><boxGeometry args={[w + 2 * fb, fb, fd]} /></mesh>
      <mesh position={[-w / 2 - fb / 2, hd / 2, T / 2 + fd / 2]} material={frameMat} castShadow><boxGeometry args={[fb, hd + fb, fd]} /></mesh>
      <mesh position={[w / 2 + fb / 2, hd / 2, T / 2 + fd / 2]} material={frameMat} castShadow><boxGeometry args={[fb, hd + fb, fd]} /></mesh>
    </group>
  );

  if (o.style === 'glass') {
    return (<group>{casing}
      <mesh position={[0, hd / 2, 0]} material={SHARED_GLASS}><planeGeometry args={[w * 0.9, hd * 0.94]} /></mesh>
      <mesh position={[0, hd / 2, slabZ]} material={frameMat}><boxGeometry args={[w * 0.92, 0.05, 0.04]} /></mesh>
      <mesh position={[w / 2 - 0.1, hd * 0.46, T / 2 + 0.03]} material={handleMat}><boxGeometry args={[0.04, 0.18, 0.02]} /></mesh>
    </group>);
  }
  if (o.style === 'double') {
    return (<group>{casing}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * w / 4, hd / 2, slabZ]} material={slabMat} castShadow receiveShadow><boxGeometry args={[w / 2 - 0.02, hd, 0.05]} /></mesh>
          <mesh position={[s * 0.05, hd * 0.46, T / 2 + 0.03]} material={handleMat}><boxGeometry args={[0.022, 0.14, 0.022]} /></mesh>
        </group>
      ))}
    </group>);
  }
  if (o.style === 'sliding') {
    return (<group>{casing}
      <mesh position={[0, hd + 0.04, T / 2 + 0.02]} material={frameMat}><boxGeometry args={[w + 0.1, 0.05, 0.05]} /></mesh>
      <mesh position={[-w * 0.18, hd / 2, slabZ]} material={slabMat} castShadow receiveShadow><boxGeometry args={[w * 0.62, hd, 0.05]} /></mesh>
      <mesh position={[w * 0.1, hd * 0.5, T / 2 + 0.03]} material={handleMat}><boxGeometry args={[0.03, 0.4, 0.02]} /></mesh>
    </group>);
  }
  return (<group>{casing}
    <mesh position={[0, hd / 2, slabZ]} material={slabMat} castShadow receiveShadow><boxGeometry args={[w * 0.96, hd, 0.05]} /></mesh>
    {[[0, hd * 0.31], [0, hd * 0.7]].map(([px, py], k) => (
      <mesh key={k} position={[px, py, T / 2 + 0.004]} material={slabMat}><boxGeometry args={[w * 0.6, hd * 0.28, 0.012]} /></mesh>
    ))}
    <mesh position={[w / 2 - 0.12, hd * 0.46, T / 2 + 0.03]} material={handleMat}><boxGeometry args={[0.13, 0.022, 0.022]} /></mesh>
  </group>);
}

// A wall with any number of openings genuinely cut into it.
function Wall({ e, H, T, wallMat, baseMat, openings, registerHide }) {
  const { len, mx, mz, nx, nz, rotW } = e;
  const cx = mx + nx * (T / 2), cz = mz + nz * (T / 2);

  const ops = openings
    .map((o) => { const half = Math.min(o.width, len * 0.92) / 2; return { ...o, half, cx: Math.max(-len / 2 + half, Math.min(len / 2 - half, (o.pos - 0.5) * len)) }; })
    .sort((a, b) => a.cx - b.cx);
  for (let i = 1; i < ops.length; i++) {
    const prevEnd = ops[i - 1].cx + ops[i - 1].half;
    if (ops[i].cx - ops[i].half < prevEnd) ops[i].cx = Math.min(len / 2 - ops[i].half, prevEnd + ops[i].half + 0.02);
  }

  const segs = []; let cursor = -len / 2;
  for (const o of ops) {
    const start = o.cx - o.half, end = o.cx + o.half;
    if (start > cursor + 0.001) { const ww = start - cursor; segs.push({ w: ww, h: H, x: cursor + ww / 2, y: H / 2 }); }
    if (H - o.top > 0.001) segs.push({ w: o.half * 2, h: H - o.top, x: o.cx, y: (o.top + H) / 2 });
    if (o.kind === 'window' && o.sill > 0.001) segs.push({ w: o.half * 2, h: o.sill, x: o.cx, y: o.sill / 2 });
    cursor = Math.max(cursor, end);
  }
  if (cursor < len / 2 - 0.001) { const ww = len / 2 - cursor; segs.push({ w: ww, h: H, x: cursor + ww / 2, y: H / 2 }); }
  if (ops.length === 0) { segs.length = 0; segs.push({ w: len, h: H, x: 0, y: H / 2 }); }

  const doorSpans = ops.filter((o) => o.kind === 'door').map((o) => [o.cx - o.half, o.cx + o.half]);
  const skirt = trimSegments(len, doorSpans);

  return (
    <group ref={registerHide} position={[cx, 0, cz]} rotation={[0, rotW, 0]}>
      {segs.map((sg, k) => (
        <mesh key={k} position={[sg.x, sg.y, 0]} castShadow receiveShadow material={wallMat}>
          <boxGeometry args={[sg.w, sg.h, T]} />
        </mesh>
      ))}
      {/* layered cornice — a stepped profile where wall meets ceiling */}
      <mesh position={[0, H - 0.028, T / 2 + 0.012]} material={baseMat} castShadow><boxGeometry args={[len, 0.056, 0.03]} /></mesh>
      <mesh position={[0, H - 0.082, T / 2 + 0.04]} material={baseMat} castShadow><boxGeometry args={[len, 0.07, 0.07]} /></mesh>
      <mesh position={[0, H - 0.132, T / 2 + 0.022]} material={baseMat} castShadow><boxGeometry args={[len, 0.026, 0.044]} /></mesh>
      {/* plinth skirting with a chamfered cap and a shadow-gap reveal */}
      {skirt.map((b, k) => (
        <group key={`s${k}`}>
          <mesh position={[b.x, 0.07, T / 2 + 0.016]} material={baseMat} receiveShadow castShadow><boxGeometry args={[b.w, 0.14, 0.032]} /></mesh>
          <mesh position={[b.x, 0.142, T / 2 + 0.024]} material={baseMat}><boxGeometry args={[b.w, 0.016, 0.046]} /></mesh>
          <mesh position={[b.x, 0.156, T / 2 + 0.006]} material={SHADOW_GAP_MAT}><boxGeometry args={[b.w, 0.012, 0.016]} /></mesh>
        </group>
      ))}
      {ops.map((o, k) => (
        <group key={o.id || k} position={[o.cx, 0, 0]}><Opening o={o} H={H} T={T} /></group>
      ))}
    </group>
  );
}

/* ── Architectural ceiling system ──────────────────────────────────
   A real stepped tray: a solid perimeter soffit band with genuine depth,
   a recessed plaster field, a pelmet lip concealing a continuous LED, and
   light behaviour baked the way arch-viz fakes a cove in real time:

     · the recessed field carries a warm emissive WASH that is brightest at
       its perimeter (where the hidden LED grazes the plaster) and decays
       toward the centre — light falloff, not a glowing rectangle;
     · the risers carry the same wash rising from the LED shelf;
     · the LED line itself is tucked behind the lip, visible only at
       glancing angles — exactly like a built cove;
     · a baked perimeter occlusion frame softly darkens the soffit where
       it meets the walls, so the ceiling has contact shadow and contrast.

   Real light into the room comes from CeilingLights (one soft area light
   per recess + recessed downlight spots), kept OUTSIDE the hideable
   ceiling group so top-down views never go dark.
   ─────────────────────────────────────────────────────────────────── */

// Shared recess maths so geometry, fixtures and lights always agree.
function trayInner(s) {
  const inset = Math.min(0.62, s.w * 0.13, s.d * 0.13);
  return { inset, iw: s.w - inset * 2, id: s.d - inset * 2 };
}

// Warm cove wash for the recessed field: bright at the perimeter, decaying
// inward. Drawn additively per edge so corners read naturally hotter.
function makeCoveWashTexture(size = 512, reach = 0.3) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'lighter';
  const warm = (a) => `rgba(255,206,148,${a})`;
  const r = size * reach;
  const edges = [[0, 0, 0, r], [0, size, 0, size - r], [0, 0, r, 0], [size, 0, size - r, 0]];
  for (const [x0, y0, x1, y1] of edges) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, warm(0.85));
    g.addColorStop(0.42, warm(0.26));
    g.addColorStop(1, warm(0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Vertical wash for the risers: brightest just above the LED shelf, fading up.
function makeRiserWashTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 64; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 64, 256);
  const g = ctx.createLinearGradient(0, 256, 0, 0);
  g.addColorStop(0, 'rgba(255,210,152,0.9)');
  g.addColorStop(0.55, 'rgba(255,210,152,0.18)');
  g.addColorStop(1, 'rgba(255,210,152,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Baked perimeter occlusion: a soft dark frame where the soffit meets the
// walls. Keeps the ceiling from reading as a flat overexposed sheet.
function makeAOFrameTexture(size = 512, reach = 0.11, strength = 0.4) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  const dark = (a) => `rgba(18,12,7,${a})`;
  const r = size * reach;
  const edges = [[0, 0, 0, r], [0, size, 0, size - r], [0, 0, r, 0], [size, 0, size - r, 0]];
  for (const [x0, y0, x1, y1] of edges) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, dark(strength));
    g.addColorStop(0.6, dark(strength * 0.28));
    g.addColorStop(1, dark(0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A recessed downlight read as layered detail: brushed trim ring + a single
// disc whose radial map fakes the dark bore with the warm lamp deep inside.
// Recessed, contained, never a glowing ball.
let _downlightTex = null;
function downlightFaceTexture() {
  if (_downlightTex || typeof document === 'undefined') return _downlightTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0.0, '#ffeccb');
  g.addColorStop(0.3, '#ffdfae');
  g.addColorStop(0.42, '#3a2c1c');
  g.addColorStop(0.62, '#17110b');
  g.addColorStop(1.0, '#0c0906');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  _downlightTex = new THREE.CanvasTexture(c);
  _downlightTex.colorSpace = THREE.SRGBColorSpace;
  return _downlightTex;
}

function DownlightFixture({ x, z, H }) {
  const tex = useMemo(() => downlightFaceTexture(), []);
  const faceMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#ffffff', map: tex,
    emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 2.1,
    roughness: 0.6, metalness: 0,
  }), [tex]);
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, H - 0.0012, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.05, 0.067, 28]} />
        <meshStandardMaterial color="#ded7c9" roughness={0.5} metalness={0.3} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, H - 0.002, 0]} rotation={[Math.PI / 2, 0, 0]} material={faceMat}>
        <circleGeometry args={[0.05, 28]} />
      </mesh>
    </group>
  );
}

// The light a recessed can actually throws: a soft warm pool with physical
// falloff, aimed straight down. Only the shadow-budgeted few cast shadows.
function DownSpot({ x, z, H, castShadow = false, mapSize = 512, intensity = 5.2 }) {
  const ref = useRef();
  const target = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => { if (ref.current) { ref.current.target = target; } }, [target]);
  return (
    <group position={[x, 0, z]}>
      <primitive object={target} position={[0, 0, 0]} />
      <spotLight
        ref={ref}
        position={[0, H - 0.05, 0]}
        angle={0.56}
        penumbra={0.95}
        decay={1.9}
        distance={H * 2.6}
        intensity={intensity}
        color="#ffe6c2"
        castShadow={castShadow}
        shadow-mapSize-width={Math.max(256, mapSize)}
        shadow-mapSize-height={Math.max(256, mapSize)}
        shadow-bias={-0.0003}
        shadow-normalBias={0.02}
        shadow-camera-near={0.2}
        shadow-camera-far={H * 1.5}
      />
    </group>
  );
}

// Downlight layout: cans live in the soffit band (front + back runs) the way
// a real tray ceiling is wired — perimeter pools + wall grazing, while the
// cove and windows carry the field. Capped so the light count stays cheap.
function computeDownlights(slabs, H) {
  const pts = [];
  for (const s of slabs) {
    const { inset, iw, id } = trayInner(s);
    if (iw < 0.9 || id < 0.9) { pts.push([s.x, s.z]); continue; }
    const per = Math.max(2, Math.min(3, Math.round(s.w / 2.2)));
    for (const zEdge of [s.z - s.d / 2 + inset / 2, s.z + s.d / 2 - inset / 2]) {
      for (let i = 0; i < per; i += 1) {
        pts.push([s.x - s.w / 2 + (s.w * (i + 0.5)) / per, zEdge]);
      }
    }
  }
  return pts.slice(0, 8);
}

// Geometry + baked light behaviour only. No real lights in here, so the
// whole group can be hidden for top-down views without dimming the room.
function TrayCeiling({ slabs, H, ceilMat }) {
  const tray = 0.22;
  const washTex = useMemo(() => makeCoveWashTexture(), []);
  const riserTex = useMemo(() => makeRiserWashTexture(), []);
  const aoTex = useMemo(() => makeAOFrameTexture(), []);
  const panelMat = useMemo(() => {
    const m = ceilMat.clone();
    m.emissive = new THREE.Color('#ffffff');
    m.emissiveMap = washTex;
    m.emissiveIntensity = 0.62;
    m.needsUpdate = true;
    return m;
  }, [ceilMat, washTex]);
  const riserMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#f2ecdf', roughness: 0.95, metalness: 0,
    emissive: new THREE.Color('#ffffff'), emissiveMap: riserTex, emissiveIntensity: 0.55,
  }), [riserTex]);
  const lipMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#eee8da', roughness: 0.88, emissive: '#cfc5b4', emissiveIntensity: 0.1 }), []);
  /* The soffit ring's underside faces the floor — the sun and cove can never
     reach it directly, so on raw plaster it crushes to black. Real painted
     soffits pick up room bounce; a whisper of warm-grey emissive stands in
     for that bounce (far below bloom threshold — lift, not glow). */
  const soffitMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#efe9dc', roughness: 0.94, metalness: 0, emissive: '#cfc5b4', emissiveIntensity: 0.12 }), []);
  const ledMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#fff6e4', emissive: '#ffc98e', emissiveIntensity: 3.6, roughness: 0.5,
  }), []);
  const aoMat = useMemo(() => new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false }), [aoTex]);

  return (
    <group>
      {slabs.map((s, i) => {
        const { inset, iw, id } = trayInner(s);
        if (iw < 0.9 || id < 0.9) {
          // small slab: flat plaster lid + baked perimeter occlusion
          return (
            <group key={`c${i}`}>
              <mesh rotation={[Math.PI / 2, 0, 0]} position={[s.x, H, s.z]} receiveShadow>
                <planeGeometry args={[s.w, s.d]} />
                <primitive object={ceilMat} attach="material" />
              </mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]} position={[s.x, H - 0.004, s.z]} material={aoMat} renderOrder={2}>
                <planeGeometry args={[s.w, s.d]} />
              </mesh>
            </group>
          );
        }
        const lipIn = 0.07;            // pelmet ledge projecting into the recess
        const lipY = H + 0.05;
        const riserH = tray - 0.045;
        return (
          <group key={`tray${i}`}>
            {/* solid perimeter soffit band — the ceiling has actual depth */}
            {[
              [s.x, s.z - s.d / 2 + inset / 2, s.w, inset],
              [s.x, s.z + s.d / 2 - inset / 2, s.w, inset],
              [s.x - s.w / 2 + inset / 2, s.z, inset, id],
              [s.x + s.w / 2 - inset / 2, s.z, inset, id],
            ].map(([cx, cz, bw, bd], k) => (
              <mesh key={`sof${k}`} position={[cx, H + tray / 2, cz]} receiveShadow material={soffitMat}>
                <boxGeometry args={[bw, tray, bd]} />
              </mesh>
            ))}

            {/* recessed plaster field, carrying the baked cove wash */}
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[s.x, H + tray - 0.002, s.z]} receiveShadow>
              <planeGeometry args={[iw, id]} />
              <primitive object={panelMat} attach="material" />
            </mesh>

            {/* risers — wash rising from the LED shelf, fading upward */}
            {[
              [0, -id / 2 + 0.004, iw, 0],
              [0, id / 2 - 0.004, iw, Math.PI],
              [-iw / 2 + 0.004, 0, id, Math.PI / 2],
              [iw / 2 - 0.004, 0, id, -Math.PI / 2],
            ].map(([dx, dz, len, ry], k) => (
              <mesh key={`r${k}`} position={[s.x + dx, H + 0.04 + riserH / 2, s.z + dz]} rotation={[0, ry, 0]} material={riserMat}>
                <planeGeometry args={[len, riserH]} />
              </mesh>
            ))}

            {/* pelmet lip concealing the LED */}
            {[
              [0, -id / 2 + lipIn / 2, iw, lipIn],
              [0, id / 2 - lipIn / 2, iw, lipIn],
              [-iw / 2 + lipIn / 2, 0, lipIn, id],
              [iw / 2 - lipIn / 2, 0, lipIn, id],
            ].map(([dx, dz, bw, bd], k) => (
              <mesh key={`lip${k}`} position={[s.x + dx, lipY, s.z + dz]} material={lipMat}>
                <boxGeometry args={[bw, 0.02, bd]} />
              </mesh>
            ))}

            {/* the LED line — tucked behind the lip, a hot hairline only at
                glancing angles, exactly like a built cove */}
            {[
              [0, -id / 2 + 0.016, iw - lipIn * 2, 0.012],
              [0, id / 2 - 0.016, iw - lipIn * 2, 0.012],
              [-iw / 2 + 0.016, 0, 0.012, id - lipIn * 2],
              [iw / 2 - 0.016, 0, 0.012, id - lipIn * 2],
            ].map(([dx, dz, bw, bd], k) => (
              <mesh key={`led${k}`} position={[s.x + dx, lipY + 0.018, s.z + dz]} material={ledMat}>
                <boxGeometry args={[bw, 0.007, bd]} />
              </mesh>
            ))}

            {/* baked contact shadow where the soffit meets the walls */}
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[s.x, H - 0.004, s.z]} material={aoMat} renderOrder={2}>
              <planeGeometry args={[s.w, s.d]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

// The real light the ceiling contributes to the room. Rendered OUTSIDE the
// hideable ceiling geometry so plan/top views stay lit.
function CeilingLights({ slabs, H, downlights, spotShadowCount, spotShadowMapSize }) {
  return (
    <group>
      {slabs.map((s, i) => {
        const { iw, id } = trayInner(s);
        if (iw < 0.9 || id < 0.9) return null;
        return (
          <rectAreaLight
            key={`cove${i}`}
            position={[s.x, H + 0.05, s.z]}
            rotation={[-Math.PI / 2, 0, 0]}
            width={iw * 0.92}
            height={id * 0.92}
            intensity={0.55}
            color="#ffe3bd"
          />
        );
      })}
      {downlights.map(([x, z], i) => (
        <DownSpot
          key={`dl${i}`}
          x={x} z={z} H={H}
          castShadow={i < spotShadowCount}
          mapSize={spotShadowMapSize}
        />
      ))}
    </group>
  );
}

// A fluted-oak feature wall: vertical half-round battens over a backing panel,
// the focal point of a showroom. Placed in world space against a named wall so
// orientation is always correct, inset from the corners, and stopping clear of
// the skirting and crown.
function FlutedWall({ role, W, D, H }) {
  const oak = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#7c5230', roughness: 0.5, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 0.9 }), []);
  const oakDark = useMemo(() => new THREE.MeshStandardMaterial({ color: '#5e3d22', roughness: 0.7, metalness: 0 }), []);
  const pbrWood = usePBRMaterial('wood', { repeat: [2, 4], type: 'physical', envMapIntensity: 1.0, clearcoat: 0.3, clearcoatRoughness: 0.3 });
  const place = {
    back: { pos: [0, 0, -D / 2 + 0.045], rot: 0, span: W },
    left: { pos: [-W / 2 + 0.045, 0, 0], rot: Math.PI / 2, span: D },
    right: { pos: [W / 2 - 0.045, 0, 0], rot: -Math.PI / 2, span: D },
  }[role];
  if (!place) return null;
  const oakMat = pbrWood || oak;
  const panelW = Math.min(place.span - 0.4, place.span * 0.74);
  const y0 = 0.18, y1 = H - 0.22;
  const panelH = y1 - y0, cy = (y0 + y1) / 2;
  const count = Math.max(8, Math.floor(panelW / 0.085));
  const gap = panelW / count;
  return (
    <group position={place.pos} rotation={[0, place.rot, 0]}>
      {/* backing board */}
      <mesh position={[0, cy, -0.01]} material={oakDark} castShadow receiveShadow>
        <boxGeometry args={[panelW + 0.06, panelH + 0.06, 0.03]} />
      </mesh>
      {/* slim oak frame */}
      {[[0, panelH / 2 + 0.03, panelW + 0.12, 0.05], [0, -panelH / 2 - 0.03, panelW + 0.12, 0.05]].map(([x, y, w, h], k) => (
        <mesh key={`fr${k}`} position={[x, cy + y, 0.03]} material={oakMat} castShadow>
          <boxGeometry args={[w, h, 0.07]} />
        </mesh>
      ))}
      {/* the half-round battens */}
      {Array.from({ length: count }).map((_, i) => {
        const x = -panelW / 2 + gap * (i + 0.5);
        return (
          <mesh key={i} position={[x, cy, 0.03]} rotation={[0, 0, 0]} material={oakMat} castShadow receiveShadow>
            <cylinderGeometry args={[gap * 0.42, gap * 0.42, panelH, 14, 1, false, 0, Math.PI]} />
          </mesh>
        );
      })}
    </group>
  );
}


function ScandiRoom({ room }) {
  const W = room.width, D = room.depth, H = room.height;
  const shape = room.shape || 'rectangle';
  const T = 0.18;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  const wallHex = WALL_COLORS[room.wallColor] || WALL_COLORS.ivory;
  const ceilHex = CEIL_COLORS[room.ceilingColor] || CEIL_COLORS.white;
  const floorDef = FLOOR_MATS[room.floorMaterial] || FLOOR_MATS['light-oak'];

  const floorMap = useMemo(() => {
    const r = [Math.max(2, W * 0.5), Math.max(2, D * 0.6)];
    if (floorDef.kind === 'porcelain') return makeTileTexture([Math.max(2, W * 0.33), Math.max(2, D * 0.4)], floorDef.color);
    if (floorDef.kind === 'stone') return makePlasterTexture('#bdb6aa', [3.2, 3.2]);
    if (floorDef.kind === 'marble') return makeMarbleTexture([1.6, 1.6], floorDef.color === '#e9e6df' ? '#f0ece4' : floorDef.color);
    if (floorDef.kind === 'chevron') return makeChevronTexture(W, D, floorDef.color);
    return makeOakTexture(r, floorDef.color); // wood: rich colour baked into the texture
  }, [floorDef.kind, floorDef.color, W, D]);
  const isWood = floorDef.kind === 'oak' || floorDef.kind === 'walnut' || floorDef.kind === 'chevron';
  const floorNormal = useMemo(
    () => ((floorDef.kind === 'oak' || floorDef.kind === 'walnut') ? makeOakNormal([Math.max(2, W * 0.5), Math.max(2, D * 0.6)]) : null),
    [floorDef.kind, W, D],
  );
  const floorRough = useMemo(
    () => (isWood ? makeOakRoughness([Math.max(2, W * 0.5), Math.max(2, D * 0.6)]) : null),
    [isWood, W, D],
  );
  const floorMatProc = useMemo(() => new THREE.MeshPhysicalMaterial({
    // wood colour lives in the texture → use white so it shows true; stone keeps its tint
    color: new THREE.Color(isWood ? '#ffffff' : floorDef.color),
    map: floorMap,
    normalMap: floorNormal || undefined,
    normalScale: floorNormal ? new THREE.Vector2(0.7, 0.7) : undefined,
    bumpMap: floorNormal ? null : floorMap,
    bumpScale: 0.01,
    roughnessMap: floorRough || undefined,
    roughness: floorDef.kind === 'stone' ? 0.82 : isWood ? 0.5 : 0.45,
    metalness: 0,
    clearcoat: isWood ? 0.55 : 0.18,   // satin lacquer over a finished floor
    clearcoatRoughness: isWood ? 0.22 : 0.4,
    envMapIntensity: isWood ? 1.2 : 1.0,
  }), [floorMap, floorNormal, floorRough, floorDef, isWood]);

  // Walls/ceiling are matte emulsion: hold a low envMap response so they never
  // pick up a shiny "vinyl" sheen and the floor stays the reflective hero.
  const wallMap = useMemo(() => makePlasterTexture(wallHex, [1.4, 1.0]), [wallHex]);
  const wallMatProc = useMemo(() => new THREE.MeshStandardMaterial({ color: new THREE.Color(wallHex), map: wallMap, bumpMap: wallMap, bumpScale: 0.01, roughness: 0.97, metalness: 0, envMapIntensity: 0.5, side: THREE.DoubleSide }), [wallHex, wallMap]);
  const ceilMap = useMemo(() => makePlasterTexture(ceilHex, [2, 2]), [ceilHex]);
  const ceilMatProc = useMemo(() => new THREE.MeshStandardMaterial({ color: new THREE.Color(ceilHex), map: ceilMap, bumpMap: ceilMap, bumpScale: 0.006, roughness: 0.98, metalness: 0, envMapIntensity: 0.4, side: THREE.DoubleSide }), [ceilHex, ceilMap]);
  const baseMat = useMemo(() => new THREE.MeshStandardMaterial({ color: new THREE.Color('#f3ece0'), roughness: 0.72, metalness: 0 }), []);

  // ── Scanned-PBR overrides ──────────────────────────────────────────
  // Auto-used when a set is declared in src/three/pbr.js; otherwise these
  // resolve to null and the procedural materials above are used unchanged.
  const pbrFloor = usePBRMaterial('floors', {
    repeat: [Math.max(2, W * 0.5), Math.max(2, D * 0.6)], type: 'physical',
    envMapIntensity: 1.15, clearcoat: isWood ? 0.4 : 0.12, clearcoatRoughness: 0.3,
  });
  const pbrWall = usePBRMaterial('walls', { repeat: [Math.max(2, W * 0.55), Math.max(2, H * 0.5)], roughness: 0.95, envMapIntensity: 0.6, side: THREE.DoubleSide });
  const pbrCeil = usePBRMaterial('walls', { repeat: [Math.max(2, W * 0.5), Math.max(2, D * 0.5)], roughness: 0.98, envMapIntensity: 0.4, side: THREE.DoubleSide });
  const marbleMaps = usePBRMaps('marble', { repeat: [1.6, 1.6] });

  const floorMat = (floorDef.kind !== 'marble' && floorDef.kind !== 'porcelain') ? (pbrFloor || floorMatProc) : floorMatProc;
  const wallMat = pbrWall || wallMatProc;
  const ceilMat = pbrCeil || ceilMatProc;

  const plan = useMemo(() => buildPlan(shape, W, D), [shape, W, D]);
  const edges = useMemo(() => plan.walls.map((e) => {
    const A = plan.verts[e.a], B = plan.verts[e.b];
    const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
    const dx = B[0] - A[0], dz = B[1] - A[1];
    const len = Math.hypot(dx, dz) || 0.001;
    const ux = dx / len, uz = dz / len;
    let nx = uz, nz = -ux;
    if ((mx - plan.centroid[0]) * nx + (mz - plan.centroid[1]) * nz < 0) { nx = -nx; nz = -nz; }
    return { ...e, mx, mz, len, ux, uz, nx, nz, rotW: Math.atan2(-uz, ux), phi: Math.atan2(-nx, -nz) };
  }), [plan]);

  // Resolve openings: custom rooms use room.openings; templates synthesise from windows/doors.
  const baseOps = Array.isArray(room.openings)
    ? room.openings
    : [
        ...(room.windows || [{ wall: 'back' }, { wall: 'left' }]).map((w) => ({ kind: 'window', wall: w.wall, pos: 0.5, width: 2.0, height: 1.5, sill: 0.9, frameColor: 'white', frameMaterial: 'matte' })),
        ...(room.doors || []).map((d) => ({ kind: 'door', wall: d.wall, pos: 0.3, width: 0.95, height: 2.05, style: 'single', color: 'oak' })),
      ];
  const resolved = baseOps.map((o, i) => o.kind === 'door'
    ? { id: o.id || `d${i}`, kind: 'door', wall: o.wall, pos: clamp01(o.pos ?? 0.5), width: o.width || 0.95, top: Math.min(o.height || 2.05, H * 0.92), style: o.style || 'single', frameHex: DOOR_COLORS[o.color] || DOOR_COLORS.oak, doorHex: DOOR_COLORS[o.color] || DOOR_COLORS.oak, metal: false }
    : { id: o.id || `w${i}`, kind: 'window', wall: o.wall, pos: clamp01(o.pos ?? 0.5), width: o.width || 1.8, sill: Math.max(0, Math.min(o.sill ?? 0.9, H - 0.4)), top: Math.min((o.sill ?? 0.9) + (o.height || 1.3), H * 0.95), frameHex: FRAME_COLORS[o.frameColor] || FRAME_COLORS.white, metal: o.frameMaterial === 'aluminium' });

  // Pick a feature wall: a built wall with no window/door (so the fluting can
  // never collide with glazing). Default on; user can switch it off.
  const builtRoles = new Set(edges.filter((e) => e.wall).map((e) => e.role));
  const occupiedRoles = new Set(resolved.map((o) => o.wall));
  const featureRole = room.featureWall === false
    ? null
    : (['back', 'left', 'right'].find((r) => builtRoles.has(r) && !occupiedRoles.has(r)) || null);

  const hideRefs = useRef([]);
  const ceilingRef = useRef();
  const { camera } = useThree();
  const q = useQuality();
  const downlights = useMemo(() => (plan.ceiling ? computeDownlights(plan.slabs, H) : []), [plan, H]);
  useFrame(() => {
    const arr = hideRefs.current;
    for (let i = 0; i < arr.length; i++) {
      const w = arr[i];
      if (!w || !w.group) continue;
      const dot = (camera.position.x - w.mx) * w.nx + (camera.position.z - w.mz) * w.nz;
      w.group.visible = dot < 0.2;
    }
    // Dollhouse behaviour: the ceiling culls itself once the camera rises
    // above it, so overhead orbiting and the top view look into the room.
    if (ceilingRef.current) ceilingRef.current.visible = camera.position.y < H - 0.1;
  });

  return (
    <group>
      {plan.slabs.map((s, i) => (
        <mesh key={`f${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[s.x, 0, s.z]} receiveShadow>
          <planeGeometry args={[s.w, s.d]} />
          {(floorDef.kind === 'marble' || floorDef.kind === 'porcelain') ? (
            // Polished stone / porcelain → genuine real-time planar reflections.
            // A blurred, low-strength reflection reads as a wet-look polish, not
            // a literal mirror — which is what gives away a cheap configurator.
            <MeshReflectorMaterial
              resolution={q.reflectorRes}
              mixBlur={1.4}
              mixStrength={floorDef.kind === 'porcelain' ? 0.55 : 0.85}
              blur={[300, 110]}
              mirror={0}
              minDepthThreshold={0.3}
              maxDepthThreshold={1.4}
              depthScale={1.0}
              color={floorDef.kind === 'marble' ? '#ffffff' : floorDef.color}
              map={(floorDef.kind === 'marble' && marbleMaps && marbleMaps.albedo) ? marbleMaps.albedo : floorMap}
              normalMap={(floorDef.kind === 'marble' && marbleMaps) ? (marbleMaps.normal || undefined) : undefined}
              roughnessMap={(floorDef.kind === 'marble' && marbleMaps) ? (marbleMaps.roughness || undefined) : undefined}
              roughness={floorDef.kind === 'porcelain' ? 0.2 : 0.16}
              metalness={0}
              envMapIntensity={1.1}
            />
          ) : (
            <primitive object={floorMat} attach="material" />
          )}
        </mesh>
      ))}
      {/* Ceiling geometry (tray, fixtures) lives in a hideable group; the
          light it throws lives in CeilingLights below and never hides. */}
      {plan.ceiling && (
        <group ref={ceilingRef}>
          <TrayCeiling slabs={plan.slabs} H={H} ceilMat={ceilMat} />
          {downlights.map(([x, z], i) => (
            <DownlightFixture key={`fix${i}`} x={x} z={z} H={H} />
          ))}
        </group>
      )}
      {plan.ceiling && (
        <CeilingLights
          slabs={plan.slabs}
          H={H}
          downlights={downlights}
          spotShadowCount={q.spotShadowCount}
          spotShadowMapSize={q.spotShadowMapSize}
        />
      )}
      {featureRole && <FlutedWall role={featureRole} W={W} D={D} H={H} />}

      {/* Single soft bounce card: daylight returning off the floor onto the
          walls and ceiling — the cheap stand-in for one diffuse GI bounce
          that keeps the ceiling lit by the ROOM rather than by emissives. */}
      <rectAreaLight
        position={[0, 0.04, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        width={W * 0.7}
        height={D * 0.7}
        intensity={0.52}
        color="#ffe9d0"
      />

      {edges.map((e, i) => {
        if (!e.wall) return null;
        const wallOps = resolved.filter((o) => o.wall === e.role);
        return (
          <Wall
            key={`w${i}`}
            e={e} H={H} T={T} wallMat={wallMat} baseMat={baseMat}
            openings={wallOps}
            registerHide={(g) => { hideRefs.current[i] = g ? { group: g, mx: e.mx, mz: e.mz, nx: e.nx, nz: e.nz } : hideRefs.current[i]; }}
          />
        );
      })}

      {/* window daylight — outside hide groups so it never disappears */}
      {edges.map((e) => {
        if (!e.wall) return null;
        return resolved.filter((o) => o.wall === e.role && o.kind === 'window').map((o) => {
          const half = Math.min(o.width, e.len * 0.92) / 2;
          const cxL = Math.max(-e.len / 2 + half, Math.min(e.len / 2 - half, (o.pos - 0.5) * e.len));
          const wx = e.mx + e.ux * cxL, wz = e.mz + e.uz * cxL;
          const cy = (o.sill + o.top) / 2, gh = Math.max(0.3, o.top - o.sill);
          return (
            <group key={`L${o.id}`}>
              {/* the window IS the light: a cool sky panel facing into the
                  room with physical falloff. The flattening omni point that
                  used to ride along is gone — the sun (directional) and the
                  floor-bounce card carry warmth and depth instead. */}
              <rectAreaLight position={[wx - e.nx * 0.16, cy, wz - e.nz * 0.16]} rotation={[0, e.phi, 0]} width={half * 2 * 1.12} height={gh * 1.12} color="#eaf1fc" intensity={3.1} />
            </group>
          );
        });
      })}
    </group>
  );
}
export default function PlannerScene({
  room, items, products, selectedItemId, onSelectItem, showGrid = false,
}) {
  const [resetSignal, setResetSignal] = useState(0);
  const [viewMode, setViewMode] = useState('orbit'); // orbit | walk | plan
  const [qualityId, setQualityId] = useState('high');
  const [dragMode, setDragMode] = useState('orbit'); // orbit | pan — what left-drag does
  const [grid, setGrid] = useState(showGrid);
  const [zoomPct, setZoomPct] = useState(100);       // live zoom %, fed by the rig
  const [zoomCmd, setZoomCmd] = useState({ pct: 100, n: 0 }); // commanded zoom
  const q = QUALITY_PRESETS[qualityId] || QUALITY_PRESETS.high;
  const fitDist = useMemo(() => (room ? computeWideView(room).fitDist : 6), [room]);
  if (!room) return null;
  const focusItem = items && items.find((it) => it.uid === selectedItemId);
  const focusPos = focusItem ? focusItem.position : null;
  const focusProduct = focusItem ? products.find((p) => p.id === focusItem.productId) : null;
  const focusSize = focusProduct
    ? Math.max(focusProduct.dimensions.width, focusProduct.dimensions.depth, focusProduct.dimensions.height)
    : 1.2;

  const ZOOM_STEPS = [50, 75, 100, 125, 150, 200, 300];
  const commandZoom = (pct) => {
    const c = Math.max(50, Math.min(300, Math.round(pct)));
    setZoomCmd((z) => ({ pct: c, n: z.n + 1 }));
  };
  const stepZoom = (dir) => {
    if (dir > 0) commandZoom(ZOOM_STEPS.find((s) => s > zoomPct + 1) ?? 300);
    else commandZoom([...ZOOM_STEPS].reverse().find((s) => s < zoomPct - 1) ?? 50);
  };

  function onFloorClick() { onSelectItem(null); }
  const isRtl = typeof document !== 'undefined' && document.documentElement.dir === 'rtl';

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
    <QualityContext.Provider value={q}>
    <Canvas
      shadows="soft"
      dpr={q.dpr}
      camera={{ fov: 46, near: 0.03, far: 400 }}
      gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.0;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.shadowMap.enabled = true;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
        // Required so the window rectAreaLights (daylight fill) illuminate the room.
        RectAreaLightUniformsLib.init();
        // Clean luxury backdrop that matches the page palette — a barely-there
        // cream vertical sweep (soft off-white) so the room reads as a studio
        // render that blends into the UI, never a "scene in a void".
        const c = document.createElement('canvas'); c.width = 16; c.height = 256;
        const x = c.getContext('2d');
        const g = x.createLinearGradient(0, 0, 0, 256);
        g.addColorStop(0.00, '#f6f2ec');   // top — light cream
        g.addColorStop(0.55, '#f1ece3');   // mid — site paper tone
        g.addColorStop(1.00, '#e8e1d4');   // floor line — soft bone
        x.fillStyle = g; x.fillRect(0, 0, 16, 256);
        const bg = new THREE.CanvasTexture(c); bg.colorSpace = THREE.SRGBColorSpace;
        scene.background = bg;
        // scene.environment (IBL) is provided by the <Environment> below.
      }}
      onPointerMissed={onFloorClick}
    >
      {/* Image-based lighting. When an HDRI is declared in pbr.js it drives
          real reflections + GI-style fill; otherwise a neutral studio rig of
          soft light panels gives clean specular on wood/metal/glass. Kept
          deliberately gentle — it is the reflection/ambience layer, not the
          illumination: key (sun) → fill (windows) → bounce hierarchy below. */}
      {HDRI_PATH ? (
        <Environment files={HDRI_PATH} resolution={1024} background={false} />
      ) : (
        <Environment resolution={512} frames={1}>
          <Lightformer intensity={1.5} color="#fff6e9" position={[0, room.height * 1.6, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[room.width * 2.2, room.depth * 2.2, 1]} />
          <Lightformer intensity={2.2} color="#eef2fa" position={[-room.width * 0.7, room.height * 0.7, -room.depth * 0.6]} rotation={[0, Math.PI * 0.28, 0]} scale={[3.2, 3.2, 1]} />
          <Lightformer intensity={0.9} color="#ffedd6" position={[room.width * 0.6, room.height * 0.55, room.depth * 0.9]} rotation={[0, Math.PI, 0]} scale={[4, 3, 1]} />
          <Lightformer intensity={0.6} color="#f4f1ea" position={[room.width * 0.9, room.height * 0.5, -room.depth * 0.2]} rotation={[0, -Math.PI / 2, 0]} scale={[3, 3, 1]} />
        </Environment>
      )}

      {/* Low neutral fill — kept down so corners stay dark, contrast survives
          and the sun + windows clearly read as the light SOURCES. */}
      <ambientLight intensity={0.17} color="#f0ebe2" />
      <hemisphereLight args={['#e8f0f7', '#cfc4b2', 0.3]} />
      {/* KEY: the sun, outside the back wall and high, raking through the
          window — strongest light in the scene by design, with crisp-but-soft
          PCF shadows. Everything else is subordinate to it. */}
      <directionalLight
        key={`sun-${q.id}`}
        position={[room.width * 0.16, room.height * 2.4, -room.depth * 1.5]}
        intensity={2.6}
        color="#fff2dd"
        castShadow
        shadow-mapSize-width={Math.max(1024, q.shadowMapSize)}
        shadow-mapSize-height={Math.max(1024, q.shadowMapSize)}
        shadow-radius={5}
        shadow-camera-left={-Math.max(room.width, room.depth)}
        shadow-camera-right={Math.max(room.width, room.depth)}
        shadow-camera-top={Math.max(room.width, room.depth)}
        shadow-camera-bottom={-Math.max(room.width, room.depth)}
        shadow-camera-near={0.5}
        shadow-camera-far={room.depth * 5 + 10}
        shadow-bias={-0.00035}
        shadow-normalBias={0.025}
      />

      <Suspense fallback={null}>
        <ScandiRoom room={room} />
      </Suspense>

      {grid && (
        <Grid
          args={[room.width, room.depth]}
          position={[0, 0.005, 0]}
          cellSize={0.5}
          cellThickness={0.5}
          cellColor="#8b7e6e"
          sectionSize={1}
          sectionThickness={0.9}
          sectionColor="#a6202d"
          fadeDistance={Math.max(room.width, room.depth) * 1.5}
          fadeStrength={1}
          infiniteGrid={false}
        />
      )}

      <Suspense fallback={null}>
        {items.map((item) => {
          const product = products.find((p) => p.id === item.productId);
          if (!product) return null;
          return (
            <PlacedItem
              key={item.uid}
              item={item}
              product={product}
              isSelected={item.uid === selectedItemId}
              onClick={onSelectItem}
            />
          );
        })}
      </Suspense>

      {/* Continuous contact shadow — re-renders so pieces the user adds,
          moves or rotates stay grounded. ONE pass (the old second pass cost
          a full extra scene render every frame); the per-item ContactPatch
          already supplies the tight dark core under each piece. */}
      <ContactShadows
        position={[0, 0.001, 0]}
        opacity={0.46}
        scale={Math.max(room.width, room.depth) * 1.4}
        blur={2.7}
        far={4.2}
        resolution={q.contactRes}
        color="#52453a"
      />

      <CameraRig room={room} mode={viewMode} resetSignal={resetSignal} onSelectItem={onSelectItem} focusPos={focusPos} focusSize={focusSize} zoomCmd={zoomCmd} onZoom={setZoomPct} fitDist={fitDist} />
      <HeroAccent pos={viewMode !== 'plan' ? focusPos : null} size={focusSize} shadowMapSize={q.spotShadowMapSize} />
      <OrbitControls
        makeDefault
        enablePan
        enableDamping
        zoomToCursor
        dampingFactor={0.055}
        rotateSpeed={0.85}
        zoomSpeed={0.72}
        panSpeed={0.8}
        minDistance={0.5}
        maxDistance={Math.max(fitDist * 2.15, Math.max(room.width, room.depth) * 1.8)}
        mouseButtons={dragMode === 'pan'
          ? { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }
          : { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }}
        {...controlCfg(viewMode)}
      />

      {/* Photographic post-processing. AO does the contact-darkening; bloom's
          threshold sits ABOVE diffuse white so only genuinely hot emitters
          (lamps, the sky) glow — interior surfaces can never bloom out. */}
      <EffectComposer multisampling={0} enableNormalPass>
        <N8AO aoRadius={0.95} distanceFalloff={1.0} intensity={2.2} quality={q.aoQuality} halfRes={q.aoHalfRes} color="#120c06" />
        <Bloom intensity={0.16} luminanceThreshold={1.05} luminanceSmoothing={0.32} mipmapBlur />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette offset={0.3} darkness={0.36} eskil={false} />
        <SMAA />
      </EffectComposer>
    </Canvas>
    </QualityContext.Provider>

    {/* ── Floating viewport toolbar (top, centered) ─────────────────────
        Orbit · Pan · −/zoom/+ · Fit · Reset · Grid. The hero control surface. */}
    <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 rounded-2xl bg-paper/90 backdrop-blur-md border border-stone/25 px-1.5 py-1.5 shadow-[0_12px_38px_rgba(20,17,14,0.18)]">
      {/* drag-mode: Orbit vs Pan */}
      <button
        type="button" onClick={() => setDragMode('orbit')} aria-pressed={dragMode === 'orbit'}
        title={isRtl ? 'تدوير العرض' : 'Orbit — drag to rotate'}
        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[0.62rem] tracking-[0.14em] uppercase transition-colors ${dragMode === 'orbit' ? 'bg-ink text-bone' : 'text-stone-deep hover:bg-bone/70'}`}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a9 9 0 1 0 9 9" /><path d="M21 3v6h-6" /><circle cx="12" cy="12" r="2.5" /></svg>
        {isRtl ? 'تدوير' : 'Orbit'}
      </button>
      <button
        type="button" onClick={() => setDragMode('pan')} aria-pressed={dragMode === 'pan'}
        title={isRtl ? 'تحريك العرض' : 'Pan — drag to move'}
        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[0.62rem] tracking-[0.14em] uppercase transition-colors ${dragMode === 'pan' ? 'bg-ink text-bone' : 'text-stone-deep hover:bg-bone/70'}`}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M2 12h20M12 2 9 5m3-3 3 3M12 22l-3-3m3 3 3-3M2 12l3-3m-3 3 3 3M22 12l-3-3m3 3-3 3" /></svg>
        {isRtl ? 'تحريك' : 'Pan'}
      </button>

      <span className="mx-0.5 w-px self-stretch bg-stone/25" aria-hidden="true" />

      {/* zoom out / level / in */}
      <button type="button" onClick={() => stepZoom(-1)} title={isRtl ? 'تصغير' : 'Zoom out'} className="rounded-xl px-2.5 py-2 text-ink hover:bg-bone/70 transition-colors">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M5 12h14" /></svg>
      </button>
      <div className="flex items-center gap-1 px-1">
        <span className="tabular-nums text-[0.72rem] font-medium text-ink w-[3.1rem] text-center">{zoomPct}%</span>
        <select
          value={ZOOM_STEPS.reduce((a, b) => (Math.abs(b - zoomPct) < Math.abs(a - zoomPct) ? b : a), 100)}
          onChange={(e) => commandZoom(Number(e.target.value))}
          aria-label="Zoom level"
          className="rounded-lg bg-bone border border-stone/30 px-1.5 py-1 text-[0.66rem] text-stone-deep focus:outline-none focus:border-ink cursor-pointer"
        >
          {ZOOM_STEPS.map((s) => <option key={s} value={s}>{s}%</option>)}
        </select>
      </div>
      <button type="button" onClick={() => stepZoom(1)} title={isRtl ? 'تكبير' : 'Zoom in'} className="rounded-xl px-2.5 py-2 text-ink hover:bg-bone/70 transition-colors">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
      </button>

      <span className="mx-0.5 w-px self-stretch bg-stone/25" aria-hidden="true" />

      {/* fit / reset */}
      <button type="button" onClick={() => setResetSignal((n) => n + 1)} title={isRtl ? 'ملاءمة الغرفة' : 'Fit the whole room'} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[0.62rem] tracking-[0.14em] uppercase text-stone-deep hover:bg-bone/70 transition-colors">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3" /></svg>
        {isRtl ? 'ملاءمة' : 'Fit'}
      </button>
      <button type="button" onClick={() => { setDragMode('orbit'); commandZoom(100); setResetSignal((n) => n + 1); }} title={isRtl ? 'إعادة الضبط' : 'Reset view'} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[0.62rem] tracking-[0.14em] uppercase text-stone-deep hover:bg-bone/70 transition-colors">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9 9 0 0 0-6.3 2.6L3 8" /><path d="M3 4v4h4" /></svg>
        {isRtl ? 'إعادة' : 'Reset'}
      </button>

      <span className="mx-0.5 w-px self-stretch bg-stone/25" aria-hidden="true" />

      {/* grid */}
      <button type="button" onClick={() => setGrid((g) => !g)} aria-pressed={grid} title={isRtl ? 'الشبكة' : 'Toggle grid'} className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[0.62rem] tracking-[0.14em] uppercase transition-colors ${grid ? 'bg-ink text-bone' : 'text-stone-deep hover:bg-bone/70'}`}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="1" /><path d="M9 3v18M15 3v18M3 9h18M3 15h18" /></svg>
        {isRtl ? 'شبكة' : 'Grid'}
      </button>
    </div>

    {/* ── Secondary bar (bottom): camera presets + render quality ───────── */}
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex items-stretch rounded-2xl bg-paper/85 backdrop-blur-md border border-stone/25 overflow-hidden text-[0.6rem] tracking-[0.16em] uppercase shadow-[0_10px_30px_rgba(20,17,14,0.14)]">
      {[
        ['orbit', isRtl ? 'ثلاثي الأبعاد' : '3D View'],
        ['walk', isRtl ? 'تجوّل' : 'Walk'],
        ['plan', isRtl ? 'مخطط' : 'Top'],
      ].map(([id, label]) => (
        <button
          key={id} type="button" onClick={() => setViewMode(id)} aria-pressed={viewMode === id}
          className={`px-3.5 py-2 transition-colors ${viewMode === id ? 'bg-ink text-bone' : 'text-stone-deep hover:text-ink'}`}
        >
          {label}
        </button>
      ))}
      <span className="w-px bg-stone/25 self-stretch" aria-hidden="true" />
      {[
        ['high', isRtl ? 'جودة عالية' : 'Quality'],
        ['smooth', isRtl ? 'وضع سلس' : 'Smooth'],
      ].map(([id, label]) => (
        <button
          key={id} type="button" onClick={() => setQualityId(id)} aria-pressed={qualityId === id}
          className={`px-3.5 py-2 transition-colors ${qualityId === id ? 'bg-ink text-bone' : 'text-stone-deep hover:text-ink'}`}
        >
          {label}
        </button>
      ))}
    </div>
    </div>
  );
}
