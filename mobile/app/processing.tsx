import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { pollDiagnosis } from "@/api/client";
import { isRepairType } from "@/constants/problemTypes";
import { useTheme, type ThemeColors } from "@/theme";
import type { RepairType } from "@/types/api";

const PROCESSING_STEPS = [
  "Uploading audio & photos...",
  "Checking repair knowledge base...",
  "Calculating fair local price range...",
];

export default function ProcessingScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const params = useLocalSearchParams<{
    reportId?: string;
    repairType?: string;
    problem?: string;
  }>();
  const [activeStep, setActiveStep] = useState(0);

  const reportId = params.reportId ?? "rep_01J9X4K2M8";
  const repairType: RepairType = isRepairType(params.repairType)
    ? params.repairType
    : isRepairType(params.problem)
      ? params.problem
      : "brake_grinding";

  useEffect(() => {
    let cancelled = false;
    const stepOneTimer = setTimeout(() => setActiveStep(1), 450);
    const stepTwoTimer = setTimeout(() => setActiveStep(2), 950);

    const minDelay = new Promise((resolve) => setTimeout(resolve, 1500));

    Promise.all([pollDiagnosis(reportId, repairType), minDelay]).then(() => {
      if (!cancelled) {
        router.replace({
          pathname: "/results",
          params: { reportId, repairType },
        });
      }
    });

    return () => {
      cancelled = true;
      clearTimeout(stepOneTimer);
      clearTimeout(stepTwoTimer);
    };
  }, [repairType, reportId, router]);

  return (
    <View style={styles.safeArea}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.centerScroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <ActivityIndicator
            size="large"
            color={colors.accent}
            style={styles.spinner}
          />
          <Text style={styles.title}>Analyzing Your Report</Text>
          <Text style={styles.subtitle}>
            This usually takes just a moment...
          </Text>

          <View style={styles.stepsList}>
            {PROCESSING_STEPS.map((label, index) => {
              const isDone = index < activeStep;
              const isCurrent = index === activeStep;
              return (
                <View key={label} style={styles.stepRow}>
                  <View
                    style={[
                      styles.stepDot,
                      isDone && styles.stepDotDone,
                      isCurrent && styles.stepDotCurrent,
                    ]}
                  />
                  <Text
                    style={[
                      styles.stepText,
                      (isDone || isCurrent) && styles.stepTextActive,
                    ]}
                  >
                    {label}
                  </Text>
                </View>
              );
            })}
          </View>

          <Pressable
            onPress={() =>
              router.replace({
                pathname: "/results",
                params: { reportId, repairType },
              })
            }
            style={({ pressed }) => [
              styles.fallbackLink,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.fallbackLinkText}>Continue to Results →</Text>
          </Pressable>
        </View>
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
    centerScroll: {
      flexGrow: 1,
      justifyContent: "center",
      paddingHorizontal: 18,
      paddingTop: 12,
      paddingBottom: 20,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      paddingVertical: 28,
      paddingHorizontal: 20,
    },
    spinner: {
      marginBottom: 16,
    },
    title: {
      fontSize: 22,
      fontWeight: "800",
      color: colors.textPrimary,
      marginBottom: 6,
    },
    subtitle: {
      fontSize: 14,
      color: colors.textSecondary,
      marginBottom: 24,
    },
    stepsList: {
      width: "100%",
      gap: 14,
      marginBottom: 24,
    },
    stepRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: colors.elevated,
      paddingVertical: 12,
      paddingHorizontal: 14,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    stepDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.border,
    },
    stepDotCurrent: {
      backgroundColor: colors.accent,
    },
    stepDotDone: {
      backgroundColor: colors.success,
    },
    stepText: {
      fontSize: 14,
      fontWeight: "500",
      color: colors.textMuted,
      flex: 1,
    },
    stepTextActive: {
      color: colors.textPrimary,
      fontWeight: "600",
    },
    fallbackLink: {
      paddingVertical: 8,
      paddingHorizontal: 12,
    },
    fallbackLinkText: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.accent,
    },
    pressed: {
      opacity: 0.8,
    },
  });
