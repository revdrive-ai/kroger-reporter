/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fdf2f2',
          100: '#fce4e4',
          200: '#f9cccb',
          300: '#f4a8a5',
          400: '#ec7a74',
          500: '#d94f48',
          600: '#c7362f',
          700: '#A62B23',
          800: '#8a2620',
          900: '#732521',
          950: '#21070D',
        },
        taupe: {
          50: '#f7f6f5',
          100: '#edebe9',
          200: '#dbd7d3',
          300: '#c3bdb7',
          400: '#a8a099',
          500: '#5D5752',
          600: '#4E4C4D',
          700: '#3d3a39',
          800: '#2e2c2b',
          900: '#1F2124',
        },
      },
      fontFamily: {
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
        serif: ['"Libre Baskerville"', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
}
