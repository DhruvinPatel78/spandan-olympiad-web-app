export const ROLE = {
  ADMIN: "admin",
  MANAGER: "manager",
  SCORER: "scorer",
};

export const normalizeRole = (role) => String(role || "").trim().toLowerCase();

export const isScorer = (role) => normalizeRole(role) === ROLE.SCORER;

export const isAdmin = (role) => normalizeRole(role) === ROLE.ADMIN;

export const isManager = (role) => normalizeRole(role) === ROLE.MANAGER;

export const isStaff = (role) => {
  const r = normalizeRole(role);
  return r === ROLE.ADMIN || r === ROLE.MANAGER;
};

/** Where a signed-in user should land after login / blocked navigation. */
export const homePathForRole = (role) =>
  isScorer(role) ? "/events" : "/dashboard";
