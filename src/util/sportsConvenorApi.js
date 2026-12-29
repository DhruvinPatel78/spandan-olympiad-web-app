import axios from "./useAxios";
import { cachedGet, invalidateCache } from "./apiCache";

const bustSportsConvenorCaches = () =>
  invalidateCache(
    "sportsConvenor:list",
    "accommodation:list",
    "dashboard:summary",
    "logs:list",
  );

export const listSportsConvenorDesignations = async () => {
  const response = await axios.get("/sports-convenor/designations");
  return response.data;
};

export const listSportsConvenors = async (params = {}) => {
  const { signal, ...query } = params;
  return cachedGet(
    listSportsConvenors.cacheScope,
    query,
    async () => {
      const response = await axios.get("/sports-convenor/list", {
        params: query,
      });
      return response.data;
    },
    signal,
  );
};
listSportsConvenors.cacheScope = "sportsConvenor:list";

export const addSportsConvenor = async (payload) => {
  bustSportsConvenorCaches();
  const response = await axios.post("/sports-convenor/add", payload);
  return response.data;
};

export const updateSportsConvenor = async (id, payload) => {
  bustSportsConvenorCaches();
  const response = await axios.patch(`/sports-convenor/update/${id}`, payload);
  return response.data;
};

export const deleteSportsConvenors = async (ids) => {
  bustSportsConvenorCaches();
  const response = await axios.delete("/sports-convenor/delete", {
    data: { ids },
  });
  return response.data;
};

export const setSportsConvenorAccommodation = async (id, payload) => {
  bustSportsConvenorCaches();
  const response = await axios.patch(`/sports-convenor/accommodation/${id}`, payload);
  return response.data;
};

export const setSportsConvenorsAccommodation = async (ids, payload) => {
  bustSportsConvenorCaches();
  const response = await axios.patch("/sports-convenor/accommodation/bulk", {
    ids,
    ...payload,
  });
  return response.data;
};
