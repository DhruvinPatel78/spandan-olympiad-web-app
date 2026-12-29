import axios from "./useAxios";
import { cachedGet, invalidateCache } from "./apiCache";

const bustTeamCaches = () =>
  invalidateCache(
    "team:list",
    "team:all",
    "team:info",
    "team:other-members",
    "player:list",
    "event:list",
    "accommodation:list",
    "dashboard:summary",
    "logs:list",
  );

export const listTeams = async (params = {}) => {
  const { signal, ...query } = params;
  return cachedGet(
    listTeams.cacheScope,
    query,
    async () => {
      const response = await axios.get("/team/list", { params: query });
      return response.data;
    },
    signal,
  );
};
listTeams.cacheScope = "team:list";

export const listOtherMembers = async (params = {}) => {
  const { signal, ...query } = params;
  return cachedGet(
    listOtherMembers.cacheScope,
    query,
    async () => {
      const response = await axios.get("/team/other-members", { params: query });
      return response.data;
    },
    signal,
  );
};
listOtherMembers.cacheScope = "team:other-members";

export const getAllTeams = async () =>
  cachedGet("team:all", {}, async () => {
    const response = await axios.get("/team/get-all-list");
    return response.data;
  });

export const getTeam = async (id) =>
  cachedGet("team:info", { id }, async () => {
    const response = await axios.get(`/team/getInfo/${id}`);
    return response.data;
  });

export const addTeam = async (payload) => {
  bustTeamCaches();
  const response = await axios.post("/team/add", payload);
  return response.data;
};

export const updateTeam = async (id, payload) => {
  bustTeamCaches();
  const response = await axios.patch(`/team/update/${id}`, payload);
  return response.data;
};

export const setTeamAccommodation = async (id, payload) => {
  bustTeamCaches();
  const response = await axios.patch(`/team/accommodation/${id}`, payload);
  return response.data;
};

export const deleteTeams = async (ids) => {
  bustTeamCaches();
  const response = await axios.delete("/team/delete", { data: { ids } });
  return response.data;
};
