export const ROLE = {
  PARTICIPANT: "participant",
  ADMIN: "admin",
  MANAGER: "manager",
  ACCOMMODATION_MANAGER: "accommodation_manager",
};

/** Roles selectable when creating/editing portal users. */
export const PORTAL_USER_ROLE_OPTIONS = [
  { value: ROLE.ADMIN, label: "Admin" },
  { value: ROLE.MANAGER, label: "Manager" },
  { value: ROLE.ACCOMMODATION_MANAGER, label: "Accommodation Manager" },
];

export const normalizeRole = (role) => String(role || "").trim().toLowerCase();

export const isAdmin = (role) => normalizeRole(role) === ROLE.ADMIN;

export const isStaff = (role) => {
  const value = normalizeRole(role);
  return value === ROLE.ADMIN || value === ROLE.MANAGER;
};

/** Admin, manager, or accommodation manager. */
export const canManageAccommodation = (role) => {
  const value = normalizeRole(role);
  return (
    value === ROLE.ADMIN ||
    value === ROLE.MANAGER ||
    value === ROLE.ACCOMMODATION_MANAGER
  );
};

export const roleLabel = (role) => {
  const value = normalizeRole(role);
  const match = PORTAL_USER_ROLE_OPTIONS.find((item) => item.value === value);
  if (match) return match.label;
  if (value === ROLE.PARTICIPANT) return "Participant";
  return value || "—";
};
