import AsyncStorage from "@react-native-async-storage/async-storage";

export const SHIFA_SERIES_REPOSITORY =
  "https://raw.githubusercontent.com/SahilHasnain/seerate-mustafa-assets/main";

const SERIES_ID = "shifa-shareef-series";
const MANIFEST_URL = `${SHIFA_SERIES_REPOSITORY}/manifests/${SERIES_ID}.json?v=2`;
const CACHE_KEY = "shifa-shareef:audio-series-cache:v2";

export type ShifaAudioTrack = {
  id: string;
  playlistIndex: number;
  episodeNumber: number;
  title: string;
  audioUrl: string;
  durationSeconds: number | null;
  thumbnailUrl: string | null;
};

type ShifaManifestEntry = {
  playlistIndex: number;
  videoId: string;
  title: string;
  episodeNumber?: number;
  audioPath?: string;
  thumbnailPath?: string;
  audioUrl?: string | null;
  durationSeconds?: number | null;
  thumbnailUrl?: string | null;
};

type ShifaManifest = {
  id: string;
  title?: string;
  entries?: ShifaManifestEntry[];
};

export function formatAudioTitle(title: string): string {
  return title.replace(/\uFFFD/g, " | ").replace(/\s{2,}/g, " ").trim();
}

export function getShifaSeriesAudioUrl(
  playlistIndex: number,
  videoId: string,
): string {
  return `${SHIFA_SERIES_REPOSITORY}/audio/${SERIES_ID}/${String(playlistIndex).padStart(3, "0")}-${videoId}.m4a`;
}

export async function fetchShifaAudioTracks(): Promise<ShifaAudioTrack[]> {
  const response = await fetch(MANIFEST_URL);
  if (!response.ok) {
    throw new Error(`Shifa Shareef series manifest failed: ${response.status}`);
  }

  const manifest = (await response.json()) as ShifaManifest;
  if (manifest.id !== SERIES_ID || !Array.isArray(manifest.entries)) {
    throw new Error("Invalid Shifa Shareef series manifest");
  }

  return manifest.entries.map((entry) => ({
    id: entry.videoId,
    playlistIndex: entry.playlistIndex,
    episodeNumber: entry.episodeNumber ?? entry.playlistIndex,
    title: formatAudioTitle(entry.title),
    audioUrl:
      entry.audioUrl ||
      (entry.audioPath
        ? `${SHIFA_SERIES_REPOSITORY}/${entry.audioPath}`
        : getShifaSeriesAudioUrl(entry.playlistIndex, entry.videoId)),
    durationSeconds: entry.durationSeconds ?? null,
    thumbnailUrl: entry.thumbnailUrl
      ? entry.thumbnailUrl
      : entry.thumbnailPath
        ? `${SHIFA_SERIES_REPOSITORY}/${entry.thumbnailPath}`
        : null,
  }));
}

export async function loadCachedAudioTracks(): Promise<
  ShifaAudioTrack[] | null
> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw) as ShifaAudioTrack[];
    return Array.isArray(cached) ? cached : null;
  } catch {
    return null;
  }
}

export async function saveCachedAudioTracks(
  tracks: ShifaAudioTrack[],
): Promise<void> {
  try {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(tracks));
  } catch {
    // Caching is optional; playback still works from the manifest URL.
  }
}
