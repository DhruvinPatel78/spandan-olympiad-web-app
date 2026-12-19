import axios from "./useAxios";
import { cachedGet, invalidateCache } from "./apiCache";

const bustTravelCaches = () =>
  invalidateCache("travel:list", "dashboard:summary", "logs:list");

export const listTravel = async (params = {}) => {
  const { signal, ...query } = params;
  return cachedGet(
    listTravel.cacheScope,
    query,
    async () => {
      const response = await axios.get("/travel/list", { params: query });
      return response.data;
    },
    signal,
  );
};
listTravel.cacheScope = "travel:list";

export const addTravel = async (payload) => {
  bustTravelCaches();
  const response = await axios.post("/travel/add", payload);
  return response.data;
};

export const updateTravel = async (id, payload) => {
  bustTravelCaches();
  const response = await axios.patch(`/travel/update/${id}`, payload);
  return response.data;
};

export const deleteTravel = async (ids) => {
  bustTravelCaches();
  const response = await axios.delete("/travel/delete", { data: { ids } });
  return response.data;
};

export const setTravelPickedUp = async (id, pickedUp) => {
  bustTravelCaches();
  const response = await axios.patch(`/travel/picked-up/${id}`, { pickedUp });
  return response.data;
};
