// "9876543210" -> "98XXXXX210": first 2 and last 3 digits stay visible.
export const maskMobile = (mobile) => {
  const digits = String(mobile || "")
    .replace(/\D/g, "")
    .slice(-10);
  if (digits.length < 6) return "";
  return `${digits.slice(0, 2)}${"X".repeat(digits.length - 5)}${digits.slice(-3)}`;
};
