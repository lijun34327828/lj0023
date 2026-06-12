/** @type {import('tailwindcss').Config} */

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    container: {
      center: true,
    },
    extend: {
      colors: {
        neon: {
          green: '#00ff88',
          pink: '#ff3366',
          blue: '#3b82f6',
        },
        dark: {
          900: '#0a0e1a',
          800: '#111827',
          700: '#1a2035',
          600: '#1e293b',
        }
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'monospace'],
        sans: ['Noto Sans SC', 'sans-serif'],
      },
      animation: {
        'fade-in-up': 'fadeInUp 0.5s ease-out forwards',
        'pulse-neon': 'pulse-neon 2s ease-in-out infinite',
        'glow-green': 'glow-green 2s ease-in-out infinite',
        'glow-pink': 'glow-pink 2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
