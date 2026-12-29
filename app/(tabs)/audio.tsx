import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, ImageBackground, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAudioPlayerContext } from "../../components/AudioPlayerProvider";
import { shadows, typography } from "../../constants/theme";
import { useAppTheme } from "../../hooks/useAppTheme";
import { useShifaAudios } from "../../hooks/useShifaAudios";
import {
  deleteDownloadedTrack,
  downloadTrack,
  getDownloadedTracksInfo,
} from "../../lib/audio-download-service";
import type { ShifaAudioTrack } from "../../lib/shifa-audio-service";

type SubTab = "library" | "live";

export default function AudioScreen() {
  const insets = useSafeAreaInsets();
  const { colors, resolvedTheme } = useAppTheme();
  const { tracks, isLoading, isRefreshing, error, refresh } = useShifaAudios();
  const {
    currentTrack,
    playing,
    audioProgress,
    playTrack,
  } = useAudioPlayerContext();
  const [activeTab, setActiveTab] = useState<SubTab>("library");
  const [downloadedIds, setDownloadedIds] = useState<Set<string>>(new Set());
  const [downloadingIds, setDownloadingIds] = useState<Set<string>>(new Set());
  const downloadingRef = useRef(new Set<string>());
  const isDark = resolvedTheme === "dark";
  const screenBackground = isDark ? "#0B100D" : colors.surface.lightCream;
  const cardBackground = isDark ? "#1A2520" : "#FFFFFF";
  const activeCardBackground = isDark ? "#23302A" : "#F8F0D8";

  useEffect(() => {
    void getDownloadedTracksInfo().then((map) => setDownloadedIds(new Set(Object.keys(map))));
  }, []);

  const activeTrack = useMemo(
    () => tracks.find((track) => track.id === currentTrack?.id) ?? currentTrack,
    [currentTrack, tracks],
  );

  const handleDownloadToggle = useCallback(async (track: ShifaAudioTrack) => {
    if (downloadingRef.current.has(track.id)) return;
    const isDownloaded = downloadedIds.has(track.id);
    if (isDownloaded) {
      await deleteDownloadedTrack(track.id);
      setDownloadedIds((previous) => {
        const next = new Set(previous);
        next.delete(track.id);
        return next;
      });
      return;
    }

    downloadingRef.current.add(track.id);
    setDownloadingIds((previous) => new Set(previous).add(track.id));
    const result = await downloadTrack(track);
    downloadingRef.current.delete(track.id);
    setDownloadingIds((previous) => {
      const next = new Set(previous);
      next.delete(track.id);
      return next;
    });
    if (result) setDownloadedIds((previous) => new Set(previous).add(track.id));
  }, [downloadedIds]);

  return (
    <View style={{ flex: 1, backgroundColor: screenBackground }}>
      {activeTab === "live" ? (
        <ImageBackground
          source={require("../../assets/images/background-v2.png")}
          resizeMode="cover"
          imageStyle={{ opacity: 0.9 }}
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
        />
      ) : null}
      <View style={{ paddingTop: insets.top + 18, paddingHorizontal: 20, paddingBottom: 16 }}>
        <View style={{ marginBottom: 18, gap: 6 }}>
          <Text style={{ color: colors.text.primary, fontSize: typography.size["4xl"], fontWeight: typography.weight.extrabold }}>
            Listen
          </Text>
          <Text style={{ color: colors.text.tertiary, fontSize: typography.size.sm }}>
            Dars e Shifa episodes and live stream
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {(["library", "live"] as const).map((tab) => (
            <Pressable key={tab} onPress={() => setActiveTab(tab)} style={{ flex: 1 }}>
              <View style={{ backgroundColor: activeTab === tab ? "#173D31" : (isDark ? "rgba(255,249,234,0.07)" : "rgba(23,61,49,0.06)"), paddingVertical: 10, borderRadius: 17 }}>
                <Text style={{ color: activeTab === tab ? "#FFF9EA" : colors.text.secondary, fontSize: typography.size.sm, fontWeight: typography.weight.semibold, textAlign: "center" }}>
                  {tab === "library" ? "Library" : "Live Stream"}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      </View>

      {activeTab === "library" ? (
        <FlatList
          data={tracks}
          keyExtractor={(item) => item.id}
          refreshing={isRefreshing}
          onRefresh={() => void refresh()}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: activeTrack ? 150 : 96 }}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          ListEmptyComponent={<EmptyState isLoading={isLoading} error={error} colors={colors} onRetry={() => void refresh()} />}
          renderItem={({ item }) => {
            const isActive = item.id === currentTrack?.id;
            const isThisPlaying = isActive && playing;
            return (
              <Pressable
                onPress={() => void playTrack(item)}
                style={({ pressed }) => ({
                  backgroundColor: isActive ? "#173D31" : isDark ? "#D4B76A" : "#C9A961",
                  borderRadius: 16,
                  marginHorizontal: 6,
                  overflow: "hidden",
                  padding: 2,
                  opacity: pressed ? 0.86 : 1,
                  ...shadows.lg,
                  elevation: 3,
                })}
              >
                <View style={{ backgroundColor: isActive ? activeCardBackground : cardBackground, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 15 }}>
                  <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
                    <View style={{ width: 54, height: 54, borderRadius: 18, backgroundColor: isActive ? colors.primary.deepGreen : (isDark ? "rgba(241,224,164,0.1)" : "rgba(201,169,97,0.18)"), alignItems: "center", justifyContent: "center" }}>
                      <Ionicons name={isThisPlaying ? "pause" : "play"} size={22} color={isActive ? colors.secondary.lightGold : colors.secondary.mutedGold} />
                    </View>
                    <Text style={{ flex: 1, color: colors.text.primary, fontSize: typography.size.base, fontWeight: typography.weight.bold, lineHeight: 20 }} numberOfLines={2}>
                      {item.title}
                    </Text>
                    <Pressable onPress={(event) => { event.stopPropagation(); void handleDownloadToggle(item); }} hitSlop={8}>
                      <Ionicons name={downloadingIds.has(item.id) ? "sync-circle" : downloadedIds.has(item.id) ? "checkmark-circle" : "cloud-download-outline"} size={20} color={colors.secondary.mutedGold} />
                    </Pressable>
                  </View>
                  {!isActive && audioProgress[item.id]?.progressPercent > 0 ? <View style={{ marginTop: 10, height: 3, borderRadius: 2, backgroundColor: "rgba(201,169,97,0.18)", overflow: "hidden" }}><View style={{ height: "100%", width: `${Math.round(audioProgress[item.id].progressPercent * 100)}%`, backgroundColor: colors.secondary.mutedGold }} /></View> : null}
                </View>
              </Pressable>
            );
          }}
        />
      ) : (
        <View style={{ flex: 1, justifyContent: "flex-end", alignItems: "center", padding: 20, paddingBottom: 92 }}>
          <View style={{ width: "100%", alignItems: "center", gap: 18, backgroundColor: cardBackground, borderRadius: 22, borderWidth: 1, borderColor: isDark ? "rgba(241,224,164,0.12)" : "rgba(23,61,49,0.08)", paddingHorizontal: 20, paddingVertical: 24, ...shadows.md }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 7, borderRadius: 999, backgroundColor: isDark ? "rgba(220,53,69,0.18)" : "rgba(220,53,69,0.12)", paddingHorizontal: 12, paddingVertical: 7 }}>
              <Ionicons name="flag-outline" size={15} color={colors.accent.error} />
              <Text style={{ color: colors.accent.error, fontSize: typography.size.xs, fontWeight: typography.weight.bold, letterSpacing: 0.4 }}>
                LIVE SERVICE UNAVAILABLE
              </Text>
            </View>
            <Text style={{ color: colors.text.primary, fontSize: typography.size["3xl"], fontWeight: typography.weight.extrabold, textAlign: "center" }}>Shifa Shareef Live</Text>
            <Text style={{ color: colors.text.tertiary, fontSize: typography.size.sm, lineHeight: 21, textAlign: "center" }}>
              We are working on bringing the live service back. Please check again soon.
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

function EmptyState({ isLoading, error, colors, onRetry }: { isLoading: boolean; error: string | null; colors: ReturnType<typeof useAppTheme>["colors"]; onRetry: () => void }) {
  return <View style={{ padding: 24, alignItems: "center", gap: 10 }}>
    {isLoading ? <ActivityIndicator color={colors.secondary.mutedGold} /> : <Text style={{ color: colors.text.tertiary, textAlign: "center" }}>{error ?? "No audio found."}</Text>}
    {error ? <Pressable onPress={onRetry}><Text style={{ color: colors.primary.deepGreen, fontWeight: "700" }}>Retry</Text></Pressable> : null}
  </View>;
}
