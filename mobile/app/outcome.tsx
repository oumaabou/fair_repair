import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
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
import { COLORS, sharedStyles } from "@/constants/ui";
import type { OutcomeResponse, RepairType, ShopItem } from "@/types/api";

export default function OutcomeScreen() {
  const router = useRouter();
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
    }).then((data) => {
      if (active) setShops(data.shops);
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
          {outcomeResult ? (
            <>
              <View style={sharedStyles.sectionGroup}>
                <ScreenHeader title="After the Visit" />
                <View style={[sharedStyles.card, styles.confirmationCard]}>
                  <View
                    style={[
                      sharedStyles.pill,
                      { backgroundColor: COLORS.greenBg },
                    ]}
                  >
                    <Text
                      style={[
                        sharedStyles.pillText,
                        { color: COLORS.greenText },
                      ]}
                    >
                      Quote Saved
                    </Text>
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
                  sharedStyles.primaryButton,
                  styles.submitButton,
                  pressed && sharedStyles.pressed,
                ]}
              >
                <Text style={sharedStyles.primaryButtonText}>Back to Home</Text>
              </Pressable>
            </>
          ) : (
            <>
              <ScreenHeader title="After the Visit" />

              <View style={[sharedStyles.card, styles.formCard]}>
                <Text style={sharedStyles.sectionTitle}>Shop Name</Text>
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
                            pressed && sharedStyles.pressed,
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
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                />
              </View>

              <View style={[sharedStyles.card, styles.formCard]}>
                <Text style={sharedStyles.sectionTitle}>
                  Quoted Price (USD)
                </Text>
                <TextInput
                  value={quotedPriceUsd}
                  onChangeText={setQuotedPriceUsd}
                  placeholder="e.g. 340"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="numeric"
                  style={styles.input}
                />
              </View>

              <View style={[sharedStyles.card, styles.formCard]}>
                <Text style={sharedStyles.sectionTitle}>What was fixed?</Text>
                <TextInput
                  value={workPerformed}
                  onChangeText={setWorkPerformed}
                  placeholder="e.g. Replaced front brake pads and resurfaced rotors"
                  placeholderTextColor={COLORS.textMuted}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                  style={[styles.input, styles.multilineInput]}
                />
              </View>

              <View style={[sharedStyles.card, styles.formCard]}>
                <Text style={sharedStyles.sectionTitle}>
                  Additional Notes (Optional)
                </Text>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="e.g. Honest inspection, no upsells"
                  placeholderTextColor={COLORS.textMuted}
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

              <Pressable
                onPress={() => void handleSubmit()}
                disabled={submitting}
                style={({ pressed }) => [
                  sharedStyles.primaryButton,
                  styles.submitButton,
                  submitting && sharedStyles.primaryButtonDisabled,
                  pressed && sharedStyles.pressed,
                ]}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={sharedStyles.primaryButtonText}>
                    Submit Quote
                  </Text>
                )}
              </Pressable>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  formCard: {
    padding: 18,
  },
  quickPickWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  quickPickChip: {
    backgroundColor: COLORS.slateBg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  quickPickChipSelected: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  quickPickText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  quickPickTextSelected: {
    color: COLORS.primary,
  },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.background,
  },
  multilineInput: {
    minHeight: 110,
  },
  infoCard: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  infoTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.primary,
    marginBottom: 2,
  },
  infoBody: {
    fontSize: 13,
    lineHeight: 18,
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
  submitButton: {
    minHeight: 52,
  },
  confirmationCard: {
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 24,
  },
  confirmationTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.textPrimary,
    lineHeight: 28,
  },
  confirmationBody: {
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textSecondary,
  },
});
