/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Geist"', '"Noto Sans TC"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        canvas: {
          light: '#F4F6F8',
          dark: '#0B1117',
        },
        surface: {
          light: '#FFFFFF',
          dark: '#131B24',
        },
        panel: {
          light: '#F8FAFC',
          dark: '#1A2430',
        },
        divider: {
          light: '#CBD5E1',
          dark: '#2D3B4E',
        },
      },
    },
  },
  plugins: [],
};
