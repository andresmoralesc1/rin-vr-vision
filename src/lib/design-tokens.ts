export const tokens = {
  colors: {
    bg: { primary: '#0A0A0A', surface: '#141414' },
    text: { primary: '#FAFAFA', muted: '#A1A1AA' },
    accent: {
      primary: '#3B82F6',
      solid: '#2563EB',
      solidHover: '#1D4ED8',
      success: '#22C55E',
      warning: '#F59E0B',
      danger: '#EF4444',
    },
    finish: { chrome: '#E5E7EB', matteBlack: '#1F2937', silver: '#CBD5E1' },
  },
  // Manrope is loaded via next/font in app/layout.tsx and exposed as
  // the CSS variable --font-manrope. Tailwind maps `font-sans` to that
  // variable (see tailwind.config.ts), so component-level typography
  // stays a single class.
  fonts: { sans: 'Manrope (next/font)' },
  // Radius scale (strictly monotonic):
  //   sm   (0.375rem) = subtle tags, micro badges
  //   md   (0.5rem)   = buttons, inputs, nav items, chips
  //   lg   (0.75rem)  = standard cards, swatches, dropdowns
  //   xl   (1rem)     = hero CTA, showcase frames, big panels
  //   2xl  (1.5rem)   = inspector sheets, modals
  //   full            = circular icon buttons, color swatches
  radius: { sm: '0.375rem', md: '0.5rem', lg: '0.75rem', xl: '1rem' },
} as const;
export type Tokens = typeof tokens;
