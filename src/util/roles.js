export const ROLE = {
  PARTICIPANT: "participant",
  ADMIN: "admin",
  MANAGER: "manager",
  ACCOMMODATION_MANAGER: "accommodation_manager",
  SAMAJ: "samaj",
};

/** Roles selectable when creating/editing portal users. */
export const PORTAL_USER_ROLE_OPTIONS = [
  { value: ROLE.ADMIN, label: "Admin" },
  { value: ROLE.MANAGER, label: "Manager" },
  { value: ROLE.ACCOMMODATION_MANAGER, label: "Accommodation Manager" },
  { value: ROLE.SAMAJ, label: "Samaj" },
];

export const normalizeRole = (role) => String(role || "").trim().toLowerCase();

export const isAdmin = (role) => normalizeRole(role) === ROLE.ADMIN;

export const isStaff = (role) => {
  const value = normalizeRole(role);
  return value === ROLE.ADMIN || value === ROLE.MANAGER;
};

export const isSamaj = (role) => normalizeRole(role) === ROLE.SAMAJ;

/** Admin, manager, or accommodation manager. */
export const canManageAccommodation = (role) => {
  const value = normalizeRole(role);
  return (
    value === ROLE.ADMIN ||
    value === ROLE.MANAGER ||
    value === ROLE.ACCOMMODATION_MANAGER
  );
};

/** Accommodation roles plus Samaj (Visitors page only). */
export const canAccessVisitors = (role) =>
  canManageAccommodation(role) || isSamaj(role);

export const roleLabel = (role) => {
  const value = normalizeRole(role);
  const match = PORTAL_USER_ROLE_OPTIONS.find((item) => item.value === value);
  if (match) return match.label;
  if (value === ROLE.PARTICIPANT) return "Participant";
  return value || "—";
};
