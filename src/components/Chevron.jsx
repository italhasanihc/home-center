/* =====================================================================
   Chevron.jsx
   ---------------------------------------------------------------------
   The Home Center chevron mark, rendered as inline SVG so it inherits
   currentColor. Used in the navbar, loader, hero, and footer.

   Props:
     size — height in px (width auto = 2x height)
     className — tailwind classes for color, opacity, transform
   ===================================================================== */

export default function Chevron({ size = 14, className = 'text-crimson' }) {
  const w = size * 2;
  return (
    <svg
      viewBox="0 0 28 14"
      width={w}
      height={size}
      className={className}
      aria-hidden="true"
    >
      <path d="M14 0 L28 14 L22 14 L14 5.5 L6 14 L0 14 Z" fill="currentColor" />
    </svg>
  );
}
