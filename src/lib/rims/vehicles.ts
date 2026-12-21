import type { RimModel } from '@/lib/rims/catalog';

export type VehicleFitment = {
  id: string;
  label: string;
  pcd: string;
  recommendedSizes: readonly number[];
  offsetNote: string;
};

/**
 * Curated fitment lookup covering popular Colombian / LatAm & enthusiast vehicles
 * so users can filter guaranteed-compatible bolt patterns (PCD) and sizes.
 */
export const VEHICLES: readonly VehicleFitment[] = [
  { id: 'mazda-3', label: 'Mazda 3 / 6', pcd: '5x114.3', recommendedSizes: [17, 18, 19], offsetNote: 'ET35–ET45' },
  { id: 'honda-civic', label: 'Honda Civic / Accord', pcd: '5x114.3', recommendedSizes: [17, 18, 19], offsetNote: 'ET35–ET42' },
  { id: 'ford-mustang', label: 'Ford Mustang', pcd: '5x114.3', recommendedSizes: [19, 20], offsetNote: 'ET30–ET40' },
  { id: 'kia-stinger', label: 'Kia Stinger', pcd: '5x114.3', recommendedSizes: [18, 19, 20], offsetNote: 'ET34–ET42' },
  { id: 'subaru-wrx', label: 'Subaru WRX / BRZ', pcd: '5x114.3', recommendedSizes: [17, 18, 19], offsetNote: 'ET35–ET45' },
  { id: 'toyota-tacoma', label: 'Toyota Hilux / Tacoma', pcd: '6x139.7', recommendedSizes: [17, 18], offsetNote: 'ET0–ET25' },
  { id: 'vw-golf-gti', label: 'VW Golf GTI / R / Jetta', pcd: '5x112', recommendedSizes: [18, 19], offsetNote: 'ET38–ET45' },
  { id: 'audi-a3-a4', label: 'Audi A3 / A4', pcd: '5x112', recommendedSizes: [18, 19, 20], offsetNote: 'ET35–ET45' },
  { id: 'mercedes-c', label: 'Mercedes Clase C / AMG', pcd: '5x112', recommendedSizes: [18, 19, 20], offsetNote: 'ET30–ET42' },
  { id: 'cupra-formentor', label: 'Cupra Formentor', pcd: '5x112', recommendedSizes: [18, 19, 20], offsetNote: 'ET38–ET45' },
  { id: 'tesla-m3', label: 'Tesla Model 3 / Y', pcd: '5x114.3', recommendedSizes: [18, 19, 20], offsetNote: 'ET35–ET40' },
  { id: 'byd-seal', label: 'BYD Seal', pcd: '5x114.3', recommendedSizes: [18, 19, 20], offsetNote: 'ET38–ET42' },
  { id: 'bmw-3', label: 'BMW Serie 3 / M3 / M4', pcd: '5x120', recommendedSizes: [18, 19, 20], offsetNote: 'ET28–ET38' },
  { id: 'mini-cooper', label: 'Mini Cooper', pcd: '5x112', recommendedSizes: [17, 18], offsetNote: 'ET40–ET48' },
  { id: 'porsche-911', label: 'Porsche 911 / Cayman', pcd: '5x130', recommendedSizes: [19, 20], offsetNote: 'ET30–ET45' },
  { id: 'camaro-ss', label: 'Chevrolet Camaro SS', pcd: '5x120', recommendedSizes: [19, 20], offsetNote: 'ET25–ET35' },
] as const;

export function isRimCompatibleWithVehicle(rim: RimModel, vehicle: VehicleFitment): boolean {
  // Exact bolt-pattern match (or compatible listed vehicle alias for specialty platforms like 5x130 Porsche)
  if (rim.pcd.includes(vehicle.pcd)) {
    return rim.sizes.some((s) => vehicle.recommendedSizes.includes(s));
  }
  const token = vehicle.label.toLowerCase().split('/')[0]?.trim() ?? '';
  return token.length >= 4 && rim.compatibleCars.some((c) => c.toLowerCase().includes(token));
}

export function getVehicleById(id: string | null): VehicleFitment | null {
  if (!id) return null;
  return VEHICLES.find((v) => v.id === id) ?? null;
}
