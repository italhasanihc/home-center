SCANNED PBR PIPELINE — how to use
=================================
1. Download a CC0 PBR set (ambientCG / Poly Haven). You typically get:
   <name>_Color.jpg  <name>_NormalGL.jpg  <name>_Roughness.jpg  <name>_AmbientOcclusion.jpg  (and sometimes _Displacement)
2. Copy the maps into the matching folder:
     walls/ floors/ wood/ fabrics/ leather/ marble/ metals/
3. Declare the set in  src/three/pbr.js  →  PBR_MANIFEST, e.g.:
     floors: {
       repeat: [4, 4],
       maps: {
         albedo:    'WoodFloor_Color.jpg',
         normal:    'WoodFloor_NormalGL.jpg',
         roughness: 'WoodFloor_Roughness.jpg',
         ao:        'WoodFloor_AmbientOcclusion.jpg',
       },
     },
4. (Optional) Put an .hdr in /hdri and set HDRI_PATH in src/three/pbr.js.

The planner loads scanned assets automatically when declared and falls back
to its built-in procedural materials otherwise. Colour space, mipmaps and
maximum anisotropy are applied for you.
