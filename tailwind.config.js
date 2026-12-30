/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        slate: {
          950: '#070b12',
        },
        edhipsa: {
          cyan: '#22d3ee',
          emerald: '#10b981',
          amber: '#f59e0b',
          copper: '#f97316',
          navy: '#0b1220',
        },
      },
    },
  },
  plugins: [],
};
