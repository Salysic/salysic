import * as Location from 'expo-location';

export type Fix = { lat: number; lng: number; accuracy?: number; source: 'gps' | 'default' };

export const DEFAULT_FIX: Fix = { lat: 38.04276, lng: 114.51486, source: 'default' };

function timeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    p.then((v) => {
      clearTimeout(timer);
      resolve(v);
    }).catch((e) => {
      clearTimeout(timer);
      reject(e);
    });
  });
}

export async function getFix(): Promise<Fix> {
  try {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      const pos: any = await timeout(
        new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 6000,
            maximumAge: 60000,
          });
        }),
        7000
      );
      return { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy, source: 'gps' };
    }
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return DEFAULT_FIX;
    const pos = await timeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 8000);
    return {
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      accuracy: pos.coords.accuracy ?? undefined,
      source: 'gps',
    };
  } catch {
    return DEFAULT_FIX;
  }
}

export function distanceMeters(
  a: { lat: number; lng: number },
  b?: { lat: number; lng: number } | null
): number | null {
  if (!b) return null;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(12742000 * Math.asin(Math.sqrt(h)));
}

export function distanceText(d: number | null | undefined) {
  if (d == null) return '距离未知';
  return d < 1000 ? `${d} m` : `${(d / 1000).toFixed(1)} km`;
}
