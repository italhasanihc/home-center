import { createContext, useContext } from 'react';

/* =====================================================================
   QualityContext
   ---------------------------------------------------------------------
   Lets any planner component read the active render-quality preset
   without prop-drilling. Two presets:

     'high'   — full fidelity: soft shadows, 2 shadow-casting downlights,
                full-res AO, full-res reflective floors, dpr up to 2.
     'smooth' — same scene and materials, but cheaper to render: lower
                pixel ratio, half-res AO, no downlight shadows, smaller
                shadow maps, lower-res floor reflections.

   Both presets share ONE WebGL context — switching never remounts the
   canvas (no context loss, no shader recompile storm).
   ===================================================================== */

export const QUALITY_PRESETS = {
  high: {
    id: 'high',
    dpr: [1, 2],
    softShadows: true,
    shadowMapSize: 2048,
    spotShadowMapSize: 1024,
    spotShadowCount: 2,    // how many downlights cast real shadows
    aoQuality: 'medium',   // N8AO internal preset
    aoHalfRes: false,
    reflectorRes: 1024,    // MeshReflectorMaterial render-target size
    contactRes: 768,
    accentLights: true,
    smallObjectShadows: true,
    detailSegments: 1,
    dustMotes: true,
  },
  smooth: {
    id: 'smooth',
    dpr: [1, 1.4],
    softShadows: true,     // keep PCFSoft — type swap would force recompiles
    shadowMapSize: 1024,
    spotShadowMapSize: 0,
    spotShadowCount: 0,
    aoQuality: 'performance',
    aoHalfRes: true,
    reflectorRes: 512,
    contactRes: 512,
    accentLights: false,
    smallObjectShadows: false,
    detailSegments: 0.5,
    dustMotes: false,
  },
};

export const QualityContext = createContext(QUALITY_PRESETS.high);
export const useQuality = () => useContext(QualityContext);
