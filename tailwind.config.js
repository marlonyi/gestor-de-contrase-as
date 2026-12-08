/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/renderer/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        vault: {
          950: '#090C12',
          900: '#0E131D',
          850: '#131A27',
          800: '#182131',
          700: '#232F44',
          600: '#31415D',
        },
        brass: {
          300: '#F3D99B',
          400: '#E3BA66',
          500: '#CFA049',
          600: '#A87D2F',
        },
        ivory: {
          100: '#F4F1EA',
          200: '#E2DDD3',
          300: '#B8B2A6',
        },
        cobalt: {
          400: '#74A1FF',
          500: '#4F7FE8',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        sans: ['"IBM Plex Sans"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
