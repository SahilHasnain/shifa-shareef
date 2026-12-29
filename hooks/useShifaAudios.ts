import { useCallback, useEffect, useRef, useState } from "react";

import {
  fetchShifaAudioTracks,
  loadCachedAudioTracks,
  saveCachedAudioTracks,
  type ShifaAudioTrack,
} from "../lib/shifa-audio-service";

const DEFAULT_ERROR_MESSAGE =
  "Unable to load audio right now. Please check your internet and try again.";

export function useShifaAudios() {
  const [tracks, setTracks] = useState<ShifaAudioTrack[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasDataRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      const cached = await loadCachedAudioTracks();
      if (cancelled) return;

      try {
        const fresh = await fetchShifaAudioTracks();
        if (cancelled) return;
        hasDataRef.current = true;
        setTracks(fresh);
        setError(null);
        void saveCachedAudioTracks(fresh);
      } catch {
        if (cancelled) return;
        if (cached) {
          hasDataRef.current = true;
          setTracks(cached);
        } else {
          setError(DEFAULT_ERROR_MESSAGE);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void init();

    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    setError(null);
    try {
      const fresh = await fetchShifaAudioTracks();
      hasDataRef.current = true;
      setTracks(fresh);
      void saveCachedAudioTracks(fresh);
    } catch {
      if (!hasDataRef.current) {
        setError(DEFAULT_ERROR_MESSAGE);
      }
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  return {
    tracks,
    isLoading,
    isRefreshing,
    error,
    refresh,
  };
}
