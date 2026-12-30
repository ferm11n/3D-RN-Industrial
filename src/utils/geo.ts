import type { AreaStatus, NodeFeature } from '../types/gis';

const DEG_TO_RAD = Math.PI / 180;
const EARTH_RADIUS_KM = 6371;

export function haversineDistanceKm(
  lon1: number,
  lat1: number,
  lon2: number,
  lat2: number
): number {
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLon = (lon2 - lon1) * DEG_TO_RAD;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * DEG_TO_RAD) *
      Math.cos(lat2 * DEG_TO_RAD) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

export function findNearestCity(
  lon: number,
  lat: number,
  nodes: NodeFeature[]
): { name: string; distanceKm: number } {
  let nearestName = 'Río Negro';
  let minDistance = Number.POSITIVE_INFINITY;

  for (const node of nodes) {
    const [nLon, nLat] = node.geometry.coordinates;
    const dist = haversineDistanceKm(lon, lat, nLon, nLat);
    if (dist < minDistance) {
      minDistance = dist;
      nearestName = node.properties.ciudad_referencia || node.properties.nombre;
    }
  }

  return {
    name: nearestName,
    distanceKm: Number.isFinite(minDistance) ? minDistance : 0,
  };
}

export function formatCoord(value: number, isLat: boolean): string {
  const abs = Math.abs(value);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  const min = Math.floor(minFloat);
  const sec = (minFloat - min) * 60;
  const hemi = isLat ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W';
  return `${String(deg).padStart(2, '0')}°${String(min).padStart(2, '0')}'${sec
    .toFixed(1)
    .padStart(4, '0')}" ${hemi}`;
}

export function formatDecimalCoord(value: number, isLat: boolean): string {
  const hemi = isLat ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W';
  return `${Math.abs(value).toFixed(4)}° ${hemi}`;
}

export function getAreaStatusStyle(status: AreaStatus): {
  hex: string;
  badgeClass: string;
  dotClass: string;
} {
  switch (status) {
    case 'Disponible':
      return {
        hex: '#10b981',
        badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
        dotClass: 'bg-emerald-400',
      };
    case 'En evaluación':
      return {
        hex: '#f59e0b',
        badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-400/35',
        dotClass: 'bg-amber-400',
      };
    case 'En producción':
      return {
        hex: '#38bdf8',
        badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-400/35',
        dotClass: 'bg-sky-400',
      };
  }
}

export function getGroundScaleLabel(altitudeM: number): {
  label: string;
  barWidthPx: number;
} {
  // Approximate ground width for ~110px on screen at 60 deg FOV
  const metersPerPixel = Math.max(altitudeM / 950, 0.2);
  const rawMeters = metersPerPixel * 110;
  const steps = [
    10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000,
    250000, 500000,
  ];
  let chosen = steps[steps.length - 1];
  for (const s of steps) {
    if (s >= rawMeters) {
      chosen = s;
      break;
    }
  }
  const barWidthPx = Math.max(48, Math.min(140, Math.round(chosen / metersPerPixel)));
  const label = chosen >= 1000 ? `${chosen / 1000} km` : `${chosen} m`;
  return { label, barWidthPx };
}
