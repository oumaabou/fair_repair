import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useColorScheme } from "react-native";
import { darkColors, lightColors, type ThemeColors } from "./colors";

export type ThemeMode = "light" | "dark";

export interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  colors: ThemeColors;
  toggleTheme: () => void;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [overrideMode, setOverrideMode] = useState<ThemeMode | null>(null);

  const resolvedMode: ThemeMode =
    overrideMode ?? (systemScheme === "dark" ? "dark" : "light");

  useEffect(() => {
    // Keep system scheme reactivity when user hasn't manually overridden.
  }, [systemScheme]);

  const toggleTheme = useCallback(() => {
    setOverrideMode((prev) => {
      const current = prev ?? (systemScheme === "dark" ? "dark" : "light");
      return current === "dark" ? "light" : "dark";
    });
  }, [systemScheme]);

  const setMode = useCallback((mode: ThemeMode) => {
    setOverrideMode(mode);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode: resolvedMode,
      isDark: resolvedMode === "dark",
      colors: resolvedMode === "dark" ? darkColors : lightColors,
      toggleTheme,
      setMode,
    }),
    [resolvedMode, toggleTheme, setMode]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
