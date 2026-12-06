/**
 * Official branding, palette, and report metadata for Spandan Olympiad exports.
 * Matches the official logo at public/logo.jpeg (Maroon, Gold, White, Navy).
 */
export const EXPORT_BRAND = {
  logoPath: "/logo.jpeg",
  headerBannerPath: "/yuva-sangh-header.png",
  headerBannerAspect: 802 / 146,
  organizationTop: "SHRI AKHIL BHARATIYA KUTCH KADVA PATIDAR",
  eventTitle: "Kushal Neo Yuva Khel Mahotsav 2027",
  portalTitle: "Spandan Olympiad Registration Portal",
  organizer: "Yuvasangh — Narmada Council",
  region: "Dakshin Gujarat Region",
  footerText:
    "Shri Akhil Bharatiya Kutch Kadva Patidar • Yuvasangh, Narmada Council • Dakshin Gujarat Region",
  filePrefix: "Spandan_Olympiad",
};

export const PDF_COLORS = {
  primary: [107, 26, 120], // #6B1A78 (Spandan portal primary — prints ~76% dark in B&W)
  primaryDark: [78, 17, 89], // #4E1159 (~83% dark accent)
  softTint: [244, 236, 246], // #F4ECF6 (~7% light tint banner)
  rowAlt: [250, 247, 251], // #FAF7FB (~3% subtle zebra row)
  border: [142, 123, 148], // #8E7B94 (crisp B&W-visible border)
  ink: [31, 18, 36], // #1F1224 (near-black primary text)
  muted: [78, 63, 84], // #4E3F54 (charcoal secondary text)
  white: [255, 255, 255],
};

export const EXCEL_COLORS = {
  primary: "6B1A78",
  primaryDark: "4E1159",
  softTint: "F4ECF6",
  rowAlt: "FAF7FB",
  white: "FFFFFF",
  ink: "1F1224",
  muted: "4E3F54",
  border: "8E7B94",
};
