import { listEvents } from "../eventApi";
import { listPlayers } from "../playerApi";
import { getAllSports, listSports } from "../sportApi";
import { listTeams } from "../teamApi";
import { listUsers } from "../userApi";

const PAGE_LIMIT = 100;

/**
 * Fetches every page from a server-paginated list endpoint so exports
 * always include all matching records rather than only page 1.
 */
const fetchAllPages = async (listFn, baseParams = {}) => {
  const first = await listFn({ ...baseParams, page: 1, limit: PAGE_LIMIT });
  const rows = Array.isArray(first?.data) ? [...first.data] : [];
  const totalPages = Math.max(1, Number(first?.totalPages) || 1);

  if (totalPages > 1) {
    const pageRequests = [];
    for (let page = 2; page <= totalPages; page += 1) {
      pageRequests.push(listFn({ ...baseParams, page, limit: PAGE_LIMIT }));
    }
    const rest = await Promise.all(pageRequests);
    rest.forEach((res) => {
      if (Array.isArray(res?.data)) {
        rows.push(...res.data);
      }
    });
  }
  return rows;
};

const fetchSportsSafe = async (params = {}) => {
  if (params.q) {
    return fetchAllPages(listSports, params);
  }
  const res = await getAllSports();
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  return [];
};

/**
 * Fetch dataset for either a single module (optionally filtered) or the full
 * comprehensive report, strictly respecting the signed-in user's role.
 */
export const fetchExportDataset = async ({
  module = "all",
  filters = {},
  userRole = "",
  includeAllModules = false,
} = {}) => {
  const role = String(userRole || "").toLowerCase();
  const isStaff = role === "admin" || role === "manager";
  const queryParams = filters?.q ? { q: String(filters.q).trim() } : {};

  if (includeAllModules || module === "all") {
    const [players, teams, events, sports, users] = await Promise.all([
      fetchAllPages(listPlayers, {}),
      fetchAllPages(listTeams, {}),
      isStaff ? fetchAllPages(listEvents, {}) : Promise.resolve([]),
      isStaff ? fetchSportsSafe({}) : Promise.resolve([]),
      isStaff ? fetchAllPages(listUsers, {}) : Promise.resolve([]),
    ]);
    return { players, teams, events, sports, users };
  }

  if (module === "players") {
    const [players, teams] = await Promise.all([
      fetchAllPages(listPlayers, queryParams),
      fetchAllPages(listTeams, {}),
    ]);
    return { players, teams, events: [], sports: [], users: [] };
  }

  if (module === "teams") {
    const [teams, events] = await Promise.all([
      fetchAllPages(listTeams, queryParams),
      isStaff ? fetchAllPages(listEvents, {}) : Promise.resolve([]),
    ]);
    return { players: [], teams, events, sports: [], users: [] };
  }

  if (module === "events") {
    const [events, sports, teams] = await Promise.all([
      isStaff ? fetchAllPages(listEvents, queryParams) : Promise.resolve([]),
      isStaff ? fetchSportsSafe({}) : Promise.resolve([]),
      fetchAllPages(listTeams, {}),
    ]);
    return { players: [], teams, events, sports, users: [] };
  }

  if (module === "users") {
    const users = isStaff ? await fetchAllPages(listUsers, queryParams) : [];
    return { players: [], teams: [], events: [], sports: [], users };
  }

  return { players: [], teams: [], events: [], sports: [], users: [] };
};
