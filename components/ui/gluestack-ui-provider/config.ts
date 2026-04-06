'use client';
import { vars } from 'nativewind';

// AeChai Design System — Dark theme only
// Colors extracted from Figma design (file IVYFeaPvEXwynAL95FIeMF)
//
// Key palette variables from Figma:
//   --base/black     = #000000  (background)
//   --green-light/500 = #C7CEA1  (primary CTA)
//   --gray-light/900  = #181D27  (inputs, cards)
//   --gray-light/800  = #252B37  (borders, CTA text)
//   --gray-light/400  = #A4A7AE  (placeholders, muted text)
//   --gray-light/300  = #D5D7DA  (body text)
//   --gray-light/200  = #E9EAEB  (onboarding body text)
//   --gray-light/25   = #FDFDFD  (headings)
//
// Note: All grays have a cold/blue tint, not neutral.

export const config = {
  dark: vars({
    // Primary — olive/green tones (CTA buttons)
    '--color-primary-0': '70 75 40',
    '--color-primary-50': '90 96 55',
    '--color-primary-100': '110 117 70',
    '--color-primary-200': '130 138 90',
    '--color-primary-300': '155 162 115',
    '--color-primary-400': '175 182 140',
    '--color-primary-500': '199 206 161',       // #C7CEA1 — main CTA
    '--color-primary-600': '210 216 178',
    '--color-primary-700': '220 225 195',
    '--color-primary-800': '232 236 212',
    '--color-primary-900': '244 246 232',
    '--color-primary-950': '250 251 245',

    // Error — red
    '--color-error-0': '69 10 10',
    '--color-error-50': '100 20 20',
    '--color-error-100': '127 29 29',
    '--color-error-200': '153 27 27',
    '--color-error-300': '185 28 28',
    '--color-error-400': '220 38 38',
    '--color-error-500': '240 68 56',           // #F04438 — error/500 from Figma
    '--color-error-600': '248 113 113',
    '--color-error-700': '252 165 165',
    '--color-error-800': '254 202 202',
    '--color-error-900': '254 226 226',
    '--color-error-950': '255 245 245',

    // Success — green
    '--color-success-0': '5 46 22',
    '--color-success-50': '14 64 32',
    '--color-success-100': '20 83 45',
    '--color-success-200': '22 101 52',
    '--color-success-300': '21 128 61',
    '--color-success-400': '22 163 74',
    '--color-success-500': '34 197 94',         // #22C55E
    '--color-success-600': '74 222 128',
    '--color-success-700': '134 239 172',
    '--color-success-800': '187 247 208',
    '--color-success-900': '220 252 231',
    '--color-success-950': '240 253 244',

    // Warning — yellow/amber
    '--color-warning-0': '78 42 8',
    '--color-warning-50': '113 63 18',
    '--color-warning-100': '133 77 14',
    '--color-warning-200': '161 98 7',
    '--color-warning-300': '202 138 4',
    '--color-warning-400': '234 179 8',
    '--color-warning-500': '245 158 11',
    '--color-warning-600': '251 191 36',
    '--color-warning-700': '252 211 77',
    '--color-warning-800': '253 230 138',
    '--color-warning-900': '254 243 199',
    '--color-warning-950': '255 251 235',

    // Typography — cold-tinted grays for dark bg
    '--color-typography-0': '0 0 0',            // #000000
    '--color-typography-50': '24 29 39',         // #181D27
    '--color-typography-100': '37 43 55',        // #252B37
    '--color-typography-200': '55 63 81',
    '--color-typography-300': '82 92 112',
    '--color-typography-400': '164 167 174',     // #A4A7AE — muted
    '--color-typography-500': '185 188 194',
    '--color-typography-600': '213 215 218',     // #D5D7DA — body
    '--color-typography-700': '233 234 235',     // #E9EAEB — onboarding body
    '--color-typography-800': '243 244 245',
    '--color-typography-900': '253 253 253',     // #FDFDFD — headings
    '--color-typography-950': '255 255 255',

    // Outline — cold-tinted borders
    '--color-outline-0': '0 0 0',
    '--color-outline-50': '15 18 25',
    '--color-outline-100': '24 29 39',           // #181D27
    '--color-outline-200': '37 43 55',           // #252B37 — main border
    '--color-outline-300': '55 63 81',
    '--color-outline-400': '82 92 112',
    '--color-outline-500': '110 118 136',
    '--color-outline-600': '140 146 160',
    '--color-outline-700': '164 167 174',        // #A4A7AE
    '--color-outline-800': '200 202 206',
    '--color-outline-900': '233 234 235',
    '--color-outline-950': '253 253 253',

    // Background — cold dark
    '--color-background-0': '0 0 0',             // #000000 — main bg
    '--color-background-50': '10 12 18',
    '--color-background-100': '24 29 39',        // #181D27 — cards/inputs
    '--color-background-200': '37 43 55',        // #252B37
    '--color-background-300': '55 63 81',
    '--color-background-400': '82 92 112',
    '--color-background-500': '110 118 136',
    '--color-background-600': '140 146 160',
    '--color-background-700': '185 188 194',
    '--color-background-800': '213 215 218',
    '--color-background-900': '243 244 245',
    '--color-background-950': '255 255 255',

    '--color-background-error': '50 20 20',
    '--color-background-warning': '50 40 20',
    '--color-background-success': '20 40 25',
    '--color-background-muted': '24 29 39',
    '--color-background-info': '20 30 50',

    // Indicator
    '--color-indicator-primary': '199 206 161',  // #C7CEA1
    '--color-indicator-info': '50 180 244',
    '--color-indicator-error': '239 68 68',
  }),
};
