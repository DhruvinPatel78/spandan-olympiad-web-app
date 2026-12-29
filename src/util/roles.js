export const ROLE = {
  PARTICIPANT: "participant",
  ADMIN: "admin",
  MANAGER: "manager",
  ACCOMMODATION_MANAGER: "accommodation_manager",
  SAMAJ: "samaj",
  TRAVEL: "travel",
  SPORTS: "sports",
};

/** Roles selectable when creating/editing portal users. */
export const PORTAL_USER_ROLE_OPTIONS = [
  { value: ROLE.ADMIN, label: "Admin" },
  { value: ROLE.MANAGER, label: "Manager" },
  { value: ROLE.ACCOMMODATION_MANAGER, label: "Accommodation Manager" },
  { value: ROLE.SAMAJ, label: "Samaj" },
  { value: ROLE.TRAVEL, label: "Travel" },
  { value: ROLE.SPORTS, label: "Sports" },
];

export const normalizeRole = (role) => String(role || "").trim().toLowerCase();

export const isAdmin = (role) => normalizeRole(role) === ROLE.ADMIN;

export const isStaff = (role) => {
  const value = normalizeRole(role);
  return value === ROLE.ADMIN || value === ROLE.MANAGER;
};

export const isSamaj = (role) => normalizeRole(role) === ROLE.SAMAJ;

export const isTravel = (role) => normalizeRole(role) === ROLE.TRAVEL;

export const isSports = (role) => normalizeRole(role) === ROLE.SPORTS;

/** Admin, manager, or accommodation manager. */
export const canManageAccommodation = (role) => {
  const value = normalizeRole(role);
  return (
    value === ROLE.ADMIN ||
    value === ROLE.MANAGER ||
    value === ROLE.ACCOMMODATION_MANAGER
  );
};

/** Accommodation managers plus Travel (read-only for Travel). */
export const canViewAccommodations = (role) =>
  canManageAccommodation(role) || isTravel(role);

/** Teams are read-only for Sports users. */
export const canViewTeams = (role) =>
  canManageAccommodation(role) || isSports(role);

export const canViewEvents = (role) => isStaff(role) || isSports(role);

/** Add, update, and delete events. */
export const canManageEvents = (role) => isAdmin(role) || isSports(role);

/** Check-in, start, and end events. */
export const canRunEvents = (role) => isStaff(role) || isSports(role);

/** Accommodation roles plus Samaj and Travel. */
export const canAccessVisitors = (role) =>
  canManageAccommodation(role) || isSamaj(role) || isTravel(role);

/** Accommodation roles plus Travel (Travel page only). */
export const canAccessTravel = (role) =>
  canManageAccommodation(role) || isTravel(role);

export const roleLabel = (role) => {
  const value = normalizeRole(role);
  const match = PORTAL_USER_ROLE_OPTIONS.find((item) => item.value === value);
  if (match) return match.label;
  if (value === ROLE.PARTICIPANT) return "Participant";
  return value || "—";
};
