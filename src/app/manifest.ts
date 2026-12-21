import type { MetadataRoute } from 'next';
import { tokens } from '@/lib/design-tokens';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Rin VR Vision',
    short_name: 'Rin VR',
    description: 'Prueba rines en AR desde tu celular.',
    start_url: '/',
    scope: '/',
    theme_color: tokens.colors.accent.primary,
    background_color: tokens.colors.bg.primary,
    display: 'standalone',
    icons: [
      { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}