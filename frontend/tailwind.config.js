/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      colors: {
        primary:       '#16A34A',
        primaryHover:  '#15803D',
        bg:            '#F8FAFC',
        surface:       '#FFFFFF',
        border:        '#E5E7EB',
        textPrimary:   '#111827',
        textSecondary: '#6B7280',
        success:       '#22C55E',
        warning:       '#F59E0B',
        danger:        '#EF4444',
        accent:        '#16A34A',
        accentSoft:    '#DCFCE7',
        panel:         '#FFFFFF',
        warn:          '#F59E0B',
      },
      boxShadow: {
        card:      '0 1px 3px rgba(0,0,0,0.05), 0 4px 20px rgba(0,0,0,0.04)',
        cardHover: '0 8px 32px rgba(0,0,0,0.10)',
        glow:      '0 0 0 3px rgba(22,163,74,0.20)',
        header:    '0 1px 0 0 #E5E7EB, 0 4px 16px rgba(0,0,0,0.04)',
      },
      keyframes: {
        fadeUp:  { '0%': { opacity:'0', transform:'translateY(16px)' }, '100%': { opacity:'1', transform:'translateY(0)' } },
        fadeIn:  { '0%': { opacity:'0' }, '100%': { opacity:'1' } },
        pulse2:  { '0%,100%': { opacity:'1' }, '50%': { opacity:'0.4' } },
        slideIn: { '0%': { opacity:'0', transform:'translateX(-12px)' }, '100%': { opacity:'1', transform:'translateX(0)' } },
      },
      animation: {
        fadeUp:  'fadeUp 0.4s cubic-bezier(0.4,0,0.2,1) both',
        fadeIn:  'fadeIn 0.25s ease both',
        pulse2:  'pulse2 1.5s ease-in-out infinite',
        slideIn: 'slideIn 0.3s cubic-bezier(0.4,0,0.2,1) both',
      },
    },
  },
  plugins: [],
};
