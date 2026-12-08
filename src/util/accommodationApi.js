import axios from "./useAxios";

const OPTIONS_TTL_MS = 60_000;
let allAccommodationsCache = null;
let allAccommodationsCacheAt = 0;

export const listAccommodations = async (params = {}) => {
  const response = await axios.get("/accommodation/list", { params });
  return response.data;
};

export const getAllAccommodations = async () => {
  if (
    allAccommodationsCache &&
    Date.now() - allAccommodationsCacheAt < OPTIONS_TTL_MS
  ) {
    return allAccommodationsCache;
  }
  const response = await axios.get("/accommodation/get-all-list");
  allAccommodationsCache = response.data;
  allAccommodationsCacheAt = Date.now();
  return allAccommodationsCache;
};

export const invalidateAccommodationsCache = () => {
  allAccommodationsCache = null;
  allAccommodationsCacheAt = 0;
};

export const addAccommodation = async (payload) => {
  invalidateAccommodationsCache();
  const response = await axios.post("/accommodation/add", payload);
  return response.data;
};

export const updateAccommodation = async (id, payload) => {
  invalidateAccommodationsCache();
  const response = await axios.patch(`/accommodation/update/${id}`, payload);
  return response.data;
};

export const deleteAccommodations = async (ids) => {
  invalidateAccommodationsCache();
  const response = await axios.delete("/accommodation/delete", {
    data: { ids },
  });
  return response.data;
};
