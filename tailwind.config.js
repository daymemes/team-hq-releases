/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#07080a', base: '#0b0d10', panel: '#111419', raised: '#161a21', line: '#222831',
        accent: { DEFAULT: '#3b82f6', soft: '#1d3a6b', glow: '#60a5fa' },
      },
      fontFamily: { sans: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'], display: ['Bahnschrift', 'Segoe UI Semibold', 'Inter', 'sans-serif'] },
      keyframes: { rise: { '0%': { opacity: 0, transform: 'translateY(6px)' }, '100%': { opacity: 1, transform: 'none' } } },
      animation: { rise: 'rise .25s ease-out both' },
    },
  },
  plugins: [],
}
