/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#071426',
          900: '#0b1f3a',
          800: '#0f294a',
          700: '#173a66',
          600: '#1e4b85',
        },
        teal: {
          700: '#0f766e',
          600: '#0d9488',
          500: '#14b8a6',
          100: '#ccfbf1',
          50: '#f0fdfa',
        },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 8px 24px -4px rgba(11, 31, 58, 0.08)',
        elevated: '0 20px 45px -12px rgba(11, 31, 58, 0.16)',
      },
    },
  },
  plugins: [],
};
