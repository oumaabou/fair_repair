import { type Href, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

export interface NavAction {
  label: string;
  href: Href;
  variant?: "primary" | "secondary";
}

interface ScreenPlaceholderProps {
  title: string;
  subtitle: string;
  actions: NavAction[];
}

export function ScreenPlaceholder({
  title,
  subtitle,
  actions,
}: ScreenPlaceholderProps) {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>

      <View style={styles.actions}>
        {actions.map((action) => {
          const isSecondary = action.variant === "secondary";
          return (
            <Pressable
              key={action.label}
              onPress={() => router.push(action.href)}
              style={({ pressed }) => [
                styles.button,
                isSecondary ? styles.buttonSecondary : styles.buttonPrimary,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text
                style={[
                  styles.buttonText,
                  isSecondary
                    ? styles.buttonTextSecondary
                    : styles.buttonTextPrimary,
                ]}
              >
                {action.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#F8FAFC",
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: "#475569",
    marginBottom: 28,
    lineHeight: 22,
  },
  actions: {
    gap: 12,
  },
  button: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: "center",
  },
  buttonPrimary: {
    backgroundColor: "#2563EB",
  },
  buttonSecondary: {
    backgroundColor: "#E2E8F0",
  },
  buttonPressed: {
    opacity: 0.8,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "600",
  },
  buttonTextPrimary: {
    color: "#FFFFFF",
  },
  buttonTextSecondary: {
    color: "#1E293B",
  },
});
