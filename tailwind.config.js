/** @type {import('tailwindcss').Config} */
// Home Center brand palette — derived from the logo (warm taupe wordmark,
// crimson chevron, deep ink). These names match the design tokens used
// across components. Edit values here, never duplicate them inline.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // INK SCALE — warm near-black (not pure #000)
        ink:        '#14110e',
        'ink-deep': '#0c0a08',
        'ink-2':    '#1c1814',
        'ink-soft': '#2a241e',

        // LIGHT SCALE — the new ground
        paper:       '#faf7f1',
        bone:        '#f4ede3',
        'bone-warm': '#ece2d3',
        'bone-deep': '#ddd0bd',

        // BRAND — exact extraction from logo
        stone:        '#a89b8c',
        'stone-deep': '#8b7e6e',
        'stone-warm': '#b8a999',
        'stone-soft': '#c5b9ab',

        // Muted brand gold — used sparingly, never as the dominant accent
        gold:        '#b89968',
        'gold-deep': '#8f7548',

        // Walnut / charcoal — for material swatches & "dark elegant" mood
        walnut:    '#4a3a2a',
        charcoal:  '#2a241e',

        // CRIMSON — the chevron seal. Decisive, never decorative.
        crimson:        '#a6202d',
        'crimson-deep': '#7e1a24',
        'crimson-soft': '#c14150',
      },
      fontFamily: {
        display: ['Italiana', 'Noto Kufi Arabic', 'serif'],
        serif:   ['"Cormorant Garamond"', 'Noto Kufi Arabic', 'serif'],
        sans:    ['Jost', '"IBM Plex Sans Arabic"', 'system-ui', 'sans-serif'],
        arabic:  ['"Noto Kufi Arabic"', 'serif'],
      },
      letterSpacing: {
        editorial: '0.22em',
        meta:      '0.35em',
      },
      transitionTimingFunction: {
        ease:   'cubic-bezier(0.16, 1, 0.3, 1)',
        'ease-2': 'cubic-bezier(0.65, 0, 0.35, 1)',
      },
      maxWidth: {
        container: '1440px',
      },
    },
  },
  plugins: [],
};
