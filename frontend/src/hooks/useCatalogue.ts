import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { apiFetch } from '../lib/api';
import type { Trek } from '../types';

const TTL_MS = 5 * 60 * 1000;
const RETRY_DELAY_MS = 2500;
const SLOW_THRESHOLD_MS = 3500;

let cachedTreks: Trek[] | null = null;
let cachedAt = 0;
let inflight: Promise<Trek[]> | null = null;

function loadCatalogue(force = false): Promise<Trek[]> {
  if (!force && cachedTreks && Date.now() - cachedAt < TTL_MS) {
    return Promise.resolve(cachedTreks);
  }
  if (!inflight || force) {
    inflight = apiFetch<Trek[]>('/api/treks/catalog')
      .then((data) => {
        cachedTreks = data;
        cachedAt = Date.now();
        return data;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export function invalidateCatalogue() {
  cachedTreks = null;
  cachedAt = 0;
}

export function useCatalogue() {
  const [treks, setLocalTreks] = useState<Trek[]>(() => cachedTreks || []);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(() => (cachedTreks ? 'ready' : 'loading'));
  const [waking, setWaking] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const setTreks: Dispatch<SetStateAction<Trek[]>> = (updater) => {
    setLocalTreks((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      cachedTreks = next;
      cachedAt = Date.now();
      return next;
    });
  };

  const reload = useCallback(() => {
    invalidateCatalogue();
    setStatus('loading');
    setWaking(false);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const slowTimer = cachedTreks
      ? null
      : setTimeout(() => {
          if (active) setWaking(true);
        }, SLOW_THRESHOLD_MS);

    const run = (retried: boolean) => {
      loadCatalogue(attempt > 0 && !retried)
        .then((data) => {
          if (!active) return;
          if (slowTimer) clearTimeout(slowTimer);
          setLocalTreks(data);
          setWaking(false);
          setStatus('ready');
        })
        .catch(() => {
          if (!active) return;
          if (!retried && !cachedTreks) {
            setWaking(true);
            retryTimer = setTimeout(() => {
              if (active) run(true);
            }, RETRY_DELAY_MS);
            return;
          }
          if (slowTimer) clearTimeout(slowTimer);
          setWaking(false);
          if (!cachedTreks) setStatus('error');
        });
    };

    run(false);

    return () => {
      active = false;
      if (slowTimer) clearTimeout(slowTimer);
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [attempt]);

  return { treks, setTreks, status, waking, reload };
}
