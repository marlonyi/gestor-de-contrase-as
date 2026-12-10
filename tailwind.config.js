/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/renderer/**/*.{ts,tsx}', './src/web/**/*.{ts,tsx,html}'],
  theme: {
    extend: {
      colors: {
        // Tinta de seguridad (fondos y superficies)
        vault: {
          950: '#07080F',
          900: '#0C0E19',
          850: '#111423',
          800: '#171B2D',
          700: '#252B44',
          600: '#363F60',
        },
        // Oro: acción principal
        brass: {
          300: '#FFE3A8',
          400: '#F2C46D',
          500: '#D9A441',
          600: '#A97A22',
        },
        ivory: {
          100: '#F5F2EA',
          200: '#E3DFD4',
          300: '#B9B4A8',
        },
        // Iris: 2FA e información
        cobalt: {
          400: '#A394FF',
          500: '#7763F2',
        },
        // Menta: estado seguro
        mint: {
          300: '#A6F7DD',
          400: '#4FE0B5',
        },
        // Coral: peligro
        coral: {
          300: '#FFB3BC',
          400: '#FF7084',
        },
      },
      fontFamily: {
        display: ['"Bricolage Grotesque Variable"', 'sans-serif'],
        sans: ['"Instrument Sans Variable"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
