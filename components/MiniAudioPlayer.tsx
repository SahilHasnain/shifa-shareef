import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import {
  ActivityIndicator,
  ImageBackground,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAudioPlayerContext } from "./AudioPlayerProvider";
import { useAppTheme } from "../hooks/useAppTheme";
import { formatAudioTitle } from "../lib/shifa-audio-service";

const TAB_BAR_HEIGHT = 56;
const FULL_INK = "#17130B";

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

export default function MiniAudioPlayer() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [fullPlayerVisible, setFullPlayerVisible] = useState(false);
  const {
    currentTrack,
    isLiveStreaming,
    playing,
    buffering,
    currentTime,
    duration,
    togglePlayback,
    stop,
  } = useAudioPlayerContext();

  if (!currentTrack && !isLiveStreaming) return null;

  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
  const title = currentTrack
    ? formatAudioTitle(currentTrack.title)
    : "Shifa Shareef Live";

  return (
    <>
      <View
        style={[
          styles.container,
          {
            bottom: TAB_BAR_HEIGHT + insets.bottom,
            backgroundColor: colors.surface.warmIvory,
            borderColor: colors.surface.softBeige,
          },
        ]}
      >
        {!isLiveStreaming && (
          <View
            style={[
              styles.progressTrack,
              { backgroundColor: colors.surface.softBeige },
            ]}
          >
            <View
              style={[styles.progressFill, { width: `${progress * 100}%` }]}
            />
          </View>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open full audio player"
          onPress={() => setFullPlayerVisible(true)}
          style={styles.entry}
        >
          <View
            style={[
              styles.thumbnailFallback,
              { backgroundColor: colors.secondary.lightGold },
            ]}
          >
            <Text style={[styles.thumbnailText, { color: FULL_INK }]}>♪</Text>
          </View>
          <View style={styles.copy}>
            <Text
              style={[styles.title, { color: colors.text.primary }]}
              numberOfLines={1}
            >
              {title}
            </Text>
            <Text style={[styles.meta, { color: colors.text.tertiary }]}>
              {isLiveStreaming
                ? "Live Stream"
                : `${formatTime(currentTime)} / ${formatTime(duration)}`}
            </Text>
          </View>
        </Pressable>
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={playing ? "Pause audio" : "Resume audio"}
            onPress={togglePlayback}
            style={({ pressed }) => [
              styles.control,
              { borderColor: colors.surface.softBeige },
              pressed && styles.pressed,
            ]}
          >
            {buffering ? (
              <ActivityIndicator size="small" color={colors.primary.deepGreen} />
            ) : (
              <Ionicons
                name={playing ? "pause" : "play"}
                size={18}
                color={colors.text.primary}
              />
            )}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close audio player"
            onPress={stop}
            style={({ pressed }) => [
              styles.close,
              { borderColor: colors.surface.softBeige },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.closeText, { color: colors.text.tertiary }]}>
              ×
            </Text>
          </Pressable>
        </View>
      </View>

      <Modal
        visible={fullPlayerVisible}
        animationType="slide"
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setFullPlayerVisible(false)}
      >
        <FullAudioPlayer onClose={() => setFullPlayerVisible(false)} />
      </Modal>
    </>
  );
}

function FullAudioPlayer({ onClose }: { onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [seekBarWidth, setSeekBarWidth] = useState(0);
  const {
    currentTrack,
    isLiveStreaming,
    playing,
    buffering,
    currentTime,
    duration,
    togglePlayback,
    seekTo,
    seekBy,
  } = useAudioPlayerContext();

  if (!currentTrack && !isLiveStreaming) return null;

  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
  const title = currentTrack
    ? formatAudioTitle(currentTrack.title)
    : "Shifa Shareef Live";

  const handleSeek = (event: GestureResponderEvent) => {
    if (duration <= 0 || seekBarWidth <= 0) return;
    const ratio = Math.min(
      Math.max(event.nativeEvent.locationX / seekBarWidth, 0),
      1,
    );
    seekTo(ratio * duration);
  };

  return (
    <ImageBackground
      source={require("../assets/images/background-v2.png")}
      resizeMode="cover"
      style={[
        styles.fullScreen,
        {
          marginBottom: TAB_BAR_HEIGHT + insets.bottom,
          paddingTop: insets.top + 12,
          paddingBottom: 20,
        },
      ]}
      imageStyle={styles.fullBackgroundImage}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to audio list"
        onPress={onClose}
        style={styles.dismiss}
      >
        <SymbolView
          name={{ ios: "chevron.left", android: "arrow_back", web: "arrow_back" }}
          size={18}
          tintColor={FULL_INK}
        />
        <Text style={styles.dismissText}>Back</Text>
      </Pressable>

      <View style={styles.fullContent}>
        <Text style={styles.fullTitle} numberOfLines={3}>
          {title}
        </Text>

        {!isLiveStreaming && duration > 0 && (
          <View style={styles.seekArea}>
            <Pressable
              accessibilityRole="adjustable"
              accessibilityLabel="Seek audio position"
              onLayout={(event) => setSeekBarWidth(event.nativeEvent.layout.width)}
              onPress={handleSeek}
              style={styles.seekTrack}
            >
              <View
                style={[styles.progressFill, { width: `${progress * 100}%` }]}
              />
            </Pressable>
            <View style={styles.timeRow}>
              <Text style={styles.time}>{formatTime(currentTime)}</Text>
              <Text style={styles.time}>
                -{formatTime(Math.max(duration - currentTime, 0))}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.controls}>
          {!isLiveStreaming && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Seek back 10 seconds"
              onPress={() => seekBy(-10)}
              style={styles.seekButton}
            >
              <MaterialIcons name="replay-10" size={30} color="#17130B" />
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={playing ? "Pause audio" : "Play audio"}
            onPress={togglePlayback}
            style={styles.playButton}
          >
            {buffering ? (
              <ActivityIndicator color="#F1E0A4" />
            ) : (
              <Text style={styles.playText}>{playing ? "Ⅱ" : "▶"}</Text>
            )}
          </Pressable>
          {!isLiveStreaming && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Seek forward 30 seconds"
              onPress={() => seekBy(30)}
              style={styles.seekButton}
            >
              <MaterialIcons name="forward-30" size={30} color="#17130B" />
            </Pressable>
          )}
        </View>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 40,
    minHeight: 68,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  progressTrack: { position: "absolute", top: 0, left: 0, right: 0, height: 2 },
  progressFill: { height: "100%", backgroundColor: "#173D31" },
  entry: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 9 },
  thumbnailFallback: {
    width: 42,
    height: 42,
    flexShrink: 0,
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  thumbnailText: { fontSize: 22 },
  copy: { flex: 1, minWidth: 0, maxWidth: "55%", gap: 3 },
  title: { maxWidth: "100%", flexShrink: 1, fontSize: 13, fontWeight: "600" },
  meta: { fontSize: 10 },
  actions: { flexDirection: "row", alignItems: "center", gap: 16, flexShrink: 0 },
  control: {
    width: 38,
    height: 38,
    flexShrink: 0,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  controlText: { fontSize: 15, fontWeight: "700" },
  close: {
    width: 32,
    height: 32,
    flexShrink: 0,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  closeText: { fontSize: 22, lineHeight: 25 },
  fullScreen: { flex: 1 },
  fullBackgroundImage: { opacity: 1 },
  dismiss: {
    alignSelf: "flex-start",
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 0,
    backgroundColor: "#FFF9EA",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dismissText: { fontSize: 13, fontWeight: "700", color: FULL_INK },
  fullContent: {
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "center",
    paddingHorizontal: 24,
    gap: 16,
  },
  fullTitle: {
    width: "100%",
    textAlign: "center",
    fontSize: 23,
    lineHeight: 31,
    fontWeight: "700",
    color: FULL_INK,
  },
  seekArea: { width: "100%", marginTop: 20 },
  seekTrack: {
    height: 5,
    borderRadius: 999,
    overflow: "hidden",
    backgroundColor: "rgba(23, 19, 11, 0.18)",
  },
  timeRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  time: { fontSize: 11, color: "rgba(23, 19, 11, 0.65)" },
  controls: { flexDirection: "row", alignItems: "center", gap: 26, marginTop: 20 },
  seekButton: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  playButton: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "#173D31",
    alignItems: "center",
    justifyContent: "center",
  },
  playText: { color: "#F1E0A4", fontSize: 25, fontWeight: "700" },
  pressed: { opacity: 0.7 },
});
