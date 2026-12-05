import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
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
import { COLORS, sharedStyles } from "@/constants/ui";
import type {
  DiagnosisResponse,
  FollowUpPrompt,
  RepairType,
  Severity,
} from "@/types/api";

function getSeverityStyle(severity: Severity) {
  switch (severity) {
    case "high":
      return { bg: COLORS.redBg, text: COLORS.redText, label: "High Severity" };
    case "medium":
      return {
        bg: COLORS.amberBg,
        text: COLORS.amberText,
        label: "Medium Severity",
      };
    case "low":
      return { bg: COLORS.greenBg, text: COLORS.greenText, label: "Low Severity" };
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
  const [copied, setCopied] = useState(false);

  const [followUpText, setFollowUpText] = useState("");
  const [sendingFollowUp, setSendingFollowUp] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getDiagnosis(reportId, initialRepairType)
      .then((data) => {
        if (active) setDiagnosis(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialRepairType, reportId]);

  const handleCopyQuestions = async () => {
    if (!diagnosis?.questions?.length) return;
    const formatted = diagnosis.questions
      .map((q, index) => `${index + 1}. ${q}`)
      .join("\n");
    await Clipboard.setStringAsync(formatted);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendFollowUp = async () => {
    const trimmed = followUpText.trim();
    if (!trimmed || sendingFollowUp || !diagnosis) return;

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

  if (loading || !diagnosis) {
    return (
      <View style={sharedStyles.safeArea}>
        <View style={styles.loadingState}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading diagnosis...</Text>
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

  const isSafeToDrive = causes.every((c) => c.safeToDrive);
  const showSafetyBanner = Boolean(diagnosis.safetyWarning) || !isSafeToDrive;

  const showFollowUpCard =
    (confidenceStatus === "needs_more" || confidenceStatus === "inconclusive") &&
    Boolean(diagnosis.followUp);

  return (
    <View style={sharedStyles.safeArea}>
      <ScrollView
        style={sharedStyles.scrollView}
        contentContainerStyle={sharedStyles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={sharedStyles.sectionGroup}>
          <ScreenHeader title="Diagnosis Results" />

          {/* High-visibility Safety Alert Banner */}
          {showSafetyBanner && (
            <View style={styles.safetyAlertBanner}>
              <Text style={styles.safetyAlertTitle}>
                Safety Alert — Caution / Do Not Drive
              </Text>
              <Text style={styles.safetyAlertBody}>
                {diagnosis.safetyWarning ??
                  "This issue may affect safe vehicle operation. Have it inspected before driving."}
              </Text>
            </View>
          )}

          {/* 1. Top Summary Banner */}
          <View style={sharedStyles.card}>
            <View
              style={[
                sharedStyles.pill,
                {
                  backgroundColor: isSafeToDrive ? COLORS.greenBg : COLORS.redBg,
                },
              ]}
            >
              <Text
                style={[
                  sharedStyles.pillText,
                  { color: isSafeToDrive ? COLORS.greenText : COLORS.redText },
                ]}
              >
                {isSafeToDrive ? "Safe to Drive" : "Caution / Do Not Drive"}
              </Text>
            </View>

            {diagnosis.fairPriceHint ? (
              <>
                <Text style={styles.priceLabel}>Fair Price Hint</Text>
                <Text style={styles.priceRange}>
                  ${diagnosis.fairPriceHint.low} – $
                  {diagnosis.fairPriceHint.high}
                </Text>
                <Text style={styles.priceSubtext}>
                  Median ${diagnosis.fairPriceHint.median}{" "}
                  {diagnosis.fairPriceHint.currency} before in-person inspection
                </Text>
              </>
            ) : null}
          </View>

          {/* Optional Follow-Up Card */}
          {showFollowUpCard && diagnosis.followUp && (
            <View style={[sharedStyles.card, styles.followUpCard]}>
              <Text style={styles.followUpTitle}>More Info Needed</Text>
              <Text style={styles.followUpPrompt}>
                {getFollowUpText(diagnosis.followUp)}
              </Text>
              <TextInput
                value={followUpText}
                onChangeText={setFollowUpText}
                placeholder="Type your answer..."
                placeholderTextColor={COLORS.textMuted}
                style={styles.followUpInput}
              />
              {followUpError ? (
                <Text style={styles.followUpError}>{followUpError}</Text>
              ) : null}
              <Pressable
                onPress={() => void handleSendFollowUp()}
                disabled={!followUpText.trim() || sendingFollowUp}
                style={({ pressed }) => [
                  sharedStyles.primaryButton,
                  (!followUpText.trim() || sendingFollowUp) &&
                    sharedStyles.primaryButtonDisabled,
                  pressed && sharedStyles.pressed,
                ]}
              >
                {sendingFollowUp ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={sharedStyles.primaryButtonText}>
                    Send Follow-Up
                  </Text>
                )}
              </Pressable>
            </View>
          )}

          {/* 2. Likely Causes */}
          {causes.length > 0 && (
            <View style={styles.sectionBlock}>
              <Text style={sharedStyles.sectionTitle}>Likely Causes</Text>
              <View style={styles.causesList}>
                {causes.slice(0, 3).map((cause) => {
                  const severityStyle = getSeverityStyle(cause.severity);
                  const pct = Math.round(cause.confidence * 100);
                  return (
                    <View key={cause.name} style={sharedStyles.card}>
                      <View style={styles.causeHeader}>
                        <Text style={styles.causeName}>{cause.name}</Text>
                        <View
                          style={[
                            sharedStyles.pill,
                            { backgroundColor: severityStyle.bg },
                          ]}
                        >
                          <Text
                            style={[
                              sharedStyles.pillText,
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
            <View style={sharedStyles.card}>
              <Text style={sharedStyles.sectionTitle}>Why We Think This</Text>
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

          {/* 3. Questions to Ask Your Mechanic */}
          {questions.length > 0 && (
            <View style={sharedStyles.card}>
              <View style={styles.questionsHeader}>
                <Text style={[sharedStyles.sectionTitle, styles.questionsTitle]}>
                  Questions to Ask Your Mechanic
                </Text>
                <Pressable
                  onPress={() => void handleCopyQuestions()}
                  style={({ pressed }) => [
                    styles.copyButton,
                    copied && styles.copyButtonDone,
                    pressed && sharedStyles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.copyButtonText,
                      copied && styles.copyButtonTextDone,
                    ]}
                  >
                    {copied ? "Copied!" : "Copy Questions"}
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

          {/* 4. Subtle Disclaimer Card */}
          <View style={styles.disclaimerCard}>
            <Text style={styles.disclaimerTitle}>
              Confirm with a certified mechanic before authorizing repairs
            </Text>
            <Text style={styles.disclaimerBody}>{diagnosis.disclaimer}</Text>
          </View>
        </View>

        {/* 5. Bottom Primary CTA */}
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
            sharedStyles.primaryButton,
            pressed && sharedStyles.pressed,
          ]}
        >
          <Text style={sharedStyles.primaryButtonText}>
            Find Fair-Priced Shops
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  loadingText: {
    fontSize: 15,
    color: COLORS.textSecondary,
  },
  safetyAlertBanner: {
    backgroundColor: COLORS.redBg,
    borderWidth: 1,
    borderColor: "#FCA5A5",
    borderRadius: 14,
    padding: 16,
  },
  safetyAlertTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.redText,
    marginBottom: 4,
  },
  safetyAlertBody: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.redText,
  },
  priceLabel: {
    marginTop: 14,
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  priceRange: {
    fontSize: 30,
    fontWeight: "800",
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  priceSubtext: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  followUpCard: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
    gap: 10,
  },
  followUpTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.primary,
  },
  followUpPrompt: {
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textPrimary,
  },
  followUpInput: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.card,
  },
  followUpError: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.redText,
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
    color: COLORS.textPrimary,
    lineHeight: 21,
  },
  confidenceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  confidenceLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  confidenceValue: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
  },
  barTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: COLORS.slateBg,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: COLORS.primary,
  },
  causeSummary: {
    marginTop: 10,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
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
    backgroundColor: COLORS.primaryLight,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  copyButtonDone: {
    backgroundColor: COLORS.greenBg,
  },
  copyButtonText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
  },
  copyButtonTextDone: {
    color: COLORS.greenText,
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
    color: COLORS.primary,
    fontWeight: "700",
  },
  questionText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textSecondary,
  },
  disclaimerCard: {
    backgroundColor: COLORS.slateBg,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  disclaimerTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  disclaimerBody: {
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.textMuted,
  },
});
