/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#0B1F3A',
          deep: '#071426',
          soft: '#163256',
          muted: '#24456E',
        },
        paper: {
          DEFAULT: '#F7F6F1',
          pure: '#FFFFFF',
          warm: '#EFEDE4',
        },
        contour: {
          DEFAULT: '#2E6F4E',
          light: '#4B8E6C',
          pale: '#E3EFE8',
        },
        peg: {
          DEFAULT: '#E85D04',
          hover: '#C84E02',
          pale: '#FDEEE4',
        },
        ink: {
          DEFAULT: '#112236',
          muted: '#4E6278',
          subtle: '#6B7E93',
        },
        gridline: {
          DEFAULT: '#D5DEE7',
          dark: '#1D3759',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        sheet: '0 1px 0 0 rgba(11,31,58,0.06), 0 10px 30px -15px rgba(11,31,58,0.12)',
        instrument: '0 24px 60px -24px rgba(7,20,38,0.65)',
      },
    },
  },
  plugins: [],
};
