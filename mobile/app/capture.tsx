import {
  AudioModule,
  RecordingPresets,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { createReport } from "@/api/client";
import { ScreenHeader } from "@/components/ScreenHeader";
import { ALL_PROBLEM_OPTIONS, isRepairType } from "@/constants/problemTypes";
import { useTheme, type ThemeColors } from "@/theme";
import type { RepairType } from "@/types/api";

const MAX_RECORDING_SECONDS = 10;
const METER_BAR_WEIGHTS = [
  0.35, 0.55, 0.8, 0.65, 0.95, 0.75, 1.0, 0.6, 0.85, 0.5, 0.7, 0.4,
];

interface SelectedMedia {
  uri: string;
  type: "image" | "video";
  fileName: string;
}

function formatTime(seconds: number): string {
  const clamped = Math.max(0, Math.min(seconds, MAX_RECORDING_SECONDS));
  return `00:${String(clamped).padStart(2, "0")}`;
}

function normalizeMetering(meteringDb?: number): number {
  if (typeof meteringDb !== "number" || Number.isNaN(meteringDb)) {
    return 0.18;
  }
  return Math.max(0.08, Math.min(1, (meteringDb + 60) / 60));
}

export default function CaptureScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const params = useLocalSearchParams<{ problem?: string }>();

  const [selectedProblem, setSelectedProblem] = useState<
    RepairType | undefined
  >(() => (isRepairType(params.problem) ? params.problem : undefined));

  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [recordedSeconds, setRecordedSeconds] = useState(0);

  const audioRecorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    isMeteringEnabled: true,
  });
  const recorderState = useAudioRecorderState(audioRecorder, 100);
  const player = useAudioPlayer(audioUri);
  const playerStatus = useAudioPlayerStatus(player);

  const [selectedMedia, setSelectedMedia] = useState<SelectedMedia | null>(
    null
  );
  const [descriptionText, setDescriptionText] = useState("");
  const [spokenText, setSpokenText] = useState("");
  const [voiceActive, setVoiceActive] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const stoppingRef = useRef(false);

  const isRecording = recorderState.isRecording;
  const elapsedSeconds = isRecording
    ? Math.min(
        MAX_RECORDING_SECONDS,
        Math.floor(recorderState.durationMillis / 1000)
      )
    : recordedSeconds;
  const remainingSeconds = Math.max(0, MAX_RECORDING_SECONDS - elapsedSeconds);
  const meterLevel = isRecording
    ? normalizeMetering(recorderState.metering)
    : 0.12;

  useEffect(() => {
    if (isRepairType(params.problem)) {
      setSelectedProblem(params.problem);
    }
  }, [params.problem]);

  const stopRecording = useCallback(async () => {
    if (stoppingRef.current || !recorderState.isRecording) return;

    stoppingRef.current = true;
    try {
      const finalSeconds = Math.max(
        1,
        Math.min(
          MAX_RECORDING_SECONDS,
          Math.floor(recorderState.durationMillis / 1000)
        )
      );
      await audioRecorder.stop();
      setRecordedSeconds(finalSeconds);
      if (audioRecorder.uri) {
        setAudioUri(audioRecorder.uri);
      }
      await AudioModule.setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
    } catch {
      // Ignore if recorder already stopped
    } finally {
      stoppingRef.current = false;
    }
  }, [audioRecorder, recorderState.durationMillis, recorderState.isRecording]);

  useEffect(() => {
    if (
      recorderState.isRecording &&
      recorderState.durationMillis >= MAX_RECORDING_SECONDS * 1000
    ) {
      void stopRecording();
    }
  }, [recorderState.isRecording, recorderState.durationMillis, stopRecording]);

  const startRecording = async () => {
    if (playerStatus.playing) {
      player.pause();
    }

    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Microphone Permission Denied",
          "Microphone access is required to record engine or brake sounds. Please enable it in your device settings and try again."
        );
        return;
      }

      await AudioModule.setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      setAudioUri(null);
      setRecordedSeconds(0);
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
    } catch (error) {
      Alert.alert(
        "Recording Unavailable",
        error instanceof Error
          ? error.message
          : "Could not start audio recording on this device."
      );
    }
  };

  const handleDeleteAudio = () => {
    if (playerStatus.playing) {
      player.pause();
    }
    setAudioUri(null);
    setRecordedSeconds(0);
  };

  const handleToggleRecording = () => {
    if (isRecording) {
      void stopRecording();
      return;
    }
    void startRecording();
  };

  const handleTogglePreview = async () => {
    if (!audioUri) return;

    if (playerStatus.playing) {
      player.pause();
      return;
    }

    try {
      await AudioModule.setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
      await player.seekTo(0);
      player.play();
    } catch {
      Alert.alert("Playback Error", "Unable to play the recorded audio clip.");
    }
  };

  const applyPickerAsset = (asset: ImagePicker.ImagePickerAsset) => {
    const mediaType: "image" | "video" =
      asset.type === "video" ? "video" : "image";
    const fallbackName =
      mediaType === "video" ? "capture-video.mp4" : "capture-photo.jpg";
    const fileName =
      asset.fileName ??
      asset.uri.split("/").pop()?.split("?")[0] ??
      fallbackName;

    setSelectedMedia({
      uri: asset.uri,
      type: mediaType,
      fileName,
    });
  };

  const handleTakePhotoOrVideo = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Camera Permission Denied",
          "Camera access is required to take a photo or video of the issue. Please enable it in your device settings."
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images", "videos"],
        videoMaxDuration: 15,
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        applyPickerAsset(result.assets[0]);
      }
    } catch {
      Alert.alert(
        "Camera Unavailable",
        "Could not open the camera on this device."
      );
    }
  };

  const handleChooseFromGallery = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Gallery Permission Denied",
          "Photo library access is required to attach a photo or video. Please enable it in your device settings."
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images", "videos"],
        videoMaxDuration: 15,
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        applyPickerAsset(result.assets[0]);
      }
    } catch {
      Alert.alert(
        "Gallery Unavailable",
        "Could not open your photo library on this device."
      );
    }
  };

  const handleVoiceNote = () => {
    setVoiceActive((prev) => !prev);
    if (!spokenText) {
      setSpokenText(
        "Loud metallic grinding sound from the front wheels when slowing down."
      );
    }
  };

  const hasAnyInput = Boolean(
    audioUri ||
      selectedMedia ||
      descriptionText.trim().length > 0 ||
      spokenText.trim().length > 0
  );

  const handleSubmit = async () => {
    if (!hasAnyInput || submitting) return;

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const combinedText = [descriptionText.trim(), spokenText.trim()]
        .filter(Boolean)
        .join("\n");

      const response = await createReport({
        text: combinedText || undefined,
        audioUri: audioUri ?? undefined,
        photoUri:
          selectedMedia?.type === "image" ? selectedMedia.uri : undefined,
        videoUri:
          selectedMedia?.type === "video" ? selectedMedia.uri : undefined,
      });
      router.push({
        pathname: "/processing",
        params: {
          reportId: response.reportId,
          ...(selectedProblem ? { repairType: selectedProblem } : {}),
        },
      });
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Failed to submit report."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.sectionGroup}>
            <ScreenHeader title="Describe Issue" />

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                What best matches the issue? (Optional)
              </Text>
              <View style={styles.pillsWrap}>
                {ALL_PROBLEM_OPTIONS.map((option) => {
                  const selected = selectedProblem === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      onPress={() =>
                        setSelectedProblem(selected ? undefined : option.value)
                      }
                      style={({ pressed }) => [
                        styles.problemPill,
                        selected && styles.problemPillSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.problemPillText,
                          selected && styles.problemPillTextSelected,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.card}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionTitle, styles.noBottomMargin]}>
                  Audio (10s Clip)
                </Text>
                <Text
                  style={[
                    styles.timerText,
                    isRecording && styles.timerTextRecording,
                  ]}
                >
                  {isRecording
                    ? `${remainingSeconds}s left`
                    : `${formatTime(recordedSeconds)} / ${formatTime(MAX_RECORDING_SECONDS)}`}
                </Text>
              </View>

              <View style={styles.tipBanner}>
                <Text style={styles.tipText}>
                  Hold phone ~30 cm from the open hood with minimal background
                  talking.
                </Text>
              </View>

              <Pressable
                onPress={handleToggleRecording}
                style={({ pressed }) => [
                  styles.recordButton,
                  isRecording && styles.recordButtonActive,
                  pressed && styles.pressed,
                ]}
              >
                <View
                  style={[
                    styles.recordDot,
                    isRecording && styles.recordDotActive,
                  ]}
                />
                <Text
                  style={[
                    styles.recordButtonText,
                    isRecording && styles.recordButtonTextActive,
                  ]}
                >
                  {isRecording
                    ? `Stop Recording (${remainingSeconds}s)`
                    : audioUri
                      ? "Re-record Engine Sound (10s)"
                      : "Record Engine Sound (10s)"}
                </Text>
              </Pressable>

              <View style={styles.meterContainer}>
                {METER_BAR_WEIGHTS.map((weight, index) => {
                  const barHeight = isRecording
                    ? Math.max(8, Math.round(8 + 34 * meterLevel * weight))
                    : audioUri
                      ? Math.round(10 + 22 * weight)
                      : 8;
                  return (
                    <View
                      key={index}
                      style={[
                        styles.meterBar,
                        { height: barHeight },
                        Boolean(audioUri) && styles.meterBarActive,
                        isRecording && styles.meterBarRecording,
                      ]}
                    />
                  );
                })}
              </View>

              {audioUri && !isRecording && (
                <View style={styles.audioCard}>
                  <View style={styles.audioCardMeta}>
                    <Text style={styles.audioCardTitle}>
                      Recorded Clip Ready
                    </Text>
                    <Text style={styles.audioCardSubtitle}>
                      {formatTime(recordedSeconds)} captured
                    </Text>
                  </View>
                  <View style={styles.audioPreviewRow}>
                    <Pressable
                      onPress={() => void handleTogglePreview()}
                      style={({ pressed }) => [
                        styles.secondaryButton,
                        styles.audioActionButton,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.secondaryButtonText}>
                        {playerStatus.playing ? "Pause" : "Play"}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void startRecording()}
                      style={({ pressed }) => [
                        styles.secondaryButton,
                        styles.audioActionButton,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.secondaryButtonText}>Re-record</Text>
                    </Pressable>
                    <Pressable
                      onPress={handleDeleteAudio}
                      style={({ pressed }) => [
                        styles.deleteButton,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.deleteButtonText}>Delete</Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Photo or Video</Text>
              <View style={styles.mediaButtonsRow}>
                <Pressable
                  onPress={() => void handleTakePhotoOrVideo()}
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    styles.mediaButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.mediaButtonText} numberOfLines={2}>
                    Take Photo / Video
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => void handleChooseFromGallery()}
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    styles.mediaButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.mediaButtonText} numberOfLines={2}>
                    Choose from Gallery
                  </Text>
                </Pressable>
              </View>

              {selectedMedia && (
                <View style={styles.mediaPreviewCard}>
                  {selectedMedia.type === "image" ? (
                    <Image
                      source={{ uri: selectedMedia.uri }}
                      style={styles.thumbnail}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.videoBadge}>
                      <Text style={styles.videoBadgeText}>VIDEO</Text>
                    </View>
                  )}
                  <View style={styles.mediaMeta}>
                    <Text style={styles.mediaTypeLabel}>
                      {selectedMedia.type === "video"
                        ? "Video Clip Attached"
                        : "Photo Attached"}
                    </Text>
                    <Text style={styles.mediaFileName} numberOfLines={1}>
                      {selectedMedia.fileName}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setSelectedMedia(null)}
                    style={({ pressed }) => [
                      styles.deleteButton,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.deleteButtonText}>Remove</Text>
                  </Pressable>
                </View>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Description</Text>
              <TextInput
                value={descriptionText}
                onChangeText={setDescriptionText}
                placeholder="Describe what you hear, see, or feel..."
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                style={styles.textArea}
              />

              <Pressable
                onPress={handleVoiceNote}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  styles.voiceButton,
                  voiceActive && styles.voiceButtonActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.secondaryButtonText}>
                  {voiceActive
                    ? "Voice Note Added (Tap to Toggle)"
                    : "Voice Note (Speech-to-Text)"}
                </Text>
              </Pressable>

              {spokenText ? (
                <Text style={styles.spokenPreview}>
                  Transcript: “{spokenText}”
                </Text>
              ) : null}
            </View>

            {errorMessage ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}
          </View>

          <Pressable
            onPress={() => void handleSubmit()}
            disabled={!hasAnyInput || submitting}
            style={({ pressed }) => [
              styles.primaryButton,
              (!hasAnyInput || submitting) && styles.primaryButtonDisabled,
              pressed && styles.pressed,
            ]}
          >
            {submitting ? (
              <ActivityIndicator color={colors.onAccent} />
            ) : (
              <Text style={styles.primaryButtonText}>Analyze Problem</Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    flex: {
      flex: 1,
    },
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: "space-between",
      paddingHorizontal: 18,
      paddingTop: 6,
      paddingBottom: 20,
      gap: 14,
    },
    sectionGroup: {
      gap: 14,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.textPrimary,
      marginBottom: 10,
    },
    noBottomMargin: {
      marginBottom: 0,
    },
    pillsWrap: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    problemPill: {
      backgroundColor: colors.elevated,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    problemPillSelected: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.accent,
    },
    problemPillText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    problemPillTextSelected: {
      color: colors.accent,
    },
    sectionHeaderRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 10,
    },
    timerText: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.textSecondary,
      fontVariant: ["tabular-nums"],
    },
    timerTextRecording: {
      color: colors.danger,
    },
    tipBanner: {
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.accent,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 9,
      marginBottom: 12,
    },
    tipText: {
      fontSize: 12,
      lineHeight: 17,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    recordButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.accent,
      borderRadius: 12,
      paddingVertical: 13,
      paddingHorizontal: 16,
    },
    recordButtonActive: {
      backgroundColor: colors.dangerSoft,
      borderColor: colors.danger,
    },
    recordDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.accent,
    },
    recordDotActive: {
      backgroundColor: colors.danger,
    },
    recordButtonText: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.accent,
      textAlign: "center",
      flexShrink: 1,
    },
    recordButtonTextActive: {
      color: colors.danger,
    },
    meterContainer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      height: 48,
      marginTop: 14,
      paddingHorizontal: 12,
      backgroundColor: colors.elevated,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    meterBar: {
      width: 10,
      borderRadius: 5,
      backgroundColor: colors.border,
    },
    meterBarActive: {
      backgroundColor: colors.accent,
    },
    meterBarRecording: {
      backgroundColor: colors.danger,
    },
    audioCard: {
      marginTop: 12,
      padding: 12,
      borderRadius: 10,
      backgroundColor: colors.elevated,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 10,
    },
    audioCardMeta: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    audioCardTitle: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.textPrimary,
    },
    audioCardSubtitle: {
      fontSize: 12,
      color: colors.textSecondary,
      fontVariant: ["tabular-nums"],
    },
    audioPreviewRow: {
      flexDirection: "row",
      gap: 8,
    },
    audioActionButton: {
      flex: 1,
      paddingVertical: 9,
      paddingHorizontal: 10,
    },
    deleteButton: {
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: 10,
      backgroundColor: colors.dangerSoft,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      alignItems: "center",
      justifyContent: "center",
    },
    deleteButtonText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.danger,
    },
    mediaButtonsRow: {
      flexDirection: "row",
      gap: 10,
    },
    mediaButton: {
      flex: 1,
      paddingHorizontal: 10,
      paddingVertical: 12,
    },
    mediaButtonText: {
      color: colors.textPrimary,
      fontSize: 13,
      fontWeight: "600",
      textAlign: "center",
    },
    mediaPreviewCard: {
      marginTop: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 10,
      borderRadius: 10,
      backgroundColor: colors.elevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    thumbnail: {
      width: 56,
      height: 56,
      borderRadius: 8,
      backgroundColor: colors.border,
    },
    videoBadge: {
      width: 56,
      height: 56,
      borderRadius: 8,
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    videoBadgeText: {
      fontSize: 11,
      fontWeight: "800",
      color: colors.accent,
    },
    mediaMeta: {
      flex: 1,
    },
    mediaTypeLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.textPrimary,
      marginBottom: 2,
    },
    mediaFileName: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    textArea: {
      minHeight: 96,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      padding: 12,
      fontSize: 15,
      color: colors.textPrimary,
      backgroundColor: colors.elevated,
      marginBottom: 10,
    },
    voiceButton: {
      backgroundColor: colors.elevated,
    },
    voiceButtonActive: {
      borderColor: colors.accent,
      backgroundColor: colors.accentSoft,
    },
    spokenPreview: {
      marginTop: 8,
      fontSize: 13,
      fontStyle: "italic",
      color: colors.textSecondary,
    },
    errorBox: {
      backgroundColor: colors.dangerSoft,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      borderRadius: 10,
      padding: 12,
    },
    errorText: {
      color: colors.danger,
      fontSize: 13,
      fontWeight: "600",
    },
    primaryButton: {
      backgroundColor: colors.accent,
      borderRadius: 12,
      paddingVertical: 15,
      paddingHorizontal: 20,
      alignItems: "center",
      justifyContent: "center",
    },
    primaryButtonDisabled: {
      opacity: 0.55,
    },
    primaryButtonText: {
      color: colors.onAccent,
      fontSize: 16,
      fontWeight: "700",
    },
    secondaryButton: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      paddingVertical: 13,
      paddingHorizontal: 16,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    secondaryButtonText: {
      color: colors.textPrimary,
      fontSize: 13,
      fontWeight: "600",
    },
    pressed: {
      opacity: 0.82,
    },
  });
