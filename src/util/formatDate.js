/** `2000-02-14` → `14-02-2000`. Other strings are left as stored. */
export const formatDisplayDate = (value) => {
  const text = String(value ?? "").trim();
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!iso) return text;
  return `${iso[3]}-${iso[2]}-${iso[1]}`;
};
