/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
    './lib/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  important: 'html',
  safelist: [
    {
      pattern:
        /(bg|border|text|stroke|fill)-(primary|secondary|error|success|warning|info)-(0|50|100|200|300|400|500|600|700|800|900|950)/,
    },
  ],
  theme: {
    extend: {
      colors: {
        // ===========================================
        // AeChai Semantic Design Tokens (CSS variable-driven)
        // Dark theme only — values set in global.css
        // ===========================================
        surface: {
          DEFAULT: 'rgb(var(--color-surface) / <alpha-value>)',
          secondary: 'rgb(var(--color-surface-secondary) / <alpha-value>)',
          card: 'rgb(var(--color-surface-card) / <alpha-value>)',
          darker: 'rgb(var(--color-surface-darker) / <alpha-value>)',
        },
        foreground: {
          DEFAULT: 'rgb(var(--color-foreground) / <alpha-value>)',
          'near-white': 'rgb(var(--color-foreground-near-white) / <alpha-value>)',
          bright: 'rgb(var(--color-foreground-bright) / <alpha-value>)',
          light: 'rgb(var(--color-foreground-light) / <alpha-value>)',
          secondary: 'rgb(var(--color-foreground-secondary) / <alpha-value>)',
          muted: 'rgb(var(--color-foreground-muted) / <alpha-value>)',
        },
        gray: {
          500: 'rgb(var(--color-gray-500) / <alpha-value>)',
          700: 'rgb(var(--color-gray-700) / <alpha-value>)',
        },
        yellow: {
          300: 'rgb(var(--color-yellow-300) / <alpha-value>)',
          500: 'rgb(var(--color-yellow-500) / <alpha-value>)',
        },
        'device-connected': 'rgb(var(--color-device-connected) / <alpha-value>)',
        sos: {
          bg: 'rgb(var(--color-sos-bg) / <alpha-value>)',
          border: 'rgb(var(--color-sos-border) / <alpha-value>)',
        },
        fine: {
          bg: 'rgb(var(--color-fine-bg) / <alpha-value>)',
          border: 'rgb(var(--color-fine-border) / <alpha-value>)',
        },
        'app-border': {
          DEFAULT: 'rgb(var(--color-app-border) / <alpha-value>)',
          light: 'rgb(var(--color-app-border-light) / <alpha-value>)',
        },
        btn: {
          primary: 'rgb(var(--color-btn-primary) / <alpha-value>)',
          'primary-text': 'rgb(var(--color-btn-primary-text) / <alpha-value>)',
          secondary: 'rgb(var(--color-btn-secondary) / <alpha-value>)',
          'secondary-text': 'rgb(var(--color-btn-secondary-text) / <alpha-value>)',
          destructive: 'rgb(var(--color-btn-destructive) / <alpha-value>)',
          'destructive-text': 'rgb(var(--color-btn-destructive-text) / <alpha-value>)',
        },
        tab: {
          active: 'rgb(var(--color-tab-active) / <alpha-value>)',
          'bar-bg': 'rgb(var(--color-tab-bar-bg) / <alpha-value>)',
          'bar-border': 'rgb(var(--color-tab-bar-border) / <alpha-value>)',
          'active-text': 'rgb(var(--color-tab-active-text) / <alpha-value>)',
          'inactive-text': 'rgb(var(--color-tab-inactive-text) / <alpha-value>)',
        },
        input: {
          bg: 'rgb(var(--color-input-bg) / <alpha-value>)',
          border: 'rgb(var(--color-input-border) / <alpha-value>)',
          placeholder: 'rgb(var(--color-input-placeholder) / <alpha-value>)',
        },
        // AQI status colors
        aqi: {
          good: 'rgb(var(--color-aqi-good) / <alpha-value>)',
          moderate: 'rgb(var(--color-aqi-moderate) / <alpha-value>)',
          unhealthy: 'rgb(var(--color-aqi-unhealthy) / <alpha-value>)',
          hazardous: 'rgb(var(--color-aqi-hazardous) / <alpha-value>)',
        },

        // ===========================================
        // GlueStack UI CSS Variable Colors
        // ===========================================
        primary: {
          0: 'rgb(var(--color-primary-0)/<alpha-value>)',
          50: 'rgb(var(--color-primary-50)/<alpha-value>)',
          100: 'rgb(var(--color-primary-100)/<alpha-value>)',
          200: 'rgb(var(--color-primary-200)/<alpha-value>)',
          300: 'rgb(var(--color-primary-300)/<alpha-value>)',
          400: 'rgb(var(--color-primary-400)/<alpha-value>)',
          500: 'rgb(var(--color-primary-500)/<alpha-value>)',
          600: 'rgb(var(--color-primary-600)/<alpha-value>)',
          700: 'rgb(var(--color-primary-700)/<alpha-value>)',
          800: 'rgb(var(--color-primary-800)/<alpha-value>)',
          900: 'rgb(var(--color-primary-900)/<alpha-value>)',
          950: 'rgb(var(--color-primary-950)/<alpha-value>)',
        },
        error: {
          0: 'rgb(var(--color-error-0)/<alpha-value>)',
          50: 'rgb(var(--color-error-50)/<alpha-value>)',
          100: 'rgb(var(--color-error-100)/<alpha-value>)',
          200: 'rgb(var(--color-error-200)/<alpha-value>)',
          300: 'rgb(var(--color-error-300)/<alpha-value>)',
          400: 'rgb(var(--color-error-400)/<alpha-value>)',
          500: 'rgb(var(--color-error-500)/<alpha-value>)',
          600: 'rgb(var(--color-error-600)/<alpha-value>)',
          700: 'rgb(var(--color-error-700)/<alpha-value>)',
          800: 'rgb(var(--color-error-800)/<alpha-value>)',
          900: 'rgb(var(--color-error-900)/<alpha-value>)',
          950: 'rgb(var(--color-error-950)/<alpha-value>)',
        },
        success: {
          0: 'rgb(var(--color-success-0)/<alpha-value>)',
          50: 'rgb(var(--color-success-50)/<alpha-value>)',
          100: 'rgb(var(--color-success-100)/<alpha-value>)',
          200: 'rgb(var(--color-success-200)/<alpha-value>)',
          300: 'rgb(var(--color-success-300)/<alpha-value>)',
          400: 'rgb(var(--color-success-400)/<alpha-value>)',
          500: 'rgb(var(--color-success-500)/<alpha-value>)',
          600: 'rgb(var(--color-success-600)/<alpha-value>)',
          700: 'rgb(var(--color-success-700)/<alpha-value>)',
          800: 'rgb(var(--color-success-800)/<alpha-value>)',
          900: 'rgb(var(--color-success-900)/<alpha-value>)',
          950: 'rgb(var(--color-success-950)/<alpha-value>)',
        },
        warning: {
          0: 'rgb(var(--color-warning-0)/<alpha-value>)',
          50: 'rgb(var(--color-warning-50)/<alpha-value>)',
          100: 'rgb(var(--color-warning-100)/<alpha-value>)',
          200: 'rgb(var(--color-warning-200)/<alpha-value>)',
          300: 'rgb(var(--color-warning-300)/<alpha-value>)',
          400: 'rgb(var(--color-warning-400)/<alpha-value>)',
          500: 'rgb(var(--color-warning-500)/<alpha-value>)',
          600: 'rgb(var(--color-warning-600)/<alpha-value>)',
          700: 'rgb(var(--color-warning-700)/<alpha-value>)',
          800: 'rgb(var(--color-warning-800)/<alpha-value>)',
          900: 'rgb(var(--color-warning-900)/<alpha-value>)',
          950: 'rgb(var(--color-warning-950)/<alpha-value>)',
        },
      },
      fontFamily: {
        inter: ['Inter_400Regular'],
        'inter-medium': ['Inter_500Medium'],
        'inter-semibold': ['Inter_600SemiBold'],
        'inter-bold': ['Inter_700Bold'],
      },
    },
  },
  plugins: [],
};
