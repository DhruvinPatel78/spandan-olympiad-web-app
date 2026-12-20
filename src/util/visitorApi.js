import axios from "./useAxios";
import { cachedGet, invalidateCache } from "./apiCache";

const bustVisitorCaches = () =>
  invalidateCache(
    "visitor:list",
    "accommodation:list",
    "dashboard:summary",
    "logs:list",
  );

export const listVisitorTravelModes = async () => {
  const response = await axios.get("/visitor/travel-modes");
  return response.data;
};

export const listVisitorStations = async () => {
  const response = await axios.get("/visitor/stations");
  return response.data;
};

export const listVisitorDesignations = async () => {
  const response = await axios.get("/visitor/designations");
  return response.data;
};

export const listVisitors = async (params = {}) => {
  const { signal, ...query } = params;
  return cachedGet(
    listVisitors.cacheScope,
    query,
    async () => {
      const response = await axios.get("/visitor/list", { params: query });
      return response.data;
    },
    signal,
  );
};
listVisitors.cacheScope = "visitor:list";

export const bulkImportVisitors = async (visitors, memberType) => {
  bustVisitorCaches();
  const response = await axios.post("/visitor/bulk-import", {
    visitors,
    memberType,
  });
  return response.data;
};

export const getNextVisitorRegisterId = async () => {
  const response = await axios.get("/visitor/next-register-id");
  return response.data;
};

export const addVisitor = async (payload) => {
  bustVisitorCaches();
  const response = await axios.post("/visitor/add", payload);
  return response.data;
};

export const updateVisitor = async (id, payload) => {
  bustVisitorCaches();
  const response = await axios.patch(`/visitor/update/${id}`, payload);
  return response.data;
};

export const checkInVisitor = async (
  id,
  checkedIn = true,
  meetingLocation = null,
) => {
  bustVisitorCaches();
  const response = await axios.patch(`/visitor/check-in/${id}`, {
    checkedIn,
    ...(checkedIn && meetingLocation
      ? { meetingLocation }
      : {}),
  });
  return response.data;
};

export const checkInVisitors = async (
  ids,
  checkedIn = true,
  meetingLocation = null,
) => {
  bustVisitorCaches();
  const response = await axios.patch(`/visitor/check-in/bulk`, {
    ids,
    checkedIn,
    ...(checkedIn && meetingLocation
      ? { meetingLocation }
      : {}),
  });
  return response.data;
};

export const setVisitorPickedUp = async (id, pickedUp) => {
  bustVisitorCaches();
  const response = await axios.patch(`/visitor/picked-up/${id}`, { pickedUp });
  return response.data;
};

export const setVisitorAccommodation = async (id, payload) => {
  bustVisitorCaches();
  const response = await axios.patch(`/visitor/accommodation/${id}`, payload);
  return response.data;
};

export const setVisitorsAccommodation = async (ids, payload) => {
  bustVisitorCaches();
  const response = await axios.patch(`/visitor/accommodation/bulk`, {
    ids,
    ...payload,
  });
  return response.data;
};

export const deleteVisitors = async (ids) => {
  bustVisitorCaches();
  const response = await axios.delete("/visitor/delete", { data: { ids } });
  return response.data;
};
