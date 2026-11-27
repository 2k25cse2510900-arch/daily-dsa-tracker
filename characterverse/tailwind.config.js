/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        game: {
          bg: '#0D0C0B',
          surface: '#141210',
          card: '#ffffff',
          cardHover: '#1E1A16',
          border: '#332B24',
          borderActive: '#FF6A2A',
          text: '#F4EFE7',
          textMuted: '#B8AC9C',
          accentPurple: '#FF6A2A',
          accentCyan: '#0ea5e9',
          accentBlue: '#3b82f6',
          accentPink: '#b34487',
          gold: '#c88832',
        },
        rarity: {
          common: '#64748b',
          rare: '#0284c7',
          epic: '#7e22ce',
          legendary: '#b45309',
        }
      },
      boxShadow: {
        'glow-cyan':   '0 0 20px -3px rgba(14, 165, 233, 0.35)',
        'glow-purple': '0 0 20px -3px rgba(255, 106, 42, 0.35)',
        'glow-gold':   '0 0 20px -3px rgba(200, 136, 50, 0.35)',
      },
      fontFamily: {
        game: ['Outfit', 'Montserrat', 'Inter', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        'studio-float': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%':       { transform: 'translateY(-6px)' },
        },
      },
      animation: {
        'studio-float': 'studio-float 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
