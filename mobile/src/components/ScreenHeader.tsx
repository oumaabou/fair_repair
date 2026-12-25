import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/theme";

interface ScreenHeaderProps {
  title: string;
}

export function ScreenHeader({ title }: ScreenHeaderProps) {
  const router = useRouter();
  const { colors } = useTheme();

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  return (
    <View style={styles.container}>
      <Pressable
        onPress={handleBack}
        hitSlop={10}
        style={({ pressed }) => [
          styles.backButton,
          { backgroundColor: colors.elevated, borderColor: colors.border },
          pressed && styles.pressed,
        ]}
      >
        <Text style={[styles.backArrow, { color: colors.textPrimary }]}>←</Text>
      </Pressable>
      <Text
        style={[styles.title, { color: colors.textPrimary }]}
        numberOfLines={1}
      >
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 4,
    paddingBottom: 4,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.7,
  },
  backArrow: {
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 22,
  },
  title: {
    flex: 1,
    fontSize: 22,
    fontWeight: "800",
  },
});
