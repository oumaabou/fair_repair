import * as Linking from "expo-linking";
import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { getShops } from "@/api/client";
import { ScreenHeader } from "@/components/ScreenHeader";
import { isRepairType } from "@/constants/problemTypes";
import { useTheme, type ThemeColors } from "@/theme";
import type {
  FairPriceRange,
  RepairType,
  ShopItem,
  ShopSearchResponse,
} from "@/types/api";

type SortMode = "price" | "distance";

const FALLBACK_COORDS = { lat: 30.2672, lng: -97.7431 };

async function openDirections(shop: ShopItem) {
  const encodedLabel = encodeURIComponent(shop.name);
  const url =
    Platform.select({
      ios: `maps:0,0?q=${encodedLabel}@${shop.lat},${shop.lng}`,
      android: `geo:${shop.lat},${shop.lng}?q=${shop.lat},${shop.lng}(${encodedLabel})`,
    }) ??
    `https://www.google.com/maps/search/?api=1&query=${shop.lat},${shop.lng}`;

  try {
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      const fallbackUrl = `https://www.google.com/maps/search/?api=1&query=${shop.lat},${shop.lng}`;
      const canFallback = await Linking.canOpenURL(fallbackUrl);
      if (!canFallback) {
        Alert.alert(
          "Maps Unavailable",
          `No maps app is available to open directions to ${shop.name}.`
        );
        return;
      }
      await Linking.openURL(fallbackUrl);
      return;
    }
    await Linking.openURL(url);
  } catch {
    Alert.alert(
      "Maps Unavailable",
      `Could not open directions to ${shop.name} on this device.`
    );
  }
}

async function callShop(shop: ShopItem) {
  const sanitized = shop.phone.replace(/[^\d+]/g, "");
  if (!sanitized) {
    Alert.alert(
      "Phone Unavailable",
      `No valid phone number is listed for ${shop.name}.`
    );
    return;
  }

  const telUrl = `tel:${sanitized}`;
  try {
    const supported = await Linking.canOpenURL(telUrl);
    if (!supported) {
      Alert.alert(
        "Dialer Unavailable",
        `This device cannot place calls. You can dial ${shop.phone} manually.`
      );
      return;
    }
    await Linking.openURL(telUrl);
  } catch {
    Alert.alert(
      "Dialer Unavailable",
      `Could not open the phone dialer for ${shop.phone}.`
    );
  }
}

function getPriceComparison(
  price: number,
  range: FairPriceRange,
  colors: ThemeColors
) {
  if (price < range.low) {
    return {
      label: "Below Fair Range",
      bg: colors.successSoft,
      border: colors.successBorder,
      text: colors.success,
    };
  }
  if (price > range.high) {
    return {
      label: "Above Fair Range",
      bg: colors.dangerSoft,
      border: colors.dangerBorder,
      text: colors.danger,
    };
  }
  return {
    label: "Within Fair Range",
    bg: colors.accentSoft,
    border: colors.accent,
    text: colors.accent,
  };
}

export default function ShopsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const params = useLocalSearchParams<{
    reportId?: string;
    repairType?: string;
  }>();

  const reportId = params.reportId ?? "rep_01J9X4K2M8";
  const repairType: RepairType = isRepairType(params.repairType)
    ? params.repairType
    : "brake_grinding";

  const [shopsData, setShopsData] = useState<ShopSearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<SortMode>("price");

  const loadShops = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    let coords = FALLBACK_COORDS;
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.granted) {
        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
      }
    } catch {
      // Use fallback coordinates if location is unavailable
    }

    try {
      const data = await getShops({
        repair: repairType,
        lat: coords.lat,
        lng: coords.lng,
      });
      setShopsData(data);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to load nearby shops right now."
      );
      setShopsData(null);
    } finally {
      setLoading(false);
    }
  }, [repairType]);

  useEffect(() => {
    void loadShops();
  }, [loadShops]);

  const sortedShops = useMemo(() => {
    if (!shopsData) return [];
    return [...shopsData.shops].sort((a, b) =>
      sortBy === "price"
        ? a.quotedPriceUsd - b.quotedPriceUsd ||
          a.distanceMiles - b.distanceMiles
        : a.distanceMiles - b.distanceMiles ||
          a.quotedPriceUsd - b.quotedPriceUsd
    );
  }, [shopsData, sortBy]);

  if (loading) {
    return (
      <View style={styles.safeArea}>
        <View style={styles.loadingState}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Finding local shops...</Text>
        </View>
      </View>
    );
  }

  if (!shopsData || sortedShops.length === 0) {
    return (
      <View style={styles.safeArea}>
        <View style={styles.emptyWrap}>
          <ScreenHeader title="Nearby Shops" />
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No Nearby Shops Found</Text>
            <Text style={styles.emptyBody}>
              {errorMessage ??
                "We couldn't load local shop quotes right now. Check your connection and try again."}
            </Text>
            <Pressable
              onPress={() => void loadShops()}
              style={({ pressed }) => [
                styles.primaryButton,
                styles.retryButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryButtonText}>Retry</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  const { fairPriceRange } = shopsData;

  return (
    <View style={styles.safeArea}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.sectionGroup}>
          <ScreenHeader title="Nearby Shops" />

          {/* Top Fair Price Range Summary Card */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Local Fair Price Range</Text>
            <View style={styles.rangeRow}>
              <View style={styles.rangeCol}>
                <Text style={styles.rangeLabel}>Low</Text>
                <Text style={styles.rangeValue}>${fairPriceRange.low}</Text>
              </View>
              <View style={[styles.rangeCol, styles.rangeColDivider]}>
                <Text style={styles.rangeLabel}>Median</Text>
                <Text style={[styles.rangeValue, styles.rangeMedian]}>
                  ${fairPriceRange.median}
                </Text>
              </View>
              <View style={styles.rangeCol}>
                <Text style={styles.rangeLabel}>High</Text>
                <Text style={styles.rangeValue}>${fairPriceRange.high}</Text>
              </View>
            </View>
            <Text style={styles.quoteCountText}>
              Based on {fairPriceRange.quoteCount ?? sortedShops.length} local
              quotes ({fairPriceRange.currency})
            </Text>
          </View>

          {/* Sort Toggle Pills */}
          <View style={styles.sortRow}>
            <Pressable
              onPress={() => setSortBy("price")}
              style={({ pressed }) => [
                styles.sortPill,
                sortBy === "price" && styles.sortPillActive,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.sortPillText,
                  sortBy === "price" && styles.sortPillTextActive,
                ]}
              >
                Lowest Price
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setSortBy("distance")}
              style={({ pressed }) => [
                styles.sortPill,
                sortBy === "distance" && styles.sortPillActive,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.sortPillText,
                  sortBy === "distance" && styles.sortPillTextActive,
                ]}
              >
                Nearest Distance
              </Text>
            </Pressable>
          </View>

          {/* Shop Cards */}
          <View style={styles.shopsList}>
            {sortedShops.map((shop) => {
              const comparison = getPriceComparison(
                shop.quotedPriceUsd,
                fairPriceRange,
                colors
              );
              return (
                <View key={shop.id} style={styles.card}>
                  <View style={styles.shopHeader}>
                    <View style={styles.shopInfo}>
                      <Text style={styles.shopName}>{shop.name}</Text>
                      <Text style={styles.shopAddress}>{shop.address}</Text>
                      <View
                        style={[
                          styles.comparisonBadge,
                          {
                            backgroundColor: comparison.bg,
                            borderColor: comparison.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.comparisonBadgeText,
                            { color: comparison.text },
                          ]}
                        >
                          {comparison.label}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.priceBadge}>
                      <Text style={styles.priceBadgeValue}>
                        ${shop.quotedPriceUsd}
                      </Text>
                      <Text style={styles.priceBadgeDistance}>
                        {shop.distanceMiles.toFixed(1)} mi
                      </Text>
                    </View>
                  </View>

                  <View style={styles.shopActions}>
                    <Pressable
                      onPress={() => void callShop(shop)}
                      style={({ pressed }) => [
                        styles.secondaryButton,
                        styles.actionButton,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.secondaryButtonText}>Call</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void openDirections(shop)}
                      style={({ pressed }) => [
                        styles.secondaryButton,
                        styles.actionButton,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.secondaryButtonText}>Directions</Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        router.push({
                          pathname: "/outcome",
                          params: {
                            reportId,
                            repairType,
                            shopId: shop.id,
                            shopName: shop.name,
                            quotedPriceUsd: String(shop.quotedPriceUsd),
                          },
                        })
                      }
                      style={({ pressed }) => [
                        styles.secondaryButton,
                        styles.actionButton,
                        styles.logQuoteButton,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.logQuoteText}>Log Quote</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Bottom CTA */}
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/outcome",
              params: { reportId, repairType },
            })
          }
          style={({ pressed }) => [
            styles.primaryButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.primaryButtonText}>Log After-Visit Quote</Text>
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
    emptyWrap: {
      flex: 1,
      paddingHorizontal: 18,
      paddingTop: 6,
      gap: 16,
    },
    emptyCard: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: 22,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 10,
    },
    emptyTitle: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.textPrimary,
    },
    emptyBody: {
      fontSize: 14,
      lineHeight: 20,
      color: colors.textSecondary,
    },
    retryButton: {
      marginTop: 6,
    },
    rangeRow: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 4,
      marginBottom: 12,
    },
    rangeCol: {
      flex: 1,
      alignItems: "center",
    },
    rangeColDivider: {
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: colors.border,
    },
    rangeLabel: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textMuted,
      marginBottom: 4,
    },
    rangeValue: {
      fontSize: 22,
      fontWeight: "800",
      color: colors.textPrimary,
    },
    rangeMedian: {
      color: colors.accent,
    },
    quoteCountText: {
      textAlign: "center",
      fontSize: 13,
      color: colors.textSecondary,
    },
    sortRow: {
      flexDirection: "row",
      gap: 10,
    },
    sortPill: {
      flex: 1,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 999,
      paddingVertical: 10,
      alignItems: "center",
    },
    sortPillActive: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.accent,
    },
    sortPillText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    sortPillTextActive: {
      color: colors.accent,
      fontWeight: "700",
    },
    shopsList: {
      gap: 12,
    },
    shopHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 12,
      marginBottom: 14,
    },
    shopInfo: {
      flex: 1,
      gap: 4,
    },
    shopName: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.textPrimary,
    },
    shopAddress: {
      fontSize: 13,
      lineHeight: 18,
      color: colors.textSecondary,
    },
    comparisonBadge: {
      alignSelf: "flex-start",
      marginTop: 4,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
      borderWidth: 1,
    },
    comparisonBadgeText: {
      fontSize: 11,
      fontWeight: "700",
    },
    priceBadge: {
      alignItems: "flex-end",
      flexShrink: 0,
    },
    priceBadgeValue: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.textPrimary,
    },
    priceBadgeDistance: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textMuted,
      marginTop: 2,
    },
    shopActions: {
      flexDirection: "row",
      gap: 8,
    },
    actionButton: {
      flex: 1,
      paddingVertical: 10,
      paddingHorizontal: 8,
    },
    logQuoteButton: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.accent,
    },
    logQuoteText: {
      color: colors.accent,
      fontSize: 13,
      fontWeight: "700",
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
    secondaryButton: {
      backgroundColor: colors.elevated,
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
