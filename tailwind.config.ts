import type { Config } from 'tailwindcss';

export default {
  content: ['./src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        paper: 'rgb(var(--paper) / <alpha-value>)',
        panel: 'rgb(var(--panel) / <alpha-value>)',
        ink: 'rgb(var(--ink) / <alpha-value>)',
        muted: 'rgb(var(--muted) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)',
        accent: 'rgb(var(--accent) / <alpha-value>)',
        soft: 'rgb(var(--soft) / <alpha-value>)',
        header: 'rgb(var(--header) / <alpha-value>)',
        ochre: 'rgb(var(--ochre) / <alpha-value>)',
        danger: 'rgb(var(--danger) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Noto Sans', 'Helvetica Neue', 'sans-serif'],
        serif: ['Gentium Plus', 'Charis SIL', 'Doulos SIL', 'Iowan Old Style', 'Palatino Linotype', 'Palatino', 'Georgia', 'Noto Serif', 'serif'],
        ling: ['var(--font-ling)', 'Charis SIL', 'Doulos SIL', 'serif'],
      },
    },
  },
} satisfies Config;
