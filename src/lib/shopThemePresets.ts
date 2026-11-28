import type { Theme } from './shopTheme'

/** The six ready-made looks an owner can start from (kept apart from shopTheme.ts: only the owner screen needs them). */
export interface ThemePreset {
  id: string
  name: string
  theme: Theme
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'cream',
    name: 'Cream',
    theme: {
      mode: 'light',
      colors: {
        background: '#fffaf0',
        card: '#f5f0e0',
        text: '#0a0a0a',
        muted: '#6a6a6a',
        border: '#e5e5e5',
        primary: '#0a0a0a',
        on_primary: '#ffffff',
        accent: '#1a3a3a',
      },
      fonts: { primary: 'hanken', secondary: 'hanken' },
    },
  },
  {
    id: 'fresh-green',
    name: 'Fresh green',
    theme: {
      mode: 'light',
      colors: {
        background: '#f6fbf4',
        card: '#e8f3e4',
        text: '#14301c',
        muted: '#4d6b55',
        border: '#cfe3c8',
        primary: '#1e6b3a',
        on_primary: '#ffffff',
        accent: '#b3541e',
      },
      fonts: { primary: 'poppins', secondary: 'inter' },
    },
  },
  {
    id: 'berry',
    name: 'Berry',
    theme: {
      mode: 'light',
      colors: {
        background: '#fff7f8',
        card: '#fde8ec',
        text: '#3a0f1a',
        muted: '#7a4a55',
        border: '#f2c9d2',
        primary: '#a3123a',
        on_primary: '#ffffff',
        accent: '#2f5d8a',
      },
      fonts: { primary: 'playfair', secondary: 'dm-sans' },
    },
  },
  {
    id: 'midnight',
    name: 'Midnight',
    theme: {
      mode: 'dark',
      colors: {
        background: '#101418',
        card: '#1a2027',
        text: '#eef2f6',
        muted: '#a9b4c0',
        border: '#2c353f',
        primary: '#8ab4f8',
        on_primary: '#0b1624',
        accent: '#f2b880',
      },
      fonts: { primary: 'montserrat', secondary: 'inter' },
    },
  },
  {
    id: 'gold',
    name: 'Gold on charcoal',
    theme: {
      mode: 'dark',
      colors: {
        background: '#14110d',
        card: '#1f1b16',
        text: '#f3ede4',
        muted: '#b3a99b',
        border: '#3a342c',
        primary: '#e8b04a',
        on_primary: '#1a1206',
        accent: '#7fd1b9',
      },
      fonts: { primary: 'lora', secondary: 'mukta' },
    },
  },
  {
    id: 'forest-night',
    name: 'Forest night',
    theme: {
      mode: 'dark',
      colors: {
        background: '#0f1a14',
        card: '#172620',
        text: '#e6f2ea',
        muted: '#a3b8ab',
        border: '#2a3f34',
        primary: '#6fcf97',
        on_primary: '#07210f',
        accent: '#f2c94c',
      },
      fonts: { primary: 'merriweather', secondary: 'nunito' },
    },
  },
]
