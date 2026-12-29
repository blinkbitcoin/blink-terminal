/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class', // Enable dark mode with class strategy
  theme: {
    extend: {
      colors: {
        'blink-orange': '#FF6600',
        'blink-accent': '#FFAD0D',
        'blink-dark': '#1D1D1D',
        'blink-black': '#000000',
        // Main-app keypad design tokens (blink-mobile colors.ts; issue #44)
        'blink-primary': '#FC5805', // primary orange — light-mode C/backspace + accent
        success: '#00A700', // OK key border + text
        // Blink Classic theme colors (from Figma)
        // BC Dark
        'blink-classic-border': '#393939',
        'blink-classic-bg': '#1D1D1D',
        'blink-classic-text': '#FFFFFF',
        'blink-classic-amber': '#FFAD0D',
        // BC Light
        'blink-classic-border-light': '#E2E2E4',
        'blink-classic-hover-light': '#F2F2F4',
        // App-style tokens (Blink library theme variables). Defined only under
        // html.blink-classic-dark / html.blink-classic-light in globals.css.
        bk: {
          bg: 'var(--bk-bg)',
          text: 'var(--bk-text)',
          'text-2': 'var(--bk-text-2)',
          muted: 'var(--bk-muted)',
          accent: 'var(--bk-accent)',
          'on-accent': 'var(--bk-on-accent)',
          'on-bg': 'var(--bk-on-bg)',
          surface: 'var(--bk-surface)',
          pressed: 'var(--bk-pressed)',
          neutral: 'var(--bk-neutral)',
          success: 'var(--bk-success)',
          error: 'var(--bk-error)',
          warning: 'var(--bk-warning)',
        },
      },
      fontSize: {
        // App-style type scale (Blink library text styles): [size, line-height]
        'bk-amount': ['80px', { lineHeight: '1' }],
        'bk-h1': ['24px', { lineHeight: '32px' }],
        'bk-h2': ['20px', { lineHeight: '24px' }],
        'bk-p1': ['18px', { lineHeight: '24px' }],
        'bk-p2': ['16px', { lineHeight: '24px' }],
        'bk-p3': ['14px', { lineHeight: '18px' }],
        'bk-p4': ['12px', { lineHeight: '18px' }],
        'bk-key': ['28px', { lineHeight: '32px' }],
        'bk-button': ['20px', { lineHeight: '24px' }],
      },
      animation: {
        'payment-pulse': 'payment-pulse 0.6s ease-in-out',
        'payment-celebration': 'payment-celebration 4s ease-in-out',
      },
      keyframes: {
        'payment-pulse': {
          '0%, 100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.05)' },
        },
        'payment-celebration': {
          '0%': { opacity: '0', transform: 'scale(0.1)' },
          '15%': { opacity: '1', transform: 'scale(1.2)' },
          '85%': { opacity: '1', transform: 'scale(1)' },
          '100%': { opacity: '0', transform: 'scale(1)' },
        },
      },
    },
  },
  plugins: [],
}
