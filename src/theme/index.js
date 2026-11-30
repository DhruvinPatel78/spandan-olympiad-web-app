import { createTheme } from "@mui/material/styles";

export const tokens = {
  primary: "#0B1F3A",
  primaryHover: "#071526",
  accent: "#0D9488",
  accentHover: "#0F766E",
  gold: "#D4A017",
  background: "#E8EEF6",
  surface: "#FFFFFF",
  mutedSurface: "#F3F7FB",
  border: "#D5DEEA",
  text: "#12263F",
  mutedText: "#5B6B7C",
  error: "#DC2626",
  success: "#15803D",
  warning: "#B45309",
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
    fontFamily: "Manrope, system-ui, sans-serif",
    h1: {
      fontFamily: "Fraunces, Georgia, serif",
      fontWeight: 700,
      fontSize: "2.5rem",
      lineHeight: 1.15,
    },
    h2: {
      fontFamily: "Fraunces, Georgia, serif",
      fontWeight: 650,
      fontSize: "1.75rem",
      lineHeight: 1.2,
    },
    h3: {
      fontFamily: "Fraunces, Georgia, serif",
      fontWeight: 600,
      fontSize: "1.35rem",
    },
    button: { textTransform: "none", fontWeight: 700 },
  },
  shape: { borderRadius: tokens.radius },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: tokens.radius, minHeight: 42, fontWeight: 700 },
        containedPrimary: {
          backgroundColor: tokens.primary,
          "&:hover": { backgroundColor: tokens.primaryHover },
        },
        containedSecondary: {
          backgroundColor: tokens.accent,
          color: "#fff",
          "&:hover": { backgroundColor: tokens.accentHover },
        },
      },
    },
    MuiTextField: {
      defaultProps: { size: "small", fullWidth: true },
    },
    MuiPaper: {
      styleOverrides: {
        root: { borderRadius: 14 },
      },
    },
  },
});

export default theme;
