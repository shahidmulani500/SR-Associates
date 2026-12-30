/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: 'var(--text-navy, #241A12)',
          deep: 'var(--bg-paper, #F6EFE2)',
          soft: 'var(--bg-paper-warm, #EDE3D0)',
          muted: 'var(--bg-secondary, #E5D8C0)',
        },
        pitch: {
          DEFAULT: '#000000',
          secondary: '#050505',
          card: '#0A0A0A',
          elevated: '#111111',
        },
        paper: {
          DEFAULT: 'var(--bg-paper)',
          pure: 'var(--bg-paper-pure)',
          warm: 'var(--bg-paper-warm)',
        },
        contour: {
          DEFAULT: 'var(--accent-contour)',
          light: 'var(--accent-contour-light)',
          pale: 'var(--accent-contour-pale)',
        },
        peg: {
          DEFAULT: 'var(--accent-peg)',
          hover: 'var(--accent-peg-hover)',
          pale: 'var(--accent-peg-pale)',
        },
        ink: {
          DEFAULT: 'var(--text-ink)',
          muted: 'var(--text-ink-muted)',
          subtle: 'var(--text-ink-subtle)',
        },
        gridline: {
          DEFAULT: 'var(--border-gridline)',
          dark: '#242424',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', '"Noto Sans Devanagari"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', '"Noto Sans Devanagari"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        sheet: '0 1px 0 0 rgba(255,255,255,0.04), 0 14px 36px -18px rgba(0,0,0,0.9)',
        instrument: '0 24px 64px -20px rgba(0,0,0,0.95), 0 0 32px -12px rgba(22,139,255,0.22)',
        glow: '0 0 28px -6px rgba(22,139,255,0.35)',
      },
    },
  },
  plugins: [],
};
