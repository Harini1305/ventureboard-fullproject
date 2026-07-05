/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './frontend/src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#0ea5e9', // cyan-500
        accent: '#10b981', // emerald-500
        danger: '#f43f5e', // rose-500
        background: '#020617', // slate-950
        surface: '#0f172a', // slate-800
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
};
