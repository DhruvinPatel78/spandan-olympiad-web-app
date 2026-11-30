import { createTheme } from "@mui/material/styles";

/**
 * Keep in sync with tailwind.config.js for MUI components.
 */
export const tokens = {
  primary: "#6b1a78",
  primaryHover: "#551460",
  primarySoft: "#f4eaf6",
  primaryMuted: "#d4a8db",
  accent: "#8b2a9a",
  accentHover: "#6b1a78",
  gold: "#c4a35a",
  background: "#f7f4f8",
  surface: "#ffffff",
  mutedSurface: "#f4eaf6",
  border: "#e8dde9",
  text: "#1f1224",
  mutedText: "#6b5a70",
  error: "#dc2626",
  success: "#15803d",
  warning: "#b45309",
  radius: 10,
};

const theme = createTheme({
  palette: {
    primary: { main: tokens.primary, dark: tokens.primaryHover },
    secondary: { main: tokens.accent, dark: tokens.accentHover },
    error: { main: tokens.error },
    warning: { main: tokens.warning },
    success: { main: tokens.success },
    background: { default: tokens.background, paper: tokens.surface },
    text: { primary: tokens.text, secondary: tokens.mutedText },
    divider: tokens.border,
  },
  typography: {
    fontFamily: "Outfit, system-ui, sans-serif",
    h1: {
      fontFamily: "Outfit, system-ui, sans-serif",
      fontWeight: 700,
      fontSize: "2.5rem",
      lineHeight: 1.15,
      letterSpacing: "-0.02em",
    },
    h2: {
      fontFamily: "Outfit, system-ui, sans-serif",
      fontWeight: 650,
      fontSize: "1.75rem",
      lineHeight: 1.2,
      letterSpacing: "-0.02em",
    },
    h3: {
      fontFamily: "Outfit, system-ui, sans-serif",
      fontWeight: 600,
      fontSize: "1.35rem",
      letterSpacing: "-0.015em",
    },
    button: { textTransform: "none", fontWeight: 650 },
  },
  shape: { borderRadius: tokens.radius },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: tokens.radius,
          minHeight: 44,
          fontWeight: 650,
          letterSpacing: "0.01em",
        },
        containedPrimary: {
          backgroundColor: tokens.primary,
          "&:hover": { backgroundColor: tokens.primaryHover },
        },
        containedSecondary: {
          backgroundColor: tokens.accent,
          color: "#fff",
          "&:hover": { backgroundColor: tokens.primaryHover },
        },
      },
    },
    MuiTextField: {
      defaultProps: { size: "small", fullWidth: true },
      styleOverrides: {
        root: {
          "& .MuiOutlinedInput-root": {
            borderRadius: tokens.radius,
            backgroundColor: "#fff",
            "&:hover .MuiOutlinedInput-notchedOutline": {
              borderColor: tokens.primaryMuted,
            },
            "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
              borderColor: tokens.primary,
              borderWidth: 1.5,
            },
          },
          "& .MuiInputLabel-root": {
            color: tokens.mutedText,
          },
          "& .MuiInputLabel-root.Mui-focused": {
            color: tokens.primary,
          },
          "& input[type='date']": {
            minHeight: 22,
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: { borderRadius: 14 },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 650 },
      },
    },
  },
});

export default theme;
