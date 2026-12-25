export interface ThemeColors {
  background: string;
  surface: string;
  elevated: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  danger: string;
  dangerSoft: string;
  dangerBorder: string;
  warning: string;
  warningSoft: string;
  warningBorder: string;
  success: string;
  successSoft: string;
  successBorder: string;
  onAccent: string;
}

export const darkColors: ThemeColors = {
  background: "#1E1F22",
  surface: "#2B2D31",
  elevated: "#383A40",
  border: "#3F4147",
  textPrimary: "#F2F3F5",
  textSecondary: "#B5BAC1",
  textMuted: "#949BA4",
  accent: "#5865F2",
  accentSoft: "rgba(88, 101, 242, 0.2)",
  danger: "#ED4245",
  dangerSoft: "rgba(237, 66, 69, 0.18)",
  dangerBorder: "rgba(237, 66, 69, 0.45)",
  warning: "#FEE75C",
  warningSoft: "rgba(250, 166, 26, 0.18)",
  warningBorder: "rgba(250, 166, 26, 0.45)",
  success: "#23A55A",
  successSoft: "rgba(35, 165, 90, 0.18)",
  successBorder: "rgba(35, 165, 90, 0.45)",
  onAccent: "#FFFFFF",
};

export const lightColors: ThemeColors = {
  background: "#F2F3F5",
  surface: "#FFFFFF",
  elevated: "#EBEDEF",
  border: "#D4D7DC",
  textPrimary: "#060607",
  textSecondary: "#4E5058",
  textMuted: "#5C5F66",
  accent: "#5865F2",
  accentSoft: "rgba(88, 101, 242, 0.12)",
  danger: "#DA373C",
  dangerSoft: "rgba(218, 55, 60, 0.12)",
  dangerBorder: "rgba(218, 55, 60, 0.35)",
  warning: "#B45309",
  warningSoft: "rgba(217, 119, 6, 0.14)",
  warningBorder: "rgba(217, 119, 6, 0.35)",
  success: "#1A7F37",
  successSoft: "rgba(26, 127, 55, 0.12)",
  successBorder: "rgba(26, 127, 55, 0.35)",
  onAccent: "#FFFFFF",
};
