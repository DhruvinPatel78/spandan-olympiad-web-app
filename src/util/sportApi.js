import axios from "./useAxios";

const OPTIONS_TTL_MS = 60_000;
let allSportsCache = null;
let allSportsCacheAt = 0;

export const listSports = async (params = {}) => {
  const response = await axios.get("/sport/list", { params });
  return response.data;
};

export const getAllSports = async () => {
  if (allSportsCache && Date.now() - allSportsCacheAt < OPTIONS_TTL_MS) {
    return allSportsCache;
  }
  const response = await axios.get("/sport/get-all-list");
  allSportsCache = response.data;
  allSportsCacheAt = Date.now();
  return allSportsCache;
};

export const invalidateSportsCache = () => {
  allSportsCache = null;
  allSportsCacheAt = 0;
};

export const addSport = async (payload) => {
  invalidateSportsCache();
  const response = await axios.post("/sport/add", payload);
  return response.data;
};

export const updateSport = async (id, payload) => {
  invalidateSportsCache();
  const response = await axios.patch(`/sport/update/${id}`, payload);
  return response.data;
};

export const deleteSports = async (ids) => {
  invalidateSportsCache();
  const response = await axios.delete("/sport/delete", {
    data: { ids },
  });
  return response.data;
};
