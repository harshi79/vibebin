import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'VibeBin — Share pastes and customizable profiles',
    short_name: 'VibeBin',
    description:
      'A fast pastebin for developers. Share code with syntax highlighting, expiring links, password protection, and rich-text formatting.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0c0e10',
    theme_color: '#0c0e10',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
