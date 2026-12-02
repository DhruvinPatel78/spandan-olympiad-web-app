export const REGION_DATA = [
  "TAP",
  "CGR",
  "NCR",
  "DKR",
  "KCR",
  "MPR",
  "MMR",
  "KVR",
  "MUR",
  "SBR",
  "UBR",
  "ORR",
  "SVR",
  "SPR",
  "DBR",
  "VDR",
  "UGR",
  "FRR",
  "CSR",
  "DMG",
  "DGR",
  "UKR",
  "SUR",
  "KPR",
];

// Council data list (uses identical value & label/name per entry).
export const COUNCIL_DATA = ["Narmada"];

export const toSameValueLabelOptions = (items = []) =>
  items.map((item) => ({
    value: item,
    name: item,
    label: item,
  }));

export const REGION_OPTIONS = toSameValueLabelOptions(REGION_DATA);
export const COUNCIL_OPTIONS = toSameValueLabelOptions(COUNCIL_DATA);
