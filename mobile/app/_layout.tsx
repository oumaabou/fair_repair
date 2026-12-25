import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ThemeProvider, useTheme } from "@/theme";

function ThemeToggleButton() {
  const { isDark, colors, toggleTheme } = useTheme();

  return (
    <Pressable
      onPress={toggleTheme}
      accessibilityRole="button"
      accessibilityLabel={isDark ? "Switch to light mode" : "Switch to dark mode"}
      hitSlop={8}
      style={({ pressed }) => [
        styles.toggleButton,
        {
          backgroundColor: colors.elevated,
          borderColor: colors.border,
        },
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.toggleIcon, { color: colors.textPrimary }]}>
        {isDark ? "☀" : "☾"}
      </Text>
    </Pressable>
  );
}

function RootNavigator() {
  const { isDark, colors } = useTheme();

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <View
        style={[
          styles.topBar,
          { backgroundColor: colors.background, borderBottomColor: colors.border },
        ]}
      >
        <Text style={[styles.brandLabel, { color: colors.textSecondary }]}>
          Fair Repair
        </Text>
        <ThemeToggleButton />
      </View>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="capture" />
        <Stack.Screen name="processing" />
        <Stack.Screen name="results" />
        <Stack.Screen name="shops" />
        <Stack.Screen name="outcome" />
      </Stack>
    </View>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <RootNavigator />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 6,
  },
  brandLabel: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  toggleButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  toggleIcon: {
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 18,
  },
  pressed: {
    opacity: 0.72,
  },
});
