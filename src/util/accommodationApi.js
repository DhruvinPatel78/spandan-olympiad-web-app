import axios from "./useAxios";
import { cachedGet, invalidateCache } from "./apiCache";

const bustAccommodationCaches = () =>
  invalidateCache(
    "accommodation:list",
    "accommodation:all",
    "team:list",
    "team:info",
    "dashboard:summary",
    "logs:list",
  );

export const listAccommodations = async (params = {}) => {
  const { signal, ...query } = params;
  return cachedGet(
    listAccommodations.cacheScope,
    query,
    async () => {
      const response = await axios.get("/accommodation/list", {
        params: query,
      });
      return response.data;
    },
    signal,
  );
};
listAccommodations.cacheScope = "accommodation:list";

export const getAllAccommodations = async () =>
  cachedGet("accommodation:all", {}, async () => {
    const response = await axios.get("/accommodation/get-all-list");
    return response.data;
  });

/** Managers, coaches, caretakers, and players staying here apart from their team. */
export const listAccommodationOthers = async (id, params = {}) => {
  const response = await axios.get(`/accommodation/others/${id}`, { params });
  return response.data;
};

export const addAccommodation = async (payload) => {
  bustAccommodationCaches();
  const response = await axios.post("/accommodation/add", payload);
  return response.data;
};

export const updateAccommodation = async (id, payload) => {
  bustAccommodationCaches();
  const response = await axios.patch(`/accommodation/update/${id}`, payload);
  return response.data;
};

export const deleteAccommodations = async (ids) => {
  bustAccommodationCaches();
  const response = await axios.delete("/accommodation/delete", {
    data: { ids },
  });
  return response.data;
};
