import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { AppState, type AppStateStatus } from "react-native";

import {
  loadAllAudioProgress,
  resetAudioProgress,
  saveAudioProgress,
  type AudioProgress,
} from "../lib/audio-progress-storage";
import type { ShifaAudioTrack } from "../lib/shifa-audio-service";

const LIVE_STREAM_URL = "https://seerat.duckdns.org/live";

type AudioPlayerContextValue = {
  currentTrack: ShifaAudioTrack | null;
  isLiveStreaming: boolean;
  playing: boolean;
  buffering: boolean;
  currentTime: number;
  duration: number;
  audioProgress: Record<string, AudioProgress>;
  playTrack: (track: ShifaAudioTrack) => Promise<void>;
  playLiveStream: () => Promise<void>;
  togglePlayback: () => void;
  pause: () => void;
  stop: () => void;
  seekTo: (seconds: number) => void;
  seekBy: (seconds: number) => void;
};

const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null);

export function AudioPlayerProvider({ children }: PropsWithChildren) {
  const player = useAudioPlayer(null, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const [currentTrack, setCurrentTrack] = useState<ShifaAudioTrack | null>(null);
  const [isLiveStreaming, setIsLiveStreaming] = useState(false);
  const [audioProgress, setAudioProgress] = useState<
    Record<string, AudioProgress>
  >({});

  const currentTrackRef = useRef<ShifaAudioTrack | null>(null);
  const isLiveRef = useRef(false);
  const progressMapRef = useRef<Record<string, AudioProgress>>({});
  const playbackRequestRef = useRef(0);
  const lastSavedRef = useRef<{ trackId: string; seconds: number }>({
    trackId: "",
    seconds: 0,
  });

  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);

  useEffect(() => {
    isLiveRef.current = isLiveStreaming;
  }, [isLiveStreaming]);

  useEffect(() => {
    void loadAllAudioProgress().then((map) => {
      progressMapRef.current = map;
      setAudioProgress(map);
    });
  }, []);

  const persistProgress = useCallback(
    (track: ShifaAudioTrack | null, seconds: number, force = false) => {
      if (!track || !Number.isFinite(seconds) || seconds <= 0) return;
      const last = lastSavedRef.current;
      if (last.trackId === track.id && Math.abs(seconds - last.seconds) < 1) return;
      if (!force && last.trackId === track.id && Math.abs(seconds - last.seconds) < 3) return;

      lastSavedRef.current = { trackId: track.id, seconds };
      const durationSeconds = track.durationSeconds || player.duration || seconds;
      const progress: AudioProgress = {
        positionMillis: Math.floor(seconds * 1000),
        durationMillis: Math.floor(durationSeconds * 1000),
        progressPercent:
          durationSeconds > 0 ? Math.min(1, seconds / durationSeconds) : 0,
        updatedAt: new Date().toISOString(),
      };
      progressMapRef.current = {
        ...progressMapRef.current,
        [track.id]: progress,
      };
      setAudioProgress(progressMapRef.current);
      void saveAudioProgress(track.id, progress);
    },
    [player],
  );

  useEffect(() => {
    persistProgress(currentTrack, player.currentTime, !status.playing);
  }, [currentTrack, persistProgress, player, status.currentTime, status.playing]);

  useEffect(() => {
    if (!status.didJustFinish) return;
    const finished = currentTrackRef.current;
    if (!finished) return;

    const next = { ...progressMapRef.current };
    delete next[finished.id];
    progressMapRef.current = next;
    setAudioProgress(next);
    void resetAudioProgress(finished.id);

    playbackRequestRef.current += 1;
    player.pause();
    player.setActiveForLockScreen(false);
    setCurrentTrack(null);
    currentTrackRef.current = null;
  }, [player, status.didJustFinish]);

  useEffect(() => {
    const subscription = AppState.addEventListener(
      "change",
      (nextState: AppStateStatus) => {
        if (nextState === "background" || nextState === "inactive") {
          persistProgress(currentTrackRef.current, player.currentTime, true);
        }
      },
    );
    return () => subscription.remove();
  }, [player, persistProgress]);

  useEffect(
    () => () => {
      const track = currentTrackRef.current;
      if (track && player.currentTime > 0) {
        const durationSeconds =
          track.durationSeconds || player.duration || player.currentTime;
        void saveAudioProgress(track.id, {
          positionMillis: Math.floor(player.currentTime * 1000),
          durationMillis: Math.floor(durationSeconds * 1000),
          progressPercent:
            durationSeconds > 0
              ? Math.min(1, player.currentTime / durationSeconds)
              : 0,
          updatedAt: new Date().toISOString(),
        });
      }
    },
    [player],
  );

  const stop = useCallback(() => {
    const track = currentTrackRef.current;
    if (track) persistProgress(track, player.currentTime, true);
    playbackRequestRef.current += 1;
    player.pause();
    void player.seekTo(0);
    player.setActiveForLockScreen(false);
    setCurrentTrack(null);
    currentTrackRef.current = null;
    setIsLiveStreaming(false);
    isLiveRef.current = false;
  }, [persistProgress, player]);

  const seekTo = useCallback(
    (seconds: number) => {
      if (isLiveRef.current) return;
      const target = Math.max(0, seconds);
      persistProgress(currentTrackRef.current, target, true);
      void player.seekTo(target);
    },
    [persistProgress, player],
  );

  const playTrack = useCallback(
    async (track: ShifaAudioTrack) => {
      if (!track.audioUrl) return;
      const requestId = ++playbackRequestRef.current;
      const previousTrack = currentTrackRef.current;
      const isSameTrack = !isLiveRef.current && previousTrack?.id === track.id;

      if (isSameTrack) {
        player.play();
        return;
      }

      if (previousTrack) persistProgress(previousTrack, player.currentTime, true);

      player.replace(track.audioUrl);
      lastSavedRef.current = { trackId: track.id, seconds: 0 };
      setCurrentTrack(track);
      currentTrackRef.current = track;
      setIsLiveStreaming(false);
      isLiveRef.current = false;
      player.setActiveForLockScreen(true, {
        title: track.title,
        artist: "Shifa Shareef",
        albumTitle: "Shifa Shareef Series",
      });

      const savedMillis = progressMapRef.current[track.id]?.positionMillis ?? 0;
      const resumeSeconds = savedMillis > 0 ? savedMillis / 1000 : 0;
      const trackDuration = track.durationSeconds || player.duration || 0;
      const resumeAt =
        trackDuration > 0
          ? Math.min(resumeSeconds, Math.max(trackDuration - 1, 0))
          : resumeSeconds;

      if (resumeAt > 0) {
        try {
          await player.seekTo(resumeAt);
        } catch {
          // Start from the beginning when the saved position cannot be restored.
        }
      }

      if (requestId !== playbackRequestRef.current) return;
      player.play();
    },
    [persistProgress, player],
  );

  const playLiveStream = useCallback(async () => {
    const requestId = ++playbackRequestRef.current;
    const previousTrack = currentTrackRef.current;

    if (isLiveRef.current) {
      if (status.playing) {
        player.pause();
      } else {
        player.play();
      }
      return;
    }

    if (previousTrack) persistProgress(previousTrack, player.currentTime, true);
    player.replace(LIVE_STREAM_URL);
    setCurrentTrack(null);
    currentTrackRef.current = null;
    setIsLiveStreaming(true);
    isLiveRef.current = true;
    player.setActiveForLockScreen(true, {
      title: "Shifa Shareef Live",
      artist: "Shifa Shareef",
      albumTitle: "Live Stream",
    });

    if (requestId !== playbackRequestRef.current) return;
    player.play();
  }, [persistProgress, player, status.playing]);

  const value = useMemo<AudioPlayerContextValue>(
    () => ({
      currentTrack,
      isLiveStreaming,
      playing: status.playing,
      buffering: status.isBuffering,
      currentTime: status.currentTime,
      duration: currentTrack?.durationSeconds || status.duration || 0,
      audioProgress,
      playTrack,
      playLiveStream,
      togglePlayback: () => {
        if (!currentTrack && !isLiveStreaming) return;
        if (status.playing) {
          player.pause();
        } else {
          player.play();
        }
      },
      pause: () => player.pause(),
      stop,
      seekTo,
      seekBy: (seconds) => {
        const duration =
          currentTrack?.durationSeconds || status.duration || player.duration || 0;
        seekTo(Math.min(player.currentTime + seconds, duration || Infinity));
      },
    }),
    [
      audioProgress,
      currentTrack,
      isLiveStreaming,
      player,
      playLiveStream,
      playTrack,
      seekTo,
      status.duration,
      status.isBuffering,
      status.playing,
      status.currentTime,
      stop,
    ],
  );

  return (
    <AudioPlayerContext.Provider value={value}>
      {children}
    </AudioPlayerContext.Provider>
  );
}

export function useAudioPlayerContext() {
  const context = useContext(AudioPlayerContext);
  if (!context) {
    throw new Error(
      "useAudioPlayerContext must be used within AudioPlayerProvider",
    );
  }
  return context;
}
