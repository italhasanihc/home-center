import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls, useGLTF } from '@react-three/drei';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/* Offline image-based lighting. three's RoomEnvironment is the canonical
   neutral-studio IBL (soft warm panels + window cards) and renders entirely
   on-device — no runtime HDR download from a third-party CDN, no network
   stall on first paint, identical result every load. */
function StudioEnvironment({ intensity = 1 }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const rt = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = rt.texture;
    if ('environmentIntensity' in scene) scene.environmentIntensity = intensity;
    return () => {
      if (scene.environment === rt.texture) scene.environment = null;
      rt.dispose();
      pmrem.dispose();
    };
  }, [gl, scene, intensity]);
  return null;
}

const MODEL_PATH = '/models/luxury-armchair.glb';

const MATERIAL_PARAMS = {
  beige: { roughness: 0.84, sheen: 0.72, sheenRoughness: 0.84 },
  ivory: { roughness: 0.88, sheen: 0.66, sheenRoughness: 0.88 },
  walnut: { roughness: 0.64, sheen: 0.36, sheenRoughness: 0.72 },
  taupe: { roughness: 0.86, sheen: 0.7, sheenRoughness: 0.86 },
  charcoal: { roughness: 0.74, sheen: 0.48, sheenRoughness: 0.8 },
  gold: { roughness: 0.42, sheen: 0.18, sheenRoughness: 0.55 },
};

function canvasTexture(draw, repeat = [1, 1]) {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');

  draw(ctx, canvas.width, canvas.height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.anisotropy = 12;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function wovenFabric(hex) {
  return canvasTexture((ctx, w, h) => {
    const base = new THREE.Color(hex);
    ctx.fillStyle = base.getStyle();
    ctx.fillRect(0, 0, w, h);

    for (let y = 0; y < h; y += 4) {
      ctx.strokeStyle = y % 8 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.035)';
      ctx.beginPath();
      ctx.moveTo(0, y + Math.sin(y * 0.04) * 1.2);
      ctx.lineTo(w, y + Math.sin(y * 0.04) * 1.2);
      ctx.stroke();
    }

    for (let x = 0; x < w; x += 5) {
      ctx.strokeStyle = x % 10 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.025)';
      ctx.beginPath();
      ctx.moveTo(x + Math.sin(x * 0.035) * 1.1, 0);
      ctx.lineTo(x + Math.sin(x * 0.035) * 1.1, h);
      ctx.stroke();
    }

    for (let i = 0; i < 5000; i += 1) {
      const v = Math.random() > 0.54 ? 255 : 20;
      ctx.fillStyle = `rgba(${v},${v},${v},${0.01 + Math.random() * 0.032})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 0.7 + Math.random() * 1.5, 0.7 + Math.random() * 3.2);
    }
  }, [3, 3]);
}

function woodGrain(hex) {
  return canvasTexture((ctx, w, h) => {
    const base = new THREE.Color(hex);
    ctx.fillStyle = base.getStyle();
    ctx.fillRect(0, 0, w, h);

    for (let y = -20; y < h + 20; y += 18) {
      ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(255,214,162,0.14)' : 'rgba(32,16,8,0.18)';
      ctx.lineWidth = 1 + Math.random() * 2.4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.26, y - 18, w * 0.58, y + 20, w, y - 5);
      ctx.stroke();
    }
  }, [4, 2]);
}

function useShowcaseMaterials(finishHex, materialId) {
  const fabricMap = useMemo(() => wovenFabric(finishHex), [finishHex]);
  const woodMap = useMemo(() => woodGrain('#352116'), []);

  return useMemo(() => {
    const params = MATERIAL_PARAMS[materialId] || MATERIAL_PARAMS.beige;

    const fabric = new THREE.MeshPhysicalMaterial({
      name: 'configured woven upholstery',
      color: new THREE.Color(finishHex),
      map: fabricMap,
      bumpMap: fabricMap,
      bumpScale: 0.038,
      metalness: materialId === 'gold' ? 0.18 : 0.02,
      envMapIntensity: 0.9,
      clearcoat: 0.035,
      clearcoatRoughness: 0.92,
      ...params,
    });

    const wood = new THREE.MeshPhysicalMaterial({
      name: 'dark walnut frame',
      color: '#342116',
      map: woodMap,
      bumpMap: woodMap,
      bumpScale: 0.028,
      roughness: 0.5,
      metalness: 0.04,
      clearcoat: 0.28,
      clearcoatRoughness: 0.38,
      envMapIntensity: 1.05,
    });

    const metal = new THREE.MeshPhysicalMaterial({
      name: 'brushed brass detail',
      color: '#b99a62',
      roughness: 0.25,
      metalness: 0.86,
      clearcoat: 0.2,
      clearcoatRoughness: 0.3,
      envMapIntensity: 1.55,
    });

    return { fabric, wood, metal };
  }, [fabricMap, finishHex, materialId, woodMap]);
}

function LuxuryArmchairAsset({ finishHex, materialId }) {
  const group = useRef();
  const gltf = useGLTF(MODEL_PATH);
  const materials = useShowcaseMaterials(finishHex, materialId);

  const model = useMemo(() => {
    const clone = gltf.scene.clone(true);

    clone.traverse((object) => {
      if (!object.isMesh) return;

      const meshName = `${object.name} ${object.material?.name || ''}`.toLowerCase();
      object.castShadow = true;
      object.receiveShadow = true;

      if (meshName.includes('label')) {
        object.visible = false;
      } else if (meshName.includes('wood')) {
        object.material = materials.wood;
      } else if (meshName.includes('metal')) {
        object.material = materials.metal;
      } else {
        object.material = materials.fabric;
      }
    });

    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    clone.position.sub(center);
    clone.position.y += size.y / 2;

    return clone;
  }, [gltf.scene, materials]);

  useFrame(({ clock }) => {
    if (!group.current) return;
    group.current.position.y = Math.sin(clock.elapsedTime * 0.7) * 0.004;
  });

  return (
    <group ref={group} position={[0, -0.015, 0.02]} rotation={[0, -0.34, 0]} scale={1.08}>
      <primitive object={model} />
    </group>
  );
}

function LightRig() {
  const key = useRef();
  const warmWindow = useRef();

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (key.current) key.current.intensity = 1.48 + Math.sin(t * 0.55) * 0.07;
    if (warmWindow.current) warmWindow.current.intensity = 1.15 + Math.cos(t * 0.42) * 0.05;
  });

  return (
    <>
      <ambientLight intensity={0.2} color="#f6dfc2" />
      <hemisphereLight args={['#fff1dc', '#2d1c12', 0.56]} />
      <directionalLight
        ref={key}
        position={[3.6, 4.6, 3.2]}
        intensity={1.48}
        color="#ffe1ae"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-bias={-0.00035}
      />
      <spotLight position={[-2.35, 3.1, 2.2]} angle={0.45} penumbra={0.92} intensity={0.72} color="#fff1d8" castShadow />
      <rectAreaLight ref={warmWindow} position={[2.2, 1.65, -1.6]} rotation={[0, -0.72, 0]} width={1.8} height={2.35} color="#fff0d8" intensity={1.15} />
      <rectAreaLight position={[-1.8, 1.75, -1.7]} rotation={[0, 0.48, 0]} width={2.35} height={1.8} color="#ffd2a0" intensity={1.2} />
      <rectAreaLight position={[0, 3.15, 0.4]} rotation={[Math.PI / 2, 0, 0]} width={4.2} height={2.4} color="#ffe0aa" intensity={0.68} />
    </>
  );
}

function ShadowCatcher() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.022, 0.08]} receiveShadow>
      <planeGeometry args={[4.8, 3.4]} />
      <shadowMaterial opacity={0.28} color="#130c08" transparent />
    </mesh>
  );
}

export default function ChairScene({ finishHex, materialId }) {
  return (
    <Canvas
      shadows
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      dpr={[1, 2]}
      camera={{ position: [2.75, 1.34, 3], fov: 30 }}
      onCreated={({ gl, scene }) => {
        gl.setClearColor(0x000000, 0);
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.04;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.shadowMap.enabled = true;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
        scene.background = null;
      }}
    >
      <Suspense fallback={null}>
        <StudioEnvironment intensity={0.85} />
        <LightRig />
        <ShadowCatcher />
        <LuxuryArmchairAsset finishHex={finishHex} materialId={materialId} />
      </Suspense>

      <ContactShadows
        position={[0, 0.002, 0.08]}
        opacity={0.6}
        scale={4.4}
        blur={3.5}
        far={3.25}
        color="#120b07"
      />

      <OrbitControls
        makeDefault
        enablePan={false}
        enableZoom
        minDistance={2.1}
        maxDistance={5}
        minPolarAngle={Math.PI / 5.3}
        maxPolarAngle={Math.PI / 2.08}
        target={[0, 0.82, 0]}
        autoRotate
        autoRotateSpeed={0.16}
      />
    </Canvas>
  );
}

useGLTF.preload(MODEL_PATH);
