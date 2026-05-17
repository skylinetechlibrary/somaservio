import { useEffect, useState } from 'react';
import type { Coords } from '@/lib/geolocation';

type Status = 'idle' | 'prompt' | 'granted' | 'denied' | 'unsupported';

const STORAGE_KEY = 'soma:user-coords';
const STATUS_KEY = 'soma:user-coords-status';

/**
 * Lightweight geolocation hook. Caches the last known position in sessionStorage
 * to avoid re-prompting on every page. Silently no-ops if user denies.
 */
export const useUserLocation = () => {
  const [coords, setCoords] = useState<Coords | null>(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Coords) : null;
    } catch {
      return null;
    }
  });
  const [status, setStatus] = useState<Status>(() => {
    try {
      return (sessionStorage.getItem(STATUS_KEY) as Status) || 'idle';
    } catch {
      return 'idle';
    }
  });

  useEffect(() => {
    if (coords || status === 'denied' || status === 'unsupported') return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('unsupported');
      try { sessionStorage.setItem(STATUS_KEY, 'unsupported'); } catch {}
      return;
    }
    let cancelled = false;
    setStatus('prompt');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (cancelled) return;
        const next: Coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCoords(next);
        setStatus('granted');
        try {
          sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          sessionStorage.setItem(STATUS_KEY, 'granted');
        } catch {}
      },
      () => {
        if (cancelled) return;
        setStatus('denied');
        try { sessionStorage.setItem(STATUS_KEY, 'denied'); } catch {}
      },
      { enableHighAccuracy: false, maximumAge: 5 * 60 * 1000, timeout: 8000 }
    );
    return () => { cancelled = true; };
  }, [coords, status]);

  return { coords, status };
};
