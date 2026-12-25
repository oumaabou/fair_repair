import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { getShops, submitOutcome } from "@/api/client";
import { ScreenHeader } from "@/components/ScreenHeader";
import { isRepairType } from "@/constants/problemTypes";
import { useTheme, type ThemeColors } from "@/theme";
import type { OutcomeResponse, RepairType, ShopItem } from "@/types/api";

export default function OutcomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const params = useLocalSearchParams<{
    reportId?: string;
    repairType?: string;
    shopId?: string;
    shopName?: string;
    quotedPriceUsd?: string;
  }>();

  const reportId = params.reportId ?? "rep_01J9X4K2M8";
  const repairType: RepairType = isRepairType(params.repairType)
    ? params.repairType
    : "brake_grinding";

  const [shops, setShops] = useState<ShopItem[]>([]);
  const [selectedShopId, setSelectedShopId] = useState<string | undefined>(
    params.shopId
  );
  const [shopName, setShopName] = useState(params.shopName ?? "");
  const [quotedPriceUsd, setQuotedPriceUsd] = useState(
    params.quotedPriceUsd ?? ""
  );
  const [workPerformed, setWorkPerformed] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [outcomeResult, setOutcomeResult] = useState<OutcomeResponse | null>(
    null
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getShops({
      repair: repairType,
      lat: 30.2672,
      lng: -97.7431,
    })
      .then((data) => {
        if (active) setShops(data.shops);
      })
      .catch(() => {
        // Quick-pick chips are optional
      });
    return () => {
      active = false;
    };
  }, [repairType]);

  const handleQuickPickShop = (shop: ShopItem) => {
    setSelectedShopId(shop.id);
    setShopName(shop.name);
    if (!quotedPriceUsd) {
      setQuotedPriceUsd(String(shop.quotedPriceUsd));
    }
  };

  const handleSubmit = async () => {
    const parsedPrice = Number(quotedPriceUsd.replace(/[^0-9.]/g, ""));
    if (!shopName.trim()) {
      setErrorMessage("Please enter or select a shop name.");
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setErrorMessage("Please enter a valid quoted price in USD.");
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const response = await submitOutcome(reportId, {
        shopId: selectedShopId,
        shopName: shopName.trim(),
        repairType,
        quotedPriceUsd: parsedPrice,
        workPerformed: workPerformed.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setOutcomeResult(response);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Failed to submit outcome."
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
          {outcomeResult ? (
            <>
              <View style={styles.sectionGroup}>
                <ScreenHeader title="After the Visit" />
                <View style={[styles.card, styles.confirmationCard]}>
                  <View style={styles.successPill}>
                    <Text style={styles.successPillText}>Quote Saved</Text>
                  </View>
                  <Text style={styles.confirmationTitle}>
                    Thanks! Your quote helps keep local prices fair
                  </Text>
                  <Text style={styles.confirmationBody}>
                    We recorded your visit to {shopName.trim()} ($
                    {quotedPriceUsd}). Updated local fair range: $
                    {outcomeResult.updatedFairPriceRange.low} – $
                    {outcomeResult.updatedFairPriceRange.high} (median $
                    {outcomeResult.updatedFairPriceRange.median}).
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={() => router.replace("/")}
                style={({ pressed }) => [
                  styles.primaryButton,
                  styles.submitButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.primaryButtonText}>Back to Home</Text>
              </Pressable>
            </>
          ) : (
            <>
              <View style={styles.sectionGroup}>
                <ScreenHeader title="After the Visit" />

                <View style={[styles.card, styles.formCard]}>
                  <Text style={styles.sectionTitle}>Shop Name</Text>
                  {shops.length > 0 && (
                    <View style={styles.quickPickWrap}>
                      {shops.map((shop) => {
                        const selected = selectedShopId === shop.id;
                        return (
                          <Pressable
                            key={shop.id}
                            onPress={() => handleQuickPickShop(shop)}
                            style={({ pressed }) => [
                              styles.quickPickChip,
                              selected && styles.quickPickChipSelected,
                              pressed && styles.pressed,
                            ]}
                          >
                            <Text
                              style={[
                                styles.quickPickText,
                                selected && styles.quickPickTextSelected,
                              ]}
                            >
                              {shop.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  )}
                  <TextInput
                    value={shopName}
                    onChangeText={(text) => {
                      setShopName(text);
                      setSelectedShopId(undefined);
                    }}
                    placeholder="Enter shop name"
                    placeholderTextColor={colors.textMuted}
                    style={styles.input}
                  />
                </View>

                <View style={[styles.card, styles.formCard]}>
                  <Text style={styles.sectionTitle}>Quoted Price (USD)</Text>
                  <TextInput
                    value={quotedPriceUsd}
                    onChangeText={setQuotedPriceUsd}
                    placeholder="e.g. 340"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="numeric"
                    style={styles.input}
                  />
                </View>

                <View style={[styles.card, styles.formCard]}>
                  <Text style={styles.sectionTitle}>What was fixed?</Text>
                  <TextInput
                    value={workPerformed}
                    onChangeText={setWorkPerformed}
                    placeholder="e.g. Replaced front brake pads and resurfaced rotors"
                    placeholderTextColor={colors.textMuted}
                    multiline
                    numberOfLines={4}
                    textAlignVertical="top"
                    style={[styles.input, styles.multilineInput]}
                  />
                </View>

                <View style={[styles.card, styles.formCard]}>
                  <Text style={styles.sectionTitle}>
                    Additional Notes (Optional)
                  </Text>
                  <TextInput
                    value={notes}
                    onChangeText={setNotes}
                    placeholder="e.g. Honest inspection, no upsells"
                    placeholderTextColor={colors.textMuted}
                    style={styles.input}
                  />
                </View>

                <View style={styles.infoCard}>
                  <Text style={styles.infoTitle}>Why log your quote?</Text>
                  <Text style={styles.infoBody}>
                    Real driver quotes sharpen local fair-price ranges for
                    everyone.
                  </Text>
                </View>

                {errorMessage ? (
                  <View style={styles.errorBox}>
                    <Text style={styles.errorText}>{errorMessage}</Text>
                  </View>
                ) : null}
              </View>

              <Pressable
                onPress={() => void handleSubmit()}
                disabled={submitting}
                style={({ pressed }) => [
                  styles.primaryButton,
                  styles.submitButton,
                  submitting && styles.primaryButtonDisabled,
                  pressed && styles.pressed,
                ]}
              >
                {submitting ? (
                  <ActivityIndicator color={colors.onAccent} />
                ) : (
                  <Text style={styles.primaryButtonText}>Submit Quote</Text>
                )}
              </Pressable>
            </>
          )}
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
    formCard: {
      padding: 18,
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.textPrimary,
      marginBottom: 10,
    },
    quickPickWrap: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: 12,
    },
    quickPickChip: {
      backgroundColor: colors.elevated,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 7,
    },
    quickPickChipSelected: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.accent,
    },
    quickPickText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    quickPickTextSelected: {
      color: colors.accent,
    },
    input: {
      minHeight: 50,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      color: colors.textPrimary,
      backgroundColor: colors.elevated,
    },
    multilineInput: {
      minHeight: 110,
    },
    infoCard: {
      backgroundColor: colors.accentSoft,
      borderRadius: 12,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.accent,
    },
    infoTitle: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.accent,
      marginBottom: 2,
    },
    infoBody: {
      fontSize: 13,
      lineHeight: 18,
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
    submitButton: {
      minHeight: 52,
    },
    pressed: {
      opacity: 0.82,
    },
    confirmationCard: {
      alignItems: "flex-start",
      gap: 12,
      paddingVertical: 24,
    },
    successPill: {
      backgroundColor: colors.successSoft,
      borderWidth: 1,
      borderColor: colors.successBorder,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
    },
    successPillText: {
      color: colors.success,
      fontSize: 12,
      fontWeight: "700",
    },
    confirmationTitle: {
      fontSize: 22,
      fontWeight: "800",
      color: colors.textPrimary,
      lineHeight: 28,
    },
    confirmationBody: {
      fontSize: 14,
      lineHeight: 20,
      color: colors.textSecondary,
    },
  });
