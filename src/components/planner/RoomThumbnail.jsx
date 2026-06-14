/* =====================================================================
   RoomThumbnail.jsx
   ---------------------------------------------------------------------
   A miniature 3/4-perspective rendering of an empty room, generated
   entirely with CSS gradients and transforms.

   Two axes of variation:
     • mood   → palette (8 moods → wall + floor + window-glow tints)
     • shape  → layout variant (rectangular | square | wide | long
                | l-shape | open-plan | compact)

   The combination produces 21 visually-distinct thumbnails without
   requiring image assets. To replace with photography later, swap
   the whole return for <img src={`/images/rooms/${id}.jpg`} ... />.

   Props:
     mood   — palette key
     shape  — layout variant (default 'rectangular')
   ===================================================================== */

// Mood → palette. Floor, back wall, side wall accent, window glow.
const MOOD_PALETTE = {
  neutral:  { floor: '#a89070', back: '#d8cdbc', accent: '#7a6750', glow: 'rgba(255,235,200,0.35)' },
  open:     { floor: '#8d7657', back: '#e2d8c7', accent: '#5e4a36', glow: 'rgba(255,235,200,0.55)' },
  bright:   { floor: '#b59c84', back: '#ebe2d2', accent: '#7a6750', glow: 'rgba(255,245,220,0.70)' },
  cozy:     { floor: '#6e5740', back: '#a89483', accent: '#3a2d22', glow: 'rgba(255,210,160,0.50)' },
  warm:     { floor: '#7a5f44', back: '#b59c84', accent: '#3a2d22', glow: 'rgba(255,200,140,0.55)' },
  peaceful: { floor: '#7e6c54', back: '#c1b5a3', accent: '#5e4a36', glow: 'rgba(230,210,180,0.40)' },
  oasis:    { floor: '#9a8868', back: '#cdc3b1', accent: '#6e5740', glow: 'rgba(220,235,210,0.45)' },
  sunny:    { floor: '#c0a47a', back: '#e6d8bd', accent: '#7a6750', glow: 'rgba(255,225,170,0.75)' },
};

// Shape config — drives floor angle, side-wall presence, window position,
// and any shape-specific decoration (a carved corner for L-shape, double
// windows for wide, a vertical accent for long, etc.)
const SHAPE_CONFIG = {
  rectangular: { floorH: 52, sideWallW: 18, sideWallH: 48, windowX: 22, windowY: 15, windowW: 24, windowH: 28, floorRotate: 58 },
  square:      { floorH: 56, sideWallW: 22, sideWallH: 52, windowX: 24, windowY: 16, windowW: 22, windowH: 26, floorRotate: 56 },
  wide:        { floorH: 48, sideWallW: 12, sideWallH: 44, windowX: 18, windowY: 14, windowW: 32, windowH: 26, floorRotate: 62 },
  long:        { floorH: 58, sideWallW: 24, sideWallH: 56, windowX: 30, windowY: 14, windowW: 18, windowH: 32, floorRotate: 54 },
  compact:     { floorH: 50, sideWallW: 16, sideWallH: 50, windowX: 26, windowY: 18, windowW: 20, windowH: 24, floorRotate: 60 },
  'open-plan': { floorH: 54, sideWallW: 8,  sideWallH: 36, windowX: 14, windowY: 12, windowW: 42, windowH: 30, floorRotate: 60 },
  'l-shape':   { floorH: 52, sideWallW: 20, sideWallH: 50, windowX: 22, windowY: 15, windowW: 22, windowH: 26, floorRotate: 58 },
};

export default function RoomThumbnail({ mood = 'neutral', shape = 'rectangular', image = null, roomId = null }) {
  const p = MOOD_PALETTE[mood] || MOOD_PALETTE.neutral;
  const s = SHAPE_CONFIG[shape] || SHAPE_CONFIG.rectangular;

  // If a photo is provided, show it exactly as-is — original colours,
  // contrast and lighting. No filters, overlays, tinting or grading.
  if (image) {
    return (
      <div className="absolute inset-0 overflow-hidden bg-bone-warm">
        <img
          src={typeof image === 'string' ? encodeURI(image) : image}
          alt={roomId || 'room'}
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover transform transition-transform duration-700 ease-[cubic-bezier(0.2,0.9,0.2,1)] group-hover:scale-105"
        />
      </div>
    );
  }

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Window glow — varies position slightly per shape */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse at ${shape === 'long' ? '85%' : '78%'} ${shape === 'compact' ? '32%' : '28%'}, ${p.glow} 0%, transparent 55%)`,
        }}
      />

      {/* Back wall */}
      <div
        className="absolute inset-0"
        style={{ background: `linear-gradient(180deg, ${p.back} 0%, ${p.back} 65%, transparent 100%)` }}
      />

      {/* Floor — perspective angle varies per shape */}
      <div
        className="absolute left-0 right-0 bottom-0"
        style={{
          height: `${s.floorH}%`,
          background: `linear-gradient(180deg, ${p.floor} 0%, ${p.accent} 100%)`,
          transformOrigin: 'center top',
          transform: `perspective(560px) rotateX(${s.floorRotate}deg)`,
        }}
      >
        {/* Plank lines — direction varies per shape (long room → planks going away) */}
        <div className="absolute inset-0 opacity-25" style={{
          backgroundImage: shape === 'long'
            ? `repeating-linear-gradient(0deg, transparent 0 22px, rgba(0,0,0,0.18) 22px 23px)`
            : `repeating-linear-gradient(90deg, transparent 0 28px, rgba(0,0,0,0.18) 28px 29px)`,
        }}/>
      </div>

      {/* Side wall (left). Open-plan rooms have a much smaller side wall. */}
      <div
        className="absolute left-0 top-0"
        style={{
          width: `${s.sideWallW}%`,
          height: `${s.sideWallH}%`,
          background: `linear-gradient(90deg, ${p.accent}33 0%, ${p.back} 100%)`,
          transformOrigin: 'left center',
          transform: 'perspective(560px) rotateY(28deg)',
        }}
      />

      {/* Right side wall — only for L-shape (the carved corner) and long rooms */}
      {(shape === 'l-shape' || shape === 'long') && (
        <div
          className="absolute right-0 top-0"
          style={{
            width: `${s.sideWallW * 0.7}%`,
            height: `${s.sideWallH * 0.6}%`,
            background: `linear-gradient(270deg, ${p.accent}33 0%, ${p.back} 100%)`,
            transformOrigin: 'right center',
            transform: 'perspective(560px) rotateY(-28deg)',
          }}
        />
      )}

      {/* L-shape corner carve — a darker recessed rectangle bottom-right */}
      {shape === 'l-shape' && (
        <div
          className="absolute"
          style={{
            right: 0,
            bottom: 0,
            width: '32%',
            height: '38%',
            background: `linear-gradient(135deg, ${p.accent} 0%, ${p.accent}aa 100%)`,
            borderLeft: `2px solid ${p.accent}`,
            borderTop:  `2px solid ${p.accent}`,
          }}
        />
      )}

      {/* Primary window */}
      <div
        className="absolute"
        style={{
          right: `${s.windowX}%`,
          top: `${s.windowY}%`,
          width: `${s.windowW}%`,
          height: `${s.windowH}%`,
          background: 'rgba(255,250,235,0.85)',
          boxShadow: 'inset 0 0 0 3px rgba(40,30,20,0.7), 0 0 18px rgba(255,235,200,0.55)',
        }}
      >
        <div className="absolute top-0 bottom-0 left-1/2 w-px bg-ink/55" />
        <div className="absolute left-0 right-0 top-1/2 h-px bg-ink/55" />
      </div>

      {/* Wide & open-plan rooms get a second window further left for breadth */}
      {(shape === 'wide' || shape === 'open-plan') && (
        <div
          className="absolute"
          style={{
            left: '15%',
            top: `${s.windowY + 2}%`,
            width: `${s.windowW * 0.65}%`,
            height: `${s.windowH * 0.85}%`,
            background: 'rgba(255,250,235,0.7)',
            boxShadow: 'inset 0 0 0 2px rgba(40,30,20,0.6), 0 0 14px rgba(255,235,200,0.4)',
          }}
        >
          <div className="absolute top-0 bottom-0 left-1/2 w-px bg-ink/45" />
        </div>
      )}

      {/* Outdoor / open-plan: a horizon line and a sky tint for breadth */}
      {shape === 'open-plan' && (
        <div className="absolute top-[12%] inset-x-0 h-px bg-ink/15" />
      )}

      {/* Long room: a faint perspective vanishing line on the back wall */}
      {shape === 'long' && (
        <>
          <div className="absolute left-1/2 top-[18%] w-px h-[22%] bg-ink/15 -translate-x-1/2" />
          <div className="absolute left-[35%] right-[35%] top-[16%] h-px bg-ink/15" />
        </>
      )}

      {/* Square / compact: a small wall lamp to differentiate */}
      {(shape === 'square' || shape === 'compact') && (
        <div
          className="absolute"
          style={{
            left: shape === 'compact' ? '14%' : '12%',
            top: '24%',
            width: '6%',
            height: '14%',
            background: `linear-gradient(180deg, ${p.glow} 0%, transparent 100%)`,
            filter: 'blur(2px)',
          }}
        />
      )}

      {/* Soft floor shadow under the primary window */}
      <div
        className="absolute"
        style={{
          right: '15%',
          bottom: '8%',
          width: '38%',
          height: '10%',
          background: 'radial-gradient(ellipse, rgba(255,230,180,0.35) 0%, transparent 70%)',
          filter: 'blur(8px)',
        }}
      />
    </div>
  );
}
