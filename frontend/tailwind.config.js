/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#08090B',
        sidebar: '#0D0F12',
        card: '#13161B',
        surface: '#191D23',
        border: '#252A32',
        primaryText: '#F5F5F5',
        secondaryText: '#9299A4',
        mutedText: '#8D96A5',
        accent: '#8AA4FF',
        success: '#55C995',
        warning: '#E6B85C',
        danger: '#EF7777',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};
