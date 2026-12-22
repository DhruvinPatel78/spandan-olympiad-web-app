const COORDINATE_PATTERNS = [
  /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
  /[?&](?:destination|daddr|q|query|ll)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i,
  /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
];

export const isWebUrl = (value) => {
  try {
    const { protocol } = new URL(String(value || "").trim());
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
};

/** Short links (maps.app.goo.gl) carry no coordinates, so they open as entered. */
export const mapDirectionsUrl = (link) => {
  const url = String(link || "").trim();
  if (!isWebUrl(url)) return "";
  for (const pattern of COORDINATE_PATTERNS) {
    const match = url.match(pattern);
    if (!match) continue;
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
    }
  }
  return url;
};
