import axios from "./useAxios";
import { cachedGet, invalidateCache } from "./apiCache";

const bustSportCaches = () =>
  invalidateCache(
    "sport:list",
    "sport:all",
    "team:list",
    "team:all",
    "event:list",
    "dashboard:summary",
    "logs:list",
  );

export const listSports = async (params = {}) => {
  const { signal, ...query } = params;
  return cachedGet(
    listSports.cacheScope,
    query,
    async () => {
      const response = await axios.get("/sport/list", { params: query });
      return response.data;
    },
    signal,
  );
};
listSports.cacheScope = "sport:list";

export const getAllSports = async () =>
  cachedGet("sport:all", {}, async () => {
    const response = await axios.get("/sport/get-all-list");
    return response.data;
  });

export const addSport = async (payload) => {
  bustSportCaches();
  const response = await axios.post("/sport/add", payload);
  return response.data;
};

export const updateSport = async (id, payload) => {
  bustSportCaches();
  const response = await axios.patch(`/sport/update/${id}`, payload);
  return response.data;
};

export const deleteSports = async (ids) => {
  bustSportCaches();
  const response = await axios.delete("/sport/delete", {
    data: { ids },
  });
  return response.data;
};
