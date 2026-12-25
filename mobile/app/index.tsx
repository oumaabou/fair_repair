import { useRouter } from "expo-router";
import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { MVP_PROBLEM_OPTIONS } from "@/constants/problemTypes";
import { useTheme, type ThemeColors } from "@/theme";

const HOW_IT_WORKS_STEPS = [
  {
    step: "1",
    title: "Capture",
    description: "Record engine sound, snap a photo, or describe the symptom.",
  },
  {
    step: "2",
    title: "Diagnose",
    description: "Review likely causes, safety guidance, and mechanic questions.",
  },
  {
    step: "3",
    title: "Compare",
    description: "Check fair local price ranges before approving repairs.",
  },
];

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.safeArea}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>PRE-MECHANIC CHECK</Text>
          </View>
          <Text style={styles.appTitle}>Fair Repair</Text>
          <Text style={styles.tagline}>
            Know the likely issue and fair price before you talk to a mechanic
          </Text>
        </View>

        <View style={[styles.card, styles.heroCard]}>
          <Text style={styles.heroTitle}>Hearing a strange noise?</Text>
          <Text style={styles.heroBody}>
            Record a quick sound clip, snap a photo, or describe the symptom to
            get likely causes, safety guidance, and local fair pricing.
          </Text>
          <Pressable
            onPress={() => router.push("/capture")}
            style={({ pressed }) => [
              styles.primaryButton,
              styles.heroButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.primaryButtonText}>
              Diagnose a Car Problem
            </Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Common Issues</Text>
          <Text style={styles.chipsSubtitle}>
            Tap an issue to start with it pre-selected:
          </Text>
          <View style={styles.chipsContainer}>
            {MVP_PROBLEM_OPTIONS.map((option) => (
              <Pressable
                key={option.value}
                onPress={() =>
                  router.push({
                    pathname: "/capture",
                    params: { problem: option.value },
                  })
                }
                style={({ pressed }) => [
                  styles.chip,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.chipText}>{option.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>How It Works</Text>
          <View style={styles.stepsContainer}>
            {HOW_IT_WORKS_STEPS.map((item) => (
              <View key={item.step} style={styles.stepRow}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>{item.step}</Text>
                </View>
                <View style={styles.stepTextWrap}>
                  <Text style={styles.stepTitle}>{item.title}</Text>
                  <Text style={styles.stepDesc}>{item.description}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        <Pressable
          onPress={() => router.push("/results")}
          style={({ pressed }) => [
            styles.card,
            styles.sampleCard,
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.sampleCardText}>
            <Text style={styles.sampleTitle}>View Sample Diagnosis</Text>
            <Text style={styles.sampleSubtitle}>
              Preview a brake grinding/squeal report, fair price range, and
              local shop quotes
            </Text>
          </View>
          <Text style={styles.chevron}>→</Text>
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
    primaryButton: {
      backgroundColor: colors.accent,
      borderRadius: 12,
      paddingVertical: 15,
      paddingHorizontal: 20,
      alignItems: "center",
      justifyContent: "center",
    },
    primaryButtonText: {
      color: colors.onAccent,
      fontSize: 16,
      fontWeight: "700",
    },
    pressed: {
      opacity: 0.82,
    },
    header: {
      marginTop: 2,
    },
    badge: {
      alignSelf: "flex-start",
      backgroundColor: colors.accentSoft,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
      marginBottom: 8,
    },
    badgeText: {
      color: colors.accent,
      fontSize: 11,
      fontWeight: "700",
      letterSpacing: 0.6,
    },
    appTitle: {
      fontSize: 36,
      fontWeight: "800",
      color: colors.textPrimary,
      marginBottom: 4,
    },
    tagline: {
      fontSize: 16,
      lineHeight: 22,
      color: colors.textSecondary,
    },
    heroCard: {
      padding: 20,
    },
    heroTitle: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.textPrimary,
      marginBottom: 8,
    },
    heroBody: {
      fontSize: 15,
      lineHeight: 22,
      color: colors.textSecondary,
      marginBottom: 18,
    },
    heroButton: {
      minHeight: 52,
    },
    chipsSubtitle: {
      fontSize: 13,
      color: colors.textMuted,
      marginBottom: 10,
    },
    chipsContainer: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    chip: {
      backgroundColor: colors.elevated,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 999,
      paddingHorizontal: 14,
      paddingVertical: 9,
    },
    chipText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    stepsContainer: {
      gap: 10,
    },
    stepRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
    },
    stepBadge: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 1,
    },
    stepBadgeText: {
      fontSize: 12,
      fontWeight: "800",
      color: colors.accent,
    },
    stepTextWrap: {
      flex: 1,
    },
    stepTitle: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.textPrimary,
    },
    stepDesc: {
      fontSize: 13,
      lineHeight: 18,
      color: colors.textSecondary,
    },
    sampleCard: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    sampleCardText: {
      flex: 1,
    },
    sampleTitle: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.accent,
      marginBottom: 4,
    },
    sampleSubtitle: {
      fontSize: 13,
      lineHeight: 18,
      color: colors.textSecondary,
    },
    chevron: {
      fontSize: 20,
      fontWeight: "700",
      color: colors.accent,
    },
  });
