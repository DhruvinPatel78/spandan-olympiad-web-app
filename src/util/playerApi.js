import axios from "./useAxios";
import { cachedGet, invalidateCache } from "./apiCache";

const bustPlayerCaches = () =>
  invalidateCache(
    "player:list",
    "team:list",
    "team:info",
    "dashboard:summary",
    "logs:list",
  );

export const listPlayers = async (params = {}) => {
  const { signal, ...query } = params;
  return cachedGet(
    listPlayers.cacheScope,
    query,
    async () => {
      const response = await axios.get("/player/list", { params: query });
      return response.data;
    },
    signal,
  );
};
listPlayers.cacheScope = "player:list";

export const checkYskNo = async (yskNo, excludeId) => {
  const response = await axios.get("/player/check-ysk", {
    params: { yskNo, excludeId: excludeId || undefined },
  });
  return response.data;
};

export const addPlayer = async (payload) => {
  bustPlayerCaches();
  const response = await axios.post("/player/add", payload);
  return response.data;
};

export const updatePlayer = async (id, payload) => {
  bustPlayerCaches();
  const response = await axios.patch(`/player/update/${id}`, payload);
  return response.data;
};

export const deletePlayers = async (ids) => {
  bustPlayerCaches();
  const response = await axios.delete("/player/delete", { data: { ids } });
  return response.data;
};
