import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        surface: '#0d1322',
        'surface-dim': '#0d1322',
        'surface-bright': '#33394a',
        'surface-container-lowest': '#080e1d',
        'surface-container-low': '#151b2b',
        'surface-container': '#191f2f',
        'surface-container-high': '#242a3a',
        'surface-container-highest': '#2f3445',
        'on-surface': '#dde2f8',
        'on-surface-variant': '#b9cacb',
        outline: '#849495',
        'outline-variant': '#3a494b',
        'surface-tint': '#00dce6',
        primary: '#e3fdff',
        'on-primary': '#00373a',
        'primary-container': '#00f3ff',
        'on-primary-container': '#006b71',
        'primary-fixed': '#6ff6ff',
        'primary-fixed-dim': '#00dce6',
        secondary: '#adc6ff',
        'on-secondary': '#002e6a',
        'secondary-container': '#0566d9',
        'on-secondary-container': '#e6ecff',
        tertiary: '#e1ffec',
        'tertiary-container': '#67f4b7',
        'tertiary-fixed': '#6ffbbe',
        'tertiary-fixed-dim': '#4edea3',
        error: '#ffb4ab',
        'error-container': '#93000a',
        'on-error-container': '#ffdad6',
        background: '#0d1322',
        'on-background': '#dde2f8',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'Inter', 'sans-serif'],
        display: ['var(--font-space-grotesk)', 'Space Grotesk', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
