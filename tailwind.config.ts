import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{vue,ts}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Accent discret : vert sapin, lisible sur fond clair
        accent: {
          50: '#effaf7',
          100: '#d8f1ea',
          200: '#b3e2d5',
          300: '#82cbb8',
          400: '#4fae98',
          500: '#2f927d',
          600: '#227565',
          700: '#1e5e52',
          800: '#1b4b43',
          900: '#183f38',
        },
        ink: {
          50: '#f8f7f5',
          100: '#f0eeea',
          200: '#e3e0da',
          300: '#cdc8bf',
          400: '#a29b8f',
          500: '#7a7368',
          600: '#5e5850',
          700: '#48433d',
          800: '#2f2c28',
          900: '#1e1c19',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(30, 28, 25, 0.04), 0 4px 16px -6px rgba(30, 28, 25, 0.08)',
      },
    },
  },
  plugins: [],
} satisfies Config
