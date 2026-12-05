import * as Linking from "expo-linking";
import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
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
import { COLORS, sharedStyles } from "@/constants/ui";
import type { RepairType, ShopItem, ShopSearchResponse } from "@/types/api";

type SortMode = "price" | "distance";

const FALLBACK_COORDS = { lat: 30.2672, lng: -97.7431 };

function openDirections(shop: ShopItem) {
  const encodedLabel = encodeURIComponent(shop.name);
  const url =
    Platform.select({
      ios: `maps:0,0?q=${encodedLabel}@${shop.lat},${shop.lng}`,
      android: `geo:${shop.lat},${shop.lng}?q=${shop.lat},${shop.lng}(${encodedLabel})`,
    }) ??
    `https://www.google.com/maps/search/?api=1&query=${shop.lat},${shop.lng}`;

  void Linking.openURL(url);
}

function callShop(phone: string) {
  const sanitized = phone.replace(/[^\d+]/g, "");
  void Linking.openURL(`tel:${sanitized}`);
}

export default function ShopsScreen() {
  const router = useRouter();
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
  const [sortBy, setSortBy] = useState<SortMode>("price");

  useEffect(() => {
    let active = true;

    async function loadShops() {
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
        if (active) setShopsData(data);
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadShops();
    return () => {
      active = false;
    };
  }, [repairType]);

  const sortedShops = useMemo(() => {
    if (!shopsData) return [];
    return [...shopsData.shops].sort((a, b) =>
      sortBy === "price"
        ? a.quotedPriceUsd - b.quotedPriceUsd
        : a.distanceMiles - b.distanceMiles
    );
  }, [shopsData, sortBy]);

  if (loading || !shopsData) {
    return (
      <View style={sharedStyles.safeArea}>
        <View style={styles.loadingState}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Finding local shops...</Text>
        </View>
      </View>
    );
  }

  const { fairPriceRange } = shopsData;

  return (
    <View style={sharedStyles.safeArea}>
      <ScrollView
        style={sharedStyles.scrollView}
        contentContainerStyle={sharedStyles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={sharedStyles.sectionGroup}>
          <ScreenHeader title="Nearby Shops" />

          {/* Top Fair Price Range Summary Card */}
          <View style={sharedStyles.card}>
            <Text style={sharedStyles.sectionTitle}>Local Fair Price Range</Text>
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
                pressed && sharedStyles.pressed,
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
                pressed && sharedStyles.pressed,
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
            {sortedShops.map((shop) => (
              <View key={shop.id} style={sharedStyles.card}>
                <View style={styles.shopHeader}>
                  <View style={styles.shopInfo}>
                    <Text style={styles.shopName}>{shop.name}</Text>
                    <Text style={styles.shopAddress}>{shop.address}</Text>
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
                    onPress={() => callShop(shop.phone)}
                    style={({ pressed }) => [
                      sharedStyles.secondaryButton,
                      styles.actionButton,
                      pressed && sharedStyles.pressed,
                    ]}
                  >
                    <Text style={sharedStyles.secondaryButtonText}>Call</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => openDirections(shop)}
                    style={({ pressed }) => [
                      sharedStyles.secondaryButton,
                      styles.actionButton,
                      pressed && sharedStyles.pressed,
                    ]}
                  >
                    <Text style={sharedStyles.secondaryButtonText}>
                      Directions
                    </Text>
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
                      sharedStyles.secondaryButton,
                      styles.actionButton,
                      styles.logQuoteButton,
                      pressed && sharedStyles.pressed,
                    ]}
                  >
                    <Text style={styles.logQuoteText}>Log Quote</Text>
                  </Pressable>
                </View>
              </View>
            ))}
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
            sharedStyles.primaryButton,
            pressed && sharedStyles.pressed,
          ]}
        >
          <Text style={sharedStyles.primaryButtonText}>
            Log After-Visit Quote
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
    borderColor: COLORS.border,
  },
  rangeLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textMuted,
    marginBottom: 4,
  },
  rangeValue: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.textPrimary,
  },
  rangeMedian: {
    color: COLORS.primary,
  },
  quoteCountText: {
    textAlign: "center",
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  sortRow: {
    flexDirection: "row",
    gap: 10,
  },
  sortPill: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: "center",
  },
  sortPillActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  sortPillText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  sortPillTextActive: {
    color: COLORS.primary,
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
  },
  shopName: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  shopAddress: {
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },
  priceBadge: {
    alignItems: "flex-end",
    flexShrink: 0,
  },
  priceBadgeValue: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.textPrimary,
  },
  priceBadgeDistance: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textMuted,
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
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  logQuoteText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "700",
  },
});
