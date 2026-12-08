import axios from "./useAxios";
import { cachedGet, invalidateCache } from "./apiCache";

const bustMeetingLocationCaches = () =>
  invalidateCache(
    "meetingLocation:list",
    "meetingLocation:get-all",
    "visitor:list",
  );

export const listMeetingLocations = async (params = {}) => {
  const { signal, ...query } = params;
  return cachedGet(
    listMeetingLocations.cacheScope,
    query,
    async () => {
      const response = await axios.get("/meeting-location/list", {
        params: query,
      });
      return response.data;
    },
    signal,
  );
};
listMeetingLocations.cacheScope = "meetingLocation:list";

export const getAllMeetingLocations = async (params = {}) => {
  const { signal, ...query } = params;
  return cachedGet(
    getAllMeetingLocations.cacheScope,
    query,
    async () => {
      const response = await axios.get("/meeting-location/get-all", {
        params: query,
      });
      return response.data;
    },
    signal,
  );
};
getAllMeetingLocations.cacheScope = "meetingLocation:get-all";

export const addMeetingLocation = async (payload) => {
  bustMeetingLocationCaches();
  const response = await axios.post("/meeting-location/add", payload);
  return response.data;
};

export const updateMeetingLocation = async (id, payload) => {
  bustMeetingLocationCaches();
  const response = await axios.patch(`/meeting-location/update/${id}`, payload);
  return response.data;
};

export const deleteMeetingLocations = async (ids) => {
  bustMeetingLocationCaches();
  const response = await axios.delete("/meeting-location/delete", {
    data: { ids },
  });
  return response.data;
};
