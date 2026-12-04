/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        cream: { 50: '#fdf6ea', 100: '#faecd6', 200: '#f4dfc0' },
        peach: { 50: '#fff4e8', 100: '#ffe7cf', 200: '#ffd3a6', 300: '#ffb572', 400: '#ff9540', 500: '#ff7a1f', 600: '#d9560a' },
        night: '#1a1f22',
        sun: '#ffc928',
        bubble: '#f58fb5',
        skin: { 100: '#f8e6c4', 200: '#f0d3a0', 300: '#e6bd7a' },
        ink: { 900: '#1a1f22', 700: '#3d4448', 500: '#6a6f73', 400: '#9a9ea1' },
      },
      fontFamily: {
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
        display: ['"Fraunces"', 'Georgia', 'serif'],
      },
      boxShadow: {
        soft: '0 8px 30px -12px rgba(26, 31, 34, 0.3)',
        hard: '4px 4px 0 #1a1f22',
        'hard-lg': '6px 6px 0 #1a1f22',
        'hard-orange': '5px 5px 0 #ff7a1f',
      },
      keyframes: {
        scan: { '0%,100%': { top: '8%' }, '50%': { top: '88%' } },
        shimmer: { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
        pop: {
          '0%': { opacity: 0, transform: 'translate(var(--dx,0px), var(--dy,0px)) scale(.3)' },
          '100%': { opacity: 1, transform: 'translate(0,0) scale(1)' },
        },
        popOut: {
          '0%': { opacity: 1, transform: 'translate(0,0) scale(1)' },
          '100%': { opacity: 0, transform: 'translate(var(--dx,0px), var(--dy,0px)) scale(.3)' },
        },
        fadeIn: { from: { opacity: 0 }, to: { opacity: 1 } },
        fadeOut: { from: { opacity: 1 }, to: { opacity: 0 } },
        swap: { from: { opacity: 0.3, transform: 'scale(.95)' }, to: { opacity: 1, transform: 'none' } },
        bob: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-4px)' } },
        rise: { from: { opacity: 0, transform: 'translateY(12px)' }, to: { opacity: 1, transform: 'none' } },
      },
      animation: {
        scan: 'scan 2.4s ease-in-out infinite',
        shimmer: 'shimmer 1.6s linear infinite',
        rise: 'rise .5s ease-out both',
        pop: 'pop .55s cubic-bezier(.34,1.5,.5,1) both',
        popOut: 'popOut .2s ease-in both',
        fadeIn: 'fadeIn .25s ease-out both',
        fadeOut: 'fadeOut .2s ease-in both',
        swap: 'swap .35s cubic-bezier(.34,1.4,.5,1) both',
        bob: 'bob 2.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
