import type { StaticImageData } from 'next/image';
import type { WheelAnchor } from '@/lib/detect/wheelDetector';

import coupeImg from '@/assets/images/gallery_ar_workshop_1797737200411.jpg';
import suvImg from '@/assets/images/demo_suv_profile_1797867481643.jpg';
import hatchImg from '@/assets/images/demo_hatch_profile_1797867482339.jpg';
import sedanImg from '@/assets/images/demo_sedan_three_quarter_1797867483842.jpg';

export type DemoCarId = 'coupe' | 'suv' | 'hatch' | 'sedan-3q';

export type DemoCar = {
  id: DemoCarId;
  label: string;
  angleLabel: string;
  alt: string;
  image: StaticImageData;
  naturalWidth: number;
  naturalHeight: number;
  anchor: WheelAnchor;
  yawDeg: number;
  rollDeg: number;
  rearScale: number;
  /** Optional subtle scale adjustment to match studio tire sidewall proportion. */
  scaleFactor: number;
};

export const DEMO_CARS: readonly DemoCar[] = [
  {
    id: 'coupe',
    label: 'Coupé',
    angleLabel: 'Perfil',
    alt: 'Coupé oscuro en estudio arquitectónico para prueba de rines',
    image: coupeImg,
    naturalWidth: 1200,
    naturalHeight: 896,
    anchor: {
      x: 0.5025,
      y: 0.63,
      radius: 0.068,
      confidence: 1,
      source: 'detected',
      wheelSpacing: 0.555,
      frontWheel: { x: 0.225, y: 0.63 },
      rearWheel: { x: 0.78, y: 0.63 },
    },
    yawDeg: 0,
    rollDeg: 0,
    rearScale: 1,
    scaleFactor: 1.0,
  },
  {
    id: 'suv',
    label: 'SUV',
    angleLabel: 'Perfil',
    alt: 'SUV gris grafito en estudio arquitectónico para prueba de rines',
    image: suvImg,
    naturalWidth: 1200,
    naturalHeight: 896,
    anchor: {
      x: 0.5205,
      y: 0.663,
      radius: 0.0675,
      confidence: 1,
      source: 'detected',
      wheelSpacing: 0.495,
      frontWheel: { x: 0.273, y: 0.663 },
      rearWheel: { x: 0.768, y: 0.663 },
    },
    yawDeg: 0,
    rollDeg: 0,
    rearScale: 1,
    scaleFactor: 1.0,
  },
  {
    id: 'hatch',
    label: 'Hatch',
    angleLabel: 'Perfil',
    alt: 'Hatchback deportivo grafito en estudio minimalista para prueba de rines',
    image: hatchImg,
    naturalWidth: 1200,
    naturalHeight: 896,
    anchor: {
      x: 0.505,
      y: 0.6,
      radius: 0.061,
      confidence: 1,
      source: 'detected',
      wheelSpacing: 0.506,
      frontWheel: { x: 0.252, y: 0.6 },
      rearWheel: { x: 0.758, y: 0.6 },
    },
    yawDeg: 0,
    rollDeg: 0,
    rearScale: 1,
    scaleFactor: 1.0,
  },
  {
    id: 'sedan-3q',
    label: 'Sedán 3/4',
    angleLabel: '3/4',
    alt: 'Sedán ejecutivo plata en ángulo tres cuartos para prueba de rines',
    image: sedanImg,
    naturalWidth: 1200,
    naturalHeight: 896,
    anchor: {
      x: 0.5885,
      y: 0.627,
      radius: 0.067,
      confidence: 1,
      source: 'detected',
      wheelSpacing: 0.413,
      frontWheel: { x: 0.382, y: 0.64 },
      rearWheel: { x: 0.795, y: 0.614 },
    },
    yawDeg: -24,
    rollDeg: 2.7,
    rearScale: 0.81,
    scaleFactor: 1.02,
  },
] as const;

export function getDemoCar(id: DemoCarId): DemoCar {
  return DEMO_CARS.find((c) => c.id === id) ?? DEMO_CARS[0]!;
}
