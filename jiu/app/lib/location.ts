import * as Location from 'expo-location';
import { Platform } from 'react-native';

export type Fix = { lat: number; lng: number; accuracy?: number; source: 'gps' | 'default' };

export const DEFAULT_FIX: Fix = { lat: 38.04276, lng: 114.51486, source: 'default' };

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    p.then((v) => { clearTimeout(timer); resolve(v); }).catch((e) => { clearTimeout(timer); reject(e); });
  });
}

export async function getFix(): Promise<Fix> {
  try {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.geolocation) {
      const pos = await withTimeout(new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 });
      }), 7000);
      return { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy, source: 'gps' };
    }
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return DEFAULT_FIX;
    const pos = await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 8000);
    return { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy ?? undefined, source: 'gps' };
  } catch (e) {
    return DEFAULT_FIX;
  }
}

export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number } | null | undefined) {
  if (!b) return null;
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(s)));
}

export function distanceText(m: number | null) {
  if (m == null) return '距离未知';
  if (m < 1000) return `${m} m`;
  return `${(m / 1000).toFixed(1)} km`;
}
