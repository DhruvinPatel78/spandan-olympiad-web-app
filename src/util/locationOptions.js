export const REGION_DATA = {
  CENTRAL: {
    label: "CENTRAL - Yuvasangh",
    code: "CENTRAL",
    council: "NA",
  },
  TAP: {
    label: "TAP - TELANGANA AP REGION",
    code: "TAP",
    council: "RAMSETU",
  },
  CGR: {
    label: "CGR - CHHATTISGRAH REGION",
    code: "CGR",
    council: "FOREST",
  },
  NCR: {
    label: "NCR - NAVCHETAN REGION",
    code: "NCR",
    council: "GANGASAGAR",
  },
  DKR: {
    label: "DKR - DAKSHIN KARNATAKA REGION",
    code: "DKR",
    council: "RAMSETU",
  },
  KCR: {
    label: "KCR - KUTCH REGION",
    code: "KCR",
    council: "GREENLAND",
  },
  MPR: {
    label: "MPR - MADHYA PRADESH REGION",
    code: "MPR",
    council: "FOREST",
  },
  MMR: {
    label: "MMR - MADHYA MAHARASHTRA REGION",
    code: "MMR",
    council: "OCEAN",
  },
  KVR: {
    label: "KVR - KARNAVATI REGION",
    code: "KVR",
    council: "NARMADA",
  },
  MUR: {
    label: "MUR - MUMBAI REGION",
    code: "MUR",
    council: "OCEAN",
  },
  SBR: {
    label: "SBR - SABAR REGION",
    code: "SBR",
    council: "NARMADA",
  },
  UBR: {
    label: "UBR - UTTAR BHARAT REGION",
    code: "UBR",
    council: "FOREST",
  },
  ORR: {
    label: "ORR - ORISSA REGION",
    code: "ORR",
    council: "GANGASAGAR",
  },
  SVR: {
    label: "SVR - SWAMI VIVEKANAND REGION",
    code: "SVR",
    council: "GANGASAGAR",
  },
  SPR: {
    label: "SPR - SARDAR PATEL REGION",
    code: "SPR",
    council: "NARMADA",
  },
  DBR: {
    label: "DBR - DAKSHIN BHARAT REGION",
    code: "DBR",
    council: "RAMSETU",
  },
  VDR: {
    label: "VDR - VIDARBH REGION",
    code: "VDR",
    council: "FOREST",
  },
  UGR: {
    label: "UGR - UTTAR GUJARAT REGION",
    code: "UGR",
    council: "GREENLAND",
  },
  FRR: {
    label: "FRR - FOREIGN REGION",
    code: "FRR",
    council: "NA",
  },
  CSR: {
    label: "CSR - SHREE CHHATRAPATI SHIVAJI MAHARAJ REGION",
    code: "CSR",
    council: "OCEAN",
  },
  DMG: {
    label: "DMG - DAKSHIN MAHARASHTRA GOA REGION",
    code: "DMG",
    council: "OCEAN",
  },
  DGR: {
    label: "DGR - DAKSHIN GUJARAT REGION",
    code: "DGR",
    council: "NARMADA",
  },
  UKR: {
    label: "UKR - UTTAR KARNATAKA REGION",
    code: "UKR",
    council: "RAMSETU",
  },
  SUR: {
    label: "SUR - SAURASHTRA REGION",
    code: "SUR",
    council: "GREENLAND",
  },
  KPR: {
    label: "KPR - KUTCH PURVA REGION",
    code: "KPR",
    council: "GREENLAND",
  },
};

export const COUNCIL_DATA = {
  RAMSETU: {
    name: "RAMSETU",
    region: ["TAP", "DKR", "DBR", "UKR"],
  },
  FOREST: {
    name: "FOREST",
    region: ["CGR", "MPR", "UBR", "VDR"],
  },
  GANGASAGAR: {
    name: "GANGASAGAR",
    region: ["NCR", "ORR", "SVR"],
  },
  GREENLAND: {
    name: "GREENLAND",
    region: ["KCR", "UGR", "SUR", "KPR"],
  },
  OCEAN: {
    name: "OCEAN",
    region: ["MMR", "MUR", "CSR", "DMG"],
  },
  NARMADA: {
    name: "NARMADA",
    region: ["SBR", "SPR", "DGR", "KVR"],
  },
  NA: {
    name: "NA",
    region: ["CENTRAL","FRR"],
  },
};

const councilByRegion = Object.values(COUNCIL_DATA).reduce((lookup, council) => {
  council.region.forEach((regionCode) => {
    lookup[regionCode] = council.name;
  });
  return lookup;
}, {});

export const getRegion = (code) => {
  const key = String(code || "").trim().toUpperCase();
  return REGION_DATA[key] || null;
};

export const getRegionLabel = (code) =>
  getRegion(code)?.label || String(code || "").trim();

export const getRegionCode = (code) =>
  getRegion(code)?.code || String(code || "").trim();

/** Region short name from a code or a stored full region label. */
export const getRegionShortName = (value) => {
  const text = String(value || "").trim();
  if (!text) return "";
  const direct = getRegion(text);
  if (direct?.code) return direct.code;
  const byLabel = Object.values(REGION_DATA).find(
    (region) => String(region.label).toLowerCase() === text.toLowerCase(),
  );
  if (byLabel?.code) return byLabel.code;
  const byNamePart = Object.values(REGION_DATA).find((region) => {
    const namePart = String(region.label)
      .split(" - ")
      .slice(1)
      .join(" - ")
      .trim()
      .toLowerCase();
    return namePart && namePart === text.toLowerCase();
  });
  if (byNamePart?.code) return byNamePart.code;
  const prefix = text.split(" - ")[0].trim().toUpperCase();
  return REGION_DATA[prefix]?.code || text;
};

export const getCouncil = (name) => {
  const key = String(name || "").trim().toUpperCase();
  return COUNCIL_DATA[key] || null;
};

export const getCouncilLabel = (name) =>
  getCouncil(name)?.name || String(name || "").trim();

export const getRegionCouncil = (code) => {
  const key = String(code || "").trim().toUpperCase();
  return councilByRegion[key] || "";
};

export const councilsForRegions = (regionCodes = []) => [
  ...new Set(regionCodes.map((code) => getRegionCouncil(code)).filter(Boolean)),
];

export const regionsForCouncils = (councilNames = []) =>
  new Set(councilNames.flatMap((name) => getCouncil(name)?.region || []));

/** Expand region codes into code + label aliases for free-text regionName matching. */
export const regionQueryValues = (codes = []) => {
  const values = [];
  codes.forEach((code) => {
    const key = String(code || "").trim().toUpperCase();
    if (!key) return;
    values.push(key);
    const region = REGION_DATA[key];
    if (region?.label) {
      values.push(region.label);
      const namePart = region.label.split(" - ").slice(1).join(" - ").trim();
      if (namePart) values.push(namePart);
    }
  });
  return [...new Set(values)];
};

export const REGION_OPTIONS = Object.values(REGION_DATA)
  .map((region) => ({
    value: region.code,
    name: region.label,
    label: region.label,
  }))
  .sort((a, b) =>
    a.label.localeCompare(b.label, undefined, { sensitivity: "base" }),
  );

export const COUNCIL_OPTIONS = Object.values(COUNCIL_DATA).map((council) => ({
  value: council.name,
  name: council.name,
  label: council.name,
}));
