/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0d1117',
        surface: '#161b22',
        border: '#30363d',
        text: '#e6edf3',
        muted: '#8b949e',
        up: '#26a641',
        down: '#da3633',
        accent: '#388bfd',
      },
    },
  },
  plugins: [],
}
