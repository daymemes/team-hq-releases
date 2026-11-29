/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#07060b', base: '#09070f', panel: '#171321', raised: '#211a2d', line: '#392d49',
        accent: { DEFAULT: '#a855f7', soft: '#6d28d9', glow: '#d8b4fe' },
      },
      fontFamily: { sans: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'], display: ['Bahnschrift', 'Segoe UI Semibold', 'Inter', 'sans-serif'] },
      keyframes: { rise: { '0%': { opacity: 0, transform: 'translateY(10px)' }, '100%': { opacity: 1, transform: 'none' } } },
      animation: { rise: 'rise .35s cubic-bezier(.2,.8,.2,1) both' },
    },
  },
  plugins: [],
}
