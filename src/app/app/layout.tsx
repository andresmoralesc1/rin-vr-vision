import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { CalibrationProvider } from '@/lib/calibration/context';

export const metadata: Metadata = {
  title: 'Rin VR Vision · Probador AR de rines',
  description:
    'Apunta la cámara a tu auto o sube una foto, elige entre 10 diseños 3D y 16 acabados PBR en realidad aumentada. Sin descargas.',
  openGraph: {
    title: 'Rin VR Vision · Probador AR de rines',
    description: 'Prueba 10 diseños 3D en 16 acabados metálicos sobre tu auto en AR.',
    type: 'website',
    locale: 'es_CO',
    url: 'https://rin.andresmorales.com.co/app',
    siteName: 'Rin VR Vision',
  },
};

export default function AppLayout({ children }: { children: ReactNode }) {
  return <CalibrationProvider>{children}</CalibrationProvider>;
}
