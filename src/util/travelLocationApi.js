import axios from "./useAxios";
import { cachedGet, invalidateCache } from "./apiCache";

const bustTravelLocationCaches = () =>
  invalidateCache("travelLocation:list", "travelLocation:all", "logs:list");

export const listTravelLocations = async (params = {}) => {
  const { signal, ...query } = params;
  return cachedGet(
    listTravelLocations.cacheScope,
    query,
    async () => {
      const response = await axios.get("/travel-location/list", {
        params: query,
      });
      return response.data;
    },
    signal,
  );
};
listTravelLocations.cacheScope = "travelLocation:list";

export const getAllTravelLocations = async () =>
  cachedGet("travelLocation:all", {}, async () => {
    const response = await axios.get("/travel-location/get-all-list");
    return response.data;
  });

export const addTravelLocation = async (payload) => {
  bustTravelLocationCaches();
  const response = await axios.post("/travel-location/add", payload);
  return response.data;
};

export const updateTravelLocation = async (id, payload) => {
  bustTravelLocationCaches();
  const response = await axios.patch(`/travel-location/update/${id}`, payload);
  return response.data;
};

export const deleteTravelLocations = async (ids) => {
  bustTravelLocationCaches();
  const response = await axios.delete("/travel-location/delete", {
    data: { ids },
  });
  return response.data;
};
