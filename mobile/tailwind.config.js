/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/app/**/*.{js,jsx,ts,tsx}", "./src/components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  // Use class-based dark mode to prevent react-native-css-interop from
  // trying to set color scheme via MutationObserver on web (which throws
  // "Cannot manually set color scheme, as dark mode is type 'media'")
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: '#1B4D3E',
        accent: '#00E676',
        secondary: '#EEF4F1',
        success: '#00C853',
        warning: '#F59E0B',
        danger: '#EF4444',
        background: '#FFFFFF',
        muted: '#5B7A70',
        navy: '#0F2F28',
        coral: '#FF6B6B',
        mint: '#E6F9F0',
      }
    },
  },
  plugins: [],
}
