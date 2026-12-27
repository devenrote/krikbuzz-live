/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#0A0F1A',
        surface: {
          DEFAULT: '#111827',
          elevated: '#172033',
          muted: '#0E1525',
        },
        line: {
          DEFAULT: '#1F2937',
          strong: '#334155',
        },
        cricket: {
          DEFAULT: '#22C55E',
          hover: '#4ADE80',
          dark: '#16A34A',
          soft: 'rgba(34, 197, 94, 0.12)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        panel: '0 1px 2px rgba(0, 0, 0, 0.3), 0 8px 24px rgba(0, 0, 0, 0.18)',
      },
      keyframes: {
        livePulse: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.4' },
        },
        fadeSlide: {
          '0%': { opacity: '0', transform: 'translateY(-4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'live-pulse': 'livePulse 1.8s ease-in-out infinite',
        'fade-slide': 'fadeSlide 0.2s ease-out',
      },
    },
  },
  plugins: [],
};
