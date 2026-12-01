import axios from "./useAxios";
import { listPlayers } from "./playerApi";
import { listTeams } from "./teamApi";
import { listUsers } from "./userApi";

const fallbackSummary = async () => {
  const [playersRes, teamsRes, usersRes, eventsRes] = await Promise.allSettled([
    listPlayers({ limit: 1 }),
    listTeams({ limit: 1 }),
    listUsers({ staffOnly: true, limit: 1 }),
    axios.get("/olympiad/list", { params: { limit: 1 } }).then((r) => r.data),
  ]);

  const pickTotal = (res) =>
    res.status === "fulfilled" && typeof res.value?.total === "number"
      ? res.value.total
      : null;

  return {
    players: pickTotal(playersRes),
    teams: pickTotal(teamsRes),
    users: pickTotal(usersRes),
    events: pickTotal(eventsRes),
  };
};

/** Fetch live dashboard tile counts, falling back to list totals if needed. */
export const getDashboardSummary = async () => {
  try {
    const response = await axios.get("/dashboard/summary");
    return response.data;
  } catch (err) {
    if (err?.response?.status === 404) {
      return fallbackSummary();
    }
    throw err;
  }
};
