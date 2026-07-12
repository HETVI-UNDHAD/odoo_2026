/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: '#f1f5f9',
        panel: '#ffffff',
        border: '#e2e8f0',
        accent: '#16a34a',
        accentSoft: '#dcfce7',
        danger: '#ef4444',
        warn: '#f59e0b'
      }
    }
  },
  plugins: []
};
