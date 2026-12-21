import type { ReactNode } from 'react';
import type { Metadata, Viewport } from 'next';
import { Manrope } from 'next/font/google';
import { PWAShell } from '@/components/pwa/PWAShell';
import '../styles/globals.css';

const manrope = Manrope({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-manrope',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0A0A0A',
};

export const metadata: Metadata = {
  title: {
    default: 'Rin VR Vision · Prueba rines en AR',
    template: '%s',
  },
  description:
    'Visualiza 10 diseños de rines 3D en 14 acabados metálicos sobre tu auto en realidad aumentada, con comparador Antes y Después directo desde tu navegador.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Rin VR',
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    type: 'website',
    locale: 'es_CO',
    siteName: 'Rin VR Vision',
    title: 'Rin VR Vision · Prueba rines en AR',
    description:
      '10 diseños forjados 3D, 14 acabados PBR, mordazas pintables y comparador Antes / Después sin descargas.',
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={manrope.variable}>
      <body className="min-h-screen bg-bg-primary font-sans text-text-primary antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-accent-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
        >
          Saltar al contenido
        </a>
        {children}
        <PWAShell />
      </body>
    </html>
  );
}
