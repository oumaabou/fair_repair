import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { getDiagnosis, submitFollowUp } from "@/api/client";
import { ScreenHeader } from "@/components/ScreenHeader";
import { isRepairType } from "@/constants/problemTypes";
import { useTheme, type ThemeColors } from "@/theme";
import type {
  DiagnosisResponse,
  FollowUpPrompt,
  RepairType,
  Severity,
} from "@/types/api";

type SafetyTier = "safe" | "caution" | "danger";

function getSeverityStyle(severity: Severity, colors: ThemeColors) {
  switch (severity) {
    case "high":
      return {
        bg: colors.dangerSoft,
        border: colors.dangerBorder,
        text: colors.danger,
        label: "High Severity",
      };
    case "medium":
      return {
        bg: colors.warningSoft,
        border: colors.warningBorder,
        text: colors.warning,
        label: "Medium Severity",
      };
    case "low":
      return {
        bg: colors.successSoft,
        border: colors.successBorder,
        text: colors.success,
        label: "Low Severity",
      };
  }
}

function getSafetyTier(diagnosis: DiagnosisResponse): SafetyTier {
  const causes = diagnosis.causes ?? [];
  const hasUnsafeCause = causes.some((c) => !c.safeToDrive);
  const hasHighSeverity = causes.some((c) => c.severity === "high");
  const hasMediumSeverity = causes.some((c) => c.severity === "medium");

  if (hasUnsafeCause || hasHighSeverity) {
    return "danger";
  }
  if (diagnosis.safetyWarning || hasMediumSeverity) {
    return "caution";
  }
  return "safe";
}

function getSafetyBannerMeta(tier: SafetyTier, colors: ThemeColors) {
  switch (tier) {
    case "danger":
      return {
        title: "Do Not Drive",
        bg: colors.dangerSoft,
        border: colors.dangerBorder,
        text: colors.danger,
      };
    case "caution":
      return {
        title: "Drive with Caution",
        bg: colors.warningSoft,
        border: colors.warningBorder,
        text: colors.warning,
      };
    case "safe":
      return {
        title: "Safe to Drive",
        bg: colors.successSoft,
        border: colors.successBorder,
        text: colors.success,
      };
  }
}

function getFollowUpText(followUp: FollowUpPrompt): string {
  if (typeof followUp === "string") return followUp;
  return (
    followUp.question ??
    followUp.prompt ??
    "Please share a bit more detail about when the issue happens."
  );
}

export default function ResultsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const params = useLocalSearchParams<{
    reportId?: string;
    repairType?: string;
  }>();
  const reportId = params.reportId ?? "rep_01J9X4K2M8";
  const initialRepairType: RepairType = isRepairType(params.repairType)
    ? params.repairType
    : "brake_grinding";

  const [diagnosis, setDiagnosis] = useState<DiagnosisResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [followUpText, setFollowUpText] = useState("");
  const [sendingFollowUp, setSendingFollowUp] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    getDiagnosis(reportId, initialRepairType)
      .then((data) => {
        if (active) setDiagnosis(data);
      })
      .catch((error) => {
        if (active) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "Could not load diagnosis results."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, [initialRepairType, reportId]);

  const handleCopyQuestions = async () => {
    if (!diagnosis?.questions?.length) return;
    const formatted = diagnosis.questions.map((q) => `• ${q}`).join("\n");
    await Clipboard.setStringAsync(formatted);
    setCopied(true);
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
  };

  const handleSendFollowUp = async () => {
    const trimmed = followUpText.trim();
    if (trimmed.length < 4 || sendingFollowUp || !diagnosis) return;

    setSendingFollowUp(true);
    setFollowUpError(null);
    try {
      const updated = await submitFollowUp(
        diagnosis.reportId,
        { answerText: trimmed },
        diagnosis.repairType ?? initialRepairType
      );
      setDiagnosis(updated);
      setFollowUpText("");
    } catch (error) {
      setFollowUpError(
        error instanceof Error ? error.message : "Failed to send follow-up."
      );
    } finally {
      setSendingFollowUp(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.safeArea}>
        <View style={styles.loadingState}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Loading diagnosis...</Text>
        </View>
      </View>
    );
  }

  if (!diagnosis || loadError) {
    return (
      <View style={styles.safeArea}>
        <View style={styles.fallbackWrap}>
          <ScreenHeader title="Diagnosis Results" />
          <View style={styles.fallbackCard}>
            <Text style={styles.fallbackTitle}>Diagnosis Unavailable</Text>
            <Text style={styles.fallbackBody}>
              {loadError ??
                "We couldn't find diagnosis data for this report. Start a new check to get fresh results."}
            </Text>
            <Pressable
              onPress={() => router.replace("/capture")}
              style={({ pressed }) => [
                styles.primaryButton,
                styles.fallbackButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryButtonText}>Run New Diagnosis</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  const causes = diagnosis.causes ?? [];
  const questions = diagnosis.questions ?? [];
  const evidence = diagnosis.evidence ?? [];
  const confidenceStatus = diagnosis.confidenceStatus ?? "confident";
  const resolvedRepairType: RepairType =
    diagnosis.repairType ?? initialRepairType;

  const safetyTier = getSafetyTier(diagnosis);
  const safetyMeta = getSafetyBannerMeta(safetyTier, colors);

  const showFollowUpCard =
    (confidenceStatus === "needs_more" || confidenceStatus === "inconclusive") &&
    Boolean(diagnosis.followUp);
  const canSendFollowUp = followUpText.trim().length >= 4 && !sendingFollowUp;

  return (
    <View style={styles.safeArea}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.sectionGroup}>
          <ScreenHeader title="Diagnosis Results" />

          {/* 3-Tier Semantic Safety Banner */}
          <View
            style={[
              styles.safetyAlertBanner,
              {
                backgroundColor: safetyMeta.bg,
                borderColor: safetyMeta.border,
              },
            ]}
          >
            <Text style={[styles.safetyAlertTitle, { color: safetyMeta.text }]}>
              {safetyMeta.title}
            </Text>
            <Text style={[styles.safetyAlertBody, { color: colors.textPrimary }]}>
              {diagnosis.safetyWarning ??
                (safetyTier === "safe"
                  ? "No immediate safety risk detected based on your report. Still confirm with a certified mechanic."
                  : safetyTier === "caution"
                    ? "Drive carefully and avoid long highway trips until a mechanic inspects your vehicle."
                    : "This issue may affect safe vehicle operation. Have it inspected or towed before driving.")}
            </Text>
          </View>

          {/* Fair Price Hint Summary Card */}
          {diagnosis.fairPriceHint ? (
            <View style={styles.card}>
              <Text style={styles.priceLabel}>Fair Price Hint</Text>
              <Text style={styles.priceRange}>
                ${diagnosis.fairPriceHint.low} – ${diagnosis.fairPriceHint.high}
              </Text>
              <Text style={styles.priceSubtext}>
                Median ${diagnosis.fairPriceHint.median}{" "}
                {diagnosis.fairPriceHint.currency} before in-person inspection
              </Text>
            </View>
          ) : null}

          {/* More Info Needed Follow-Up Card */}
          {showFollowUpCard && diagnosis.followUp && (
            <View style={[styles.card, styles.followUpCard]}>
              <Text style={styles.followUpTitle}>More Info Needed</Text>
              <Text style={styles.followUpPrompt}>
                {getFollowUpText(diagnosis.followUp)}
              </Text>
              <TextInput
                value={followUpText}
                onChangeText={setFollowUpText}
                placeholder="Type your answer (at least 4 characters)..."
                placeholderTextColor={colors.textMuted}
                style={styles.followUpInput}
              />
              {followUpError ? (
                <Text style={styles.followUpError}>{followUpError}</Text>
              ) : null}
              <Pressable
                onPress={() => void handleSendFollowUp()}
                disabled={!canSendFollowUp}
                style={({ pressed }) => [
                  styles.primaryButton,
                  !canSendFollowUp && styles.primaryButtonDisabled,
                  pressed && styles.pressed,
                ]}
              >
                {sendingFollowUp ? (
                  <ActivityIndicator color={colors.onAccent} />
                ) : (
                  <Text style={styles.primaryButtonText}>Send Follow-Up</Text>
                )}
              </Pressable>
            </View>
          )}

          {/* Likely Causes */}
          {causes.length > 0 && (
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionTitle}>Likely Causes</Text>
              <View style={styles.causesList}>
                {causes.slice(0, 3).map((cause) => {
                  const severityStyle = getSeverityStyle(cause.severity, colors);
                  const pct = Math.round(cause.confidence * 100);
                  return (
                    <View key={cause.name} style={styles.card}>
                      <View style={styles.causeHeader}>
                        <Text style={styles.causeName}>{cause.name}</Text>
                        <View
                          style={[
                            styles.pill,
                            {
                              backgroundColor: severityStyle.bg,
                              borderColor: severityStyle.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.pillText,
                              { color: severityStyle.text },
                            ]}
                          >
                            {severityStyle.label}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.confidenceRow}>
                        <Text style={styles.confidenceLabel}>Confidence</Text>
                        <Text style={styles.confidenceValue}>{pct}%</Text>
                      </View>
                      <View style={styles.barTrack}>
                        <View style={[styles.barFill, { width: `${pct}%` }]} />
                      </View>

                      <Text style={styles.causeSummary}>{cause.summary}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          {/* Why We Think This (Evidence) */}
          {evidence.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Why We Think This</Text>
              <View style={styles.questionsList}>
                {evidence.map((item, index) => (
                  <View key={index} style={styles.questionRow}>
                    <Text style={styles.bullet}>•</Text>
                    <Text style={styles.questionText}>{item}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Questions to Ask Your Mechanic */}
          {questions.length > 0 && (
            <View style={styles.card}>
              <View style={styles.questionsHeader}>
                <Text style={[styles.sectionTitle, styles.questionsTitle]}>
                  Questions to Ask Your Mechanic
                </Text>
                <Pressable
                  onPress={() => void handleCopyQuestions()}
                  style={({ pressed }) => [
                    styles.copyButton,
                    copied && styles.copyButtonDone,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.copyButtonText,
                      copied && styles.copyButtonTextDone,
                    ]}
                  >
                    {copied ? "Copied! ✓" : "Copy Questions"}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.questionsList}>
                {questions.map((question, index) => (
                  <View key={index} style={styles.questionRow}>
                    <Text style={styles.bullet}>•</Text>
                    <Text style={styles.questionText}>{question}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Disclaimer Card */}
          <View style={styles.disclaimerCard}>
            <Text style={styles.disclaimerTitle}>
              Confirm with a certified mechanic before authorizing repairs
            </Text>
            <Text style={styles.disclaimerBody}>{diagnosis.disclaimer}</Text>
          </View>
        </View>

        {/* Bottom Primary CTA */}
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/shops",
              params: {
                reportId: diagnosis.reportId,
                repairType: resolvedRepairType,
              },
            })
          }
          style={({ pressed }) => [
            styles.primaryButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.primaryButtonText}>Find Fair-Priced Shops</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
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
    loadingState: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      gap: 12,
    },
    loadingText: {
      fontSize: 15,
      color: colors.textSecondary,
    },
    fallbackWrap: {
      flex: 1,
      paddingHorizontal: 18,
      paddingTop: 6,
      gap: 16,
    },
    fallbackCard: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: 22,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 10,
    },
    fallbackTitle: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.textPrimary,
    },
    fallbackBody: {
      fontSize: 14,
      lineHeight: 20,
      color: colors.textSecondary,
    },
    fallbackButton: {
      marginTop: 6,
    },
    safetyAlertBanner: {
      borderWidth: 1,
      borderRadius: 14,
      padding: 16,
    },
    safetyAlertTitle: {
      fontSize: 16,
      fontWeight: "800",
      marginBottom: 4,
    },
    safetyAlertBody: {
      fontSize: 13,
      lineHeight: 19,
    },
    priceLabel: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textMuted,
    },
    priceRange: {
      fontSize: 30,
      fontWeight: "800",
      color: colors.textPrimary,
      marginTop: 2,
    },
    priceSubtext: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 4,
    },
    followUpCard: {
      borderColor: colors.accent,
      backgroundColor: colors.accentSoft,
      gap: 10,
    },
    followUpTitle: {
      fontSize: 16,
      fontWeight: "800",
      color: colors.accent,
    },
    followUpPrompt: {
      fontSize: 14,
      lineHeight: 20,
      color: colors.textPrimary,
    },
    followUpInput: {
      minHeight: 46,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 14,
      color: colors.textPrimary,
      backgroundColor: colors.surface,
    },
    followUpError: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.danger,
    },
    sectionBlock: {
      gap: 4,
    },
    causesList: {
      gap: 12,
    },
    causeHeader: {
      gap: 8,
      marginBottom: 12,
    },
    causeName: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.textPrimary,
      lineHeight: 21,
    },
    pill: {
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: 999,
      borderWidth: 1,
      alignSelf: "flex-start",
    },
    pillText: {
      fontSize: 12,
      fontWeight: "700",
    },
    confidenceRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: 6,
    },
    confidenceLabel: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textMuted,
    },
    confidenceValue: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.accent,
    },
    barTrack: {
      height: 8,
      borderRadius: 999,
      backgroundColor: colors.elevated,
      overflow: "hidden",
    },
    barFill: {
      height: "100%",
      borderRadius: 999,
      backgroundColor: colors.accent,
    },
    causeSummary: {
      marginTop: 10,
      fontSize: 13,
      lineHeight: 19,
      color: colors.textSecondary,
    },
    questionsHeader: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 8,
      marginBottom: 12,
    },
    questionsTitle: {
      flex: 1,
      marginBottom: 0,
    },
    copyButton: {
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.accent,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 7,
    },
    copyButtonDone: {
      backgroundColor: colors.successSoft,
      borderColor: colors.successBorder,
    },
    copyButtonText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.accent,
    },
    copyButtonTextDone: {
      color: colors.success,
    },
    questionsList: {
      gap: 10,
    },
    questionRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
    },
    bullet: {
      fontSize: 16,
      lineHeight: 20,
      color: colors.accent,
      fontWeight: "700",
    },
    questionText: {
      flex: 1,
      fontSize: 14,
      lineHeight: 20,
      color: colors.textSecondary,
    },
    disclaimerCard: {
      backgroundColor: colors.elevated,
      borderRadius: 12,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },
    disclaimerTitle: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.textPrimary,
      marginBottom: 4,
    },
    disclaimerBody: {
      fontSize: 12,
      lineHeight: 18,
      color: colors.textMuted,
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
    pressed: {
      opacity: 0.82,
    },
  });
