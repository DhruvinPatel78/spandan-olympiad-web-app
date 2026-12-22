import axios from "./useAxios";
import { cachedGet, invalidateCache } from "./apiCache";

const bustPaidVisitorCaches = () =>
  invalidateCache("paidVisitor:list", "dashboard:summary", "logs:list");

export const listPaidVisitorStations = async () => {
  const response = await axios.get("/paid-visitor/stations");
  return response.data;
};

export const listPaidVisitors = async (params = {}) => {
  const { signal, ...query } = params;
  return cachedGet(
    listPaidVisitors.cacheScope,
    query,
    async () => {
      const response = await axios.get("/paid-visitor/list", { params: query });
      return response.data;
    },
    signal,
  );
};
listPaidVisitors.cacheScope = "paidVisitor:list";

export const bulkImportPaidVisitors = async (visitors) => {
  bustPaidVisitorCaches();
  const response = await axios.post("/paid-visitor/bulk-import", { visitors });
  return response.data;
};

export const getNextPaidVisitorRegisterId = async () => {
  const response = await axios.get("/paid-visitor/next-register-id");
  return response.data;
};

export const addPaidVisitor = async (payload) => {
  bustPaidVisitorCaches();
  const response = await axios.post("/paid-visitor/add", payload);
  return response.data;
};

export const updatePaidVisitor = async (id, payload) => {
  bustPaidVisitorCaches();
  const response = await axios.patch(`/paid-visitor/update/${id}`, payload);
  return response.data;
};

export const setPaidVisitorAccommodation = async (id, payload) => {
  bustPaidVisitorCaches();
  const response = await axios.patch(
    `/paid-visitor/accommodation/${id}`,
    payload,
  );
  return response.data;
};

export const setPaidVisitorsAccommodation = async (ids, payload) => {
  bustPaidVisitorCaches();
  const response = await axios.patch(`/paid-visitor/accommodation/bulk`, {
    ids,
    ...payload,
  });
  return response.data;
};

export const deletePaidVisitors = async (ids) => {
  bustPaidVisitorCaches();
  const response = await axios.delete("/paid-visitor/delete", { data: { ids } });
  return response.data;
};
