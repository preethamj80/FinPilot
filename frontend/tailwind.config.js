const twColor = (token) => `rgb(var(--tw-${token}) / <alpha-value>)`;
const colorScale = (family, shades) => Object.fromEntries(
  shades.map((shade) => [shade, twColor(`${family}-${shade}`)]),
);

const slateShades = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const accentShades = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const statusShades = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Segoe UI Variable', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      fontSize: {
        xs: ['var(--type-xs)', { lineHeight: '1.4' }],
        sm: ['var(--type-sm)', { lineHeight: '1.45' }],
        base: ['var(--type-base)', { lineHeight: '1.5' }],
        lg: ['var(--type-lg)', { lineHeight: '1.35' }],
        xl: ['var(--type-xl)', { lineHeight: '1.3' }],
        '2xl': ['var(--type-2xl)', { lineHeight: '1.2' }],
        '3xl': ['var(--type-3xl)', { lineHeight: '1.15' }],
        '4xl': ['var(--type-4xl)', { lineHeight: '1.1' }],
      },
      fontWeight: { extrabold: '750' },
      colors: {
        white: twColor('white'),
        black: twColor('black'),
        slate: colorScale('slate', slateShades),
        navy: {
          900: twColor('slate-950'),
          800: twColor('slate-50'),
          700: twColor('slate-100'),
        },
        teal: colorScale('accent', accentShades),
        purple: colorScale('accent', accentShades),
        violet: colorScale('accent', accentShades),
        fuchsia: colorScale('accent', accentShades),
        cyan: colorScale('cyan', accentShades),
        sky: colorScale('info', statusShades),
        blue: colorScale('info', statusShades),
        indigo: colorScale('info', statusShades),
        emerald: colorScale('positive', statusShades),
        green: colorScale('positive', statusShades),
        rose: colorScale('negative', statusShades),
        pink: colorScale('negative', statusShades),
        red: colorScale('negative', statusShades),
        amber: colorScale('warning', statusShades),
        yellow: colorScale('warning', statusShades),
        orange: colorScale('warning', statusShades),
        gray: colorScale('slate', slateShades),
        neutral: colorScale('slate', slateShades),
        zinc: colorScale('slate', slateShades),
        stone: colorScale('slate', slateShades),
      },
    },
  },
  plugins: [],
}
