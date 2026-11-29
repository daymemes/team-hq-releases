/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#080e1a', base: '#080d17', panel: '#111c2d', raised: '#17243a', line: '#25354c',
        accent: { DEFAULT: '#3b82f6', soft: '#1d3a6b', glow: '#7dd3fc' },
      },
      fontFamily: { sans: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'], display: ['Bahnschrift', 'Segoe UI Semibold', 'Inter', 'sans-serif'] },
      keyframes: { rise: { '0%': { opacity: 0, transform: 'translateY(10px)' }, '100%': { opacity: 1, transform: 'none' } } },
      animation: { rise: 'rise .35s cubic-bezier(.2,.8,.2,1) both' },
    },
  },
  plugins: [],
}
