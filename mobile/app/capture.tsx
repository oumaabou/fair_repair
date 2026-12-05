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
import { useCallback, useEffect, useRef, useState } from "react";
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
import { COLORS, sharedStyles } from "@/constants/ui";
import type { RepairType } from "@/types/api";

const MIN_RECORDING_SECONDS = 5;
const MAX_RECORDING_SECONDS = 20;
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
    return 0.15;
  }
  return Math.max(0.08, Math.min(1, (meteringDb + 60) / 60));
}

export default function CaptureScreen() {
  const router = useRouter();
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
    ? Math.floor(recorderState.durationMillis / 1000)
    : recordedSeconds;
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
      const finalSeconds = Math.floor(recorderState.durationMillis / 1000);
      await audioRecorder.stop();
      setRecordedSeconds(Math.min(finalSeconds, MAX_RECORDING_SECONDS));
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

    const permission = await AudioModule.requestRecordingPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Microphone Permission Needed",
        "Please enable microphone access in your device settings so you can record engine or brake sounds."
      );
      return;
    }

    try {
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

  const handleToggleRecording = () => {
    if (isRecording) {
      if (elapsedSeconds < MIN_RECORDING_SECONDS) return;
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
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Camera Permission Needed",
        "Please allow camera access in your device settings to take a photo or video of the issue."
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
  };

  const handleChooseFromGallery = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Photo Library Permission Needed",
        "Please allow photo library access in your device settings to attach a photo or video."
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

  const canStopManually = elapsedSeconds >= MIN_RECORDING_SECONDS;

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
    <View style={sharedStyles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          style={sharedStyles.scrollView}
          contentContainerStyle={sharedStyles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={sharedStyles.sectionGroup}>
            <ScreenHeader title="Describe Issue" />
            <View style={sharedStyles.card}>
          <Text style={sharedStyles.sectionTitle}>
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
                    pressed && sharedStyles.pressed,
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

        <View style={sharedStyles.card}>
          <View style={styles.sectionHeaderRow}>
            <Text style={sharedStyles.sectionTitle}>Audio</Text>
            <Text style={styles.timerText}>
              {formatTime(elapsedSeconds)} / {formatTime(MAX_RECORDING_SECONDS)}
            </Text>
          </View>

          <Pressable
            onPress={handleToggleRecording}
            disabled={isRecording && !canStopManually}
            style={({ pressed }) => [
              styles.recordButton,
              isRecording && styles.recordButtonActive,
              isRecording && !canStopManually && styles.recordButtonLocked,
              pressed && sharedStyles.pressed,
            ]}
          >
            <View
              style={[styles.recordDot, isRecording && styles.recordDotActive]}
            />
            <Text
              style={[
                styles.recordButtonText,
                isRecording && styles.recordButtonTextActive,
              ]}
            >
              {isRecording
                ? canStopManually
                  ? "Stop Recording"
                  : `Recording... (${MIN_RECORDING_SECONDS - elapsedSeconds}s min)`
                : audioUri
                  ? "Re-record Engine Sound (5–20s)"
                  : "Record Engine Sound (5–20s)"}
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
            <View style={styles.audioPreviewRow}>
              <Pressable
                onPress={() => void handleTogglePreview()}
                style={({ pressed }) => [
                  sharedStyles.secondaryButton,
                  styles.audioActionButton,
                  pressed && sharedStyles.pressed,
                ]}
              >
                <Text style={sharedStyles.secondaryButtonText}>
                  {playerStatus.playing ? "Stop Preview" : "Play / Preview"}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => void startRecording()}
                style={({ pressed }) => [
                  sharedStyles.secondaryButton,
                  styles.audioActionButton,
                  pressed && sharedStyles.pressed,
                ]}
              >
                <Text style={sharedStyles.secondaryButtonText}>Re-record</Text>
              </Pressable>
            </View>
          )}
        </View>

        <View style={sharedStyles.card}>
          <Text style={sharedStyles.sectionTitle}>Photo or Video</Text>
          <View style={styles.mediaButtonsRow}>
            <Pressable
              onPress={() => void handleTakePhotoOrVideo()}
              style={({ pressed }) => [
                sharedStyles.secondaryButton,
                styles.mediaButton,
                pressed && sharedStyles.pressed,
              ]}
            >
              <Text style={styles.mediaButtonText} numberOfLines={2}>
                Take Photo / Video
              </Text>
            </Pressable>
            <Pressable
              onPress={() => void handleChooseFromGallery()}
              style={({ pressed }) => [
                sharedStyles.secondaryButton,
                styles.mediaButton,
                pressed && sharedStyles.pressed,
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
                  styles.removeButton,
                  pressed && sharedStyles.pressed,
                ]}
              >
                <Text style={styles.removeButtonText}>Remove</Text>
              </Pressable>
            </View>
          )}
        </View>

        <View style={sharedStyles.card}>
          <Text style={sharedStyles.sectionTitle}>Description</Text>
          <TextInput
            value={descriptionText}
            onChangeText={setDescriptionText}
            placeholder="Describe what you hear, see, or feel..."
            placeholderTextColor={COLORS.textMuted}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            style={styles.textArea}
          />

          <Pressable
            onPress={handleVoiceNote}
            style={({ pressed }) => [
              sharedStyles.secondaryButton,
              styles.voiceButton,
              voiceActive && styles.voiceButtonActive,
              pressed && sharedStyles.pressed,
            ]}
          >
            <Text style={sharedStyles.secondaryButtonText}>
              {voiceActive
                ? "Voice Note Added (Tap to Toggle)"
                : "Voice Note (Speech-to-Text)"}
            </Text>
          </Pressable>

          {spokenText ? (
            <Text style={styles.spokenPreview}>Transcript: “{spokenText}”</Text>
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
            sharedStyles.primaryButton,
            (!hasAnyInput || submitting) && sharedStyles.primaryButtonDisabled,
            pressed && sharedStyles.pressed,
          ]}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={sharedStyles.primaryButtonText}>Analyze Problem</Text>
          )}
        </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  pillsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  problemPill: {
    backgroundColor: COLORS.slateBg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  problemPillSelected: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  problemPillText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  problemPillTextSelected: {
    color: COLORS.primary,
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
    color: COLORS.textSecondary,
    fontVariant: ["tabular-nums"],
  },
  recordButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  recordButtonActive: {
    backgroundColor: COLORS.redBg,
    borderColor: COLORS.redText,
  },
  recordButtonLocked: {
    opacity: 0.75,
  },
  recordDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.primary,
  },
  recordDotActive: {
    backgroundColor: COLORS.redText,
  },
  recordButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.primary,
    textAlign: "center",
    flexShrink: 1,
  },
  recordButtonTextActive: {
    color: COLORS.redText,
  },
  meterContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 48,
    marginTop: 14,
    paddingHorizontal: 12,
    backgroundColor: COLORS.slateBg,
    borderRadius: 10,
  },
  meterBar: {
    width: 10,
    borderRadius: 5,
    backgroundColor: COLORS.border,
  },
  meterBarActive: {
    backgroundColor: COLORS.primary,
  },
  meterBarRecording: {
    backgroundColor: COLORS.redText,
  },
  audioPreviewRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  audioActionButton: {
    flex: 1,
    paddingVertical: 10,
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
    color: COLORS.textPrimary,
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
    backgroundColor: COLORS.slateBg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  thumbnail: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: COLORS.border,
  },
  videoBadge: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  videoBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.primary,
  },
  mediaMeta: {
    flex: 1,
  },
  mediaTypeLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  mediaFileName: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  removeButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.redBg,
  },
  removeButtonText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.redText,
  },
  textArea: {
    minHeight: 96,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.background,
    marginBottom: 10,
  },
  voiceButton: {
    backgroundColor: COLORS.slateBg,
  },
  voiceButtonActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  spokenPreview: {
    marginTop: 8,
    fontSize: 13,
    fontStyle: "italic",
    color: COLORS.textSecondary,
  },
  errorBox: {
    backgroundColor: COLORS.redBg,
    borderRadius: 10,
    padding: 12,
  },
  errorText: {
    color: COLORS.redText,
    fontSize: 13,
    fontWeight: "600",
  },
});
